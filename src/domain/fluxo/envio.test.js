import { describe, it, expect } from 'vitest';
import {
  criarLote, elegivelParaEnvio, estaTravado, liberarEdicao, aplicarEdicaoEnviado,
  situacaoGeral, situacaoLotes, proximoNumeroLote, contagemSituacoes
} from './envio';
import { aplicarEdicao, camposAlterados, desmarcarAprovado } from './aprovacao';
import { emailEnvioLote, emailRetiradoDoLote, emailPedidoLiberacao } from './email';
import { pode } from '../../perfis/perfis';

const ENG = { nome: 'Eng A', perfil: 'engenharia' };
const GER = { nome: 'Ger C', perfil: 'gerente' };
const aprovado = (id, tag) => ({ id, tag, typeName: 'Ventilador', status: 'approved', conferido: { por: 'x' }, aprovado: { por: 'y' }, flowRateM3h: 1000 });
const obra = { id: 'o1', projectName: 'Torre', emailsCompras: 'compras@x.com', emailsGerente: 'ger@x.com', emailsEngenharia: 'eng@x.com' };

describe('envio para Compras em lotes', () => {
  it('só envia aprovados e exige data do cronograma', () => {
    expect(elegivelParaEnvio({ status: 'pending_review' }).ok).toBe(false);
    expect(criarLote(obra, [aprovado('a', 'V1')], {}, ENG).ok).toBe(false);
    const r = criarLote(obra, [aprovado('a', 'V1'), { id: 'b', tag: 'V2', status: 'pending_review' }], { dataNecessaria: '2027-01-10' }, ENG);
    expect(r.ok).toBe(false);
    expect(r.motivo).toContain('V2');
  });

  it('cria lotes numerados, marca e trava os equipamentos', () => {
    const r = criarLote(obra, [aprovado('a', 'V1'), aprovado('b', 'V2')], { dataNecessaria: '2027-01-10', nome: 'Ventilação' }, ENG);
    expect(r.ok).toBe(true);
    expect(r.lote).toMatchObject({ numero: 1, nome: 'Ventilação', enviadoPor: 'Eng A', equipamentoIds: ['a', 'b'] });
    expect(r.equipamentos[0].lote.numero).toBe(1);
    expect(estaTravado(r.equipamentos[0])).toBe(true);
    expect(situacaoGeral(r.equipamentos[0])).toBe('enviado');
    expect(proximoNumeroLote(r.obra)).toBe(2);
    expect(elegivelParaEnvio(r.equipamentos[0]).ok).toBe(false);
    expect(desmarcarAprovado(r.equipamentos[0]).ok).toBe(false);
  });

  it('só o gerente libera, com motivo', () => {
    const { equipamentos: [eq] } = criarLote(obra, [aprovado('a', 'V1')], { dataNecessaria: '2027-01-10' }, ENG);
    expect(liberarEdicao(eq, ENG, 'mudou vazão').ok).toBe(false);
    expect(liberarEdicao(eq, GER, '').ok).toBe(false);
    const lib = liberarEdicao(eq, GER, 'Projetista revisou a vazão');
    expect(lib.ok).toBe(true);
    expect(estaTravado(lib.eq)).toBe(false);
    expect(pode(ENG, 'liberarEdicao')).toBe(false);
    expect(pode(GER, 'liberarEdicao')).toBe(true);
    expect(pode(ENG, 'enviarCompras')).toBe(true);
    expect(pode({ perfil: 'compras' }, 'enviarCompras')).toBe(false);
  });

  it('alteração técnica após liberação tira do lote e volta para conferência', () => {
    const { equipamentos: [eq] } = criarLote(obra, [aprovado('a', 'V1')], { dataNecessaria: '2027-01-10' }, ENG);
    const liberado = liberarEdicao(eq, GER, 'Projetista revisou a vazão').eq;
    const editado = { ...liberado, flowRateM3h: 1200 };
    const mudou = camposAlterados(liberado, editado).length > 0;
    expect(mudou).toBe(true);
    const r = aplicarEdicaoEnviado(liberado, aplicarEdicao(liberado, editado), mudou);
    expect(r.saiuDoLote).toBe(true);
    expect(r.eq).toMatchObject({ lote: null, liberacao: null, status: 'pending_review', conferido: null, aprovado: null });
    expect(r.eq.historicoLotes[0]).toMatchObject({ numero: 1, liberadoPor: 'Ger C' });
  });

  it('salvar sem mudança técnica mantém no lote e trava de novo', () => {
    const { equipamentos: [eq] } = criarLote(obra, [aprovado('a', 'V1')], { dataNecessaria: '2027-01-10' }, ENG);
    const liberado = liberarEdicao(eq, GER, 'Só conferir').eq;
    expect(camposAlterados(liberado, { ...liberado })).toEqual([]);
    const r = aplicarEdicaoEnviado(liberado, { ...liberado }, false);
    expect(r.saiuDoLote).toBe(false);
    expect(estaTravado(r.eq)).toBe(true);
  });

  it('acompanha os lotes pelo cronograma', () => {
    const agora = new Date('2027-01-05T12:00:00').getTime();
    let o = obra;
    const r1 = criarLote(o, [aprovado('a', 'V1')], { dataNecessaria: '2027-01-08' }, ENG);
    o = r1.obra;
    const r2 = criarLote(o, [aprovado('b', 'V2')], { dataNecessaria: '2027-01-02' }, ENG);
    o = r2.obra;
    const eqs = [...r1.equipamentos, ...r2.equipamentos, aprovado('c', 'V3')];
    const s = situacaoLotes(o, eqs, agora);
    expect(s[0].lote.numero).toBe(2);
    expect(s[0].atrasado).toBe(true);
    expect(s[1].proximo).toBe(true);
    const comprado = { ...r2.equipamentos[0], compra: { pedido: '1' } };
    expect(situacaoLotes(o, [r1.equipamentos[0], comprado], agora)[0].concluido).toBe(true);
    expect(contagemSituacoes(eqs)).toMatchObject({ enviado: 2, aprovado: 1 });
  });

  it('e-mails do envio vão para as pessoas certas', () => {
    const r = criarLote(obra, [aprovado('a', 'V1')], { dataNecessaria: '2027-01-10' }, ENG);
    const e1 = emailEnvioLote({ obra: r.obra, lote: r.lote, equipamentos: r.equipamentos, usuario: ENG });
    expect(e1.para).toEqual(['compras@x.com']);
    expect(e1.corpo).toContain('10/01/2027');
    expect(e1.corpo).toContain('V1');
    expect(emailRetiradoDoLote({ obra, itens: [{ tag: 'V1', lote: 1 }] }).para).toEqual(['compras@x.com']);
    expect(emailPedidoLiberacao({ obra, equipamento: r.equipamentos[0], usuario: ENG }).para).toEqual(['ger@x.com']);
  });
});

import { montarEml } from './email';
describe('e-mail .eml com anexo', () => {
  it('monta rascunho com X-Unsent, assunto UTF-8 e anexo base64', () => {
    const eml = montarEml({ para: ['a@x.com'], cc: ['b@x.com'], assunto: 'Lote 1 – Ventilação', corpo: 'Olá\nlinha 2' }, [{ nome: 'Planilha.xlsx', base64: 'QUJD' }]);
    expect(eml).toContain('X-Unsent: 1');
    expect(eml).toContain('To: a@x.com');
    expect(eml).toContain('Cc: b@x.com');
    expect(eml).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(eml).toContain('filename="Planilha.xlsx"');
    expect(eml).toContain('QUJD');
  });
});
