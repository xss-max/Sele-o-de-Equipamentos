// Na primeira abertura da versão nova, traz os dados que estavam no
// localStorage (versão antiga do app) para uma obra. Os dados antigos NÃO
// são apagados do navegador, por segurança.
import { listarObras, salvarObra, salvarEquipamentosEmLote, lerMeta, gravarMeta } from './repositorio';
import { INITIAL_PROJECT, INITIAL_EQUIPMENTS } from '../data/sampleEquipments';

export const CHAVE_PROJETO_ANTIGO = 'climapress_equipment_project_v1';
export const CHAVE_EQUIPAMENTOS_ANTIGO = 'climapress_equipment_items_v1';
const SISTEMA = { nome: 'Migração automática', perfil: 'sistema' };

function lerJsonLocal(chave) {
  try {
    const bruto = globalThis.localStorage?.getItem(chave);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

// Retorna o que foi feito: 'migrado', 'exemplo' ou 'nada'.
export async function prepararDados() {
  if (await lerMeta('migracaoV1')) return 'nada';

  const obras = await listarObras();
  if (obras.length > 0) {
    await gravarMeta('migracaoV1', new Date().toISOString());
    return 'nada';
  }

  const projetoAntigo = lerJsonLocal(CHAVE_PROJETO_ANTIGO);
  const equipamentosAntigos = lerJsonLocal(CHAVE_EQUIPAMENTOS_ANTIGO);

  let resultado;
  if (projetoAntigo || Array.isArray(equipamentosAntigos)) {
    const obra = await salvarObra({ ...INITIAL_PROJECT, ...(projetoAntigo || {}), codigo: '' }, SISTEMA);
    const lista = (equipamentosAntigos || []).map(({ id, ...resto }) => resto);
    await salvarEquipamentosEmLote(obra.id, lista, SISTEMA, 'migrou da versão anterior');
    resultado = 'migrado';
  } else {
    const obra = await salvarObra({ ...INITIAL_PROJECT, codigo: 'EXEMPLO', exemplo: true }, SISTEMA);
    const lista = INITIAL_EQUIPMENTS.map(({ id, ...resto }) => resto);
    await salvarEquipamentosEmLote(obra.id, lista, SISTEMA, 'criou exemplo com');
    resultado = 'exemplo';
  }

  await gravarMeta('migracaoV1', new Date().toISOString());
  return resultado;
}
