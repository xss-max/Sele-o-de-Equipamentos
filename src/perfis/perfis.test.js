import { describe, it, expect } from 'vitest';
import { pode, USUARIOS_SIMULADOS } from './perfis';

const porPerfil = (p) => USUARIOS_SIMULADOS.find((u) => u.perfil === p);

describe('permissões por perfil', () => {
  it('só o aprovador aprova equipamento para compras', () => {
    expect(pode(porPerfil('aprovador'), 'aprovarEquipamento')).toBe(true);
    expect(pode(porPerfil('engenharia'), 'aprovarEquipamento')).toBe(false);
    expect(pode(porPerfil('compras'), 'aprovarEquipamento')).toBe(false);
    expect(pode(porPerfil('admin'), 'aprovarEquipamento')).toBe(false);
  });

  it('compras e consulta não alteram dados técnicos', () => {
    expect(pode(porPerfil('compras'), 'editarEquipamento')).toBe(false);
    expect(pode(porPerfil('consulta'), 'editarEquipamento')).toBe(false);
  });

  it('compras pode exportar a planilha de compras', () => {
    expect(pode(porPerfil('compras'), 'exportarCompras')).toBe(true);
    expect(pode(porPerfil('consulta'), 'exportarCompras')).toBe(false);
  });

  it('sem usuário, nada é permitido', () => {
    expect(pode(null, 'editarEquipamento')).toBe(false);
  });

  it('ação desconhecida gera erro (evita permissão digitada errada)', () => {
    expect(() => pode(porPerfil('admin'), 'acaoInexistente')).toThrow();
  });
});
