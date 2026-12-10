// Perfis SIMULADOS enquanto não existe login real.
// Quando o login entrar (Fase 6), os usuários virão do sistema de login,
// mas as permissões abaixo continuam valendo.

export const PERFIS = {
  admin: {
    id: 'admin',
    nome: 'Administrador',
    descricao: 'Configura usuários, tipos, regras e fornecedores.'
  },
  engenharia: {
    id: 'engenharia',
    nome: 'Engenharia',
    descricao: 'Cria obras, importa levantamentos e preenche folhas de dados.'
  },
  aprovador: {
    id: 'aprovador',
    nome: 'Engenharia – Aprovador',
    descricao: 'Tudo da engenharia, mais liberar para compras e aprovar propostas.'
  },
  gerente: {
    id: 'gerente',
    nome: 'Gerente',
    descricao: 'Acompanha as obras e libera alterações em equipamentos já enviados para Compras.'
  },
  compras: {
    id: 'compras',
    nome: 'Compras',
    descricao: 'Vê os itens liberados, monta cotações e finaliza compras. Não altera dados técnicos.'
  },
  consulta: {
    id: 'consulta',
    nome: 'Consulta',
    descricao: 'Somente visualização (diretoria, comercial).'
  }
};

export const USUARIOS_SIMULADOS = [
  { id: 'u-eng', nome: 'Projetista (teste)', perfil: 'engenharia' },
  { id: 'u-apr', nome: 'Aprovador (teste)', perfil: 'aprovador' },
  { id: 'u-ger', nome: 'Gerente (teste)', perfil: 'gerente' },
  { id: 'u-com', nome: 'Comprador (teste)', perfil: 'compras' },
  { id: 'u-con', nome: 'Consulta (teste)', perfil: 'consulta' },
  { id: 'u-adm', nome: 'Administrador (teste)', perfil: 'admin' }
];

const PERMISSOES = {
  criarObra: ['admin', 'engenharia', 'aprovador'],
  editarObra: ['admin', 'engenharia', 'aprovador'],
  excluirObra: ['admin'],
  editarEquipamento: ['engenharia', 'aprovador'],
  conferirEquipamento: ['engenharia', 'aprovador'],
  aprovarEquipamento: ['aprovador'],
  avancarEtapaEngenharia: ['admin', 'engenharia', 'aprovador'],
  avancarEtapaAprovador: ['admin', 'aprovador'],
  avancarEtapaCompras: ['admin', 'compras'],
  lancarProposta: ['admin', 'compras', 'engenharia', 'aprovador'],
  aprovarProposta: ['aprovador'],
  registrarCompra: ['admin', 'compras'],
  enviarCompras: ['admin', 'engenharia', 'aprovador'],
  liberarEdicao: ['admin', 'gerente'],
  exportarCompras: ['admin', 'engenharia', 'aprovador', 'compras'],
  importarExportarJson: ['admin', 'engenharia', 'aprovador']
};

export function pode(usuario, acao) {
  if (!usuario) return false;
  const permitidos = PERMISSOES[acao];
  if (!permitidos) throw new Error(`Ação desconhecida: ${acao}`);
  return permitidos.includes(usuario.perfil);
}

export function nomePerfil(perfilId) {
  return PERFIS[perfilId]?.nome || perfilId;
}
