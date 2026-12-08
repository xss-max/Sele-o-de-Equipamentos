import { useCallback, useEffect, useState } from 'react';
import { aoMudar, obterObra, listarEquipamentos } from './repositorio';

// Carrega uma obra e seus equipamentos e recarrega quando algo muda.
export function useObra(obraId) {
  const [estado, setEstado] = useState({ carregando: true, obra: null, equipamentos: [] });

  const recarregar = useCallback(async () => {
    const [obra, equipamentos] = await Promise.all([obterObra(obraId), listarEquipamentos(obraId)]);
    setEstado({ carregando: false, obra, equipamentos });
  }, [obraId]);

  useEffect(() => {
    recarregar();
    return aoMudar((m) => {
      if (m.id === obraId || m.obraId === obraId) recarregar();
    });
  }, [obraId, recarregar]);

  return { ...estado, recarregar };
}
