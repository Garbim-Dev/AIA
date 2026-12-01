import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { CoursePlanImporterModal } from '../components/CoursePlanImporterModal';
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

function extractErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' ');
  return msg || fallback;
}

type ExtractMode = 'file' | 'text';

interface FileExtractResponse extends ExtractedCurricularUnit {
  sourceFileName?: string;
  extractedChars?: number;
}

export function CurricularUnitsPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [units, setUnits] = useState<CurricularUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');

  // Modais
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [showPlanImporter, setShowPlanImporter] = useState(false);
  const [editingUnit, setEditingUnit] = useState<CurricularUnit | null>(null);
  const [extractMode, setExtractMode] = useState<ExtractMode>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [unitHint, setUnitHint] = useState('');
  const [rawPlanText, setRawPlanText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractSuccessMsg, setExtractSuccessMsg] = useState('');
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

  const availableCourses = useMemo(() => {
    const unique = Array.from(
      new Set(units.map((u) => u.courseName).filter(Boolean)),
    );
    return unique.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [units]);

  const filteredUnits = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return units.filter((u) => {
      if (courseFilter !== 'ALL' && u.courseName !== courseFilter) {
        return false;
      }
      if (!term) return true;
      return (
        u.unitName.toLowerCase().includes(term) ||
        u.courseName.toLowerCase().includes(term) ||
        u.moduleName.toLowerCase().includes(term)
      );
    });
  }, [units, searchTerm, courseFilter]);

  function resetForm() {
    setEditingUnit(null);
    setExtractMode('file');
    setSelectedFile(null);
    setUnitHint('');
    setRawPlanText('');
    setExtractSuccessMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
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

  function applyExtractedData(data: ExtractedCurricularUnit) {
    setCourseName(data.courseName || '');
    setModuleName(data.moduleName || '');
    setUnitName(data.unitName || '');
    setTotalWorkloadHours(data.totalWorkloadHours || 40);
    setGeneralObjective(data.generalObjective || '');
    setBasicCaps((data.basicCapabilities || []).join('\n'));
    setTechCaps((data.technicalCapabilities || []).join('\n'));
    setSocioCaps((data.socioemotionalCapabilities || []).join('\n'));
    setKnowledge((data.knowledgeItems || []).join('\n'));
  }

  function openCreateModal() {
    resetForm();
    setShowUnitModal(true);
  }

  function openEditModal(unit: CurricularUnit) {
    resetForm();
    setEditingUnit(unit);
    setCourseName(unit.courseName || '');
    setModuleName(unit.moduleName || '');
    setUnitName(unit.unitName || '');
    setTotalWorkloadHours(unit.totalWorkloadHours || 40);
    setGeneralObjective(unit.generalObjective || '');
    setBasicCaps((unit.basicCapabilities || []).join('\n'));
    setTechCaps((unit.technicalCapabilities || []).join('\n'));
    setSocioCaps((unit.socioemotionalCapabilities || []).join('\n'));
    setKnowledge((unit.knowledgeItems || []).join('\n'));
    setShowUnitModal(true);
  }

  function closeUnitModal() {
    setShowUnitModal(false);
    resetForm();
  }

  async function handleExtractFromFile() {
    if (!selectedFile) {
      setFormError('Selecione um arquivo .pdf, .docx ou .txt antes de extrair.');
      return;
    }
    setFormError('');
    setExtractSuccessMsg('');
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (unitHint.trim()) {
        formData.append('unitHint', unitHint.trim());
      }

      const { data } = await api.post<FileExtractResponse>(
        '/learning-situations/extract-unit-file',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      );

      applyExtractedData(data);
      const charsInfo = data.extractedChars
        ? ` (${data.extractedChars.toLocaleString('pt-BR')} caracteres lidos)`
        : '';
      setExtractSuccessMsg(
        `Campos extraídos com sucesso de "${data.sourceFileName || selectedFile.name}"${charsInfo}. Revise abaixo e salve.`,
      );
    } catch (err: any) {
      setFormError(
        extractErrorMessage(
          err,
          'Erro ao ler o arquivo e extrair dados com o Agente 1.',
        ),
      );
    } finally {
      setExtracting(false);
    }
  }

  async function handleExtractWithAI() {
    if (rawPlanText.trim().length < 30) {
      setFormError('Cole pelo menos 30 caracteres da ementa ou plano de aula.');
      return;
    }
    setFormError('');
    setExtractSuccessMsg('');
    setExtracting(true);
    try {
      const { data } = await api.post<ExtractedCurricularUnit>(
        '/learning-situations/extract-unit',
        { rawPlanText },
      );
      applyExtractedData(data);
      setExtractSuccessMsg(
        'Campos extraídos com sucesso do texto informado. Revise abaixo e salve.',
      );
    } catch (err: any) {
      setFormError(
        extractErrorMessage(err, 'Erro ao extrair dados com o Agente 1.'),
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
      courseName: courseName.trim(),
      moduleName: moduleName.trim(),
      unitName: unitName.trim(),
      totalWorkloadHours: Number(totalWorkloadHours),
      generalObjective: generalObjective.trim(),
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
        extractErrorMessage(
          err,
          editingUnit
            ? 'Erro ao atualizar Unidade Curricular.'
            : 'Erro ao salvar Unidade Curricular.',
        ),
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
      const message = extractErrorMessage(
        err,
        'Não foi possível excluir esta Unidade Curricular.',
      );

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
              extractErrorMessage(
                forceErr,
                'Erro ao forçar a exclusão da Unidade Curricular.',
              ),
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
        extractErrorMessage(
          err,
          'Não foi possível gerar a recomendação do Agente 2.',
        ),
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
    } catch (err: any) {
      alert(
        extractErrorMessage(
          err,
          'Não foi possível enfileirar o lote de Situações de Aprendizagem.',
        ),
      );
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
            Cadastre, edite ou importe Unidades Curriculares direto de Planos de Curso (.pdf / .docx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPlanImporter(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#004B87] text-[#004B87] hover:bg-blue-50 text-sm font-medium transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            Importar Plano de Curso
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Unidade Curricular
          </button>
        </div>
      </div>

      {/* Filtros de Busca e Curso */}
      {units.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por Unidade Curricular, módulo ou curso..."
              className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-[#004B87]"
            >
              <option value="ALL">Todos os cursos ({units.length})</option>
              {availableCourses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>

            {(searchTerm || courseFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setCourseFilter('ALL');
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                Limpar
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          Carregando Unidades Curriculares...
        </div>
      ) : units.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          Nenhuma Unidade Curricular cadastrada.
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
          Nenhuma Unidade Curricular corresponde aos filtros aplicados.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredUnits.map((unit) => (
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
                  type="button"
                  onClick={() => handleOpenRouter(unit)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#004B87] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Planejar Lote com IA (Agente 2)
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(unit)}
                    className="p-2 rounded-lg text-slate-400 hover:text-[#004B87] hover:bg-blue-50 transition-colors cursor-pointer"
                    title="Editar UC"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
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
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUnit
                  ? 'Editar Unidade Curricular'
                  : 'Cadastrar Unidade Curricular'}
              </h3>
              <button
                type="button"
                onClick={closeUnitModal}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Bloco Agente 1 (Upload de Arquivo ou Texto Bruto) */}
              {!editingUnit && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#004B87] font-semibold text-sm">
                      <Wand2 className="w-4 h-4" />
                      Agente 1 — Extrator Curricular MSEP (Opcional)
                    </div>

                    <div className="inline-flex rounded-lg bg-white border border-blue-200 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setExtractMode('file');
                          setFormError('');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          extractMode === 'file'
                            ? 'bg-[#004B87] text-white'
                            : 'text-slate-600 hover:text-[#004B87]'
                        }`}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        Arquivo (.pdf / .docx)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setExtractMode('text');
                          setFormError('');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          extractMode === 'text'
                            ? 'bg-[#004B87] text-white'
                            : 'text-slate-600 hover:text-[#004B87]'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Colar Texto
                      </button>
                    </div>
                  </div>

                  {extractMode === 'file' ? (
                    <div className="space-y-3">
                      <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-blue-300 bg-white hover:bg-blue-50/40 px-4 py-5 text-center cursor-pointer transition-colors">
                        <FileUp className="w-7 h-7 text-[#004B87]" />
                        <div className="text-xs text-slate-700">
                          {selectedFile ? (
                            <span className="font-semibold text-[#004B87]">
                              {selectedFile.name} (
                              {(selectedFile.size / 1024).toFixed(1)} KB)
                            </span>
                          ) : (
                            <>
                              <span className="font-semibold text-[#004B87]">
                                Clique para selecionar o Plano de Curso ou Ementa
                              </span>{' '}
                              (.pdf, .docx ou .txt — até 10 MB)
                            </>
                          )}
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.docx,.txt"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setSelectedFile(f);
                            setFormError('');
                            setExtractSuccessMsg('');
                          }}
                        />
                      </label>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nome da UC desejada no documento (Opcional)
                        </label>
                        <input
                          value={unitHint}
                          onChange={(e) => setUnitHint(e.target.value)}
                          placeholder="Útil se o PDF tiver o Plano de Curso inteiro com várias UCs (ex: Topografia Aplicada)"
                          className="w-full px-3 py-2 border border-blue-200 bg-white rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#004B87]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleExtractFromFile}
                          disabled={extracting || !selectedFile}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                        >
                          {extracting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          {extracting
                            ? 'Lendo arquivo e extraindo com Gemini...'
                            : 'Extrair do Arquivo com IA'}
                        </button>

                        {selectedFile && !extracting && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFile(null);
                              setExtractSuccessMsg('');
                              if (fileInputRef.current)
                                fileInputRef.current.value = '';
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Limpar arquivo
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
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

                  {extractSuccessMsg && (
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3.5 py-2.5 rounded-xl">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{extractSuccessMsg}</span>
                    </div>
                  )}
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
                      min={1}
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
                type="button"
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
                      type="button"
                      onClick={() => setRoutingUnit(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                    >
                      Fechar
                    </button>
                    <button
                      type="button"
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

      {/* Modal: Importador de Plano de Curso Completo */}
      {showPlanImporter && (
        <CoursePlanImporterModal
          onClose={() => setShowPlanImporter(false)}
          onImported={loadUnits}
        />
      )}
    </div>
  );
}