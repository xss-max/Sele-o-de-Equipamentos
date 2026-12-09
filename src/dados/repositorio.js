// Camada única de acesso a dados. Todas as telas usam APENAS estas funções.
// Todas são assíncronas, como serão com um banco na nuvem.
import { abrirBanco } from './db';

export function novoId(prefixo) {
  const aleatorio = Math.random().toString(36).slice(2, 8);
  return `${prefixo}-${Date.now().toString(36)}-${aleatorio}`;
}

// ---- Notificação de mudanças (prepara o "tempo real") ----
const ouvintes = new Set();

export function aoMudar(callback) {
  ouvintes.add(callback);
  return () => ouvintes.delete(callback);
}

function avisar(mudanca) {
  ouvintes.forEach((cb) => {
    try {
      cb(mudanca);
    } catch (err) {
      console.error('Erro em ouvinte de dados:', err);
    }
  });
}

// ---- Obras ----
export async function listarObras() {
  const db = await abrirBanco();
  const obras = await db.getAll('obras');
  return obras.sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
}

export async function obterObra(id) {
  const db = await abrirBanco();
  return (await db.get('obras', id)) || null;
}

export async function salvarObra(obra, usuario) {
  const db = await abrirBanco();
  const agora = new Date().toISOString();
  const existente = obra.id ? await db.get('obras', obra.id) : null;
  const registro = {
    ...obra,
    id: obra.id || novoId('obra'),
    criadoEm: existente?.criadoEm || obra.criadoEm || agora,
    criadoPor: existente?.criadoPor || obra.criadoPor || usuario?.nome || null,
    atualizadoEm: agora
  };
  await db.put('obras', registro);
  if (!existente) {
    await registrarEvento({ obraId: registro.id, objeto: 'obra', objetoId: registro.id, acao: 'criou a obra' }, usuario);
  }
  avisar({ tipo: 'obra', id: registro.id });
  return registro;
}

export async function removerObra(id, usuario) {
  const db = await abrirBanco();
  const tx = db.transaction(['obras', 'equipamentos', 'eventos', 'propostas', 'anexos'], 'readwrite');
  for (const store of ['propostas', 'anexos']) {
    const ids = await tx.objectStore(store).index('porObra').getAllKeys(id);
    await Promise.all(ids.map((k) => tx.objectStore(store).delete(k)));
  }
  const eqIds = await tx.objectStore('equipamentos').index('porObra').getAllKeys(id);
  await Promise.all(eqIds.map((k) => tx.objectStore('equipamentos').delete(k)));
  const evIds = await tx.objectStore('eventos').index('porObra').getAllKeys(id);
  await Promise.all(evIds.map((k) => tx.objectStore('eventos').delete(k)));
  await tx.objectStore('obras').delete(id);
  await tx.done;
  avisar({ tipo: 'obra', id, removida: true, por: usuario?.nome });
}

// ---- Equipamentos ----
export async function listarEquipamentos(obraId) {
  const db = await abrirBanco();
  const lista = await db.getAllFromIndex('equipamentos', 'porObra', obraId);
  return lista.sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
}

export async function salvarEquipamento(obraId, equipamento, usuario) {
  if (!obraId) throw new Error('Equipamento precisa de uma obra.');
  const db = await abrirBanco();
  const agora = new Date().toISOString();
  const existente = equipamento.id ? await db.get('equipamentos', equipamento.id) : null;
  const registro = {
    ...equipamento,
    id: equipamento.id || novoId('eq'),
    obraId,
    criadoEm: existente?.criadoEm || equipamento.criadoEm || agora,
    atualizadoEm: agora,
    atualizadoPor: usuario?.nome || null
  };
  await db.put('equipamentos', registro);

  let acao = existente ? 'editou' : 'criou';
  if (existente && existente.status !== registro.status) {
    acao = `alterou status de "${existente.status}" para "${registro.status}"`;
  }
  await registrarEvento({ obraId, objeto: 'equipamento', objetoId: registro.id, tag: registro.tag, acao }, usuario);
  await tocarObra(obraId);
  avisar({ tipo: 'equipamento', obraId, id: registro.id });
  return registro;
}

export async function salvarEquipamentosEmLote(obraId, equipamentos, usuario, acao = 'importou') {
  const salvos = [];
  for (const eq of equipamentos) {
    salvos.push(await salvarEquipamentoSemEvento(obraId, eq, usuario));
  }
  await registrarEvento({ obraId, objeto: 'obra', objetoId: obraId, acao: `${acao} ${salvos.length} equipamento(s)` }, usuario);
  await tocarObra(obraId);
  avisar({ tipo: 'equipamento', obraId });
  return salvos;
}

async function salvarEquipamentoSemEvento(obraId, equipamento, usuario) {
  const db = await abrirBanco();
  const agora = new Date().toISOString();
  const registro = {
    ...equipamento,
    id: equipamento.id || novoId('eq'),
    obraId,
    criadoEm: equipamento.criadoEm || agora,
    atualizadoEm: agora,
    atualizadoPor: usuario?.nome || null
  };
  await db.put('equipamentos', registro);
  return registro;
}

export async function removerEquipamento(obraId, id, usuario) {
  const db = await abrirBanco();
  const existente = await db.get('equipamentos', id);
  await db.delete('equipamentos', id);
  await registrarEvento({ obraId, objeto: 'equipamento', objetoId: id, tag: existente?.tag, acao: 'excluiu' }, usuario);
  await tocarObra(obraId);
  avisar({ tipo: 'equipamento', obraId, id, removido: true });
}

async function tocarObra(obraId) {
  const db = await abrirBanco();
  const obra = await db.get('obras', obraId);
  if (obra) {
    await db.put('obras', { ...obra, atualizadoEm: new Date().toISOString() });
  }
}

// ---- Propostas de fornecedores (Fase 5) ----
export async function listarPropostas(obraId) {
  const db = await abrirBanco();
  const lista = await db.getAllFromIndex('propostas', 'porObra', obraId);
  return lista.sort((a, b) => (a.criadoEm || '').localeCompare(b.criadoEm || ''));
}

export async function salvarProposta(obraId, proposta, usuario, acao) {
  const db = await abrirBanco();
  const agora = new Date().toISOString();
  const nova = !proposta.id;
  const registro = {
    ...proposta,
    id: proposta.id || novoId('pr'),
    obraId,
    criadoEm: proposta.criadoEm || agora,
    criadoPor: proposta.criadoPor || usuario?.nome || null,
    atualizadoEm: agora
  };
  await db.put('propostas', registro);
  await registrarEvento({
    obraId, objeto: 'proposta', objetoId: registro.id,
    acao: acao || `${nova ? 'lançou' : 'alterou'} a proposta ${registro.fornecedor} ${registro.numero || ''} ${registro.revisao || ''}`.trim()
  }, usuario);
  await tocarObra(obraId);
  avisar({ tipo: 'proposta', obraId, id: registro.id });
  return registro;
}

export async function removerProposta(obraId, id, usuario) {
  const db = await abrirBanco();
  const p = await db.get('propostas', id);
  await db.delete('propostas', id);
  if (p?.anexo?.id) await db.delete('anexos', p.anexo.id);
  await registrarEvento({ obraId, objeto: 'proposta', objetoId: id, acao: `excluiu a proposta ${p?.fornecedor || ''} ${p?.numero || ''}`.trim() }, usuario);
  avisar({ tipo: 'proposta', obraId, id });
}

// Arquivos anexos (PDF da proposta). Guardados como Blob.
export async function salvarAnexo(obraId, arquivo) {
  const db = await abrirBanco();
  const id = novoId('anx');
  await db.put('anexos', { id, obraId, nome: arquivo.name, tipo: arquivo.type, tamanho: arquivo.size, dados: arquivo, em: new Date().toISOString() });
  return { id, nome: arquivo.name, tipo: arquivo.type, tamanho: arquivo.size };
}

export async function obterAnexo(id) {
  const db = await abrirBanco();
  return db.get('anexos', id);
}

// ---- Histórico (só inclusão: nunca editado nem apagado individualmente) ----
export async function registrarEvento(evento, usuario) {
  const db = await abrirBanco();
  const registro = {
    ...evento,
    id: novoId('ev'),
    usuario: usuario?.nome || 'Sistema',
    perfil: usuario?.perfil || null,
    em: new Date().toISOString()
  };
  await db.add('eventos', registro);
  return registro;
}

export async function listarEventos(obraId) {
  const db = await abrirBanco();
  const lista = await db.getAllFromIndex('eventos', 'porObra', obraId);
  return lista.sort((a, b) => b.em.localeCompare(a.em));
}

// ---- Metadados internos (ex.: migração já feita) ----
export async function lerMeta(chave) {
  const db = await abrirBanco();
  return (await db.get('meta', chave))?.valor;
}

export async function gravarMeta(chave, valor) {
  const db = await abrirBanco();
  await db.put('meta', { chave, valor });
}
