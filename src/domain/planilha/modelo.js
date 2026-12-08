// Gera a PLANILHA PADRÃO DE LEVANTAMENTO (.xlsx) a partir do registro de tipos.
// Uma aba por tipo de equipamento, com listas suspensas, campos obrigatórios
// destacados e a explicação de cada campo como comentário no cabeçalho.
// Funciona no navegador (import dinâmico do exceljs) e no Node (testes).
import { TIPOS, FAMILIAS, opcoesDoCampo } from '../tipos/registro';
import {
  VERSAO_PLANILHA, ABA_MAPA, ABA_LISTAS, ABA_INSTRUCOES,
  LINHA_ROTULOS, LINHA_CHAVES, PRIMEIRA_LINHA_DADOS, ULTIMA_LINHA_VALIDACAO,
  nomeAba, rotuloColuna
} from './comum';

const COR_CABECALHO = 'FF0F172A';
const COR_OBRIGATORIO = 'FFB45309';
const COR_GRUPO = ['FFE0F2FE', 'FFF1F5F9'];

function letraColuna(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function valorParaCelula(campo, v) {
  if (v === undefined || v === null || v === '') return null;
  if (campo.tipo === 'simnao') return v === true ? 'Sim' : v === false ? 'Não' : null;
  if (campo.tipo === 'lista') {
    const o = opcoesDoCampo(campo).find((x) => x.valor === v || x.rotulo === v);
    return o ? o.rotulo : String(v);
  }
  if (campo.tipo === 'numero') {
    const n = Number(v);
    return isNaN(n) ? null : n;
  }
  return String(v);
}

/**
 * @param {object} ExcelJS  módulo exceljs
 * @param {object} opcoes   { tipos, obra, equipamentos }  (equipamentos: preenche as abas com os itens da obra)
 * @returns workbook do exceljs
 */
export function montarPlanilhaPadrao(ExcelJS, { tipos = TIPOS, obra = null, equipamentos = [] } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Climapress - Seleção de Equipamentos';
  wb.created = new Date();

  // ---------- Instruções ----------
  const ins = wb.addWorksheet(ABA_INSTRUCOES, { properties: { tabColor: { argb: 'FF0284C7' } } });
  ins.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: 'landscape' };
  ins.getColumn(1).width = 4;
  ins.getColumn(2).width = 34;
  ins.getColumn(3).width = 90;
  let r = 1;
  const linha = (a, b, estilo = {}) => {
    const row = ins.getRow(r++);
    row.getCell(2).value = a;
    row.getCell(3).value = b;
    row.getCell(3).alignment = { wrapText: true, vertical: 'top' };
    row.getCell(2).alignment = { vertical: 'top' };
    if (estilo.titulo) row.getCell(2).font = { bold: true, size: 16, color: { argb: COR_CABECALHO } };
    if (estilo.negrito) row.getCell(2).font = { bold: true };
    return row;
  };
  linha('Planilha Padrão de Levantamento de Equipamentos HVAC', '', { titulo: true });
  linha('Versão do modelo', `v${VERSAO_PLANILHA} · gerada em ${new Date().toLocaleDateString('pt-BR')}`);
  if (obra) linha('Obra', [obra.codigo, obra.projectName, obra.clientName].filter(Boolean).join(' · '));
  r++;
  linha('Como preencher', '', { negrito: true });
  [
    '1. Cada aba é um tipo de equipamento. Preencha uma linha por equipamento (uma TAG por linha), a partir da linha 3.',
    '2. Colunas com * e cabeçalho laranja são obrigatórias. Sem elas a linha não é importada.',
    '3. Passe o mouse sobre o cabeçalho para ver o comentário “Por que importa?” de cada campo.',
    '4. Campos com lista suspensa só aceitam os valores da lista. Números: use apenas o número, sem unidade (a unidade está no cabeçalho). Vírgula ou ponto decimal são aceitos.',
    '5. Não renomeie as abas, não apague a linha 2 (oculta) e não altere a ordem das colunas: o app usa isso para ler a planilha.',
    '6. Abas sem nenhuma linha preenchida são ignoradas. Pode apagar as abas que não usar.',
    '7. No app, abra a obra e use “Importar planilha”. O app mostra uma prévia com os erros por linha antes de gravar. Se a TAG já existir na obra, o equipamento é atualizado.',
    '8. Tudo que é importado entra como “Em conferência”. A aprovação continua sendo feita no app, com o registro de quem aprovou e quando.'
  ].forEach((t) => linha('', t));
  r++;
  linha('Abas desta planilha', '', { negrito: true });
  FAMILIAS.forEach((f) => {
    const ts = tipos.filter((t) => t.familia === f.id);
    if (ts.length) linha(f.nome, ts.map(nomeAba).join('  |  '));
  });

  // ---------- Listas (oculta) ----------
  const listas = wb.addWorksheet(ABA_LISTAS, { state: 'veryHidden' });
  const refsListas = new Map(); // chave -> referência
  let colLista = 1;
  const refLista = (campo) => {
    const ops = opcoesDoCampo(campo).map((o) => o.rotulo);
    const chave = ops.join('\u0001');
    if (refsListas.has(chave)) return refsListas.get(chave);
    ops.forEach((o, i) => {
      listas.getCell(i + 1, colLista).value = o;
    });
    const L = letraColuna(colLista);
    const ref = `'${ABA_LISTAS}'!$${L}$1:$${L}$${Math.max(ops.length, 1)}`;
    refsListas.set(chave, ref);
    colLista++;
    return ref;
  };

  // ---------- Mapa aba -> tipo (oculta) ----------
  const mapa = wb.addWorksheet(ABA_MAPA, { state: 'veryHidden' });
  mapa.getRow(1).values = ['aba', 'tipoId', 'versao'];
  let linhaMapa = 2;

  // ---------- Uma aba por tipo ----------
  for (const tipo of tipos) {
    const nome = nomeAba(tipo);
    mapa.getRow(linhaMapa++).values = [nome, tipo.id, VERSAO_PLANILHA];
    const ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', xSplit: 1, ySplit: LINHA_ROTULOS }] });

    const grupos = [];
    tipo.campos.forEach((c, i) => {
      const col = i + 1;
      if (!grupos.includes(c.grupo)) grupos.push(c.grupo);
      const corGrupo = COR_GRUPO[grupos.indexOf(c.grupo) % 2];
      const cab = ws.getCell(LINHA_ROTULOS, col);
      cab.value = rotuloColuna(c);
      cab.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cab.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.obrigatorio ? COR_OBRIGATORIO : COR_CABECALHO } };
      cab.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      cab.border = { right: { style: 'thin', color: { argb: 'FF94A3B8' } } };
      const nota = [`Grupo: ${c.grupo || '-'}`];
      if (c.porQue) nota.push(`Por que importa: ${c.porQue}`);
      if (c.tipo === 'lista') nota.push('Escolha um valor da lista.');
      if (c.tipo === 'simnao') nota.push('Responda Sim ou Não.');
      if (c.tipo === 'numero') nota.push(`Número${c.unidade ? ` em ${c.unidade}` : ''}, sem unidade.`);
      cab.note = nota.join('\n\n');

      ws.getCell(LINHA_CHAVES, col).value = c.id;
      ws.getColumn(col).width = Math.min(Math.max(rotuloColuna(c).length * 0.9, c.largo ? 40 : 14), 40);

      const intervalo = `${letraColuna(col)}${PRIMEIRA_LINHA_DADOS}:${letraColuna(col)}${ULTIMA_LINHA_VALIDACAO}`;
      // fundo leve por grupo para facilitar a leitura
      for (let lr = PRIMEIRA_LINHA_DADOS; lr <= PRIMEIRA_LINHA_DADOS + 30; lr++) {
        ws.getCell(lr, col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: corGrupo } };
      }
      if (c.tipo === 'lista') {
        ws.dataValidations.add(intervalo, {
          type: 'list', allowBlank: true, formulae: [refLista(c)],
          showErrorMessage: true, errorTitle: 'Valor fora da lista', error: 'Escolha um valor da lista suspensa.'
        });
      } else if (c.tipo === 'simnao') {
        ws.dataValidations.add(intervalo, {
          type: 'list', allowBlank: true, formulae: ['"Sim,Não"'],
          showErrorMessage: true, errorTitle: 'Sim ou Não', error: 'Responda Sim ou Não.'
        });
      } else if (c.tipo === 'numero') {
        ws.dataValidations.add(intervalo, {
          type: 'decimal', operator: 'between', allowBlank: true, formulae: [-1000000000, 1000000000],
          showErrorMessage: true, errorTitle: 'Somente número', error: `Digite apenas o número${c.unidade ? ` (em ${c.unidade})` : ''}.`
        });
      }
    });
    ws.getRow(LINHA_ROTULOS).height = 48;
    ws.getRow(LINHA_CHAVES).hidden = true;

    // Equipamentos já cadastrados (opcional)
    const doTipo = equipamentos.filter((e) => e.typeId === tipo.id);
    doTipo.forEach((eq, i) => {
      tipo.campos.forEach((c, ci) => {
        const v = valorParaCelula(c, eq[c.id]);
        if (v !== null) ws.getCell(PRIMEIRA_LINHA_DADOS + i, ci + 1).value = v;
      });
    });
  }

  return wb;
}

// Navegador: gera e baixa o arquivo
export async function baixarPlanilhaPadrao({ obra = null, equipamentos = [] } = {}) {
  const mod = await import('exceljs');
  const ExcelJS = mod.default || mod;
  const wb = montarPlanilhaPadrao(ExcelJS, { obra, equipamentos });
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const sufixo = obra ? `_${String(obra.codigo || obra.projectName || 'Obra').replace(/[^\w-]+/g, '_')}` : '';
  a.download = `Planilha_Padrao_Levantamento${sufixo}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
