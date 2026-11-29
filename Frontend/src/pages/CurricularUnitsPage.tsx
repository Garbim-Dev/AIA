import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import {
  STRATEGY_LABELS,
  type CurricularUnit,
  type ExtractedCurricularUnit,
  type StrategyRoutingPlan,
} from '../types/aia';

const splitLines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export function CurricularUnitsPage() {
  const navigate = useNavigate();
  const [units, setUnits] = useState<CurricularUnit[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal de Cadastro / Edição + Extrator IA (Agente 1)
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<CurricularUnit | null>(null);
  const [rawPlanText, setRawPlanText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [courseName, setCourseName] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [unitName, setUnitName] = useState('');
  const [totalWorkloadHours, setTotalWorkloadHours] = useState(40);
  const [generalObjective, setGeneralObjective] = useState('');
  const [basicCaps, setBasicCaps] = useState('');
  const [techCaps, setTechCaps] = useState('');
  const [socioCaps, setSocioCaps] = useState('');
  const [knowledge, setKnowledge] = useState('');

  // Modal do Roteador de Estratégias (Agente 2)
  const [routingUnit, setRoutingUnit] = useState<CurricularUnit | null>(null);
  const [routingPlan, setRoutingPlan] = useState<StrategyRoutingPlan | null>(
    null,
  );
  const [routingLoading, setRoutingLoading] = useState(false);
  const [dispatchingBatch, setDispatchingBatch] = useState(false);

  async function loadUnits() {
    setLoading(true);
    try {
      const { data } = await api.get<CurricularUnit[]>('/curricular-units');
      setUnits(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUnits();
  }, []);

  function resetForm() {
    setEditingUnit(null);
    setRawPlanText('');
    setCourseName('');
    setModuleName('');
    setUnitName('');
    setTotalWorkloadHours(40);
    setGeneralObjective('');
    setBasicCaps('');
    setTechCaps('');
    setSocioCaps('');
    setKnowledge('');
    setFormError('');
  }

  function openCreateModal() {
    resetForm();
    setShowUnitModal(true);
  }

  function openEditModal(unit: CurricularUnit) {
    setEditingUnit(unit);
    setRawPlanText('');
    setCourseName(unit.courseName || '');
    setModuleName(unit.moduleName || '');
    setUnitName(unit.unitName || '');
    setTotalWorkloadHours(unit.totalWorkloadHours || 40);
    setGeneralObjective(unit.generalObjective || '');
    setBasicCaps((unit.basicCapabilities || []).join('\n'));
    setTechCaps((unit.technicalCapabilities || []).join('\n'));
    setSocioCaps((unit.socioemotionalCapabilities || []).join('\n'));
    setKnowledge((unit.knowledgeItems || []).join('\n'));
    setFormError('');
    setShowUnitModal(true);
  }

  function closeUnitModal() {
    setShowUnitModal(false);
    resetForm();
  }

  async function handleExtractWithAI() {
    if (rawPlanText.trim().length < 30) {
      setFormError('Cole pelo menos 30 caracteres da ementa ou plano de aula.');
      return;
    }
    setFormError('');
    setExtracting(true);
    try {
      const { data } = await api.post<ExtractedCurricularUnit>(
        '/learning-situations/extract-unit',
        { rawPlanText },
      );
      setCourseName(data.courseName || '');
      setModuleName(data.moduleName || '');
      setUnitName(data.unitName || '');
      setTotalWorkloadHours(data.totalWorkloadHours || 40);
      setGeneralObjective(data.generalObjective || '');
      setBasicCaps((data.basicCapabilities || []).join('\n'));
      setTechCaps((data.technicalCapabilities || []).join('\n'));
      setSocioCaps((data.socioemotionalCapabilities || []).join('\n'));
      setKnowledge((data.knowledgeItems || []).join('\n'));
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ||
          'Erro ao extrair dados com o Agente 1.',
      );
    } finally {
      setExtracting(false);
    }
  }

  async function handleSaveUnit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    const payload = {
      courseName,
      moduleName,
      unitName,
      totalWorkloadHours: Number(totalWorkloadHours),
      generalObjective,
      basicCapabilities: splitLines(basicCaps),
      technicalCapabilities: splitLines(techCaps),
      socioemotionalCapabilities: splitLines(socioCaps),
      knowledgeItems: splitLines(knowledge),
    };

    try {
      if (editingUnit) {
        await api.patch(`/curricular-units/${editingUnit.id}`, payload);
      } else {
        await api.post('/curricular-units', payload);
      }
      closeUnitModal();
      await loadUnits();
    } catch (err: any) {
      setFormError(
        err?.response?.data?.message ||
          (editingUnit
            ? 'Erro ao atualizar Unidade Curricular.'
            : 'Erro ao salvar Unidade Curricular.'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUnit(id: string) {
    if (!window.confirm('Excluir esta Unidade Curricular?')) return;

    try {
      await api.delete(`/curricular-units/${id}`);
      await loadUnits();
    } catch (err: any) {
      const status = err?.response?.status;
      const message =
        err?.response?.data?.message ||
        'Não foi possível excluir esta Unidade Curricular.';

      if (status === 409) {
        const confirmForce = window.confirm(
          `${message}\n\nDeseja excluir esta Unidade Curricular junto com todas as SAs e itens de lote vinculados a ela?`,
        );
        if (confirmForce) {
          try {
            await api.delete(`/curricular-units/${id}?force=true`);
            await loadUnits();
          } catch (forceErr: any) {
            alert(
              forceErr?.response?.data?.message ||
                'Erro ao forçar a exclusão da Unidade Curricular.',
            );
          }
        }
        return;
      }

      alert(message);
    }
  }
  async function handleOpenRouter(unit: CurricularUnit) {
    setRoutingUnit(unit);
    setRoutingPlan(null);
    setRoutingLoading(true);
    try {
      const { data } = await api.post<StrategyRoutingPlan>(
        `/learning-situations/recommend-plan/${unit.id}`,
      );
      setRoutingPlan(data);
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Não foi possível gerar a recomendação do Agente 2.',
      );
      setRoutingUnit(null);
    } finally {
      setRoutingLoading(false);
    }
  }

  async function handleDispatchRecommendedBatch() {
    if (!routingUnit || !routingPlan) return;
    setDispatchingBatch(true);
    try {
      await api.post('/batches', {
        title: `Plano Completo - ${routingUnit.unitName} (${routingUnit.totalWorkloadHours}h)`,
        items: routingPlan.recommendations.map((rec) => ({
          unitId: routingUnit.id,
          requestedStrategy: rec.strategy,
          requestedWorkload: rec.recommendedWorkloadHours,
          modality: 'PRESENCIAL',
          executionPeriod: `Etapa ${rec.order}`,
        })),
      });
      setRoutingUnit(null);
      navigate('/lotes');
    } finally {
      setDispatchingBatch(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Unidades Curriculares
          </h2>
          <p className="text-sm text-slate-500">
            Cadastre, edite ou extraia capacidades automaticamente com o Agente 1.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-medium transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Unidade Curricular
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          Carregando Unidades Curriculares...
        </div>
      ) : units.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          Nenhuma Unidade Curricular cadastrada.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {units.map((unit) => (
            <div
              key={unit.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:shadow-sm transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block text-xs font-semibold text-[#004B87] bg-blue-50 px-2.5 py-0.5 rounded-full">
                      {unit.courseName}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 mt-2">
                      {unit.unitName}
                    </h3>
                    <p className="text-xs text-slate-500">{unit.moduleName}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    {unit.totalWorkloadHours}h
                  </span>
                </div>

                {unit.generalObjective && (
                  <p className="text-sm text-slate-600 mt-3 line-clamp-2">
                    {unit.generalObjective}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mt-4 text-xs text-slate-600">
                  <span className="px-2 py-1 rounded bg-slate-100">
                    Técnicas: {unit.technicalCapabilities?.length ?? 0}
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-100">
                    Básicas: {unit.basicCapabilities?.length ?? 0}
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-100">
                    Socioemocionais: {unit.socioemotionalCapabilities?.length ?? 0}
                  </span>
                  <span className="px-2 py-1 rounded bg-slate-100">
                    Conhecimentos: {unit.knowledgeItems?.length ?? 0}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleOpenRouter(unit)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#004B87] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Planejar Lote com IA (Agente 2)
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(unit)}
                    className="p-2 rounded-lg text-slate-400 hover:text-[#004B87] hover:bg-blue-50 transition-colors cursor-pointer"
                    title="Editar UC"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteUnit(unit.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Excluir UC"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Cadastrar ou Editar Unidade Curricular */}
      {showUnitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUnit
                  ? 'Editar Unidade Curricular'
                  : 'Cadastrar Unidade Curricular'}
              </h3>
              <button
                onClick={closeUnitModal}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Bloco Agente 1 (exibido apenas na criação para evitar sobrescrita acidental) */}
              {!editingUnit && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#004B87] font-semibold text-sm">
                      <Wand2 className="w-4 h-4" />
                      Agente 1 — Extrator Curricular MSEP (Opcional)
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={rawPlanText}
                    onChange={(e) => setRawPlanText(e.target.value)}
                    placeholder="Cole aqui o texto bruto do Plano de Curso, Plano de Ensino ou ementa da UC para preencher automaticamente todos os campos abaixo..."
                    className="w-full rounded-xl border border-blue-200 bg-white p-3 text-sm focus:ring-2 focus:ring-[#004B87] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleExtractWithAI}
                    disabled={extracting}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {extracting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {extracting
                      ? 'Extraindo capacidades com Gemini...'
                      : 'Extrair Campos com IA'}
                  </button>
                </div>
              )}

              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSaveUnit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Curso *
                    </label>
                    <input
                      required
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Módulo *
                    </label>
                    <input
                      required
                      value={moduleName}
                      onChange={(e) => setModuleName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nome da Unidade Curricular *
                    </label>
                    <input
                      required
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Carga Horária Total (h) *
                    </label>
                    <input
                      type="number"
                      min={4}
                      required
                      value={totalWorkloadHours}
                      onChange={(e) =>
                        setTotalWorkloadHours(Number(e.target.value))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Objetivo Geral
                  </label>
                  <textarea
                    rows={2}
                    value={generalObjective}
                    onChange={(e) => setGeneralObjective(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Capacidades Técnicas (1 por linha)
                    </label>
                    <textarea
                      rows={4}
                      value={techCaps}
                      onChange={(e) => setTechCaps(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Capacidades Básicas (1 por linha)
                    </label>
                    <textarea
                      rows={4}
                      value={basicCaps}
                      onChange={(e) => setBasicCaps(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Capacidades Socioemocionais (1 por linha)
                    </label>
                    <textarea
                      rows={3}
                      value={socioCaps}
                      onChange={(e) => setSocioCaps(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Conhecimentos (1 por linha)
                    </label>
                    <textarea
                      rows={3}
                      value={knowledge}
                      onChange={(e) => setKnowledge(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeUnitModal}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {saving
                      ? 'Salvando...'
                      : editingUnit
                        ? 'Salvar Alterações'
                        : 'Salvar Unidade Curricular'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Agente 2 (Roteador de Estratégias e Carga Horária) */}
      {routingUnit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Agente 2 — Roteador de Estratégias MSEP
                </h3>
                <p className="text-xs text-slate-500">
                  {routingUnit.unitName} ({routingUnit.totalWorkloadHours}h)
                </p>
              </div>
              <button
                onClick={() => setRoutingUnit(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              {routingLoading ? (
                <div className="py-12 flex flex-col items-center gap-3 text-slate-600">
                  <Loader2 className="w-8 h-8 animate-spin text-[#004B87]" />
                  <p className="text-sm font-medium">
                    Analisando capacidades e balanceando carga horária...
                  </p>
                </div>
              ) : routingPlan ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    {routingPlan.unitSummary}
                  </p>

                  <div className="space-y-3">
                    {routingPlan.recommendations.map((rec) => (
                      <div
                        key={rec.order}
                        className="border border-slate-200 rounded-xl p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-[#004B87]">
                            Etapa {rec.order} • {STRATEGY_LABELS[rec.strategy]}
                          </span>
                          <span className="text-xs font-bold text-slate-700">
                            {rec.recommendedWorkloadHours}h (
                            {rec.horizon === 'CURTO_PRAZO_AULAS'
                              ? 'Curto Prazo'
                              : 'Longo Prazo'}
                            )
                          </span>
                        </div>
                        <h4 className="font-semibold text-slate-900 mt-2 text-sm">
                          {rec.suggestedTitle}
                        </h4>
                        <p className="text-xs text-slate-600 mt-1">
                          {rec.justification}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                    <button
                      onClick={() => setRoutingUnit(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                    >
                      Fechar
                    </button>
                    <button
                      onClick={handleDispatchRecommendedBatch}
                      disabled={dispatchingBatch}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {dispatchingBatch ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      {dispatchingBatch
                        ? 'Enfileirando...'
                        : 'Aprovar e Gerar Todas em Lote'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}