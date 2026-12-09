import { describe, it, expect } from 'vitest';
import { situacaoPrazo, verificarAvanco, avancarEtapa, prazoDaEtapa, etapaAtual } from './etapas';
import { marcarConferido, marcarAprovado, aplicarEdicao, camposAlterados, situacaoItem } from './aprovacao';
import { emailMudancaEtapa, emailCobranca, mailtoUrl, listaEmails } from './email';

const ENG = { nome: 'Eng A', perfil: 'engenharia' };
const APR = { nome: 'Apr B', perfil: 'aprovador' };
const DIA = 864e5;

describe('etapas da obra', () => {
  it('começa no levantamento e só avança com equipamento', () => {
    const obra = { id: 'o1', criadoEm: new Date().toISOString() };
    expect(etapaAtual(obra).id).toBe('levantamento');
    expect(verificarAvanco(obra, []).ok).toBe(false);
    const nova = avancarEtapa(obra, ENG);
    expect(nova.etapa).toBe('conferencia');
    expect(nova.historicoEtapas[0]).toMatchObject({ de: 'levantamento', para: 'conferencia', por: 'Eng A' });
  });

  it('conferência só avança com tudo aprovado', () => {
    const obra = { etapa: 'conferencia' };
    expect(verificarAvanco(obra, [{ status: 'approved' }, { status: 'pending_review' }]).ok).toBe(false);
    expect(verificarAvanco(obra, [{ status: 'approved' }]).ok).toBe(true);
  });

  it('atraso pelo prazo e parada por falta de movimento', () => {
    const agora = Date.now();
    const obra = { etapa: 'conferencia', etapaDesde: new Date(agora - 12 * DIA).toISOString(), atualizadoEm: new Date(agora - 6 * DIA).toISOString() };
    const s = situacaoPrazo(obra, agora);
    expect(s).toMatchObject({ diasNaEtapa: 12, prazo: 10, atrasada: true, parada: true });
    expect(situacaoPrazo({ ...obra, prazos: { conferencia: 15 } }, agora).atrasada).toBe(false);
    expect(prazoDaEtapa({ prazos: { conferencia: '' } }, 'conferencia')).toBe(10);
    expect(situacaoPrazo({ ...obra, etapa: 'comprada' }, agora).atrasada).toBe(false);
  });
});

describe('aprovação por equipamento', () => {
  const eq = { id: 'e1', typeId: 'chiller', tag: 'CH-01', status: 'pending_review', condensacao: 'Ar', capacidadeTR: 300 };

  it('aprovar exige conferido, por outra pessoa', () => {
    expect(marcarAprovado(eq, APR, {}).ok).toBe(false);
    const conf = marcarConferido(eq, ENG).eq;
    expect(conf.conferido.por).toBe('Eng A');
    expect(situacaoItem(conf)).toBe('conferido');
    const mesmo = marcarAprovado(conf, { ...APR, nome: 'Eng A' }, {});
    expect(mesmo.ok).toBe(false);
    expect(mesmo.motivo).toMatch(/outra pessoa/);
  });

  it('bloqueio da conferência automática impede aprovação', () => {
    const conf = marcarConferido(eq, ENG).eq;
    const r = marcarAprovado(conf, APR, {});
    expect(r.ok).toBe(false);
    expect(r.motivo).toMatch(/pendência/);
  });

  it('mudança técnica derruba as marcações; mudança de controle não', () => {
    const aprovado = { ...eq, status: 'approved', conferido: { por: 'x' }, aprovado: { por: 'y' } };
    expect(camposAlterados(aprovado, { ...aprovado, status: 'approved', atualizadoEm: 'z' })).toEqual([]);
    expect(aplicarEdicao(aprovado, { ...aprovado })).toMatchObject({ status: 'approved', aprovado: { por: 'y' } });
    const editado = aplicarEdicao(aprovado, { ...aprovado, capacidadeTR: 320 });
    expect(editado).toMatchObject({ status: 'pending_review', conferido: null, aprovado: null });
    expect(camposAlterados({ a: 1 }, { a: '1' })).toEqual([]);
  });
});

describe('e-mails do fluxo', () => {
  const obra = { codigo: '2026-01', projectName: 'Torre', etapa: 'aprovada', emailsCompras: 'c@x.com; d@x.com', emailsEngenharia: 'e@x.com', emailsAprovador: 'e@x.com' };

  it('destinatários conforme a etapa, sem repetir', () => {
    const m = emailMudancaEtapa({ obra, equipamentos: [], usuario: APR });
    expect(m.para).toEqual(['c@x.com', 'd@x.com']);
    expect(m.cc).toEqual(['e@x.com']);
    expect(m.assunto).toMatch(/Aprovada p\/ compras/);
    expect(m.corpo).toMatch(/FLUXO DE TRABALHO/);
    expect(m.corpo).toMatch(/\[>\] 3\. Aprovada/);
  });

  it('cobrança lista itens pendentes na conferência', () => {
    const m = emailCobranca({ obra: { ...obra, etapa: 'conferencia', etapaDesde: new Date(Date.now() - 11 * DIA).toISOString() }, equipamentos: [{ tag: 'A', status: 'pending_review' }, { tag: 'B', status: 'pending_review', conferido: { por: 'x' } }] });
    expect(m.corpo).toMatch(/além do prazo/);
    expect(m.corpo).toMatch(/- A \(falta conferir\)/);
    expect(m.corpo).toMatch(/- B \(conferido, falta aprovar\)/);
  });

  it('mailto válido', () => {
    const url = mailtoUrl({ para: ['a@x.com'], cc: ['b@x.com'], assunto: 'Olá mundo', corpo: 'linha 1\nlinha 2' });
    expect(url.startsWith('mailto:a@x.com?')).toBe(true);
    expect(url).toContain('subject=Ol%C3%A1%20mundo');
    expect(url).toContain('body=linha%201%0D%0Alinha%202');
    expect(listaEmails({ x: 'sem email, a@b.com' }, ['x'])).toEqual(['a@b.com']);
  });
});
