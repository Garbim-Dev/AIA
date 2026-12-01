import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isCoordinator =
    user?.role === 'ADMIN' || user?.role === 'COORDENADOR';

  const navItems = [
    { to: '/', label: 'Painel Geral', icon: LayoutDashboard },
    { to: '/unidades', label: 'Unidades Curriculares', icon: BookOpen },
    { to: '/situacoes', label: 'Situações de Aprendizagem', icon: FileText },
    { to: '/lotes', label: 'Lotes em Fila', icon: Layers },
    ...(isCoordinator
      ? [{ to: '/usuarios', label: 'Gestão de Usuários', icon: Users }]
      : []),
    { to: '/conta', label: 'Minha Conta / Chave IA', icon: KeyRound },
  ];

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:sticky lg:top-0 lg:h-screen bg-[#003366] text-white shrink-0">
        <div className="p-6 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0070C0] flex items-center justify-center shadow-inner">
            <img
              src="/aia-icon.png"
              alt="AIA"
              className="w-10 h-10 rounded-xl object-cover shadow-md"
            />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight leading-none">
              AIA • MSEP
            </h1>
            <p className="text-xs text-blue-200 mt-1">
              Planejamento Pedagógico IA
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1.5">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#0070C0] text-white shadow-sm'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="bg-white/10 rounded-xl p-3 mb-3">
            <p className="text-sm font-semibold truncate">{user?.name}</p>
            <p className="text-xs text-blue-200 truncate">{user?.email}</p>
            <span className="inline-block mt-2 px-2 py-0.5 text-[11px] font-semibold rounded bg-[#0070C0] text-white">
              {user?.role}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-blue-100 hover:bg-red-500/20 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-[#003366] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold">
            <Sparkles className="w-5 h-5 text-blue-300" />
            AIA • MSEP
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg hover:bg-white/10"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="lg:hidden bg-[#003366] text-white px-4 pb-4 space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${
                    isActive ? 'bg-[#0070C0] font-semibold' : 'text-blue-100'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-200"
            >
              <LogOut className="w-4 h-4" />
              Sair ({user?.name})
            </button>
          </div>
        )}

        <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}