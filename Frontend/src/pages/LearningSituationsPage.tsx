import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, downloadFileFromApi } from '../services/api';
import {
  STATUS_LABELS,
  STRATEGY_LABELS,
  type CurricularUnit,
  type LearningSituation,
  type LearningStrategy,
  type Modality,
  type SaStatus,
} from '../types/aia';

const STATUS_BADGE: Record<SaStatus, string> = {
  RASCUNHO: 'bg-slate-100 text-slate-700',
  EM_VALIDACAO: 'bg-amber-100 text-amber-800',
  AJUSTE_SOLICITADO: 'bg-red-100 text-red-700',
  APROVADA: 'bg-emerald-100 text-emerald-800',
};

export function LearningSituationsPage() {
  const navigate = useNavigate();

  const [sas, setSas] = useState<LearningSituation[]>([]);
  const [units, setUnits] = useState<CurricularUnit[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [search, setSearch] = useState('');
  const [filterUnitId, setFilterUnitId] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Modal Gerar SA (Agentes 3 + 4 + 3B)
  const [showGenModal, setShowGenModal] = useState(false);
  const [unitId, setUnitId] = useState('');
  const [strategy, setStrategy] =
    useState<LearningStrategy>('SITUACAO_PROBLEMA');
  const [workloadHours, setWorkloadHours] = useState(8);
  const [modality, setModality] = useState<Modality>('PRESENCIAL');
  const [executionPeriod, setExecutionPeriod] = useState('Semana 1');
  const [classProfile, setClassProfile] = useState('');
  const [customInstructions, setCustomInstructions] = useState('');
  const [caseScenarioContext, setCaseScenarioContext] = useState('');
  const [evidenceType, setEvidenceType] = useState('');
  const [dilemmaComplexity, setDilemmaComplexity] = useState('INTERMEDIARIA');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterUnitId) params.unitId = filterUnitId;
      if (filterStatus) params.status = filterStatus;

      const [saRes, unitRes] = await Promise.all([
        api.get<LearningSituation[]>('/learning-situations', { params }),
        api.get<CurricularUnit[]>('/curricular-units'),
      ]);
      setSas(saRes.data);
      setUnits(unitRes.data);
      if (!unitId && unitRes.data.length > 0) {
        setUnitId(unitRes.data[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [filterUnitId, filterStatus]);

  function handleStrategyChange(next: LearningStrategy) {
    setStrategy(next);
    if (next === 'PROJETO_INTEGRADOR' || next === 'PESQUISA_APLICADA') {
      if (workloadHours < 20) setWorkloadHours(20);
    } else if (workloadHours > 16) {
      setWorkloadHours(8);
    }
  }

  async function handleGenerateSa(e: FormEvent) {
    e.preventDefault();
    if (!unitId) {
      setGenError('Selecione uma Unidade Curricular.');
      return;
    }
    setGenError('');
    setGenerating(true);
    try {
      const { data } = await api.post<LearningSituation>(
        '/learning-situations/generate',
        {
          unitId,
          strategy,
          workloadHours: Number(workloadHours),
          modality,
          executionPeriod: executionPeriod.trim() || undefined,
          classProfile: classProfile.trim() || undefined,
          customInstructions: customInstructions.trim() || undefined,
          ...(strategy === 'ESTUDO_DE_CASO'
            ? {
                caseScenarioContext: caseScenarioContext.trim() || undefined,
                evidenceType: evidenceType.trim() || undefined,
                dilemmaComplexity,
              }
            : {}),
        },
      );
      setShowGenModal(false);
      navigate(`/situacoes/${data.id}`);
    } catch (err: any) {
      setGenError(
        err?.response?.data?.message ||
          'Erro ao gerar Situação de Aprendizagem com os Agentes MSEP.',
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDownload(sa: LearningSituation) {
    setDownloadingId(sa.id);
    try {
      await downloadFileFromApi(
        `/docx-export/sa/${sa.id}`,
        `SA_${sa.strategy}.docx`,
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Excluir permanentemente esta Situação de Aprendizagem?'))
      return;
    await api.delete(`/learning-situations/${id}`);
    await loadData();
  }

  const filteredSas = sas.filter((sa) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      sa.title.toLowerCase().includes(term) ||
      sa.unit?.unitName.toLowerCase().includes(term) ||
      sa.unit?.courseName.toLowerCase().includes(term)
    );
  });

  const isLongHorizon =
    strategy === 'PROJETO_INTEGRADOR' || strategy === 'PESQUISA_APLICADA';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Situações de Aprendizagem
          </h2>
          <p className="text-sm text-slate-500">
            Gere, revise, audite pela MSEP, valide com a coordenação e exporte em .docx oficial.
          </p>
        </div>
        <button
          onClick={() => {
            setGenError('');
            setShowGenModal(true);
          }}
          disabled={units.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Gerar Nova SA (IA)
        </button>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, curso ou UC..."
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
          />
        </div>

        <div className="relative">
          <Filter className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <select
            value={filterUnitId}
            onChange={(e) => setFilterUnitId(e.target.value)}
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-[#004B87]"
          >
            <option value="">Todas as Unidades Curriculares</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.unitName} ({u.courseName})
              </option>
            ))}
          </select>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-[#004B87]"
        >
          <option value="">Todos os Status</option>
          <option value="RASCUNHO">Rascunho</option>
          <option value="EM_VALIDACAO">Em Validação</option>
          <option value="AJUSTE_SOLICITADO">Ajuste Solicitado</option>
          <option value="APROVADA">Aprovada</option>
        </select>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Carregando Situações de Aprendizagem...
        </div>
      ) : filteredSas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Nenhuma Situação de Aprendizagem encontrada com os filtros atuais.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSas.map((sa) => {
            const audit = sa.msepAuditReport;
            return (
              <div
                key={sa.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-300 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#004B87]">
                      {STRATEGY_LABELS[sa.strategy]}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${STATUS_BADGE[sa.status]}`}
                    >
                      {STATUS_LABELS[sa.status]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                      <Clock className="w-3.5 h-3.5" />
                      {sa.workloadHours}h • {sa.modality}
                    </span>
                    {audit && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          audit.approved
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {audit.approved ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        MSEP {audit.score}/100
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/situacoes/${sa.id}`}
                    className="block text-base font-bold text-slate-900 hover:text-[#004B87] transition-colors truncate"
                  >
                    {sa.title}
                  </Link>

                  <p className="text-xs text-slate-500">
                    {sa.unit?.courseName} — <strong>{sa.unit?.unitName}</strong>{' '}
                    • Docente: {sa.docente?.name || '-'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/situacoes/${sa.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir / Editar
                  </Link>
                  <button
                    onClick={() => handleDownload(sa)}
                    disabled={downloadingId === sa.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#004B87] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === sa.id ? '...' : '.docx'}
                  </button>
                  <button
                    onClick={() => handleDelete(sa.id)}
                    title="Excluir SA"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Gerar SA com Agentes 3 + 4 (+ 3B para Estudo de Caso) */}
      {showGenModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#004B87]" />
                <h3 className="text-lg font-bold text-slate-900">
                  Gerar Situação de Aprendizagem (Agentes 3 + 4)
                </h3>
              </div>
              <button
                onClick={() => !generating && setShowGenModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateSa} className="p-6 space-y-4">
              {genError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                  {genError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unidade Curricular *
                </label>
                <select
                  required
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.courseName} — {u.unitName} ({u.totalWorkloadHours}h)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Estratégia Desafiadora MSEP *
                  </label>
                  <select
                    value={strategy}
                    onChange={(e) =>
                      handleStrategyChange(e.target.value as LearningStrategy)
                    }
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="SITUACAO_PROBLEMA">
                      Situação-Problema (Curto Prazo)
                    </option>
                    <option value="ESTUDO_DE_CASO">
                      Estudo de Caso (Curto Prazo)
                    </option>
                    <option value="PROJETO_INTEGRADOR">
                      Projeto Integrador (Longo Prazo)
                    </option>
                    <option value="PESQUISA_APLICADA">
                      Pesquisa Aplicada (Longo Prazo)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Carga Horária da SA (horas) *
                  </label>
                  <input
                    type="number"
                    min={2}
                    required
                    value={workloadHours}
                    onChange={(e) => setWorkloadHours(Number(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="text-xs px-3.5 py-2.5 rounded-xl bg-blue-50 text-[#003366] border border-blue-100">
                {isLongHorizon ? (
                  <>
                    <strong>Longo Prazo (Rubricas de 4 níveis):</strong> recomendado
                    a partir de 20h com entregas intermediárias e marcos espaçados.
                  </>
                ) : (
                  <>
                    <strong>Curto Prazo (Escala de Cotejo):</strong> ideal para
                    blocos rápidos de aula (4h a 16h) com foco em solução imediata.
                  </>
                )}
              </div>

              {/* Calibração exclusiva para Estudo de Caso (Agente 3B) */}
              {strategy === 'ESTUDO_DE_CASO' && (
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 space-y-3">
                  <p className="text-xs font-bold text-indigo-900 uppercase">
                    Calibração do Estudo de Caso (Agente 3B — Dossiê + Nota de Ensino)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cenário Industrial (Opcional)
                      </label>
                      <input
                        value={caseScenarioContext}
                        onChange={(e) => setCaseScenarioContext(e.target.value)}
                        placeholder="Ex: Oficina de manutenção pesada / Planta de beneficiamento"
                        className="w-full px-3 py-2 border border-indigo-200 bg-white rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Complexidade do Dilema
                      </label>
                      <select
                        value={dilemmaComplexity}
                        onChange={(e) => setDilemmaComplexity(e.target.value)}
                        className="w-full px-3 py-2 border border-indigo-200 bg-white rounded-xl text-xs"
                      >
                        <option value="BASICA">
                          Básica (causa direta e evidente)
                        </option>
                        <option value="INTERMEDIARIA">
                          Intermediária (múltiplas evidências)
                        </option>
                        <option value="AVANCADA">
                          Avançada (dilema técnico-operacional)
                        </option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tipo de Evidências Técnicas Desejadas (Opcional)
                    </label>
                    <input
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value)}
                      placeholder="Ex: Check-list pré-uso, leituras de pressão hidráulica, relato de turno e PT"
                      className="w-full px-3 py-2 border border-indigo-200 bg-white rounded-xl text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Modalidade
                  </label>
                  <select
                    value={modality}
                    onChange={(e) => setModality(e.target.value as Modality)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="PRESENCIAL">Presencial</option>
                    <option value="HIBRIDA">Híbrida</option>
                    <option value="EAD">EaD</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Período de Realização
                  </label>
                  <input
                    value={executionPeriod}
                    onChange={(e) => setExecutionPeriod(e.target.value)}
                    placeholder="Ex: Semanas 1 e 2"
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Perfil da Turma (Opcional)
                </label>
                <input
                  value={classProfile}
                  onChange={(e) => setClassProfile(e.target.value)}
                  placeholder="Ex: Aprendizes industriais / Operadores em qualificação"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instruções Adicionais do Instrutor (Opcional)
                </label>
                <textarea
                  rows={3}
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="Ex: Contextualizar em planta de mineração / oficina mecânica / aplicar NR-12..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => setShowGenModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {generating
                    ? strategy === 'ESTUDO_DE_CASO'
                      ? 'Redigindo SA, Auditando e Gerando Dossiê...'
                      : 'Redigindo e Auditando via MSEP...'
                    : 'Gerar e Auditar SA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}