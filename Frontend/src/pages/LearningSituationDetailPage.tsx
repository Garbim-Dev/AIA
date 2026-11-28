import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  Save,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api, downloadFileFromApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  STATUS_LABELS,
  STRATEGY_LABELS,
  type LearningSituation,
  type LearningStrategy,
  type Modality,
} from '../types/aia';

type TabKey = 'plano' | 'mediacao' | 'criterios' | 'aulas' | 'auditoria';

const splitLines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export function LearningSituationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isCoordinator } = useAuth();

  const [sa, setSa] = useState<LearningSituation | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('plano');

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Campos editáveis
  const [title, setTitle] = useState('');
  const [strategy, setStrategy] =
    useState<LearningStrategy>('SITUACAO_PROBLEMA');
  const [workloadHours, setWorkloadHours] = useState(8);
  const [modality, setModality] = useState<Modality>('PRESENCIAL');
  const [executionPeriod, setExecutionPeriod] = useState('');
  const [contextualization, setContextualization] = useState('');
  const [challenge, setChallenge] = useState('');
  const [expectedResults, setExpectedResults] = useState('');
  const [basicCapsText, setBasicCapsText] = useState('');
  const [techCapsText, setTechCapsText] = useState('');
  const [socioCapsText, setSocioCapsText] = useState('');
  const [knowledgeText, setKnowledgeText] = useState('');
  const [teachingStrategies, setTeachingStrategies] = useState('');
  const [eadStrategies, setEadStrategies] = useState('');
  const [didacticResources, setDidacticResources] = useState('');
  const [pedagogicalEnvironments, setPedagogicalEnvironments] = useState('');
  const [evaluationInstruments, setEvaluationInstruments] = useState('');
  const [bibliographicReferences, setBibliographicReferences] = useState('');

  // Parecer da Coordenação
  const [coordinatorNotes, setCoordinatorNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

  function hydrateForm(data: LearningSituation) {
    setSa(data);
    setTitle(data.title || '');
    setStrategy(data.strategy);
    setWorkloadHours(data.workloadHours);
    setModality(data.modality);
    setExecutionPeriod(data.executionPeriod || '');
    setContextualization(data.contextualization || '');
    setChallenge(data.challenge || '');
    setExpectedResults(data.expectedResults || '');
    setBasicCapsText((data.basicCapabilities || []).join('\n'));
    setTechCapsText((data.technicalCapabilities || []).join('\n'));
    setSocioCapsText((data.socioemotionalCapabilities || []).join('\n'));
    setKnowledgeText((data.knowledgeItems || []).join('\n'));
    setTeachingStrategies(data.teachingStrategies || '');
    setEadStrategies(data.eadStrategies || '');
    setDidacticResources(data.didacticResources || '');
    setPedagogicalEnvironments(data.pedagogicalEnvironments || '');
    setEvaluationInstruments(data.evaluationInstruments || '');
    setBibliographicReferences(data.bibliographicReferences || '');
    setCoordinatorNotes(data.coordinatorNotes || '');
  }

  async function loadSa() {
    if (!id) return;
    setLoading(true);
    try {
      const { data } = await api.get<LearningSituation>(
        `/learning-situations/${id}`,
      );
      hydrateForm(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSa();
  }, [id]);

  async function handleSave() {
    if (!id) return;
    setSaving(true);
    setFeedbackMsg('');
    try {
      await api.patch(`/learning-situations/${id}`, {
        title,
        strategy,
        workloadHours: Number(workloadHours),
        modality,
        executionPeriod,
        contextualization,
        challenge,
        expectedResults,
        basicCapabilities: splitLines(basicCapsText),
        technicalCapabilities: splitLines(techCapsText),
        socioemotionalCapabilities: splitLines(socioCapsText),
        knowledgeItems: splitLines(knowledgeText),
        teachingStrategies,
        eadStrategies,
        didacticResources,
        pedagogicalEnvironments,
        evaluationInstruments,
        bibliographicReferences,
      });
      await loadSa();
      setFeedbackMsg('Alterações salvas no banco de dados.');
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erro ao salvar alterações.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitValidation() {
    if (!id) return;
    setSubmitting(true);
    try {
      await api.patch(`/learning-situations/${id}/submit`);
      await loadSa();
      setFeedbackMsg('SA enviada para validação da Coordenação Pedagógica.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCoordinatorReview(
    decision: 'APROVADA' | 'AJUSTE_SOLICITADO',
  ) {
    if (!id) return;
    setReviewing(true);
    try {
      await api.patch(`/learning-situations/${id}/review`, {
        decision,
        coordinatorNotes: coordinatorNotes.trim() || undefined,
      });
      await loadSa();
      setFeedbackMsg(
        decision === 'APROVADA'
          ? 'Situação de Aprendizagem aprovada com sucesso.'
          : 'Solicitação de ajuste registrada para o docente.',
      );
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erro ao registrar parecer.');
    } finally {
      setReviewing(false);
    }
  }

  async function handleDownloadDocx() {
    if (!sa) return;
    setDownloading(true);
    try {
      await downloadFileFromApi(
        `/docx-export/sa/${sa.id}`,
        `SA_${sa.strategy}.docx`,
      );
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
        Carregando Situação de Aprendizagem...
      </div>
    );
  }

  if (!sa) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
        Situação de Aprendizagem não encontrada.
      </div>
    );
  }

  const matrix = sa.evaluationCriteriaMatrix;
  const criteriaSum =
    matrix?.criteria?.reduce((acc, c) => acc + (Number(c.weight) || 0), 0) ?? 0;
  const lessons = sa.lessonPlanConsolidation || [];
  const lessonsHoursSum = lessons.reduce(
    (acc, l) => acc + (Number(l.hours) || 0),
    0,
  );
  const audit = sa.msepAuditReport;

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/situacoes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004B87] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para Situações de Aprendizagem
          </Link>
          <h2 className="text-2xl font-bold text-slate-900">{sa.title}</h2>
          <p className="text-xs text-slate-500">
            {sa.unit?.courseName} • {sa.unit?.moduleName} •{' '}
            <strong>{sa.unit?.unitName}</strong> • Docente:{' '}
            {sa.docente?.name || '-'}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#004B87]">
              {STRATEGY_LABELS[sa.strategy]} ({sa.workloadHours}h)
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
              Status: {STATUS_LABELS[sa.status]}
            </span>
            {audit && (
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                  audit.approved
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                Auditoria MSEP: {audit.score}/100
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Salvar Alterações
          </button>

          {(sa.status === 'RASCUNHO' || sa.status === 'AJUSTE_SOLICITADO') && (
            <button
              onClick={handleSubmitValidation}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Enviar p/ Validação
            </button>
          )}

          <button
            onClick={handleDownloadDocx}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Gerando...' : 'Exportar .docx'}
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-4 py-3 rounded-xl">
          {feedbackMsg}
        </div>
      )}

      {/* Aviso de parecer da coordenação para o docente */}
      {sa.coordinatorNotes && !isCoordinator && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
          <p className="font-bold">
            Parecer da Coordenação ({sa.validatedBy?.name || 'Coordenação'}):
          </p>
          <p className="mt-1 whitespace-pre-line">{sa.coordinatorNotes}</p>
        </div>
      )}

      {/* Painel exclusivo da Coordenação Pedagógica / Admin */}
      {isCoordinator && (
        <div className="bg-white border-2 border-[#004B87]/20 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#004B87] font-bold text-sm">
            <ShieldCheck className="w-5 h-5" />
            Validação da Coordenação Pedagógica / Técnica
          </div>
          <textarea
            rows={2}
            value={coordinatorNotes}
            onChange={(e) => setCoordinatorNotes(e.target.value)}
            placeholder="Registre observações técnicas ou orientações de ajuste para o docente..."
            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleCoordinatorReview('APROVADA')}
              disabled={reviewing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Aprovar SA
            </button>
            <button
              onClick={() => handleCoordinatorReview('AJUSTE_SOLICITADO')}
              disabled={reviewing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              Solicitar Ajuste
            </button>
          </div>
        </div>
      )}

      {/* Navegação por Abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            ['plano', '1. Plano da SA'],
            ['mediacao', '2. Mediação e Recursos'],
            ['criterios', '3. Matriz de Critérios'],
            ['aulas', '4. Plano de Aula'],
            ['auditoria', '5. Auditoria MSEP'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === key
                ? 'bg-[#004B87] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ABA 1: PLANO DA SA */}
      {activeTab === 'plano' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Título da Situação de Aprendizagem
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estratégia
              </label>
              <select
                value={strategy}
                onChange={(e) =>
                  setStrategy(e.target.value as LearningStrategy)
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                <option value="SITUACAO_PROBLEMA">Situação-Problema</option>
                <option value="ESTUDO_DE_CASO">Estudo de Caso</option>
                <option value="PROJETO_INTEGRADOR">Projeto Integrador</option>
                <option value="PESQUISA_APLICADA">Pesquisa Aplicada</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CH (h)
                </label>
                <input
                  type="number"
                  min={2}
                  value={workloadHours}
                  onChange={(e) => setWorkloadHours(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Modalidade
                </label>
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value as Modality)}
                  className="w-full px-2 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="PRESENCIAL">Presencial</option>
                  <option value="HIBRIDA">Híbrida</option>
                  <option value="EAD">EaD</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Período
                </label>
                <input
                  value={executionPeriod}
                  onChange={(e) => setExecutionPeriod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contextualização
            </label>
            <textarea
              rows={5}
              value={contextualization}
              onChange={(e) => setContextualization(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Desafio
            </label>
            <textarea
              rows={5}
              value={challenge}
              onChange={(e) => setChallenge(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Resultados / Entregas Esperadas
            </label>
            <textarea
              rows={4}
              value={expectedResults}
              onChange={(e) => setExpectedResults(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Capacidades Técnicas (1 por linha)
              </label>
              <textarea
                rows={4}
                value={techCapsText}
                onChange={(e) => setTechCapsText(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Capacidades Básicas (1 por linha)
              </label>
              <textarea
                rows={4}
                value={basicCapsText}
                onChange={(e) => setBasicCapsText(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Capacidades Socioemocionais (1 por linha)
              </label>
              <textarea
                rows={3}
                value={socioCapsText}
                onChange={(e) => setSocioCapsText(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Conhecimentos (1 por linha)
              </label>
              <textarea
                rows={3}
                value={knowledgeText}
                onChange={(e) => setKnowledgeText(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: MEDIAÇÃO E RECURSOS */}
      {activeTab === 'mediacao' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Estratégias de Ensino e Mediação (Feuerstein)
            </label>
            <textarea
              rows={6}
              value={teachingStrategies}
              onChange={(e) => setTeachingStrategies(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Estratégias e Intervenções Mediadoras para EaD / Híbrido
            </label>
            <textarea
              rows={3}
              value={eadStrategies}
              onChange={(e) => setEadStrategies(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Recursos Didáticos
              </label>
              <textarea
                rows={4}
                value={didacticResources}
                onChange={(e) => setDidacticResources(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ambientes Pedagógicos (inclui adequação PcD)
              </label>
              <textarea
                rows={4}
                value={pedagogicalEnvironments}
                onChange={(e) => setPedagogicalEnvironments(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Instrumentos e Técnicas de Avaliação
            </label>
            <textarea
              rows={4}
              value={evaluationInstruments}
              onChange={(e) => setEvaluationInstruments(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Referências Bibliográficas
            </label>
            <textarea
              rows={4}
              value={bibliographicReferences}
              onChange={(e) => setBibliographicReferences(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>
      )}

      {/* ABA 3: MATRIZ DE CRITÉRIOS */}
      {activeTab === 'criterios' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900">
                Matriz de Critérios de Avaliação (
                {matrix?.method === 'GRADUAL'
                  ? 'Método Gradual — Rubricas de 4 Níveis'
                  : 'Método Dicotômico — Escala de Cotejo'}
                )
              </h3>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-[#004B87]">
              Soma dos pesos: {criteriaSum.toFixed(2)} / 10.00
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3">Nº</th>
                  <th className="p-3">Vertente</th>
                  <th className="p-3">Critério / Capacidade</th>
                  {matrix?.method === 'GRADUAL' && (
                    <>
                      <th className="p-3">Nível 1</th>
                      <th className="p-3">Nível 2</th>
                      <th className="p-3">Nível 3</th>
                      <th className="p-3">Nível 4</th>
                    </>
                  )}
                  <th className="p-3 text-right">Peso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(matrix?.criteria || []).map((c) => (
                  <tr key={c.number} className="align-top hover:bg-slate-50/70">
                    <td className="p-3 font-bold">{c.number}</td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {c.type === 'PROCESSO_EXECUCAO'
                          ? 'Processo'
                          : 'Produto'}
                      </span>
                    </td>
                    <td className="p-3 min-w-[240px]">
                      <p className="font-medium text-slate-900">
                        {c.description}
                      </p>
                      <p className="text-slate-500 mt-1">
                        Cap.: {c.capabilityRef}
                      </p>
                    </td>
                    {matrix?.method === 'GRADUAL' && (
                      <>
                        <td className="p-3 min-w-[150px]">
                          {c.rubrics?.level1 || '-'}
                        </td>
                        <td className="p-3 min-w-[150px]">
                          {c.rubrics?.level2 || '-'}
                        </td>
                        <td className="p-3 min-w-[150px]">
                          {c.rubrics?.level3 || '-'}
                        </td>
                        <td className="p-3 min-w-[150px]">
                          {c.rubrics?.level4 || '-'}
                        </td>
                      </>
                    )}
                    <td className="p-3 text-right font-bold text-[#004B87]">
                      {Number(c.weight).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 4: PLANO DE AULA */}
      {activeTab === 'aulas' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900">
              Consolidação do Plano de Aula
            </h3>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                lessonsHoursSum === sa.workloadHours
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              Total distribuído: {lessonsHoursSum}h / {sa.workloadHours}h
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3">Etapa / CH</th>
                  <th className="p-3">Capacidades</th>
                  <th className="p-3">Conhecimentos</th>
                  <th className="p-3">Estratégias e Atividades</th>
                  <th className="p-3">Recursos / Ambientes</th>
                  <th className="p-3">Avaliação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lessons.map((l, idx) => (
                  <tr key={idx} className="align-top hover:bg-slate-50/70">
                    <td className="p-3 font-bold whitespace-nowrap">
                      {l.stageLabel}
                      <span className="block text-[#004B87]">{l.hours}h</span>
                    </td>
                    <td className="p-3 min-w-[180px]">
                      <ul className="list-disc pl-4 space-y-1">
                        {(l.capabilities || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-3 min-w-[150px]">
                      <ul className="list-disc pl-4 space-y-1">
                        {(l.knowledge || []).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-3 min-w-[220px] whitespace-pre-line">
                      {l.teachingStrategiesAndActivities}
                    </td>
                    <td className="p-3 min-w-[160px] whitespace-pre-line">
                      {l.resourcesAndEnvironments}
                    </td>
                    <td className="p-3 min-w-[160px] whitespace-pre-line">
                      {l.criteriaAndInstruments}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ABA 5: AUDITORIA MSEP */}
      {activeTab === 'auditoria' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          {!audit ? (
            <p className="text-sm text-slate-500">
              Nenhum relatório de auditoria registrado.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 uppercase font-semibold">
                    Pontuação MSEP
                  </p>
                  <p className="text-3xl font-bold text-[#004B87] mt-1">
                    {audit.score}/100
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 uppercase font-semibold">
                    Carga Horária vs. Plano
                  </p>
                  <p className="text-sm font-bold mt-2 flex items-center gap-1.5">
                    {audit.workloadMatches ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                    )}
                    {audit.workloadMatches ? 'Coerente' : 'Divergente'}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 uppercase font-semibold">
                    Soma dos Critérios (10.0)
                  </p>
                  <p className="text-sm font-bold mt-2 flex items-center gap-1.5">
                    {audit.criteriaSumMatches ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                    )}
                    {audit.criteriaSumMatches ? 'Validada' : 'Divergente'}
                  </p>
                </div>
              </div>

              {audit.strategyHorizonAlert && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-xl text-sm">
                  <strong>Alerta de Horizonte de Estratégia:</strong>{' '}
                  {audit.strategyHorizonAlert}
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2">
                  Achados da Auditoria Pedagógica
                </h4>
                <ul className="space-y-2">
                  {(audit.findings || []).map((f, idx) => (
                    <li
                      key={idx}
                      className="text-sm text-slate-700 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100"
                    >
                      • {f}
                    </li>
                  ))}
                </ul>
              </div>

              {audit.correctionInstructions?.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-amber-800 mb-2">
                    Recomendações de Ajuste
                  </h4>
                  <ul className="space-y-2">
                    {audit.correctionInstructions.map((c, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-amber-900 bg-amber-50 px-4 py-2.5 rounded-xl border border-amber-200"
                      >
                        {idx + 1}. {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}