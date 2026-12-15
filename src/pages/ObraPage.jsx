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
import ExportarPlanilhaModal from '../components/ExportarPlanilhaModal';
import EtapasObra from '../components/EtapasObra';
import EmailModal from '../components/EmailModal';
import RevisoesModal from '../components/RevisoesModal';
import EnviarComprasModal from '../components/EnviarComprasModal';
import TravadoModal from '../components/TravadoModal';
import { criarLote, estaTravado, liberarEdicao, aplicarEdicaoEnviado, situacaoGeral } from '../domain/fluxo/envio';
import { planilhaComprasBase64 } from '../utils/excelExporter';
import { verificarAvanco, avancarEtapa, etapaPorId } from '../domain/fluxo/etapas';
import { camposAlterados, aplicarEdicao, marcarConferido, desmarcarConferido, marcarAprovado, desmarcarAprovado } from '../domain/fluxo/aprovacao';
import { emailMudancaEtapa, emailCobranca, emailRevisao, emailEnvioLote, emailRetiradoDoLote, emailPedidoLiberacao } from '../domain/fluxo/email';
import { TIPOS, FAMILIAS, tipoPorId } from '../domain/tipos/registro';
import { baixarPlanilhaPadrao } from '../domain/planilha/modelo';

import { MANUFACTURERS } from '../data/manufacturers';
import { useObra } from '../dados/useObra';
import {
  salvarObra,
  salvarEquipamento,
  salvarEquipamentosEmLote,
  removerEquipamento,
  registrarEvento
} from '../dados/repositorio';
import { usePerfil } from '../perfis/PerfilContext';
import { Search, Wind, ArrowLeft, Loader2, Settings2, Upload } from 'lucide-react';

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
  const [isExportPlanilhaOpen, setIsExportPlanilhaOpen] = useState(false);
  const [selecionados, setSelecionados] = useState(new Set());
  const [emailAtual, setEmailAtual] = useState(null);
  const [emailSeguinte, setEmailSeguinte] = useState(null);
  const [enviarAberto, setEnviarAberto] = useState(false);
  const [travadoEq, setTravadoEq] = useState(null);
  const podeEnviar = pode('enviarCompras');
  const [revisoesAberto, setRevisoesAberto] = useState(false);
  const linkApp = typeof window !== 'undefined' ? window.location.href : '';
  const podeConferir = pode('conferirEquipamento');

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

  const handleGerarPlanilha = async ({ tipos, comDados }) => {
    try {
      await baixarPlanilhaPadrao({ obra: project, tipos, equipamentos: comDados ? equipments : [] });
    } catch (err) {
      alert('Não foi possível gerar a planilha: ' + err.message);
    }
  };

  const handleImportarPlanilha = async (lista, info) => {
    try {
      await salvarEquipamentosEmLote(obraId, lista, usuario, 'importou planilha padrão:');
      const { cabecalho = {}, prep, arquivo, revisao } = info || {};
      if (!prep) return;
      const porId = new Map(equipments.map((e) => [e.id, e]));
      const registro = {
        rev: cabecalho.revisao || project.revision || 'R00',
        em: new Date().toISOString(),
        por: usuario.nome,
        arquivo: arquivo || '',
        projetista: cabecalho.projetista || '',
        descricao: cabecalho.descricao || '',
        novos: prep.novos.map((e) => e.tag),
        alterados: prep.atualizados.map((e) => ({ tag: porId.get(e.id)?.tag || e.tag, mudancas: prep.mudancas[e.id] || [] })),
        ausentes: prep.ausentes.map((e) => e.tag)
      };
      clearTimeout(timerRef.current);
      const obraNova = {
        ...project,
        revision: revisao?.situacao === 'nova' ? cabecalho.revisao : project.revision,
        revisoes: [...(project.revisoes || []), registro]
      };
      const salva = await salvarObra(obraNova, usuario);
      setProjectLocal(salva);
      const emailRev = registro.alterados.length || registro.novos.length
        ? { titulo: `Avisar a equipe: revisão ${registro.rev}`, email: emailRevisao({ obra: salva, revisao: registro, link: linkApp }) }
        : null;
      if (prep.retiradosDoLote?.length) {
        const motivoDe = new Map(equipments.filter((e) => e.liberacao).map((e) => [e.tag, e.liberacao.motivo]));
        setEmailAtual({ titulo: 'Avisar Compras: itens alterados após o envio', email: emailRetiradoDoLote({ obra: salva, itens: prep.retiradosDoLote.map((i) => ({ ...i, motivo: motivoDe.get(i.tag) })), usuario, link: linkApp }) });
        setEmailSeguinte(emailRev);
      } else if (emailRev) setEmailAtual(emailRev);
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
    const antes = editingEquipment ? equipments.find((e) => e.id === editingEquipment.id) || editingEquipment : null;
    if (antes && estaTravado(antes)) {
      alert('Este equipamento já foi enviado para Compras e está travado. Peça a liberação do gerente.');
      return;
    }
    const mudouTecnico = !!antes && camposAlterados(antes, formData).length > 0;
    let dados = aplicarEdicao(antes, { ...formData });
    const querAprovar = dados.status === 'approved' && antes?.status !== 'approved';
    if (querAprovar) {
      const r = podeAprovar ? marcarAprovado({ ...dados, conferido: dados.conferido || null }, usuario, project) : { ok: false, motivo: 'Somente o perfil Aprovador pode aprovar.' };
      if (r.ok) dados = r.eq;
      else {
        alert(`Não foi possível aprovar: ${r.motivo}\n\nO item foi salvo como "Em conferência".`);
        dados = { ...dados, status: 'pending_review', aprovado: null };
      }
    } else if (dados.status !== 'approved') {
      dados = { ...dados, aprovado: null };
    }
    const envio = aplicarEdicaoEnviado(antes, dados, mudouTecnico);
    dados = envio.eq;
    try {
      await salvarEquipamento(obraId, antes ? { ...dados, id: antes.id } : dados, usuario);
      setIsModalOpen(false);
      setEditingEquipment(null);
      if (envio.saiuDoLote) {
        setEmailAtual({
          titulo: 'Avisar Compras: item alterado após o envio',
          email: emailRetiradoDoLote({ obra: project, itens: [{ tag: dados.tag, lote: antes.lote.numero, motivo: antes.liberacao?.motivo }], usuario, link: linkApp })
        });
      }
    } catch (err) {
      avisarErro(err);
    }
  };

  // Ticagens Conferido / Aprovado
  const aplicarMarcacao = async (lista, fn, acao) => {
    const ok = [];
    const falhas = [];
    for (const eq of lista) {
      const r = fn(eq);
      if (r.ok) ok.push(r.eq);
      else falhas.push(`• ${eq.tag}: ${r.motivo.split('\n')[0]}`);
    }
    if (ok.length === 1 && lista.length === 1) await salvarEquipamento(obraId, ok[0], usuario).catch(avisarErro);
    else if (ok.length) await salvarEquipamentosEmLote(obraId, ok, usuario, acao).catch(avisarErro);
    if (falhas.length) alert(`${falhas.length} item(ns) não foram marcados:\n\n${falhas.slice(0, 20).join('\n')}`);
    return ok.length;
  };

  const handleConferir = (eq, marcar) => {
    if (!podeConferir) return;
    return aplicarMarcacao([eq], (e) => (marcar ? marcarConferido(e, usuario) : desmarcarConferido(e)), marcar ? 'conferiu' : 'desmarcou conferido de');
  };

  const handleAprovar = (eq, marcar) => {
    if (!podeAprovar) return;
    return aplicarMarcacao([eq], (e) => (marcar ? marcarAprovado(e, usuario, project) : desmarcarAprovado(e)), marcar ? 'aprovou' : 'desaprovou');
  };

  const selecionadosLista = () => equipments.filter((e) => selecionados.has(e.id));

  const conferirSelecionados = async () => {
    await aplicarMarcacao(selecionadosLista().filter((e) => !e.conferido && e.status !== 'approved'), (e) => marcarConferido(e, usuario), 'conferiu em lote');
    setSelecionados(new Set());
  };

  const aprovarSelecionados = async () => {
    await aplicarMarcacao(selecionadosLista().filter((e) => e.status !== 'approved'), (e) => marcarAprovado(e, usuario, project), 'aprovou em lote');
    setSelecionados(new Set());
  };

  // Etapas da obra
  const handleAvancarEtapa = async () => {
    const av = verificarAvanco(project, equipments);
    if (!av.ok) return alert(av.motivo);
    if (!confirm(`Avançar a obra para a etapa "${av.proxima.nome}"?`)) return;
    clearTimeout(timerRef.current);
    try {
      const nova = await salvarObra(avancarEtapa(project, usuario), usuario);
      await registrarEvento({ obraId, objeto: 'obra', objetoId: obraId, acao: `avançou para a etapa ${av.proxima.nome}` }, usuario);
      setProjectLocal(nova);
      setEmailAtual({ titulo: `Avisar a equipe: etapa ${etapaPorId(nova.etapa).nome}`, email: emailMudancaEtapa({ obra: nova, equipamentos: equipments, usuario, link: linkApp }) });
    } catch (err) {
      avisarErro(err);
    }
  };

  // Envio para Compras em lotes
  const handleEnviarLote = async ({ ids, nome, dataNecessaria, observacao }) => {
    const lista = equipments.filter((e) => ids.includes(e.id));
    const r = criarLote(project, lista, { nome, dataNecessaria, observacao }, usuario);
    if (!r.ok) return alert(r.motivo);
    clearTimeout(timerRef.current);
    try {
      await salvarEquipamentosEmLote(obraId, r.equipamentos, usuario, `enviou para Compras (${r.lote.nome}):`);
      const salva = await salvarObra(r.obra, usuario);
      await registrarEvento({ obraId, objeto: 'obra', objetoId: obraId, acao: `enviou o ${r.lote.nome} para Compras (${r.equipamentos.length} itens, necessário em ${dataNecessaria})` }, usuario);
      setProjectLocal(salva);
      setEnviarAberto(false);
      setSelecionados(new Set());
      let anexos = [];
      try {
        const p = planilhaComprasBase64({ ...salva, revision: `${salva.revision || 'R00'}_Lote${r.lote.numero}` }, r.equipamentos);
        anexos = [{ nome: p.fileName, base64: p.base64 }];
      } catch (err) {
        alert('O lote foi registrado, mas a planilha não foi gerada: ' + err.message);
      }
      setEmailAtual({ titulo: `Avisar Compras: ${r.lote.nome}`, email: { ...emailEnvioLote({ obra: salva, lote: r.lote, equipamentos: r.equipamentos, usuario, link: linkApp }), anexos } });
    } catch (err) {
      avisarErro(err);
    }
  };

  const handleLiberar = async (eq, motivo) => {
    const r = liberarEdicao(eq, usuario, motivo);
    if (!r.ok) return alert(r.motivo);
    await salvarEquipamento(obraId, r.eq, usuario).catch(avisarErro);
    setTravadoEq(null);
  };

  const handlePedirLiberacao = (eq, motivo) => {
    setTravadoEq(null);
    setEmailAtual({ titulo: `Pedir liberação: ${eq.tag}`, email: emailPedidoLiberacao({ obra: project, equipamento: eq, usuario, motivo, link: linkApp }) });
  };

  const handleCobrar = () => {
    setEmailAtual({ titulo: 'Cobrança da etapa', email: emailCobranca({ obra: project, equipamentos: equipments, link: linkApp }) });
  };

  const handleDuplicate = async (equipment) => {
    if (!podeEditar) return;
    const { id, criadoEm, lote, liberacao, historicoLotes, compra, ...resto } = equipment;
    await salvarEquipamento(obraId, { ...resto, tag: `${equipment.tag}-COPIA`, status: 'pending_review', conferido: null, aprovado: null }, usuario).catch(avisarErro);
  };

  const handleDelete = async (id) => {
    if (!podeEditar) return;
    const eq = equipments.find((e) => e.id === id);
    if (eq?.lote || eq?.compra) return alert('Equipamento já enviado para Compras não pode ser excluído.');
    if (confirm('Tem certeza que deseja remover este equipamento da seleção?')) {
      await removerEquipamento(obraId, id, usuario).catch(avisarErro);
    }
  };

  const handleApproveAll = async () => {
    if (!podeAprovar) return;
    const lista = equipments.filter((e) => e.status !== 'approved' && e.conferido && e.conferido.por !== usuario.nome && avaliar(e, project).podeAprovar);
    if (lista.length === 0) {
      alert('Nenhum item pronto: para aprovar, o item precisa estar Conferido por outra pessoa e sem pendências.');
      return;
    }
    await aplicarMarcacao(lista, (e) => marcarAprovado(e, usuario, project), 'aprovou em lote (sem pendências)');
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
    const matchesStatus = filterStatus === 'all' || situacaoGeral(eq) === filterStatus;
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
        onOpenPlanilha={() => setIsExportPlanilhaOpen(true)}
        equipments={equipments}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        podeEditar={podeEditar}
        podeEditarObra={podeEditarObra}
        podeExportar={pode('exportarCompras')}
        podeJson={pode('importarExportarJson')}
        podeEnviar={podeEnviar}
        onOpenEnviar={() => setEnviarAberto(true)}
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

        <EtapasObra
          obra={project}
          equipamentos={equipments}
          pode={pode}
          onAvancar={handleAvancarEtapa}
          onCobrar={handleCobrar}
          onRevisoes={() => setRevisoesAberto(true)}
        />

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
                <option value="comprado">Comprados</option>
                <option value="enviado">Enviados p/ Compras</option>
                <option value="aprovado">Aprovados (aguardando envio)</option>
                <option value="conferido">Conferidos (aguardando aprovação)</option>
                <option value="em_conferencia">Em conferência</option>
                <option value="rascunho">Rascunhos</option>
              </select>
            </div>

          </div>
        </div>

        {/* Lista de equipamentos em tabela */}
        {filteredEquipments.length > 0 ? (
          <>
          {selecionados.size > 0 && (
            <div className="bg-sky-900 text-white rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold mr-2">{selecionados.size} selecionado(s)</span>
              {podeConferir && <button onClick={conferirSelecionados} className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 rounded-lg font-bold">Marcar como conferidos</button>}
              {podeAprovar && <button onClick={aprovarSelecionados} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold">Aprovar selecionados</button>}
              {podeEnviar && <button onClick={() => setEnviarAberto(true)} className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 rounded-lg font-bold">Enviar selecionados para Compras</button>}
              <button onClick={() => setSelecionados(new Set())} className="px-3 py-1.5 hover:bg-sky-800 rounded-lg font-bold ml-auto">Limpar seleção</button>
            </div>
          )}
          <EquipmentTable
            equipments={filteredEquipments}
            obra={project}
            podeEditar={podeEditar}
            podeConferir={podeConferir}
            podeAprovar={podeAprovar}
            onConferir={handleConferir}
            onAprovar={handleAprovar}
            selecionados={selecionados}
            onSelecionar={podeConferir || podeAprovar ? (ids) => setSelecionados(new Set(ids)) : undefined}
            onEdit={abrirEdicao}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onViewDataSheet={(eq) => setSelectedForDataSheet(eq)}
            onTravado={(eq) => setTravadoEq(eq)}
          />
          </>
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
      <EmailModal
        email={emailAtual?.email}
        titulo={emailAtual?.titulo}
        onFechar={() => {
          setEmailAtual(emailSeguinte);
          setEmailSeguinte(null);
        }}
        onEditarEquipe={podeEditarObra ? () => { setEmailAtual(null); setIsObraFormOpen(true); } : undefined}
      />
      <EnviarComprasModal
        aberto={enviarAberto}
        obra={project}
        equipamentos={equipments}
        selecionadosIds={[...selecionados]}
        onFechar={() => setEnviarAberto(false)}
        onEnviar={handleEnviarLote}
        onSoExportar={() => {
          setEnviarAberto(false);
          setIsExportModalOpen(true);
        }}
      />
      <TravadoModal
        equipamento={travadoEq}
        podeLiberar={pode('liberarEdicao')}
        onFechar={() => setTravadoEq(null)}
        onLiberar={handleLiberar}
        onPedir={handlePedirLiberacao}
      />
      <RevisoesModal aberto={revisoesAberto} obra={project} onFechar={() => setRevisoesAberto(false)} />
      <TipoPickerModal aberto={isPickerOpen} onFechar={() => setIsPickerOpen(false)} onEscolher={escolherTipo} />
      <ImportarPlanilhaModal
        aberto={isImportOpen}
        onFechar={() => setIsImportOpen(false)}
        equipamentos={equipments}
        obra={project}
        onImportar={handleImportarPlanilha}
        onBaixarModelo={() => {
          setIsImportOpen(false);
          setIsExportPlanilhaOpen(true);
        }}
      />
      <ExportarPlanilhaModal
        aberto={isExportPlanilhaOpen}
        onFechar={() => setIsExportPlanilhaOpen(false)}
        equipamentos={equipments}
        onGerar={handleGerarPlanilha}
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
