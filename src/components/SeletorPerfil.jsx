import React from 'react';
import { UserCircle2 } from 'lucide-react';
import { usePerfil } from '../perfis/PerfilContext';
import { PERFIS } from '../perfis/perfis';

// Seletor de usuário SIMULADO: troca o perfil para testar o fluxo
// enquanto o login real não existe.
export default function SeletorPerfil() {
  const { usuario, usuarios, trocarUsuario } = usePerfil();

  return (
    <label
      className="flex items-center gap-2 bg-slate-800/80 border border-amber-500/40 rounded-xl px-2.5 py-1.5 text-xs"
      title={`${PERFIS[usuario.perfil]?.descricao || ''} (perfil simulado para testes, sem login)`}
    >
      <UserCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 hidden md:inline">Teste</span>
      <select
        value={usuario.id}
        onChange={(e) => trocarUsuario(e.target.value)}
        className="bg-transparent text-slate-100 font-semibold focus:outline-none cursor-pointer"
      >
        {usuarios.map((u) => (
          <option key={u.id} value={u.id} className="text-slate-900">
            {u.nome} · {PERFIS[u.perfil]?.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
