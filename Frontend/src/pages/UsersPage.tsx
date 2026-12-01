import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Shield,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  ROLE_LABELS,
  type ManagedUser,
  type UserRole,
} from '../types/aia';

function extractErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' ');
  return msg || fallback;
}

const ROLE_BADGE: Record<UserRole, string> = {
  ADMIN: 'bg-purple-100 text-purple-800',
  COORDENADOR: 'bg-blue-100 text-[#004B87]',
  INSTRUTOR: 'bg-slate-100 text-slate-700',
};

export function UsersPage() {
  const { user: currentUser, isCoordinator } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Criar / Editar Usuário
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('INSTRUTOR');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function loadUsers() {
    setLoading(true);
    setPageError('');
    try {
      const { data } = await api.get<ManagedUser[]>('/users');
      setUsers(data);
    } catch (err: any) {
      setPageError(
        extractErrorMessage(err, 'Erro ao carregar a lista de usuários.'),
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isCoordinator) {
      void loadUsers();
    } else {
      setLoading(false);
    }
  }, [isCoordinator]);

  function openCreateModal() {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole('INSTRUTOR');
    setPassword('');
    setActive(true);
    setFormError('');
    setShowModal(true);
  }

  function openEditModal(target: ManagedUser) {
    setEditingUser(target);
    setName(target.name);
    setEmail(target.email);
    setRole(target.role);
    setPassword('');
    setActive(target.active);
    setFormError('');
    setShowModal(true);
  }

  function closeModal() {
    if (saving) return;
    setShowModal(false);
    setEditingUser(null);
    setFormError('');
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      if (editingUser) {
        await api.patch(`/users/${editingUser.id}`, {
          name: name.trim(),
          role,
          active,
          ...(password.trim() ? { newPassword: password.trim() } : {}),
        });
      } else {
        await api.post('/users', {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: password.trim(),
          role,
          active,
        });
      }
      setShowModal(false);
      await loadUsers();
    } catch (err: any) {
      setFormError(
        extractErrorMessage(
          err,
          editingUser
            ? 'Erro ao atualizar usuário.'
            : 'Erro ao cadastrar usuário.',
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(target: ManagedUser) {
    const nextState = !target.active;
    const actionLabel = nextState ? 'reativar' : 'desativar';
    if (
      !window.confirm(
        `Deseja ${actionLabel} o acesso de "${target.name}" (${target.email})?`,
      )
    ) {
      return;
    }

    setTogglingId(target.id);
    try {
      await api.patch(`/users/${target.id}`, { active: nextState });
      await loadUsers();
    } catch (err: any) {
      alert(
        extractErrorMessage(err, `Não foi possível ${actionLabel} o usuário.`),
      );
    } finally {
      setTogglingId(null);
    }
  }

  if (!isCoordinator) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
        <Shield className="w-8 h-8 text-amber-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">Acesso Restrito</h3>
        <p className="text-sm text-slate-500">
          A gestão de usuários é permitida apenas para perfis de Coordenação ou Administração.
        </p>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      ROLE_LABELS[u.role].toLowerCase().includes(term)
    );
  });

  const activeCount = users.filter((u) => u.active).length;
  const byokCount = users.filter((u) => u.hasCustomGeminiKey).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Gestão de Usuários
          </h2>
          <p className="text-sm text-slate-500">
            Cadastre docentes, gerencie permissões (RBAC) e ative ou desative contas de acesso.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Usuário
        </button>
      </div>

      {/* Indicadores rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#004B87]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total de Contas</p>
            <p className="text-xl font-bold text-slate-900">{users.length}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Contas Ativas</p>
            <p className="text-xl font-bold text-slate-900">{activeCount}</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">
              Com Chave Gemini Própria
            </p>
            <p className="text-xl font-bold text-slate-900">{byokCount}</p>
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, e-mail ou perfil..."
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
          />
        </div>
      </div>

      {pageError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
          {pageError}
        </div>
      )}

      {/* Tabela */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            Carregando usuários...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            Nenhum usuário encontrado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Docente / E-mail</th>
                  <th className="p-3.5">Perfil</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Chave IA (BYOK)</th>
                  <th className="p-3.5">Produção</th>
                  <th className="p-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const canManageTarget = isAdmin || u.role !== 'ADMIN';

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5">
                        <p className="font-bold text-slate-900">
                          {u.name}{' '}
                          {isSelf && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 ml-1">
                              Você
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold ${ROLE_BADGE[u.role]}`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        {u.active ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Ativo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            Inativo
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        {u.hasCustomGeminiKey ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono">
                            <KeyRound className="w-3 h-3" />
                            {u.maskedGeminiKey || 'Configurada'}
                          </span>
                        ) : (
                          <span className="text-slate-400">Servidor</span>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-600 whitespace-nowrap">
                        {u._count?.learningSituations ?? 0} SAs •{' '}
                        {u._count?.createdUnits ?? 0} UCs
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canManageTarget}
                            onClick={() => openEditModal(u)}
                            title={
                              canManageTarget
                                ? 'Editar usuário'
                                : 'Apenas administradores podem editar contas ADMIN'
                            }
                            className="p-2 rounded-lg text-slate-500 hover:text-[#004B87] hover:bg-blue-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              !canManageTarget || isSelf || togglingId === u.id
                            }
                            onClick={() => handleToggleActive(u)}
                            title={
                              isSelf
                                ? 'Você não pode desativar sua própria conta'
                                : u.active
                                  ? 'Desativar conta'
                                  : 'Reativar conta'
                            }
                            className={`p-2 rounded-lg disabled:opacity-40 cursor-pointer ${
                              u.active
                                ? 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                          >
                            {togglingId === u.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Power className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Criar / Editar Usuário */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUser ? 'Editar Usuário' : 'Cadastrar Novo Usuário'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo *
                </label>
                <input
                  required
                  minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: João Carlos Silva"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail Institucional *
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="docente@senai.br"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87] disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Perfil de Acesso (RBAC) *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-[#004B87]"
                  >
                    <option value="INSTRUTOR">Instrutor Técnico</option>
                    <option value="COORDENADOR">Coordenação Pedagógica</option>
                    {isAdmin && <option value="ADMIN">Administrador</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingUser
                      ? 'Redefinir Senha (opcional)'
                      : 'Senha Inicial (mín. 6) *'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingUser ? 'Deixe em branco p/ manter' : '••••••'}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#004B87]"
                  />
                </div>
              </div>

              {(!editingUser || editingUser.id !== currentUser?.id) && (
                <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#004B87]"
                  />
                  Conta ativa (permitir login no sistema)
                </label>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#004B87] hover:bg-[#003366] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving
                    ? 'Salvando...'
                    : editingUser
                      ? 'Salvar Alterações'
                      : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}