import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS, type MyGeminiKeyStatus, type UserRole } from '../types/aia';

function extractErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' ');
  return msg || fallback;
}

export function AccountPage() {
  const { user } = useAuth();

  // Status e formulário BYOK
  const [keyStatus, setKeyStatus] = useState<MyGeminiKeyStatus | null>(null);
  const [loadingKey, setLoadingKey] = useState(true);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Troca de senha própria
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function loadKeyStatus() {
    setLoadingKey(true);
    try {
      const { data } = await api.get<MyGeminiKeyStatus>('/users/me/gemini-key');
      setKeyStatus(data);
    } catch (err: any) {
      setKeyFeedback({
        type: 'error',
        text: extractErrorMessage(
          err,
          'Não foi possível consultar o status da sua chave Gemini.',
        ),
      });
    } finally {
      setLoadingKey(false);
    }
  }

  useEffect(() => {
    void loadKeyStatus();
  }, []);

  async function handleSaveGeminiKey(e: FormEvent) {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setKeyFeedback({
        type: 'error',
        text: 'Cole a sua chave da API Gemini antes de salvar.',
      });
      return;
    }

    setSavingKey(true);
    setKeyFeedback(null);
    try {
      const { data } = await api.patch<MyGeminiKeyStatus>(
        '/users/me/gemini-key',
        { apiKey: trimmed },
      );
      setKeyStatus(data);
      setApiKeyInput('');
      setShowKey(false);
      setKeyFeedback({
        type: 'success',
        text: 'Chave pessoal da API Gemini criptografada e salva com sucesso.',
      });
    } catch (err: any) {
      setKeyFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Erro ao salvar sua chave Gemini.'),
      });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleRemoveGeminiKey() {
    if (
      !window.confirm(
        'Remover sua chave pessoal da API Gemini? Se o servidor possuir chave padrão, ela voltará a ser usada.',
      )
    ) {
      return;
    }

    setSavingKey(true);
    setKeyFeedback(null);
    try {
      const { data } = await api.patch<MyGeminiKeyStatus>(
        '/users/me/gemini-key',
        { apiKey: null },
      );
      setKeyStatus(data);
      setKeyFeedback({
        type: 'success',
        text: 'Chave pessoal removida do seu perfil.',
      });
    } catch (err: any) {
      setKeyFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Erro ao remover chave Gemini.'),
      });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        text: 'A nova senha deve ter pelo menos 6 caracteres.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'A confirmação da nova senha não confere.',
      });
      return;
    }

    setSavingPassword(true);
    try {
      await api.patch('/users/me/password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        text: 'Senha atualizada com sucesso.',
      });
    } catch (err: any) {
      setPasswordFeedback({
        type: 'error',
        text: extractErrorMessage(err, 'Não foi possível alterar a senha.'),
      });
    } finally {
      setSavingPassword(false);
    }
  }

  const roleLabel = user?.role
    ? ROLE_LABELS[user.role as UserRole] || user.role
    : '-';

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Minha Conta e Chave IA
        </h2>
        <p className="text-sm text-slate-500">
          Gerencie sua chave pessoal do Google Gemini (BYOK) e a segurança da sua conta.
        </p>
      </div>

      {/* Resumo do Perfil */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-base font-bold text-slate-900">{user?.name}</p>
          <p className="text-sm text-slate-500">{user?.email}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-blue-50 text-[#004B87] self-start sm:self-center">
          <ShieldCheck className="w-4 h-4" />
          {roleLabel}
        </span>
      </div>

      {/* Card BYOK — Chave Gemini */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-[#004B87]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Chave Pessoal da API Gemini (BYOK)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Armazenada com criptografia AES-256-GCM no servidor e usada apenas nas suas gerações de UCs, SAs e Lotes.
              </p>
            </div>
          </div>

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004B87] hover:underline shrink-0"
          >
            Obter chave gratuita no Google AI Studio
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {loadingKey ? (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Consultando status da chave...
          </div>
        ) : keyStatus ? (
          <div
            className={`rounded-xl border p-4 text-xs space-y-1.5 ${
              keyStatus.hasCustomKey
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : keyStatus.requireUserKey
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-blue-50 border-blue-200 text-[#003366]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold flex items-center gap-1.5">
                {keyStatus.hasCustomKey ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Chave pessoal ativa:{' '}
                    <span className="font-mono">{keyStatus.maskedKey}</span>
                  </>
                ) : keyStatus.requireUserKey ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Chave pessoal obrigatória neste ambiente
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#004B87]" />
                    Usando chave compartilhada do servidor
                  </>
                )}
              </p>

              {keyStatus.hasCustomKey && (
                <button
                  type="button"
                  onClick={handleRemoveGeminiKey}
                  disabled={savingKey}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50 font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover chave
                </button>
              )}
            </div>

            <p className="opacity-90">
              {keyStatus.hasCustomKey
                ? 'Suas requisições de IA utilizam exclusivamente sua cota pessoal do Google AI Studio.'
                : keyStatus.requireUserKey
                  ? 'Cadastre sua própria chave gratuita do Google AI Studio abaixo para liberar os agentes de IA.'
                  : keyStatus.serverFallbackAvailable
                    ? 'Você já pode usar os agentes normalmente. Se preferir evitar limites de cota compartilhada em horários de pico, cadastre sua própria chave abaixo.'
                    : 'Atenção: não há chave padrão configurada no servidor. Cadastre sua chave pessoal abaixo para utilizar os agentes.'}
            </p>
          </div>
        ) : null}

        {keyFeedback && (
          <div
            className={`text-sm px-4 py-3 rounded-xl border ${
              keyFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {keyFeedback.text}
          </div>
        )}

        <form onSubmit={handleSaveGeminiKey} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {keyStatus?.hasCustomKey
                ? 'Substituir chave da API Gemini'
                : 'Informar nova chave da API Gemini'}
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                autoComplete="off"
                className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm font-mono outline-none focus:ring-2 focus:ring-[#004B87]"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                title={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              >
                {showKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingKey}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {savingKey ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            {savingKey ? 'Salvando...' : 'Salvar Chave Pessoal'}
          </button>
        </form>
      </div>

      {/* Card Troca de Senha */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Alterar Minha Senha
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Recomendado trocar a senha inicial no primeiro acesso.
            </p>
          </div>
        </div>

        {passwordFeedback && (
          <div
            className={`text-sm px-4 py-3 rounded-xl border ${
              passwordFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {passwordFeedback.text}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Senha Atual *
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nova Senha (mín. 6 caracteres) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirmar Nova Senha *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {savingPassword ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            {savingPassword ? 'Atualizando...' : 'Atualizar Senha'}
          </button>
        </form>
      </div>
    </div>
  );
}