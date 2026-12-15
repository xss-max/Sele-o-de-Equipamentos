import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { montarPlanilhaPadrao } from './modelo';
import { lerPlanilhaPadrao, prepararImportacao, lerNumero, converterValor, compararRevisao } from './importar';
import { TIPOS, tipoPorId } from '../tipos/registro';
import { nomeAba, PRIMEIRA_LINHA_DADOS } from './comum';

async function gerar(opcoes, preencher) {
  const wb = montarPlanilhaPadrao(ExcelJS, opcoes);
  if (preencher) preencher(wb);
  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

function colunaDe(tipo, id) {
  return tipo.campos.findIndex((c) => c.id === id) + 1;
}

describe('planilha padrão', () => {
  it('cria uma aba por tipo, com nome válido no Excel', async () => {
    const wb = montarPlanilhaPadrao(ExcelJS);
    for (const t of TIPOS) {
      const n = nomeAba(t);
      expect(n.length).toBeLessThanOrEqual(31);
      expect(wb.getWorksheet(n)).toBeTruthy();
    }
    expect(new Set(TIPOS.map(nomeAba)).size).toBe(TIPOS.length);
  });

  it('gera só as abas escolhidas e sem cabeçalho congelado', async () => {
    const escolhidos = [tipoPorId('desumidificador'), tipoPorId('bomba')];
    const wb = montarPlanilhaPadrao(ExcelJS, { tipos: escolhidos });
    const visiveis = wb.worksheets.filter((w) => w.state === 'visible').map((w) => w.name);
    expect(visiveis).toEqual(['Instruções', 'DHU - Desumidificador', 'BAG - Bomba hidráulica']);
    for (const w of wb.worksheets) expect((w.views || []).some((v) => v.state === 'frozen')).toBe(false);
  });

  it('planilha vazia não gera linhas', async () => {
    const leitura = lerPlanilhaPadrao(await gerar());
    expect(leitura.abas).toHaveLength(0);
  });

  it('ida e volta: preenche, lê e prepara a importação', async () => {
    const bomba = tipoPorId('bomba');
    const dados = await gerar({}, (wb) => {
      const ws = wb.getWorksheet(nomeAba(bomba));
      const L = PRIMEIRA_LINHA_DADOS;
      ws.getCell(L, colunaDe(bomba, 'tag')).value = 'BAG-01';
      ws.getCell(L, colunaDe(bomba, 'vazaoM3h')).value = '45,5';
      ws.getCell(L, colunaDe(bomba, 'alturaManometricaMca')).value = 28;
      ws.getCell(L, colunaDe(bomba, 'motorIR3')).value = 'Sim';
      ws.getCell(L, colunaDe(bomba, 'tipoSelo')).value = 'Selo mecânico';
      // linha com erros
      ws.getCell(L + 1, colunaDe(bomba, 'tag')).value = 'BAG-02';
      ws.getCell(L + 1, colunaDe(bomba, 'vazaoM3h')).value = 'abc';
      ws.getCell(L + 1, colunaDe(bomba, 'tipoSelo')).value = 'Gaxetinha';
      // ventilador
      const vent = TIPOS.find((t) => t.familia === 'ventilacao');
      const wv = wb.getWorksheet(nomeAba(vent));
      wv.getCell(L, colunaDe(vent, 'tag')).value = 'VEX-01';
      wv.getCell(L, colunaDe(vent, 'application')).value = vent.campos.find((c) => c.id === 'application').opcoes[0];
      wv.getCell(L, colunaDe(vent, 'flowRateM3h')).value = 3000;
      wv.getCell(L, colunaDe(vent, 'staticPressureMmca')).value = 30;
    });

    const leitura = lerPlanilhaPadrao(dados);
    const abaBomba = leitura.abas.find((a) => a.tipo.id === 'bomba');
    expect(abaBomba.linhas).toHaveLength(2);
    const [ok, ruim] = abaBomba.linhas;
    expect(ok.erros).toEqual([]);
    expect(ok.dados).toMatchObject({ tag: 'BAG-01', vazaoM3h: 45.5, alturaManometricaMca: 28, motorIR3: true, tipoSelo: 'Selo mecânico', quantidade: 1, typeId: 'bomba' });
    expect(ruim.erros.join(' ')).toMatch(/não é um número/);
    expect(ruim.erros.join(' ')).toMatch(/não está na lista/);
    expect(ruim.erros.join(' ')).toMatch(/Altura manométrica: obrigatório/);

    const vent = leitura.abas.find((a) => a.tipo.familia === 'ventilacao').linhas[0];
    expect(vent.dados.flowRateCfm).toBeGreaterThan(1700);
    expect(vent.dados.staticPressurePa).toBeGreaterThan(290);

    const existente = { id: 'x1', tag: 'bag-01', typeId: 'bomba', status: 'approved', justificativas: { a: 1 } };
    const prep = prepararImportacao(leitura, [existente]);
    expect(prep.novos.map((e) => e.tag)).toEqual(['VEX-01']);
    expect(prep.atualizados).toHaveLength(1);
    expect(prep.atualizados[0]).toMatchObject({ id: 'x1', status: 'pending_review', vazaoM3h: 45.5 });
    expect(prep.ignorados).toBe(1);

    const semAtualizar = prepararImportacao(leitura, [existente], { atualizarExistentes: false });
    expect(semAtualizar.atualizados).toHaveLength(0);
    expect(semAtualizar.ignorados).toBe(2);
  });

  it('linha igual ao cadastro não é regravada (mantém aprovação)', async () => {
    const eq = { id: 'a', typeId: 'chiller', tag: 'CH-01', quantidade: 1, condensacao: 'Ar', capacidadeTR: 300, status: 'approved' };
    const leitura = lerPlanilhaPadrao(await gerar({ equipamentos: [eq] }));
    const prep = prepararImportacao(leitura, [eq]);
    expect(prep).toMatchObject({ novos: [], atualizados: [], semAlteracao: 1, ignorados: 0 });
    const prep2 = prepararImportacao(leitura, [{ ...eq, capacidadeTR: 250 }]);
    expect(prep2.atualizados).toHaveLength(1);
  });

  it('exporta equipamentos da obra e lê de volta igual', async () => {
    const eq = { id: 'a', typeId: 'damper', tag: 'DP-01', quantidade: 2 };
    const dp = tipoPorId('damper');
    const lista = dp.campos.find((c) => c.tipo === 'lista' && !c.soApp);
    const sn = dp.campos.find((c) => c.tipo === 'simnao' && !c.soApp);
    if (lista) eq[lista.id] = (typeof lista.opcoes[0] === 'string' ? lista.opcoes[0] : lista.opcoes[0].valor);
    if (sn) eq[sn.id] = false;
    const leitura = lerPlanilhaPadrao(await gerar({ equipamentos: [eq] }));
    const ln = leitura.abas[0].linhas[0];
    expect(ln.erros).toEqual([]);
    const { id, ...esperado } = eq;
    expect(ln.dados).toMatchObject(esperado);
    // campo "só no app" (Função do damper) não vai na planilha nem é apagado ao reimportar
    expect(ln.dados.funcao).toBeUndefined();
  });

  it('revisão: lê o cabeçalho, mostra o que mudou e o que sumiu', async () => {
    const ch = tipoPorId('chiller');
    const obra = { revision: 'R00' };
    const existentes = [
      { id: 'a', typeId: 'chiller', tag: 'CH-01', condensacao: 'Ar', capacidadeTR: 300, status: 'approved', conferido: { por: 'x' }, aprovado: { por: 'y' } },
      { id: 'b', typeId: 'chiller', tag: 'CH-02', condensacao: 'Ar', capacidadeTR: 200 }
    ];
    const dados = await gerar({ obra, tipos: [ch] }, (wb) => {
      const ins = wb.getWorksheet('Instruções');
      ins.eachRow((row) => {
        if (row.getCell(2).value === 'Revisão do levantamento') row.getCell(3).value = 'R01';
        if (row.getCell(2).value === 'O que mudou nesta revisão') row.getCell(3).value = 'Capacidade do CH-01';
      });
      const ws = wb.getWorksheet(nomeAba(ch));
      ws.getCell(PRIMEIRA_LINHA_DADOS, colunaDe(ch, 'tag')).value = 'CH-01';
      ws.getCell(PRIMEIRA_LINHA_DADOS, colunaDe(ch, 'condensacao')).value = 'Ar';
      ws.getCell(PRIMEIRA_LINHA_DADOS, colunaDe(ch, 'capacidadeTR')).value = 350;
    });
    const leitura = lerPlanilhaPadrao(dados);
    expect(leitura.cabecalho).toMatchObject({ revisao: 'R01', descricao: 'Capacidade do CH-01' });
    expect(compararRevisao(leitura.cabecalho.revisao, obra.revision).situacao).toBe('nova');
    const prep = prepararImportacao(leitura, existentes);
    expect(prep.atualizados[0]).toMatchObject({ id: 'a', status: 'pending_review', conferido: null, aprovado: null, capacidadeTR: 350 });
    expect(prep.mudancas.a).toEqual([{ campo: 'capacidadeTR', rotulo: 'Capacidade', antes: '300 TR', depois: '350 TR' }]);
    expect(prep.ausentes.map((e) => e.tag)).toEqual(['CH-02']);
  });

  it('compara revisões', () => {
    expect(compararRevisao('R01', 'R01').situacao).toBe('igual');
    expect(compararRevisao('R00', 'R02').situacao).toBe('anterior');
    expect(compararRevisao('', 'R00').situacao).toBe('sem');
    expect(compararRevisao('Rev 3', 'R02').situacao).toBe('nova');
  });

  it('TAG repetida é erro', async () => {
    const ch = tipoPorId('chiller');
    const dados = await gerar({}, (wb) => {
      const ws = wb.getWorksheet(nomeAba(ch));
      for (const d of [0, 1]) {
        ws.getCell(PRIMEIRA_LINHA_DADOS + d, colunaDe(ch, 'tag')).value = 'CH-01';
        ws.getCell(PRIMEIRA_LINHA_DADOS + d, colunaDe(ch, 'condensacao')).value = 'Ar';
        ws.getCell(PRIMEIRA_LINHA_DADOS + d, colunaDe(ch, 'capacidadeTR')).value = 300;
      }
    });
    const linhas = lerPlanilhaPadrao(dados).abas[0].linhas;
    expect(linhas[0].erros).toEqual([]);
    expect(linhas[1].erros[0]).toMatch(/TAG repetida/);
  });

  it('converte números e sim/não em formatos comuns', () => {
    expect(lerNumero('1.234,5')).toBe(1234.5);
    expect(lerNumero('12.5')).toBe(12.5);
    expect(lerNumero('12 m3/h')).toBeNaN();
    expect(converterValor({ tipo: 'simnao' }, 'X').valor).toBe(true);
    expect(converterValor({ tipo: 'simnao' }, 'não').valor).toBe(false);
    expect(converterValor({ tipo: 'lista', opcoes: [{ valor: 'nao', rotulo: 'Não' }] }, 'nao').valor).toBe('nao');
  });
});

describe('registro de tipos', () => {
  it('ids únicos de tipos, prefixos e campos', () => {
    expect(new Set(TIPOS.map((t) => t.id)).size).toBe(TIPOS.length);
    for (const t of TIPOS) {
      const ids = t.campos.map((c) => c.id);
      expect(new Set(ids).size, `campos repetidos em ${t.id}`).toBe(ids.length);
      expect(ids).toContain('tag');
      for (const c of t.campos) {
        expect(['numero', 'texto', 'lista', 'simnao']).toContain(c.tipo);
        if (c.tipo === 'lista') expect(c.opcoes?.length, `${t.id}.${c.id}`).toBeGreaterThan(0);
      }
    }
  });
});
