import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileUp,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import type { ExtractedCurricularUnit } from '../types/aia';

interface AnalyzedPlanUnit {
  order: number;
  moduleName: string;
  unitName: string;
  totalWorkloadHours: number;
  alreadyExists: boolean;
}

interface CoursePlanAnalysisResponse {
  sessionId: string;
  sourceFileName: string;
  extractedChars: number;
  courseName: string;
  totalCourseWorkloadHours: number;
  units: AnalyzedPlanUnit[];
}

type ImportItemStatus =
  | 'PENDING'
  | 'EXTRACTING'
  | 'SAVING'
  | 'DONE'
  | 'ERROR';

interface ImportQueueItem extends AnalyzedPlanUnit {
  selected: boolean;
  status: ImportItemStatus;
  errorMessage?: string;
  stats?: {
    caps: number;
    knowledge: number;
  };
}

interface Props {
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

function extractErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' ');
  return msg || fallback;
}

export function CoursePlanImporterModal({ onClose, onImported }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef(false);

  const [step, setStep] = useState<'UPLOAD' | 'REVIEW' | 'IMPORTING'>('UPLOAD');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const [analysis, setAnalysis] = useState<CoursePlanAnalysisResponse | null>(
    null,
  );
  const [courseNameOverride, setCourseNameOverride] = useState('');
  const [items, setItems] = useState<ImportQueueItem[]>([]);
  const [running, setRunning] = useState(false);

  async function handleAnalyzeFile() {
    if (!selectedFile) {
      setError('Selecione o arquivo do Plano de Curso (.pdf, .docx ou .txt).');
      return;
    }

    setError('');
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const { data } = await api.post<CoursePlanAnalysisResponse>(
        '/learning-situations/course-plan/analyze',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );

      setAnalysis(data);
      setCourseNameOverride(data.courseName);
      setItems(
        data.units.map((u) => ({
          ...u,
          selected: !u.alreadyExists,
          status: 'PENDING',
        })),
      );
      setStep('REVIEW');
    } catch (err: any) {
      setError(
        extractErrorMessage(
          err,
          'Não foi possível mapear as Unidades Curriculares deste Plano de Curso.',
        ),
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function toggleItem(order: number) {
    setItems((prev) =>
      prev.map((item) =>
        item.order === order ? { ...item, selected: !item.selected } : item,
      ),
    );
  }

  function selectAllNew() {
    setItems((prev) =>
      prev.map((item) => ({ ...item, selected: !item.alreadyExists })),
    );
  }

  function selectAll() {
    setItems((prev) => prev.map((item) => ({ ...item, selected: true })));
  }

  function clearSelection() {
    setItems((prev) => prev.map((item) => ({ ...item, selected: false })));
  }

  async function runImport(onlyFailed = false) {
    if (!analysis) return;

    const targetOrders = items
      .filter((i) =>
        onlyFailed ? i.selected && i.status === 'ERROR' : i.selected,
      )
      .map((i) => i.order);

    if (targetOrders.length === 0) {
      setError('Selecione pelo menos uma Unidade Curricular para importar.');
      return;
    }

    setError('');
    setStep('IMPORTING');
    setRunning(true);
    cancelRef.current = false;

    setItems((prev) =>
      prev.map((item) =>
        targetOrders.includes(item.order)
          ? { ...item, status: 'PENDING', errorMessage: undefined }
          : item,
      ),
    );

    let createdCount = 0;

    for (const order of targetOrders) {
      if (cancelRef.current) break;

      const current = items.find((i) => i.order === order);
      if (!current) continue;

      setItems((prev) =>
        prev.map((item) =>
          item.order === order
            ? { ...item, status: 'EXTRACTING', errorMessage: undefined }
            : item,
        ),
      );

      try {
        const { data: extracted } = await api.post<ExtractedCurricularUnit>(
          '/learning-situations/course-plan/extract-unit',
          {
            sessionId: analysis.sessionId,
            courseName: courseNameOverride.trim() || analysis.courseName,
            moduleName: current.moduleName,
            unitName: current.unitName,
            totalWorkloadHours: Number(current.totalWorkloadHours),
          },
        );

        setItems((prev) =>
          prev.map((item) =>
            item.order === order ? { ...item, status: 'SAVING' } : item,
          ),
        );

        await api.post('/curricular-units', {
          courseName:
            courseNameOverride.trim() ||
            extracted.courseName ||
            analysis.courseName,
          moduleName: extracted.moduleName || current.moduleName,
          unitName: extracted.unitName || current.unitName,
          totalWorkloadHours:
            Number(extracted.totalWorkloadHours) ||
            Number(current.totalWorkloadHours),
          generalObjective: extracted.generalObjective || '',
          basicCapabilities: extracted.basicCapabilities || [],
          technicalCapabilities: extracted.technicalCapabilities || [],
          socioemotionalCapabilities:
            extracted.socioemotionalCapabilities || [],
          knowledgeItems: extracted.knowledgeItems || [],
        });

        createdCount += 1;
        const totalCaps =
          (extracted.basicCapabilities?.length ?? 0) +
          (extracted.technicalCapabilities?.length ?? 0) +
          (extracted.socioemotionalCapabilities?.length ?? 0);

        setItems((prev) =>
          prev.map((item) =>
            item.order === order
              ? {
                  ...item,
                  status: 'DONE',
                  alreadyExists: true,
                  stats: {
                    caps: totalCaps,
                    knowledge: extracted.knowledgeItems?.length ?? 0,
                  },
                }
              : item,
          ),
        );
      } catch (err: any) {
        const msg = extractErrorMessage(
          err,
          'Falha ao extrair ou salvar esta UC.',
        );
        setItems((prev) =>
          prev.map((item) =>
            item.order === order
              ? { ...item, status: 'ERROR', errorMessage: msg }
              : item,
          ),
        );
      }
    }

    setRunning(false);
    if (createdCount > 0) {
      await onImported();
    }
  }

  const selectedItems = items.filter((i) => i.selected);
  const doneCount = selectedItems.filter((i) => i.status === 'DONE').length;
  const errorCount = selectedItems.filter((i) => i.status === 'ERROR').length;
  const processedCount = doneCount + errorCount;
  const progressPct =
    selectedItems.length > 0
      ? Math.round((processedCount / selectedItems.length) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 text-[#004B87]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Importar Plano de Curso Completo (SENAI)
              </h3>
              <p className="text-xs text-slate-500">
                Mapeia toda a matriz curricular e cria automaticamente cada UC com capacidades e conteúdo formativo.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* ETAPA 1: UPLOAD */}
          {step === 'UPLOAD' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50 px-6 py-10 text-center cursor-pointer transition-colors">
                <div className="p-3.5 rounded-2xl bg-white shadow-sm text-[#004B87]">
                  <FileUp className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  {selectedFile ? (
                    <>
                      <p className="text-sm font-bold text-[#004B87]">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB —
                        clique para trocar o arquivo
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-slate-800">
                        Clique para selecionar o Plano de Curso completo
                      </p>
                      <p className="text-xs text-slate-500">
                        Formatos aceitos: .pdf, .docx ou .txt (até 20 MB)
                      </p>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] || null);
                    setError('');
                  }}
                />
              </label>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
                <p className="font-bold text-slate-800">Como funciona:</p>
                <p>
                  1. O <strong>Agente 1B</strong> lê o documento inteiro e lista todas as Unidades Curriculares da matriz.
                </p>
                <p>
                  2. Você revisa a lista, escolhe quais UCs importar (as que já estão cadastradas vêm desmarcadas automaticamente).
                </p>
                <p>
                  3. O <strong>Agente 1</strong> extrai separadamente cada UC sem resumir o Conteúdo Formativo e salva direto no banco.
                </p>
              </div>
            </div>
          )}

          {/* ETAPA 2: CHECKLIST DE REVISÃO */}
          {step === 'REVIEW' && analysis && (
            <div className="space-y-4">
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#004B87]">
                  <span className="font-semibold">
                    Arquivo: {analysis.sourceFileName} (
                    {analysis.extractedChars.toLocaleString('pt-BR')} caracteres lidos)
                  </span>
                  <span className="font-bold bg-white px-2.5 py-1 rounded-lg border border-blue-200">
                    {items.length} UCs encontradas • {analysis.totalCourseWorkloadHours}h totais
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do Curso (aplicado às UCs importadas)
                  </label>
                  <input
                    value={courseNameOverride}
                    onChange={(e) => setCourseNameOverride(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-[#004B87]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600">
                  {selectedItems.length} de {items.length} Unidades Curriculares selecionadas
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllNew}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                  >
                    Apenas novas
                  </button>
                  <button
                    type="button"
                    onClick={selectAll}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[42vh] overflow-y-auto">
                {items.map((item) => (
                  <label
                    key={item.order}
                    className={`flex items-center justify-between gap-3 p-3.5 cursor-pointer transition-colors ${
                      item.selected ? 'bg-blue-50/30' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => toggleItem(item.order)}
                        className="mt-1 w-4 h-4 accent-[#004B87] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.order}. {item.unitName}
                          </span>
                          {item.alreadyExists && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Já cadastrada
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.moduleName}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      {item.totalWorkloadHours}h
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* ETAPA 3: PROGRESSO EM TEMPO REAL */}
          {step === 'IMPORTING' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-800">
                    {running
                      ? 'Extraindo e cadastrando Unidades Curriculares...'
                      : 'Processamento finalizado'}
                  </span>
                  <span className="text-[#004B87]">
                    {processedCount} / {selectedItems.length} ({progressPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#004B87] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-slate-600 pt-1">
                  <span className="text-emerald-700 font-semibold">
                    Criadas: {doneCount}
                  </span>
                  {errorCount > 0 && (
                    <span className="text-red-600 font-semibold">
                      Falhas: {errorCount}
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[45vh] overflow-y-auto">
                {selectedItems.map((item) => (
                  <div
                    key={item.order}
                    className="p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {item.status === 'DONE' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : item.status === 'ERROR' ? (
                        <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      ) : item.status === 'EXTRACTING' ||
                        item.status === 'SAVING' ? (
                        <Loader2 className="w-4 h-4 text-[#004B87] animate-spin shrink-0 mt-0.5" />
                      ) : (
                        <BookOpen className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.unitName}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({item.totalWorkloadHours}h)
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.moduleName}
                        </p>
                        {item.stats && (
                          <p className="text-xs text-emerald-700 mt-1">
                            {item.stats.caps} capacidades •{' '}
                            {item.stats.knowledge} itens de conteúdo formativo
                          </p>
                        )}
                        {item.errorMessage && (
                          <p className="text-xs text-red-600 mt-1">
                            {item.errorMessage}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="text-[11px] font-semibold shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {item.status === 'PENDING' && 'Na fila'}
                      {item.status === 'EXTRACTING' && 'Lendo ementa IA...'}
                      {item.status === 'SAVING' && 'Salvando...'}
                      {item.status === 'DONE' && 'Criada'}
                      {item.status === 'ERROR' && 'Erro'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-50/60">
          {step === 'UPLOAD' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!selectedFile || analyzing}
                onClick={handleAnalyzeFile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {analyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {analyzing
                  ? 'Mapeando matriz curricular...'
                  : 'Mapear Matriz com IA'}
              </button>
            </>
          )}

          {step === 'REVIEW' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep('UPLOAD');
                  setError('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Trocar Arquivo
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => runImport(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Extrair e Criar {selectedItems.length}{' '}
                {selectedItems.length === 1 ? 'UC' : 'UCs'}
              </button>
            </>
          )}

          {step === 'IMPORTING' && (
            <>
              {running ? (
                <button
                  type="button"
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="px-4 py-2 rounded-xl border border-red-300 bg-white text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  Interromper após a UC atual
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  {errorCount > 0 && (
                    <button
                      type="button"
                      onClick={() => runImport(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-sm font-semibold hover:bg-amber-100 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reprocessar {errorCount}{' '}
                      {errorCount === 1 ? 'falha' : 'falhas'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={running}
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                Concluir e Ver Unidades
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}