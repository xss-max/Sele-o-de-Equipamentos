import React, { createContext, useContext, useMemo, useState } from 'react';
import { USUARIOS_SIMULADOS, pode as podeFn } from './perfis';

const CHAVE = 'climapress_usuario_simulado';
const PerfilContext = createContext(null);

export function PerfilProvider({ children }) {
  const [usuarioId, setUsuarioId] = useState(() => {
    try {
      return localStorage.getItem(CHAVE) || USUARIOS_SIMULADOS[0].id;
    } catch {
      return USUARIOS_SIMULADOS[0].id;
    }
  });

  const usuario = USUARIOS_SIMULADOS.find((u) => u.id === usuarioId) || USUARIOS_SIMULADOS[0];

  const valor = useMemo(() => ({
    usuario,
    usuarios: USUARIOS_SIMULADOS,
    trocarUsuario: (id) => {
      setUsuarioId(id);
      try {
        localStorage.setItem(CHAVE, id);
      } catch {
        /* sem armazenamento: ignora */
      }
    },
    pode: (acao) => podeFn(usuario, acao)
  }), [usuario]);

  return <PerfilContext.Provider value={valor}>{children}</PerfilContext.Provider>;
}

export function usePerfil() {
  const ctx = useContext(PerfilContext);
  if (!ctx) throw new Error('usePerfil precisa estar dentro de PerfilProvider');
  return ctx;
}
