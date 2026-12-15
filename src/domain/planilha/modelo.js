// Gera a PLANILHA PADRÃO DE LEVANTAMENTO (.xlsx) a partir do registro de tipos.
// Uma aba por tipo de equipamento, com faixa de título, grupos coloridos,
// listas suspensas, obrigatórios em laranja e a explicação de cada campo
// como comentário no cabeçalho. Funciona no navegador e no Node (testes).
import { TIPOS, FAMILIAS, opcoesDoCampo } from '../tipos/registro';
import { camposPlanilha } from '../tipos/campos';
import {
  VERSAO_PLANILHA, ABA_MAPA, ABA_LISTAS, ABA_INSTRUCOES,
  LINHA_TITULO, LINHA_AJUDA, LINHA_GRUPOS, LINHA_ROTULOS, LINHA_CHAVES, PRIMEIRA_LINHA_DADOS, ULTIMA_LINHA_VALIDACAO,
  nomeAba, rotuloColuna, CAMPOS_CABECALHO
} from './comum';

// Cores por família: [forte, clara, clara alternativa]
const CORES_FAMILIA = {
  ventilacao: ['FF0369A1', 'FFE0F2FE', 'FFBAE6FD'],
  agua: ['FF1D4ED8', 'FFDBEAFE', 'FFBFDBFE'],
  ar: ['FF0F766E', 'FFCCFBF1', 'FF99F6E4'],
  limpa: ['FF6D28D9', 'FFEDE9FE', 'FFDDD6FE'],
  controle: ['FF475569', 'FFF1F5F9', 'FFE2E8F0']
};
const COR_ESCURA = 'FF0F172A';
const COR_OBRIGATORIO = 'FFEA580C';
const COR_LINHA_PAR = 'FFF8FAFC';
const LINHAS_FORMATADAS = 60;
const BORDA = { style: 'thin', color: { argb: 'FFCBD5E1' } };
const BORDAS = { top: BORDA, left: BORDA, bottom: BORDA, right: BORDA };

function letraColuna(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const solido = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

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

function montarInstrucoes(wb, tipos, obra) {
  const ins = wb.addWorksheet(ABA_INSTRUCOES, { properties: { tabColor: { argb: COR_ESCURA } }, views: [{ showGridLines: false }] });
  ins.pageSetup = { fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: 'landscape' };
  ins.getColumn(1).width = 3;
  ins.getColumn(2).width = 30;
  ins.getColumn(3).width = 100;
  let r = 1;

  const faixa = (texto, { cor = COR_ESCURA, tamanho = 12, altura = 22, corTexto = 'FFFFFFFF' } = {}) => {
    ins.mergeCells(r, 2, r, 3);
    const c = ins.getCell(r, 2);
    c.value = texto;
    c.fill = solido(cor);
    c.font = { bold: true, size: tamanho, color: { argb: corTexto } };
    c.alignment = { vertical: 'middle', indent: 1 };
    ins.getRow(r).height = altura;
    r++;
  };
  const par = (a, b, { corA, corTextoA = 'FF0F172A' } = {}) => {
    const ca = ins.getCell(r, 2);
    const cb = ins.getCell(r, 3);
    ca.value = a;
    cb.value = b;
    ca.font = { bold: true, color: { argb: corTextoA } };
    if (corA) ca.fill = solido(corA);
    ca.alignment = { vertical: 'middle', indent: 1, wrapText: true };
    cb.alignment = { vertical: 'middle', wrapText: true };
    ca.border = BORDAS;
    cb.border = BORDAS;
    ins.getRow(r).height = Math.max(20, Math.ceil(String(b).length / 105) * 16);
    r++;
  };
  const texto = (t) => {
    ins.mergeCells(r, 2, r, 3);
    const c = ins.getCell(r, 2);
    c.value = t;
    c.alignment = { wrapText: true, vertical: 'middle', indent: 1 };
    ins.getRow(r).height = Math.max(20, Math.ceil(t.length / 130) * 16);
    r++;
  };

  faixa('CLIMAPRESS · Planilha Padrão de Levantamento de Equipamentos HVAC', { tamanho: 16, altura: 34 });
  faixa(`Modelo v${VERSAO_PLANILHA} · gerada em ${new Date().toLocaleDateString('pt-BR')}${obra ? ` · Obra: ${[obra.codigo, obra.projectName, obra.clientName].filter(Boolean).join(' · ')}` : ''}`,
    { cor: 'FFE2E8F0', corTexto: 'FF334155', tamanho: 10, altura: 20 });
  r++;

  faixa('DADOS DO LEVANTAMENTO  (preencha os campos amarelos)', { cor: 'FFCA8A04' });
  const valoresCab = {
    revisao: obra?.revision || 'R00',
    data: new Date().toLocaleDateString('pt-BR'),
    projetista: '',
    descricao: ''
  };
  CAMPOS_CABECALHO.forEach((c) => {
    const ca = ins.getCell(r, 2);
    const cb = ins.getCell(r, 3);
    ca.value = c.rotulo;
    ca.font = { bold: true };
    ca.alignment = { vertical: 'middle', indent: 1 };
    ca.border = BORDAS;
    cb.value = valoresCab[c.id] || null;
    cb.fill = solido('FFFEF9C3');
    cb.border = BORDAS;
    cb.font = { bold: c.id === 'revisao', size: c.id === 'revisao' ? 12 : 11 };
    cb.alignment = { vertical: 'middle', wrapText: true };
    if (c.id === 'revisao') {
      cb.note = 'Ao enviar uma nova versão do levantamento, aumente a revisão (R00 -> R01 -> R02). O app compara com a revisão atual da obra e mostra o que mudou.';
    }
    ins.getRow(r).height = c.id === 'descricao' ? 40 : 22;
    r++;
  });
  texto('Ao mandar uma nova versão desta planilha, aumente a revisão (R00 → R01 → R02...) e descreva o que mudou. O app compara item a item e mostra as diferenças antes de gravar.');
  r++;

  faixa('COMO PREENCHER', { cor: 'FF0284C7' });
  [
    '1. Cada aba é um tipo de equipamento. Preencha uma linha por equipamento (uma TAG por linha), nas linhas brancas e cinza abaixo do cabeçalho.',
    '2. Passe o mouse sobre o cabeçalho de cada coluna para ver o comentário “Por que importa?”.',
    '3. Colunas de lista só aceitam os valores da lista suspensa. Em números, digite só o número (a unidade está no cabeçalho). Vírgula ou ponto decimal são aceitos.',
    '4. Não renomeie as abas, não apague linhas do cabeçalho e não mude a ordem das colunas: o app usa isso para ler a planilha.',
    '5. No app, abra a obra e use “Importar planilha”. O app mostra uma prévia com os erros por linha antes de gravar. TAG que já existe na obra é atualizada; linha sem alteração fica como está.',
    '6. Tudo que é importado ou alterado entra como “Em conferência”. A aprovação é feita no app, com o registro de quem aprovou e quando.'
  ].forEach(texto);
  r++;

  faixa('LEGENDA', { cor: 'FF0284C7' });
  par('Laranja', 'Campo obrigatório. Sem ele a linha não é importada.', { corA: COR_OBRIGATORIO, corTextoA: 'FFFFFFFF' });
  par('Escuro', 'Campo opcional, mas quanto mais completo, melhor a conferência automática.', { corA: COR_ESCURA, corTextoA: 'FFFFFFFF' });
  par('Faixa colorida', 'Grupo de campos (ex.: Identificação, Elétrica). A cor da aba indica a família do equipamento.', { corA: CORES_FAMILIA.ar[1] });
  r++;

  faixa('ABAS DESTA PLANILHA', { cor: 'FF0284C7' });
  FAMILIAS.forEach((f) => {
    const ts = tipos.filter((t) => t.familia === f.id);
    if (ts.length) par(f.nome, ts.map(nomeAba).join('   ·   '), { corA: CORES_FAMILIA[f.id][1] });
  });
}

/**
 * @param {object} ExcelJS  módulo exceljs
 * @param {object} opcoes   { tipos, obra, equipamentos }  (equipamentos: preenche as abas com os itens da obra)
 */
export function montarPlanilhaPadrao(ExcelJS, { tipos = TIPOS, obra = null, equipamentos = [] } = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Climapress - Seleção de Equipamentos';
  wb.created = new Date();

  montarInstrucoes(wb, tipos, obra);

  // ---------- Listas (oculta) ----------
  const listas = wb.addWorksheet(ABA_LISTAS, { state: 'veryHidden' });
  const refsListas = new Map();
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
    const [forte, clara, clara2] = CORES_FAMILIA[tipo.familia] || CORES_FAMILIA.controle;
    mapa.getRow(linhaMapa++).values = [nome, tipo.id, VERSAO_PLANILHA];
    const ws = wb.addWorksheet(nome, { properties: { tabColor: { argb: forte } }, views: [{ showGridLines: false, zoomScale: 90 }] });
    const nCol = camposPlanilha(tipo).length;
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: Math.ceil(nCol / 14), fitToHeight: 0 };

    // Linha 1: título
    ws.mergeCells(LINHA_TITULO, 1, LINHA_TITULO, nCol);
    const tit = ws.getCell(LINHA_TITULO, 1);
    tit.value = `${tipo.prefixo}  ·  ${tipo.nome.toUpperCase()}${obra?.projectName ? `   —   ${obra.projectName}` : ''}`;
    tit.font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
    tit.fill = solido(forte);
    tit.alignment = { vertical: 'middle', indent: 1 };
    ws.getRow(LINHA_TITULO).height = 32;

    // Linha 2: ajuda
    ws.mergeCells(LINHA_AJUDA, 1, LINHA_AJUDA, nCol);
    const aj = ws.getCell(LINHA_AJUDA, 1);
    aj.value = 'Uma linha por equipamento.  Laranja = obrigatório.  Passe o mouse no cabeçalho para ver “Por que importa?”.  Números sem unidade.';
    aj.font = { italic: true, size: 10, color: { argb: 'FF334155' } };
    aj.fill = solido('FFF1F5F9');
    aj.alignment = { vertical: 'middle', indent: 1 };
    ws.getRow(LINHA_AJUDA).height = 20;

    // Linha 3: grupos (faixas mescladas)
    let ini = 1;
    let corAlt = 0;
    for (let col = 1; col <= nCol; col++) {
      const g = camposPlanilha(tipo)[col - 1].grupo;
      const prox = camposPlanilha(tipo)[col]?.grupo;
      if (prox !== g) {
        if (col > ini) ws.mergeCells(LINHA_GRUPOS, ini, LINHA_GRUPOS, col);
        const c = ws.getCell(LINHA_GRUPOS, ini);
        c.value = (g || '').toUpperCase();
        c.font = { bold: true, size: 10, color: { argb: forte } };
        c.fill = solido(corAlt % 2 ? clara2 : clara);
        c.alignment = { horizontal: 'center', vertical: 'middle' };
        c.border = BORDAS;
        ini = col + 1;
        corAlt++;
      }
    }
    ws.getRow(LINHA_GRUPOS).height = 22;

    // Linha 4: rótulos  |  Linha 5 (oculta): ids
    camposPlanilha(tipo).forEach((c, i) => {
      const col = i + 1;
      const cab = ws.getCell(LINHA_ROTULOS, col);
      cab.value = rotuloColuna(c);
      cab.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cab.fill = solido(c.obrigatorio ? COR_OBRIGATORIO : COR_ESCURA);
      cab.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      cab.border = { top: BORDA, bottom: BORDA, left: { style: 'thin', color: { argb: 'FF475569' } }, right: { style: 'thin', color: { argb: 'FF475569' } } };
      const nota = [`${c.rotulo}${c.obrigatorio ? ' (obrigatório)' : ''}`];
      if (c.porQue) nota.push(`Por que importa: ${c.porQue}`);
      if (c.tipo === 'lista') nota.push('Escolha um valor da lista.');
      if (c.tipo === 'simnao') nota.push('Responda Sim ou Não.');
      if (c.tipo === 'numero') nota.push(`Número${c.unidade ? ` em ${c.unidade}` : ''}, sem unidade.`);
      cab.note = nota.join('\n\n');

      ws.getCell(LINHA_CHAVES, col).value = c.id;
      ws.getColumn(col).width = Math.min(Math.max(rotuloColuna(c).length * 0.75, c.largo ? 42 : 13), 34);

      // linhas de dados zebradas, com borda
      for (let lr = PRIMEIRA_LINHA_DADOS; lr < PRIMEIRA_LINHA_DADOS + LINHAS_FORMATADAS; lr++) {
        const cel = ws.getCell(lr, col);
        cel.border = BORDAS;
        if ((lr - PRIMEIRA_LINHA_DADOS) % 2) cel.fill = solido(COR_LINHA_PAR);
        if (c.tipo === 'numero') cel.alignment = { horizontal: 'right' };
        else if (c.tipo !== 'texto') cel.alignment = { horizontal: 'center' };
        if (c.id === 'tag') cel.font = { bold: true };
      }

      const intervalo = `${letraColuna(col)}${PRIMEIRA_LINHA_DADOS}:${letraColuna(col)}${ULTIMA_LINHA_VALIDACAO}`;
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
    ws.getRow(LINHA_ROTULOS).height = 46;
    ws.getRow(LINHA_CHAVES).hidden = true;

    // Equipamentos já cadastrados (opcional)
    equipamentos.filter((e) => e.typeId === tipo.id).forEach((eq, i) => {
      camposPlanilha(tipo).forEach((c, ci) => {
        const v = valorParaCelula(c, eq[c.id]);
        if (v !== null) ws.getCell(PRIMEIRA_LINHA_DADOS + i, ci + 1).value = v;
      });
    });
  }

  return wb;
}

// Navegador: gera e baixa o arquivo
export async function baixarPlanilhaPadrao({ obra = null, tipos = TIPOS, equipamentos = [] } = {}) {
  const mod = await import('exceljs');
  const ExcelJS = mod.default || mod;
  const wb = montarPlanilhaPadrao(ExcelJS, { obra, tipos, equipamentos });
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
