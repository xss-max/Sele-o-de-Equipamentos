import { opcoesDoCampo } from './registro';

// Texto de exibição de um valor (folha de dados, prévia de importação)
export function formatarValor(campo, v) {
  if (v === undefined || v === null || v === '') return '—';
  if (campo.tipo === 'simnao') return v === true ? 'Sim' : v === false ? 'Não' : String(v);
  if (campo.tipo === 'lista') {
    const o = opcoesDoCampo(campo).find((x) => x.valor === v);
    return o ? o.rotulo : String(v);
  }
  if (campo.tipo === 'numero') {
    const n = Number(v);
    if (isNaN(n)) return String(v);
    return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}${campo.unidade ? ' ' + campo.unidade : ''}`;
  }
  return String(v);
}

// Agrupa os campos de um tipo pelo "grupo", na ordem em que aparecem
export function agruparCampos(campos) {
  const grupos = [];
  for (const c of campos) {
    const nome = c.grupo || 'Outros';
    let g = grupos.find((x) => x.nome === nome);
    if (!g) grupos.push((g = { nome, campos: [] }));
    g.campos.push(c);
  }
  return grupos;
}
