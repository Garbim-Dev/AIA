import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('instrutor@senai.local');
  const [password, setPassword] = useState('123456');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          'Não foi possível autenticar. Verifique e-mail e senha.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#002244] via-[#003B73] to-[#005B9F] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-[#003366] px-8 py-7 text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0070C0] flex items-center justify-center">
              <img
              src="/aia-icon.png"
              alt="AIA"
              className="w-10 h-10 rounded-xl object-cover shadow-md"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">AIA • MSEP</h1>
              <p className="text-xs text-blue-200">
                Gerador Multiagente de Situações de Aprendizagem
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              E-mail institucional
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#005B9F] focus:border-[#005B9F] outline-none text-sm"
                placeholder="instrutor@senai.local"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#005B9F] focus:border-[#005B9F] outline-none text-sm"
                placeholder="••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#004B87] hover:bg-[#003366] text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Autenticando...' : 'Entrar no Sistema'}
          </button>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500 mb-2">
              Perfis locais de teste (senha padrão: 123456):
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Instrutor', mail: 'instrutor@senai.local' },
                { label: 'Coordenador', mail: 'coordenador@senai.local' },
                { label: 'Admin', mail: 'admin@senai.local' },
              ].map((profile) => (
                <button
                  key={profile.mail}
                  type="button"
                  onClick={() => {
                    setEmail(profile.mail);
                    setPassword('123456');
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#004B87] transition-colors cursor-pointer"
                >
                  {profile.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}