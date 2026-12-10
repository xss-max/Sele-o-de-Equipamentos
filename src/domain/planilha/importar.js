// Lê a planilha padrão preenchida e transforma cada linha em um equipamento.
// Não grava nada: devolve a prévia (válidos, erros por linha) para o usuário confirmar.
import * as XLSX from 'xlsx';
import { TIPOS, tipoPorId, opcoesDoCampo } from '../tipos/registro';
import { m3hToCfm, mmcaToPa, cvToKw } from '../../utils/calculations';
import { ABA_MAPA, ABA_LISTAS, ABA_INSTRUCOES, normalizar, nomeAba, CAMPOS_CABECALHO, numeroRevisao } from './comum';
import { formatarValor } from '../tipos/formatar';
import { estaTravado, aplicarEdicaoEnviado } from '../fluxo/envio';

const vazio = (v) => v === undefined || v === null || String(v).trim() === '';

export function lerNumero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  let s = String(v).trim().replace(/\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return NaN;
  return Number(s);
}

const SIM = ['sim', 's', 'x', 'yes', 'y', 'true', 'verdadeiro', '1'];
const NAO = ['nao', 'n', 'no', 'false', 'falso', '0'];

// Converte o texto da célula no valor do campo. Retorna { valor } ou { erro }.
export function converterValor(campo, bruto) {
  if (campo.tipo === 'numero') {
    const n = lerNumero(bruto);
    return isNaN(n) ? { erro: `“${bruto}” não é um número` } : { valor: n };
  }
  if (campo.tipo === 'simnao') {
    const t = normalizar(bruto);
    if (SIM.includes(t)) return { valor: true };
    if (NAO.includes(t)) return { valor: false };
    return { erro: `“${bruto}”: responda Sim ou Não` };
  }
  if (campo.tipo === 'lista') {
    const t = normalizar(bruto);
    const o = opcoesDoCampo(campo).find((x) => normalizar(x.rotulo) === t || normalizar(x.valor) === t);
    return o ? { valor: o.valor } : { erro: `“${bruto}” não está na lista de opções` };
  }
  return { valor: String(bruto).trim() };
}

// Ventiladores usam campos derivados no formulário detalhado (CFM, Pa, kW)
function completarLegado(tipo, eq) {
  if (tipo.familia !== 'ventilacao') return eq;
  const r = { ...eq };
  if (r.flowRateM3h !== undefined) r.flowRateCfm = m3hToCfm(r.flowRateM3h);
  if (r.staticPressureMmca !== undefined) r.staticPressurePa = mmcaToPa(r.staticPressureMmca);
  if (r.motorPowerCv !== undefined) r.motorPowerKw = cvToKw(r.motorPowerCv);
  return r;
}

function tipoDaAba(nome, mapa) {
  if (mapa[nome]) return tipoPorId(mapa[nome]);
  // aba renomeada/copiada: tenta pelo nome padrão ou pelo prefixo "XX - "
  const porNome = TIPOS.find((t) => nomeAba(t) === nome);
  if (porNome) return porNome;
  const prefixo = normalizar(nome.split(' - ')[0]);
  return TIPOS.find((t) => normalizar(t.prefixo) === prefixo) || null;
}

/**
 * @param {ArrayBuffer|Uint8Array} dados  conteúdo do arquivo .xlsx
 * @returns {{ abas: Array<{aba, tipo, linhas: Array<{linha, tag, dados, erros}>}>, avisos: string[] }}
 */
export function lerPlanilhaPadrao(dados) {
  const wb = XLSX.read(dados, { type: 'array' });
  const avisos = [];
  const mapa = {};
  if (wb.Sheets[ABA_MAPA]) {
    XLSX.utils.sheet_to_json(wb.Sheets[ABA_MAPA], { header: 1 }).slice(1).forEach(([aba, id]) => {
      if (aba && id) mapa[aba] = id;
    });
  } else {
    avisos.push('A planilha não tem a aba de controle do modelo padrão; as abas foram identificadas pelo nome.');
  }

  // Dados do levantamento (revisão etc.) na aba Instruções
  const cabecalho = {};
  if (wb.Sheets[ABA_INSTRUCOES]) {
    const sh = wb.Sheets[ABA_INSTRUCOES];
    const faixa = XLSX.utils.decode_range(sh['!ref'] || 'A1:A1');
    for (let r = faixa.s.r; r <= faixa.e.r; r++) {
      const rot = normalizar(sh[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
      const c = CAMPOS_CABECALHO.find((x) => normalizar(x.rotulo) === rot);
      const cel = sh[XLSX.utils.encode_cell({ r, c: 2 })];
      if (c && cel && !vazio(cel.w ?? cel.v)) cabecalho[c.id] = String(cel.w ?? cel.v).trim();
    }
  }

  const abas = [];
  for (const nome of wb.SheetNames) {
    if ([ABA_MAPA, ABA_LISTAS, ABA_INSTRUCOES].includes(nome)) continue;
    const linhasBrutas = XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, defval: null, raw: true, blankrows: true });
    const tipo = tipoDaAba(nome, mapa);
    if (!tipo) {
      if (linhasBrutas.some((l) => l && l.some((c) => !vazio(c)))) avisos.push(`Aba “${nome}” ignorada: tipo de equipamento não reconhecido.`);
      continue;
    }
    const idsValidos = new Set(tipo.campos.map((c) => c.id));
    // linha das chaves (oculta): a primeira que contém "tag" e só ids conhecidos
    const iChaves = linhasBrutas.findIndex((l, i) => i < 10 && l && l.includes('tag') && l.filter((c) => !vazio(c)).every((c) => idsValidos.has(c)));
    if (iChaves < 0) {
      avisos.push(`Aba “${nome}” ignorada: linha de controle oculta (ids dos campos) não encontrada. Use a planilha padrão gerada pelo app.`);
      continue;
    }
    const chaves = linhasBrutas[iChaves];
    const linhas = [];
    for (let i = iChaves + 1; i < linhasBrutas.length; i++) {
      const l = linhasBrutas[i] || [];
      if (!l.some((c) => !vazio(c))) continue;
      const dadosLinha = { typeId: tipo.id, typeName: tipo.nome };
      const erros = [];
      chaves.forEach((id, col) => {
        if (vazio(id)) return;
        const campo = tipo.campos.find((c) => c.id === id);
        const bruto = l[col];
        if (vazio(bruto)) return;
        const { valor, erro } = converterValor(campo, bruto);
        if (erro) erros.push(`${campo.rotulo}: ${erro}`);
        else dadosLinha[id] = valor;
      });
      tipo.campos.filter((c) => c.obrigatorio && vazio(dadosLinha[c.id])).forEach((c) => erros.push(`${c.rotulo}: obrigatório`));
      if (dadosLinha.quantidade === undefined) dadosLinha.quantidade = 1;
      linhas.push({ linha: i + 1, tag: dadosLinha.tag || '', dados: completarLegado(tipo, dadosLinha), erros });
    }
    // TAG repetida dentro da própria planilha
    const vistas = new Map();
    for (const ln of linhas) {
      const k = normalizar(ln.tag);
      if (!k) continue;
      if (vistas.has(k)) ln.erros.push(`TAG repetida (já usada na linha ${vistas.get(k)} desta aba)`);
      else vistas.set(k, ln.linha);
    }
    if (linhas.length) abas.push({ aba: nome, tipo, linhas });
  }
  // TAG repetida entre abas
  const global = new Map();
  for (const a of abas) {
    for (const ln of a.linhas) {
      const k = normalizar(ln.tag);
      if (!k) continue;
      const ant = global.get(k);
      if (ant && ant.aba !== a.aba) ln.erros.push(`TAG repetida (também na aba “${ant.aba}”, linha ${ant.linha})`);
      else if (!ant) global.set(k, { aba: a.aba, linha: ln.linha });
    }
  }
  return { abas, avisos, cabecalho };
}

/**
 * Junta a prévia com os equipamentos da obra.
 * Linhas iguais ao que já está na obra não são regravadas (não perdem a aprovação).
 * Itens alterados voltam para conferência e perdem as marcações Conferido/Aprovado.
 * @returns {{ novos, atualizados: object[], mudancas: Object<string, Array<{campo, rotulo, antes, depois}>>,
 *            ausentes: object[], semAlteracao: number, ignorados: number,
 *            travados: Array<{tag, lote, mudancas}> }}
 */
export function prepararImportacao(leitura, existentes, { atualizarExistentes = true } = {}) {
  const porTag = new Map(existentes.map((e) => [normalizar(e.tag), e]));
  const novos = [];
  const atualizados = [];
  const travados = [];
  const retiradosDoLote = []; // enviados p/ Compras: não são alterados sem liberação do gerente
  const mudancas = {};
  const vistas = new Set();
  let ignorados = 0;
  let semAlteracao = 0;
  const igual = (a, b) => (typeof a === 'number' || typeof b === 'number' ? Number(a) === Number(b) && a !== undefined && b !== undefined && a !== '' && b !== '' : (a ?? '') === (b ?? ''));
  for (const a of leitura.abas) {
    for (const ln of a.linhas) {
      if (ln.tag) vistas.add(normalizar(ln.tag));
      if (ln.erros.length) {
        ignorados++;
        continue;
      }
      const atual = porTag.get(normalizar(ln.tag));
      if (atual) {
        if (!atualizarExistentes) {
          ignorados++;
          continue;
        }
        const lista = [];
        for (const k of Object.keys(ln.dados)) {
          if (['flowRateCfm', 'staticPressurePa', 'motorPowerKw', 'typeName'].includes(k)) continue;
          const antes = k === 'quantidade' ? atual[k] ?? 1 : atual[k];
          if (igual(ln.dados[k], antes)) continue;
          const campo = a.tipo.campos.find((c) => c.id === k) || { id: k, rotulo: k, tipo: 'texto' };
          lista.push({ campo: k, rotulo: campo.rotulo, antes: formatarValor(campo, antes), depois: formatarValor(campo, ln.dados[k]) });
        }
        if (!lista.length) {
          semAlteracao++;
          continue;
        }
        if (estaTravado(atual)) {
          travados.push({ tag: atual.tag, lote: atual.lote?.numero || null, mudancas: lista });
          continue;
        }
        mudancas[atual.id] = lista;
        const novo = { ...atual, ...ln.dados, id: atual.id, status: 'pending_review', conferido: null, aprovado: null };
        if (atual.lote) {
          // liberado pelo gerente: sai do lote e volta para conferência
          atualizados.push(aplicarEdicaoEnviado(atual, novo, true).eq);
          retiradosDoLote.push({ tag: atual.tag, lote: atual.lote.numero });
        } else atualizados.push(novo);
      } else {
        novos.push({ ...ln.dados, status: 'pending_review' });
      }
    }
  }
  // Itens da obra, dos tipos presentes na planilha, que não aparecem nela
  const tiposNaPlanilha = new Set(leitura.abas.map((a) => a.tipo.id));
  const ausentes = existentes.filter((e) => tiposNaPlanilha.has(e.typeId) && !vistas.has(normalizar(e.tag)));
  return { novos, atualizados, mudancas, ausentes, semAlteracao, ignorados, travados, retiradosDoLote };
}

/** Compara a revisão da planilha com a da obra. */
export function compararRevisao(revPlanilha, revObra) {
  const p = numeroRevisao(revPlanilha);
  const o = numeroRevisao(revObra);
  if (p === null) return { situacao: 'sem', mensagem: 'A planilha não informa a revisão. Preencha "Revisão do levantamento" na aba Instruções.' };
  if (o === null || p > o) return { situacao: 'nova', mensagem: `Nova revisão ${revPlanilha} (a obra está em ${revObra || 'sem revisão'}). A obra passará para ${revPlanilha}.` };
  if (p === o) return { situacao: 'igual', mensagem: `A planilha está na mesma revisão da obra (${revObra}).` };
  return { situacao: 'anterior', mensagem: `A planilha é de uma revisão ANTERIOR (${revPlanilha}) à da obra (${revObra}). Confira se é o arquivo certo.` };
}
