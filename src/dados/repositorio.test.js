import { describe, it, expect } from 'vitest';
import {
  salvarObra, listarObras, obterObra, removerObra,
  salvarEquipamento, listarEquipamentos, removerEquipamento,
  listarEventos, aoMudar
} from './repositorio';

const ENG = { nome: 'Projetista', perfil: 'engenharia' };

describe('camada de dados local', () => {
  it('cria e lista obras separadas', async () => {
    const a = await salvarObra({ projectName: 'Obra A' }, ENG);
    const b = await salvarObra({ projectName: 'Obra B' }, ENG);
    const obras = await listarObras();
    expect(obras.map((o) => o.id).sort()).toEqual([a.id, b.id].sort());
    expect((await obterObra(a.id)).criadoPor).toBe('Projetista');
  });

  it('mantém os equipamentos isolados por obra', async () => {
    const a = await salvarObra({ projectName: 'Obra A' }, ENG);
    const b = await salvarObra({ projectName: 'Obra B' }, ENG);
    await salvarEquipamento(a.id, { tag: 'VAE-01' }, ENG);
    await salvarEquipamento(b.id, { tag: 'EX-01' }, ENG);
    expect((await listarEquipamentos(a.id)).map((e) => e.tag)).toEqual(['VAE-01']);
    expect((await listarEquipamentos(b.id)).map((e) => e.tag)).toEqual(['EX-01']);
  });

  it('registra no histórico quem fez cada alteração', async () => {
    const obra = await salvarObra({ projectName: 'Obra A' }, ENG);
    const eq = await salvarEquipamento(obra.id, { tag: 'VE-01', status: 'pending_review' }, ENG);
    await salvarEquipamento(obra.id, { ...eq, status: 'approved' }, { nome: 'Aprovador', perfil: 'aprovador' });
    await removerEquipamento(obra.id, eq.id, ENG);
    const eventos = await listarEventos(obra.id);
    const acoes = eventos.map((e) => `${e.usuario}: ${e.acao}`);
    expect(acoes).toContain('Projetista: criou a obra');
    expect(acoes).toContain('Projetista: criou');
    expect(acoes).toContain('Aprovador: alterou status de "pending_review" para "approved"');
    expect(acoes).toContain('Projetista: excluiu');
  });

  it('exclui a obra junto com equipamentos e histórico', async () => {
    const obra = await salvarObra({ projectName: 'Obra A' }, ENG);
    await salvarEquipamento(obra.id, { tag: 'VE-01' }, ENG);
    await removerObra(obra.id, ENG);
    expect(await obterObra(obra.id)).toBeNull();
    expect(await listarEquipamentos(obra.id)).toEqual([]);
    expect(await listarEventos(obra.id)).toEqual([]);
  });

  it('avisa as telas quando algo muda', async () => {
    const obra = await salvarObra({ projectName: 'Obra A' }, ENG);
    const recebidos = [];
    const parar = aoMudar((m) => recebidos.push(m));
    await salvarEquipamento(obra.id, { tag: 'VE-01' }, ENG);
    parar();
    expect(recebidos.some((m) => m.tipo === 'equipamento' && m.obraId === obra.id)).toBe(true);
  });

  it('recusa equipamento sem obra', async () => {
    await expect(salvarEquipamento(null, { tag: 'X' }, ENG)).rejects.toThrow();
  });
});
