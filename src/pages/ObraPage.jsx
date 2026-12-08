import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/Header';
import EquipmentTable from '../components/EquipmentTable';
import EquipmentModal from '../components/EquipmentModal';
import DataSheetModal from '../components/DataSheetModal';
import ChecklistDrawer from '../components/ChecklistDrawer';
import ExportSummaryModal from '../components/ExportSummaryModal';
import ObraFormModal from '../components/ObraFormModal';
import { avaliar } from '../domain/regras/motor';
import GenericEquipmentModal from '../components/GenericEquipmentModal';
import TipoPickerModal from '../components/TipoPickerModal';
import ImportarPlanilhaModal from '../components/ImportarPlanilhaModal';
import { TIPOS, FAMILIAS, tipoPorId } from '../domain/tipos/registro';
import { baixarPlanilhaPadrao } from '../domain/planilha/modelo';

import { MANUFACTURERS } from '../data/manufacturers';
import { useObra } from '../dados/useObra';
import {
  salvarObra,
  salvarEquipamento,
  salvarEquipamentosEmLote,
  removerEquipamento
} from '../dados/repositorio';
import { usePerfil } from '../perfis/PerfilContext';
import { Search, Wind, ArrowLeft, Loader2, Settings2, FileSpreadsheet, Upload } from 'lucide-react';

export default function ObraPage() {
  const { obraId } = useParams();
  const navigate = useNavigate();
  const { usuario, pode } = usePerfil();
  const { carregando, obra, equipamentos: equipments } = useObra(obraId);

  const podeEditar = pode('editarEquipamento');
  const podeAprovar = pode('aprovarEquipamento');
  const podeEditarObra = pode('editarObra');

  // Dados da obra editados no cabeçalho: estado local + gravação com atraso
  const [project, setProjectLocal] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    if (obra && (!project || project.id !== obra.id)) setProjectLocal(obra);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obra]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const setProject = (novo) => {
    if (!podeEditarObra) return;
    setProjectLocal(novo);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      salvarObra(novo, usuario).catch((err) => alert('Erro ao salvar a obra: ' + err.message));
    }, 400);
  };

  // Modais e Painéis
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [selectedForDataSheet, setSelectedForDataSheet] = useState(null);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isObraFormOpen, setIsObraFormOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [tipoNovo, setTipoNovo] = useState(null);
  const [gerandoPlanilha, setGerandoPlanilha] = useState(false);

  // Abre o formulário certo para o tipo (ventilação usa o formulário detalhado antigo)
  const abrirNovo = () => {
    setEditingEquipment(null);
    setIsPickerOpen(true);
  };
  const escolherTipo = (tipoId) => {
    setIsPickerOpen(false);
    setTipoNovo(tipoId);
    setIsModalOpen(true);
  };
  const abrirEdicao = (eq) => {
    setEditingEquipment(eq);
    setTipoNovo(eq.typeId);
    setIsModalOpen(true);
  };
  const fecharModal = () => {
    setIsModalOpen(false);
    setEditingEquipment(null);
  };
  const tipoDoModal = tipoPorId(editingEquipment?.typeId || tipoNovo);
  const usaFormularioGenerico = !!tipoDoModal && !tipoDoModal.formularioProprio;

  const handleBaixarPlanilha = async (comEquipamentos) => {
    setGerandoPlanilha(true);
    try {
      await baixarPlanilhaPadrao({ obra: project, equipamentos: comEquipamentos ? equipments : [] });
    } catch (err) {
      alert('Não foi possível gerar a planilha: ' + err.message);
    } finally {
      setGerandoPlanilha(false);
    }
  };

  const handleImportarPlanilha = async (lista) => {
    try {
      await salvarEquipamentosEmLote(obraId, lista, usuario, 'importou planilha padrão:');
    } catch (err) {
      avisarErro(err);
      throw err;
    }
  };

  // Filtros e Pesquisa
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterManufacturer, setFilterManufacturer] = useState('all');

  const avisarErro = (err) => alert('Não foi possível salvar: ' + err.message);

  // Ações de CRUD (gravam pela camada de dados)
  const handleCreateOrUpdate = async (formData) => {
    if (!podeEditar) return;
    const dados = { ...formData };
    if (dados.status === 'approved' && editingEquipment?.status !== 'approved') {
      if (!podeAprovar) {
        dados.status = 'pending_review';
      } else {
        const av = avaliar(dados, project);
        if (!av.podeAprovar) {
          alert(`Não é possível aprovar: ${av.pendentes.length} pendência(s) sem justificativa.\n\n` +
            av.pendentes.map((p) => `• ${p.titulo}: ${p.mensagem}`).join('\n') +
            '\n\nO item foi salvo como "Em Conferência". Resolva ou justifique as pendências na Conferência.');
          dados.status = 'pending_review';
        }
      }
    }
    try {
      await salvarEquipamento(obraId, editingEquipment ? { ...dados, id: editingEquipment.id } : dados, usuario);
      setIsModalOpen(false);
      setEditingEquipment(null);
    } catch (err) {
      avisarErro(err);
    }
  };

  const handleDuplicate = async (equipment) => {
    if (!podeEditar) return;
    const { id, criadoEm, ...resto } = equipment;
    await salvarEquipamento(obraId, { ...resto, tag: `${equipment.tag}-COPIA`, status: 'pending_review' }, usuario).catch(avisarErro);
  };

  const handleDelete = async (id) => {
    if (!podeEditar) return;
    if (confirm('Tem certeza que deseja remover este equipamento da seleção?')) {
      await removerEquipamento(obraId, id, usuario).catch(avisarErro);
    }
  };

  const handleApproveAll = async () => {
    if (!podeAprovar) return;
    const lista = equipments
      .filter((e) => e.status !== 'approved' && avaliar(e, project).podeAprovar)
      .map((e) => ({ ...e, status: 'approved' }));
    if (lista.length === 0) return;
    await salvarEquipamentosEmLote(obraId, lista, usuario, 'aprovou em lote (sem pendências)').catch(avisarErro);
  };

  const handleJustificar = async (equipment, regraId, texto) => {
    const justificativas = {
      ...(equipment.justificativas || {}),
      [regraId]: { texto, por: usuario.nome, perfil: usuario.perfil, em: new Date().toISOString() }
    };
    await salvarEquipamento(obraId, { ...equipment, justificativas }, usuario).catch(avisarErro);
  };

  const handleSalvarDadosObra = async (dados) => {
    clearTimeout(timerRef.current);
    try {
      const salva = await salvarObra({ ...project, ...dados }, usuario);
      setProjectLocal(salva);
      setIsObraFormOpen(false);
    } catch (err) {
      avisarErro(err);
    }
  };

  // Exportar JSON (cópia de segurança) e importar como NOVA obra
  const handleExportJson = () => {
    const data = { project, equipments, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Selecao_${(project.projectName || 'Projeto').replace(/\s+/g, '_')}_${project.revision || 'R00'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (!parsed.project || !Array.isArray(parsed.equipments)) {
          alert('Arquivo JSON inválido para este sistema.');
          return;
        }
        const { id, criadoEm, atualizadoEm, ...dadosObra } = parsed.project;
        const nova = await salvarObra({ ...dadosObra, projectName: `${dadosObra.projectName || 'Obra'} (importada)` }, usuario);
        await salvarEquipamentosEmLote(nova.id, parsed.equipments.map(({ id: _i, obraId: _o, ...r }) => r), usuario, 'importou do arquivo');
        alert('Arquivo importado como uma nova obra.');
        navigate(`/obras/${nova.id}`);
      } catch (err) {
        alert('Erro ao ler o arquivo JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (carregando || (obra && !project)) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm gap-2">
        <Loader2 className="w-5 h-5 animate-spin" /> Carregando obra...
      </div>
    );
  }

  if (!obra) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-slate-600">
        <p className="font-bold">Obra não encontrada.</p>
        <Link to="/obras" className="text-sky-600 font-bold text-sm flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Voltar para as obras
        </Link>
      </div>
    );
  }

  // Filtragem da lista
  const filteredEquipments = equipments.filter(eq => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      (eq.tag && eq.tag.toLowerCase().includes(term)) ||
      (eq.typeName && eq.typeName.toLowerCase().includes(term)) ||
      (eq.application && eq.application.toLowerCase().includes(term)) ||
      (eq.manufacturer && eq.manufacturer.toLowerCase().includes(term)) ||
      (eq.model && eq.model.toLowerCase().includes(term));

    const matchesType = filterType === 'all' || eq.typeId === filterType;
    const matchesStatus = filterStatus === 'all' || eq.status === filterStatus;
    const matchesMfg = filterManufacturer === 'all' || eq.manufacturer === filterManufacturer;

    return matchesSearch && matchesType && matchesStatus && matchesMfg;
  });

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans">
      
      {/* Header Principal */}
      <Header
        project={project}
        setProject={setProject}
        onNewEquipment={abrirNovo}
        onOpenExport={() => setIsExportModalOpen(true)}
        onOpenChecklist={() => setIsChecklistOpen(true)}
        equipments={equipments}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        podeEditar={podeEditar}
        podeEditarObra={podeEditarObra}
        podeExportar={pode('exportarCompras')}
        podeJson={pode('importarExportarJson')}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* Project Info Strip */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block text-[10px]">Cliente</span>
              <span className="font-extrabold text-slate-800 text-sm">{project.clientName}</span>
            </div>
            <div className="w-px h-6 bg-slate-200 hidden sm:block" />
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block text-[10px]">Local</span>
              <span className="font-semibold text-slate-800 text-sm">{project.location}</span>
            </div>
            <div className="w-px h-6 bg-slate-200 hidden sm:block" />
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block text-[10px]">Responsável</span>
              <span className="font-semibold text-slate-800 text-sm">{project.engineerName}</span>
            </div>
            <div className="w-px h-6 bg-slate-200 hidden sm:block" />
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block text-[10px]">Revisão</span>
              <span className="font-mono font-bold text-sky-700 text-sm">{project.revision}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleBaixarPlanilha(false)}
              disabled={gerandoPlanilha}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-1.5 disabled:opacity-50"
              title="Planilha Excel com uma aba por tipo de equipamento, listas suspensas e explicação de cada campo"
            >
              {gerandoPlanilha ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />} Planilha padrão
            </button>
            {equipments.length > 0 && (
              <button
                onClick={() => handleBaixarPlanilha(true)}
                disabled={gerandoPlanilha}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5 disabled:opacity-50"
                title="Planilha padrão já preenchida com os equipamentos desta obra (para revisar e importar de volta)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Exportar na planilha
              </button>
            )}
            {podeEditar && (
              <button
                onClick={() => setIsImportOpen(true)}
                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Importar planilha
              </button>
            )}
            <span className="text-xs font-semibold text-slate-500">
              {filteredEquipments.length} de {equipments.length} equipamento(s)
            </span>
            {podeEditarObra && (
              <button
                onClick={() => setIsObraFormOpen(true)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1.5"
                title="UF, altitude, chuveiros automáticos e demais dados usados nas regras"
              >
                <Settings2 className="w-3.5 h-3.5" /> Dados da obra
              </button>
            )}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por TAG, modelo, fabricante..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Filter Type */}
            <div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">Todos os Tipos de Equipamento</option>
                {FAMILIAS.map(f => (
                  <optgroup key={f.id} label={f.nome}>
                    {TIPOS.filter(t => t.familia === f.id).map(t => (
                      <option key={t.id} value={t.id}>{t.nome}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Filter Manufacturer */}
            <div>
              <select
                value={filterManufacturer}
                onChange={(e) => setFilterManufacturer(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">Todos os Fabricantes</option>
                {MANUFACTURERS.map(m => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
              </select>
            </div>

            {/* Filter Status */}
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">Todos os Status</option>
                <option value="approved">Aprovados para Compras</option>
                <option value="pending_review">Em Conferência</option>
                <option value="draft">Rascunhos</option>
              </select>
            </div>

          </div>
        </div>

        {/* Lista de equipamentos em tabela */}
        {filteredEquipments.length > 0 ? (
          <EquipmentTable
            equipments={filteredEquipments}
            obra={project}
            podeEditar={podeEditar}
            onEdit={abrirEdicao}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onViewDataSheet={(eq) => setSelectedForDataSheet(eq)}
          />
        ) : (
          <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-300">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
              <Wind className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              Nenhum equipamento encontrado
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
              Tente alterar os filtros de busca ou cadastre um novo equipamento para esta obra.
            </p>
            {podeEditar && <button
              onClick={abrirNovo}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
            >
              Adicionar Equipamento
            </button>}
          </div>
        )}

      </main>

      {/* Modal de Criação / Edição */}
      <EquipmentModal
        isOpen={isModalOpen && !usaFormularioGenerico}
        onClose={fecharModal}
        onSave={handleCreateOrUpdate}
        equipmentToEdit={editingEquipment}
        allEquipments={equipments}
        podeAprovar={podeAprovar}
        obra={project}
        tipoInicial={tipoNovo}
      />
      <GenericEquipmentModal
        isOpen={isModalOpen && usaFormularioGenerico}
        onClose={fecharModal}
        onSave={handleCreateOrUpdate}
        equipmentToEdit={editingEquipment}
        tipoId={tipoNovo}
        allEquipments={equipments}
        podeAprovar={podeAprovar}
        obra={project}
      />
      <TipoPickerModal aberto={isPickerOpen} onFechar={() => setIsPickerOpen(false)} onEscolher={escolherTipo} />
      <ImportarPlanilhaModal
        aberto={isImportOpen}
        onFechar={() => setIsImportOpen(false)}
        equipamentos={equipments}
        onImportar={handleImportarPlanilha}
        onBaixarModelo={() => handleBaixarPlanilha(false)}
      />

      {/* Modal de Folha de Dados A4 */}
      <DataSheetModal
        isOpen={!!selectedForDataSheet}
        onClose={() => setSelectedForDataSheet(null)}
        equipment={selectedForDataSheet}
        project={project}
      />

      {/* Drawer de Conferência & Checklist */}
      <ChecklistDrawer
        isOpen={isChecklistOpen}
        onClose={() => setIsChecklistOpen(false)}
        equipments={equipments}
        onApproveAll={handleApproveAll}
        onJustificar={handleJustificar}
        obra={project}
        usuario={usuario}
        podeAprovar={podeAprovar}
        podeEditar={podeEditar}
        onSelectEquipment={abrirEdicao}
      />

      {isObraFormOpen && (
        <ObraFormModal aberto obraInicial={project} onFechar={() => setIsObraFormOpen(false)} onSalvar={handleSalvarDadosObra} />
      )}

      {/* Modal de Exportação para o Departamento de Compras */}
      <ExportSummaryModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        project={project}
        equipments={equipments}
      />

    </div>
  );
}
