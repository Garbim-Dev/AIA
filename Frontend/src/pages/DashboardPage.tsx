import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Plus,
} from 'lucide-react';
import { api, downloadFileFromApi } from '../services/api';
import {
  BATCH_STATUS_LABELS,
  STATUS_LABELS,
  STRATEGY_LABELS,
  type CurricularUnit,
  type GenerationBatch,
  type LearningSituation,
} from '../types/aia';

export function DashboardPage() {
  const [units, setUnits] = useState<CurricularUnit[]>([]);
  const [sas, setSas] = useState<LearningSituation[]>([]);
  const [batches, setBatches] = useState<GenerationBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<CurricularUnit[]>('/curricular-units'),
      api.get<LearningSituation[]>('/learning-situations'),
      api.get<GenerationBatch[]>('/batches'),
    ])
      .then(([uRes, sRes, bRes]) => {
        setUnits(uRes.data);
        setSas(sRes.data);
        setBatches(bRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleDownloadSa(sa: LearningSituation) {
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

  async function handleDownloadBatch(batch: GenerationBatch) {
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

  const approvedCount = sas.filter((s) => s.status === 'APROVADA').length;
  const validatingCount = sas.filter((s) => s.status === 'EM_VALIDACAO').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Painel Geral</h2>
          <p className="text-sm text-slate-500">
            Visão consolidada do planejamento pedagógico alinhado à MSEP.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/unidades"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nova Unidade Curricular
          </Link>
        </div>
      </div>

      {/* Cards de Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#004B87] flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">
              Unidades Curriculares
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {loading ? '...' : units.length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">
              SAs Geradas
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {loading ? '...' : sas.length}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">
              Aprovadas / Validação
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {loading ? '...' : `${approvedCount} / ${validatingCount}`}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase">
              Lotes Processados
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {loading ? '...' : batches.length}
            </p>
          </div>
        </div>
      </div>

      {/* Listas Recentes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SAs Recentes */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              Últimas Situações de Aprendizagem
            </h3>
            <Link
              to="/situacoes"
              className="text-xs font-medium text-[#004B87] hover:underline"
            >
              Ver todas
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {sas.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                Nenhuma Situação de Aprendizagem gerada ainda.
              </p>
            ) : (
              sas.slice(0, 5).map((sa) => (
                <div
                  key={sa.id}
                  className="p-4 hover:bg-slate-50 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {sa.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {STRATEGY_LABELS[sa.strategy]} • {sa.workloadHours}h •{' '}
                      {STATUS_LABELS[sa.status]}
                      {sa.msepAuditReport &&
                        ` • Auditoria ${sa.msepAuditReport.score}/100`}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDownloadSa(sa)}
                    disabled={downloadingId === sa.id}
                    title="Baixar arquivo Word (.docx)"
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#004B87] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === sa.id ? '...' : '.docx'}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Lotes Recentes */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              Lotes Recentes de Geração
            </h3>
            <Link
              to="/lotes"
              className="text-xs font-medium text-[#004B87] hover:underline"
            >
              Abrir fila
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {batches.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                Nenhum lote disparado ainda.
              </p>
            ) : (
              batches.slice(0, 5).map((batch) => (
                <div
                  key={batch.id}
                  className="p-4 hover:bg-slate-50 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {batch.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {BATCH_STATUS_LABELS[batch.status]} •{' '}
                      {batch.completedItems}/{batch.totalItems} concluídas
                      {batch.failedItems > 0 && ` • ${batch.failedItems} falhas`}
                    </p>
                  </div>
                  {batch.completedItems > 0 && (
                    <button
                      onClick={() => handleDownloadBatch(batch)}
                      disabled={downloadingId === batch.id}
                      title="Baixar pacote ZIP do lote"
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {downloadingId === batch.id ? '...' : '.zip'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}