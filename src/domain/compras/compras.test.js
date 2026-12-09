import { describe, it, expect } from 'vitest';
import { compararItem, camposDaProposta, sentidoDoCampo, copiarEspecificacao } from './comparacao';
import { decidirItem, registrarCompra, situacaoCompra, novaRevisao, propostaAprovadaDo, valorTotal } from './propostas';
import { tipoPorId } from '../tipos/registro';
import { listarPropostas, salvarProposta, salvarObra, removerObra } from '../../dados/repositorio';

const APR = { nome: 'Apr', perfil: 'aprovador' };
const COM = { nome: 'Com', perfil: 'compras' };
const bomba = {
  id: 'e1', typeId: 'bomba', tag: 'BAG-01', status: 'approved',
  vazaoM3h: 50, alturaManometricaMca: 30, ruidoDbA: undefined, npshDisponivelM: 8, npshRequeridoM: 4,
  voltage: '380V / 3F / 60Hz', motorIR3: true, tipoSelo: 'Selo mecânico', motorPowerCv: 10, potenciaAbsorvidaCv: 8
};

describe('comparação da proposta', () => {
  it('sentido por campo', () => {
    const c = (id) => tipoPorId('bomba').campos.find((x) => x.id === id);
    expect(sentidoDoCampo(c('vazaoM3h'))).toBe('minimo');
    expect(sentidoDoCampo(c('npshRequeridoM'))).toBe('maximo');
    expect(sentidoDoCampo(c('diametroRotorMm'))).toBe('igual');
  });

  it('só pede os campos técnicos preenchidos na especificação', () => {
    const ids = camposDaProposta(bomba).map((c) => c.id);
    expect(ids).toContain('vazaoM3h');
    expect(ids).not.toContain('tag');
    expect(ids).not.toContain('diametroRotorMm');
  });

  it('cópia da especificação passa; divergências reprovam', () => {
    const ok = compararItem(bomba, copiarEspecificacao(bomba), {});
    expect(ok.divergencias).toBe(0);
    const ruim = compararItem(bomba, { ...copiarEspecificacao(bomba), vazaoM3h: 45, motorIR3: false, npshRequeridoM: 5 }, {});
    expect(ruim.divergencias).toBe(3);
    expect(ruim.ok).toBe(false);
    expect(compararItem(bomba, {}, {}).linhas.every((l) => l.problema === 'Não informado na proposta.')).toBe(true);
  });

  it('regras rodam com o ofertado (motor pequeno para a potência absorvida)', () => {
    const cmp = compararItem(bomba, { ...copiarEspecificacao(bomba), motorPowerCv: 7.5 }, {});
    expect(cmp.regras.length + cmp.divergencias).toBeGreaterThan(0);
  });
});

describe('decisão e compra', () => {
  const base = { id: 'p1', fornecedor: 'Forn A', numero: '123', revisao: 'R0', status: 'em_analise', itens: [{ equipamentoId: 'e1', quantidade: 2, valorUnitario: 1000, ofertado: copiarEspecificacao(bomba) }] };

  it('só aprovador decide; divergência exige justificativa', () => {
    expect(decidirItem(base, bomba, { situacao: 'aprovado' }, COM, {}).ok).toBe(false);
    const div = { ...base, itens: [{ ...base.itens[0], ofertado: { ...base.itens[0].ofertado, vazaoM3h: 40 } }] };
    expect(decidirItem(div, bomba, { situacao: 'aprovado' }, APR, {}).ok).toBe(false);
    const r = decidirItem(div, bomba, { situacao: 'aprovado', justificativa: 'Aceito: sistema recalculado' }, APR, {});
    expect(r.ok).toBe(true);
    expect(r.proposta.itens[0].decisao).toMatchObject({ situacao: 'aprovado', comDivergencia: true, por: 'Apr' });
    expect(r.proposta.status).toBe('aprovada');
  });

  it('uma proposta aprovada por item; compra exige proposta aprovada e pedido', () => {
    const aprov = decidirItem(base, bomba, { situacao: 'aprovado' }, APR, {}).proposta;
    const outra = { ...base, id: 'p2', fornecedor: 'Forn B' };
    expect(decidirItem(outra, bomba, { situacao: 'aprovado' }, APR, {}, [aprov, outra]).motivo).toMatch(/Já existe/);
    expect(situacaoCompra(bomba, [aprov])).toBe('proposta_aprovada');
    expect(registrarCompra(bomba, { pedido: 'PC-1' }, [base], COM).ok).toBe(false);
    expect(registrarCompra(bomba, { pedido: '' }, [aprov], COM).ok).toBe(false);
    const c = registrarCompra(bomba, { pedido: 'PC-1', data: '2026-12-10' }, [aprov], COM);
    expect(c.eq.compra).toMatchObject({ pedido: 'PC-1', valor: 2000, fornecedor: 'Forn A', por: 'Com' });
    expect(situacaoCompra(c.eq, [aprov])).toBe('comprado');
    expect(valorTotal(base)).toBe(2000);
  });

  it('nova revisão substitui a anterior e limpa decisões', () => {
    const aprov = decidirItem(base, bomba, { situacao: 'aprovado' }, APR, {}).proposta;
    const r1 = novaRevisao(aprov);
    expect(r1).toMatchObject({ revisao: 'R1', serieId: 'p1', status: 'em_analise' });
    expect(r1.itens[0].decisao).toBeUndefined();
    expect(propostaAprovadaDo('e1', [{ ...aprov, status: 'substituida' }, { ...r1, id: 'p1b' }])).toBeNull();
  });
});

describe('repositório de propostas', () => {
  it('salva, lista por obra e apaga junto com a obra', async () => {
    const obra = await salvarObra({ projectName: 'X' }, APR);
    await salvarProposta(obra.id, { fornecedor: 'F', itens: [] }, COM);
    expect(await listarPropostas(obra.id)).toHaveLength(1);
    await removerObra(obra.id, APR);
    expect(await listarPropostas(obra.id)).toHaveLength(0);
  });
});
