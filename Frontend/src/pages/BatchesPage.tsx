import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api, downloadFileFromApi } from '../services/api';
import {
  BATCH_STATUS_LABELS,
  STRATEGY_LABELS,
  type BatchStatus,
  type CurricularUnit,
  type GenerationBatch,
  type LearningStrategy,
  type Modality,
} from '../types/aia';

interface DraftBatchItem {
  unitId: string;
  requestedStrategy: LearningStrategy;
  requestedWorkload: number;
  modality: Modality;
  executionPeriod: string;
}

const BATCH_BADGE: Record<BatchStatus, string> = {
  PENDENTE: 'bg-slate-100 text-slate-700',
  PROCESSANDO: 'bg-blue-100 text-[#004B87]',
  CONCLUIDO: 'bg-emerald-100 text-emerald-800',
  CONCLUIDO_COM_ERROS: 'bg-amber-100 text-amber-800',
  ERRO: 'bg-red-100 text-red-700',
};

export function BatchesPage() {
  const [batches, setBatches] = useState<GenerationBatch[]>([]);
  const [units, setUnits] = useState<CurricularUnit[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<GenerationBatch | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Modal Novo Lote Manual
  const [showNewModal, setShowNewModal] = useState(false);
  const [batchTitle, setBatchTitle] = useState('');
  const [draftItems, setDraftItems] = useState<DraftBatchItem[]>([]);
  const [creating, setCreating] = useState(false);

  async function loadBatches(silent = false) {
    if (!silent) setLoading(true);
    try {
      const [bRes, uRes] = await Promise.all([
        api.get<GenerationBatch[]>('/batches'),
        api.get<CurricularUnit[]>('/curricular-units'),
      ]);
      setBatches(bRes.data);
      setUnits(uRes.data);

      if (selectedBatch) {
        const detail = await api.get<GenerationBatch>(
          `/batches/${selectedBatch.id}`,
        );
        setSelectedBatch(detail.data);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadBatches();
  }, []);

  // Polling automático a cada 4s enquanto houver algum lote ativo
  useEffect(() => {
    const hasRunning = batches.some(
      (b) => b.status === 'PENDENTE' || b.status === 'PROCESSANDO',
    );
    if (!hasRunning) return;

    const timer = window.setInterval(() => {
      void loadBatches(true);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [batches, selectedBatch?.id]);

  async function openBatchDetail(batchId: string) {
    const { data } = await api.get<GenerationBatch>(`/batches/${batchId}`);
    setSelectedBatch(data);
  }

  async function handleDownloadZip(batch: GenerationBatch) {
    setDownloadingId(batch.id);
    try {
      await downloadFileFromApi(
        `/docx-export/batch/${batch.id}`,
        `Lote_${batch.id.slice(0, 8)}.zip`,
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDownloadSingleSa(saId: string, strategy: string) {
    setDownloadingId(saId);
    try {
      await downloadFileFromApi(
        `/docx-export/sa/${saId}`,
        `SA_${strategy}.docx`,
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleRetryFailed(batchId: string) {
    await api.post(`/batches/${batchId}/retry-failed`);
    await loadBatches(true);
    await openBatchDetail(batchId);
  }

  function openNewBatchModal() {
    const firstUnitId = units[0]?.id || '';
    setBatchTitle('');
    setDraftItems([
      {
        unitId: firstUnitId,
        requestedStrategy: 'SITUACAO_PROBLEMA',
        requestedWorkload: 8,
        modality: 'PRESENCIAL',
        executionPeriod: 'Semana 1',
      },
    ]);
    setShowNewModal(true);
  }

  function addDraftItem() {
    setDraftItems((prev) => [
      ...prev,
      {
        unitId: units[0]?.id || '',
        requestedStrategy: 'ESTUDO_DE_CASO',
        requestedWorkload: 8,
        modality: 'PRESENCIAL',
        executionPeriod: `Semana ${prev.length + 1}`,
      },
    ]);
  }

  function updateDraftItem(
    idx: number,
    patch: Partial<DraftBatchItem>,
  ) {
    setDraftItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  }

  function removeDraftItem(idx: number) {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreateBatch(e: FormEvent) {
    e.preventDefault();
    if (draftItems.length === 0) return;
    setCreating(true);
    try {
      const { data } = await api.post<GenerationBatch>('/batches', {
        title: batchTitle,
        items: draftItems.map((i) => ({
          ...i,
          requestedWorkload: Number(i.requestedWorkload),
        })),
      });
      setShowNewModal(false);
      await loadBatches(true);
      await openBatchDetail(data.id);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Erro ao criar lote.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Central de Lotes em Fila
          </h2>
          <p className="text-sm text-slate-500">
            Processe múltiplas Situações de Aprendizagem em segundo plano e exporte o pacote completo em .zip.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadBatches()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </button>
          <button
            onClick={openNewBatchModal}
            disabled={units.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo Lote
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Lista de Lotes */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              Carregando lotes...
            </div>
          ) : batches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              Nenhum lote disparado ainda.
            </div>
          ) : (
            batches.map((batch) => {
              const percent =
                batch.totalItems > 0
                  ? Math.round(
                      ((batch.completedItems + batch.failedItems) /
                        batch.totalItems) *
                        100,
                    )
                  : 0;
              const isSelected = selectedBatch?.id === batch.id;

              return (
                <div
                  key={batch.id}
                  onClick={() => openBatchDetail(batch.id)}
                  className={`bg-white rounded-2xl border p-4 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#004B87] ring-2 ring-[#004B87]/15'
                      : 'border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">
                      {batch.title}
                    </h3>
                    <span
                      className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${BATCH_BADGE[batch.status]}`}
                    >
                      {BATCH_STATUS_LABELS[batch.status]}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-slate-600 mb-1">
                      <span>
                        {batch.completedItems} de {batch.totalItems} concluídas
                        {batch.failedItems > 0 &&
                          ` • ${batch.failedItems} falhas`}
                      </span>
                      <span className="font-semibold">{percent}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          batch.failedItems > 0
                            ? 'bg-amber-500'
                            : 'bg-[#004B87]'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Coluna Direita: Detalhes do Lote Selecionado */}
        <div className="lg:col-span-7">
          {!selectedBatch ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 flex flex-col items-center gap-3">
              <Layers className="w-10 h-10 text-slate-300" />
              <p className="text-sm">
                Selecione um lote ao lado para acompanhar os itens da fila e baixar o pacote .zip.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">
                    {selectedBatch.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Criado por {selectedBatch.createdBy?.name || '-'} •{' '}
                    {BATCH_STATUS_LABELS[selectedBatch.status]}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedBatch.failedItems > 0 && (
                    <button
                      onClick={() => handleRetryFailed(selectedBatch.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reprocessar Falhas
                    </button>
                  )}

                  {selectedBatch.completedItems > 0 && (
                    <button
                      onClick={() => handleDownloadZip(selectedBatch)}
                      disabled={downloadingId === selectedBatch.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {downloadingId === selectedBatch.id
                        ? 'Compactando...'
                        : 'Baixar Pacote .ZIP'}
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {(selectedBatch.items || []).map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        {item.status === 'PROCESSANDO' && (
                          <Loader2 className="w-4 h-4 animate-spin text-[#004B87] shrink-0" />
                        )}
                        {item.status === 'CONCLUIDO' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {item.status === 'ERRO' && (
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-[#004B87]">
                          #{idx + 1} • {STRATEGY_LABELS[item.requestedStrategy]}{' '}
                          ({item.requestedWorkload}h)
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${BATCH_BADGE[item.status]}`}
                        >
                          {BATCH_STATUS_LABELS[item.status]}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.learningSituation?.title ||
                          item.unit?.unitName ||
                          'Aguardando geração...'}
                      </p>

                      {item.learningSituation?.msepAuditReport && (
                        <p className="text-xs text-emerald-700">
                          Auditoria MSEP:{' '}
                          {item.learningSituation.msepAuditReport.score}/100
                        </p>
                      )}

                      {item.errorMessage && (
                        <p className="text-xs text-red-600 bg-red-50 p-2 rounded-lg">
                          {item.errorMessage}
                        </p>
                      )}
                    </div>

                    {item.learningSituationId && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          to={`/situacoes/${item.learningSituationId}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir
                        </Link>
                        <button
                          onClick={() =>
                            handleDownloadSingleSa(
                              item.learningSituationId!,
                              item.requestedStrategy,
                            )
                          }
                          disabled={downloadingId === item.learningSituationId}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#004B87] text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          .docx
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Novo Lote Customizado */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#004B87]" />
                <h3 className="text-lg font-bold text-slate-900">
                  Criar Lote de Geração MSEP
                </h3>
              </div>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBatch} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do Lote *
                </label>
                <input
                  required
                  value={batchTitle}
                  onChange={(e) => setBatchTitle(e.target.value)}
                  placeholder="Ex: Semestre 2026.2 — Segurança do Trabalho"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 uppercase">
                    Itens da Fila ({draftItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={addDraftItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#004B87] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar SA ao Lote
                  </button>
                </div>

                {draftItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        SA #{idx + 1}
                      </span>
                      {draftItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeDraftItem(idx)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={item.unitId}
                        onChange={(e) =>
                          updateDraftItem(idx, { unitId: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.unitName} ({u.totalWorkloadHours}h)
                          </option>
                        ))}
                      </select>

                      <select
                        value={item.requestedStrategy}
                        onChange={(e) =>
                          updateDraftItem(idx, {
                            requestedStrategy: e.target
                              .value as LearningStrategy,
                          })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      >
                        <option value="SITUACAO_PROBLEMA">
                          Situação-Problema
                        </option>
                        <option value="ESTUDO_DE_CASO">Estudo de Caso</option>
                        <option value="PROJETO_INTEGRADOR">
                          Projeto Integrador
                        </option>
                        <option value="PESQUISA_APLICADA">
                          Pesquisa Aplicada
                        </option>
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <input
                        type="number"
                        min={2}
                        value={item.requestedWorkload}
                        onChange={(e) =>
                          updateDraftItem(idx, {
                            requestedWorkload: Number(e.target.value),
                          })
                        }
                        placeholder="CH (h)"
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      />
                      <select
                        value={item.modality}
                        onChange={(e) =>
                          updateDraftItem(idx, {
                            modality: e.target.value as Modality,
                          })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      >
                        <option value="PRESENCIAL">Presencial</option>
                        <option value="HIBRIDA">Híbrida</option>
                        <option value="EAD">EaD</option>
                      </select>
                      <input
                        value={item.executionPeriod}
                        onChange={(e) =>
                          updateDraftItem(idx, {
                            executionPeriod: e.target.value,
                          })
                        }
                        placeholder="Período"
                        className="px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  {creating ? 'Enfileirando...' : 'Disparar Fila de Geração'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}