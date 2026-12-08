import { describe, it, expect } from 'vitest';
import { prepararDados, CHAVE_PROJETO_ANTIGO, CHAVE_EQUIPAMENTOS_ANTIGO } from './migracao';
import { listarObras, listarEquipamentos } from './repositorio';

describe('migração da versão anterior', () => {
  it('traz projeto e equipamentos do localStorage para uma obra, sem apagar os dados antigos', async () => {
    localStorage.setItem(CHAVE_PROJETO_ANTIGO, JSON.stringify({ projectName: 'Obra Antiga', revision: 'R03' }));
    localStorage.setItem(CHAVE_EQUIPAMENTOS_ANTIGO, JSON.stringify([
      { id: 'eq-1', tag: 'VAE-1', status: 'approved' },
      { id: 'eq-2', tag: 'EX-1', status: 'draft' }
    ]));

    expect(await prepararDados()).toBe('migrado');
    const obras = await listarObras();
    expect(obras).toHaveLength(1);
    expect(obras[0].projectName).toBe('Obra Antiga');
    expect(obras[0].revision).toBe('R03');
    const eqs = await listarEquipamentos(obras[0].id);
    expect(eqs.map((e) => e.tag).sort()).toEqual(['EX-1', 'VAE-1']);
    expect(localStorage.getItem(CHAVE_EQUIPAMENTOS_ANTIGO)).not.toBeNull();
  });

  it('cria uma obra de exemplo quando não há dados', async () => {
    expect(await prepararDados()).toBe('exemplo');
    const obras = await listarObras();
    expect(obras).toHaveLength(1);
    expect(obras[0].exemplo).toBe(true);
    expect((await listarEquipamentos(obras[0].id)).length).toBeGreaterThan(0);
  });

  it('roda uma única vez', async () => {
    await prepararDados();
    expect(await prepararDados()).toBe('nada');
    expect(await listarObras()).toHaveLength(1);
  });
});
