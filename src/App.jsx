import React, { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PerfilProvider } from './perfis/PerfilContext';
import { prepararDados } from './dados/migracao';
import ObrasPage from './pages/ObrasPage';
import ObraPage from './pages/ObraPage';
import ComprasPage from './pages/ComprasPage';

// HashRouter: as rotas ficam depois do "#" na URL, o que funciona no
// GitHub Pages sem nenhuma configuração de servidor.
export default function App() {
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    prepararDados()
      .then(() => setPronto(true))
      .catch((err) => setErro(err.message || String(err)));
  }, []);

  if (erro) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center text-rose-700 text-sm">
        Não foi possível abrir o banco de dados do navegador: {erro}
      </div>
    );
  }

  if (!pronto) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin" /> Preparando dados...
      </div>
    );
  }

  return (
    <PerfilProvider>
      <HashRouter>
        <Routes>
          <Route path="/obras" element={<ObrasPage />} />
          <Route path="/obras/:obraId" element={<ObraPage />} />
          <Route path="/obras/:obraId/compras" element={<ComprasPage />} />
          <Route path="*" element={<Navigate to="/obras" replace />} />
        </Routes>
      </HashRouter>
    </PerfilProvider>
  );
}
