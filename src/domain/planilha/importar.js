// Lê a planilha padrão preenchida e transforma cada linha em um equipamento.
// Não grava nada: devolve a prévia (válidos, erros por linha) para o usuário confirmar.
import * as XLSX from 'xlsx';
import { TIPOS, tipoPorId, opcoesDoCampo } from '../tipos/registro';
import { m3hToCfm, mmcaToPa, cvToKw } from '../../utils/calculations';
import { ABA_MAPA, ABA_LISTAS, ABA_INSTRUCOES, normalizar, nomeAba } from './comum';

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
  return { abas, avisos };
}

/**
 * Junta a prévia com os equipamentos da obra.
 * Linhas iguais ao que já está na obra não são regravadas (não perdem a aprovação).
 * @returns {{ novos: object[], atualizados: object[], semAlteracao: number, ignorados: number }}
 */
export function prepararImportacao(leitura, existentes, { atualizarExistentes = true } = {}) {
  const porTag = new Map(existentes.map((e) => [normalizar(e.tag), e]));
  const novos = [];
  const atualizados = [];
  let ignorados = 0;
  let semAlteracao = 0;
  const igual = (a, b) => (typeof a === 'number' || typeof b === 'number' ? Number(a) === Number(b) && a !== undefined && b !== undefined && a !== '' && b !== '' : (a ?? '') === (b ?? ''));
  for (const a of leitura.abas) {
    for (const ln of a.linhas) {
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
        const mudou = Object.keys(ln.dados).some((k) => !['flowRateCfm', 'staticPressurePa', 'motorPowerKw', 'typeName'].includes(k) && !igual(ln.dados[k], k === 'quantidade' ? atual[k] ?? 1 : atual[k]));
        if (!mudou) {
          semAlteracao++;
          continue;
        }
        atualizados.push({ ...atual, ...ln.dados, id: atual.id, status: 'pending_review' });
      } else {
        novos.push({ ...ln.dados, status: 'pending_review' });
      }
    }
  }
  return { novos, atualizados, semAlteracao, ignorados };
}
