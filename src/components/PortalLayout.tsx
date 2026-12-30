import { ReactNode, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Newspaper,
  Pencil,
  RefreshCw,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { PortalTab, PortalUser, UserRole } from '../types';

interface NavItem {
  id: PortalTab;
  label: string;
  icon: typeof Home;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  [UserRole.ALUMNO]: [
    { id: 'inicio', label: 'Inicio', icon: Home },
    { id: 'historico', label: 'Registro Historico', icon: CalendarDays },
    { id: 'registro', label: 'Registro', icon: FileText },
    { id: 'notas', label: 'Notas', icon: ClipboardCheck },
  ],
  [UserRole.DOCENTE]: [
    { id: 'inicio', label: 'Inicio', icon: Home },
    { id: 'cursos', label: 'Mis Cursos', icon: BookOpen },
    { id: 'notas', label: 'Notas', icon: ClipboardCheck },
    { id: 'horario', label: 'Horario', icon: CalendarDays },
  ],
  [UserRole.GESTOR]: [
    { id: 'inicio', label: 'Inicio', icon: Home },
    { id: 'noticias', label: 'Noticias', icon: Newspaper },
    { id: 'cursos', label: 'Cursos', icon: BookOpen },
    { id: 'usuarios', label: 'Usuarios', icon: Users },
    { id: 'registros', label: 'Registros', icon: ClipboardList },
    { id: 'solicitudes', label: 'Solicitudes', icon: MessageSquare },
  ],
};

interface PortalLayoutProps {
  user: PortalUser;
  activeTab: PortalTab;
  onTabChange: (tab: PortalTab) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  cloudSyncEmail: string | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  children: ReactNode;
}

function getInitials(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PortalLayout({
  user,
  activeTab,
  onTabChange,
  onOpenProfile,
  onLogout,
  theme,
  onToggleTheme,
  cloudSyncEmail,
  cloudSyncStatus,
  children,
}: PortalLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navItems = NAV_BY_ROLE[user.role];

  const handleSelect = (tab: PortalTab) => {
    onTabChange(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#fdfcfa] dark:bg-[#0c1322] text-[#162642] dark:text-[#f4f1ea] transition-colors duration-200">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#0c1322]/45 z-30 lg:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar matching reference layout, themed with crest navy/plum/gold/ivory */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[260px] shrink-0 bg-[#f6f3ec] dark:bg-[#121c30] border-r border-[#c9a24a]/30 dark:border-[#1e2d48] flex flex-col justify-between transition-transform duration-200 ease-out print:hidden ${
          sidebarOpen ? 'translate-x-0 lg:ml-0' : '-translate-x-full lg:-ml-[260px]'
        }`}
      >
        {/* Subtle crest top bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#162642] via-[#c9a24a] to-[#4c1d4c] shrink-0"
        />

        <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
          {/* Avatar + Navy/Gold Pencil Edit Button + Full Name */}
          <div className="pt-6 pb-5 px-4 flex flex-col items-center text-center">
            <div className="relative w-24 h-24 mb-3">
              {user.avatarStyle === 'initials' ? (
                <div
                  className="w-24 h-24 rounded-full flex items-center justify-center text-[#f6f3ec] text-2xl font-bold shadow-xs border-2 border-[#c9a24a]/60"
                  style={{ backgroundColor: user.avatarColor || '#162642' }}
                >
                  {getInitials(user.nombre)}
                </div>
              ) : (
                <div className="w-24 h-24 rounded-full bg-white dark:bg-[#1a2844] border-2 border-[#c9a24a]/45 dark:border-[#c9a24a]/35 flex items-end justify-center overflow-hidden shadow-xs">
                  <svg
                    viewBox="0 0 100 100"
                    className="w-20 h-20 text-[#9aa3b2] dark:text-[#7c8ca6]"
                    aria-hidden="true"
                  >
                    <circle cx="50" cy="36" r="18" fill="currentColor" />
                    <path d="M16 94c0-19 15-31 34-31s34 12 34 31" fill="currentColor" />
                  </svg>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Editar perfil"
                title="Editar perfil"
                className="w-7 h-7 rounded-full bg-[#162642] hover:bg-[#4c1d4c] text-[#d9bb73] border border-[#c9a24a]/60 flex items-center justify-center absolute right-0.5 bottom-1 shadow-sm transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>

            <h2 className="text-[15px] font-semibold text-[#162642] dark:text-[#f6f3ec] leading-snug max-w-[220px]">
              {user.nombre}
            </h2>
            {user.role !== UserRole.ALUMNO && (
              <p className="mt-0.5 text-[11px] font-medium text-[#4c1d4c] dark:text-[#d9bb73]">
                {user.role === UserRole.DOCENTE ? 'Docente' : 'Gestor del Portal'}
              </p>
            )}
          </div>

          {/* Flush vertical navigation list */}
          <nav aria-label="Navegación principal del portal" className="flex flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-2.5 px-4 py-3 text-[14px] text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#e9e2d2] dark:bg-[#1e2d48] text-[#162642] dark:text-[#f6f3ec] font-semibold border-r-[3px] border-[#c9a24a]'
                      : 'text-[#162642]/80 dark:text-[#d4cfc4] hover:bg-[#efe9dc] dark:hover:bg-[#18253d] font-normal'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-[#4c1d4c] dark:text-[#d9bb73]'
                        : 'text-[#162642]/65 dark:text-[#98a6bf]'
                    }`}
                    strokeWidth={1.85}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom-aligned centered Dark Mode circular button */}
          <div className="mt-auto pt-8 pb-5 flex justify-center">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
              title={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="w-11 h-11 rounded-full bg-[#162642] hover:bg-[#4c1d4c] dark:bg-[#c9a24a] dark:hover:bg-[#d9bb73] text-[#f6f3ec] dark:text-[#0c1322] border border-[#c9a24a]/50 flex items-center justify-center shadow-sm transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Footer matching reference layout */}
        <div className="border-t border-[#c9a24a]/25 dark:border-[#1e2d48] px-5 py-4 text-center bg-[#f6f3ec] dark:bg-[#121c30]">
          <p className="text-[11px] text-[#162642]/70 dark:text-[#a8b3c7] leading-relaxed mb-3 tabular-nums">
            © 2026 - V1.5
            <br />
            Portal-UPR
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-[4px] bg-[#b83227] hover:bg-[#96261d] text-white text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#fdfcfa] dark:bg-[#0c1322]">
        <header className="px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-4 print:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label={sidebarOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'}
            className="w-10 h-10 rounded-md bg-white dark:bg-[#121c30] border border-[#c9a24a]/30 dark:border-[#1e2d48] shadow-sm flex items-center justify-center text-[#162642] dark:text-[#f4f1ea] hover:bg-[#f6f3ec] dark:hover:bg-[#1a2844] transition-colors cursor-pointer"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-3 min-w-0 mr-2 sm:mr-6">
            {cloudSyncEmail &&
              (cloudSyncStatus === 'synced' ||
                cloudSyncStatus === 'syncing' ||
                cloudSyncStatus === 'error') && (
                <div
                  className={`flex items-center gap-1.5 text-[12px] font-medium min-w-0 ${
                    cloudSyncStatus === 'error'
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                  title={
                    cloudSyncStatus === 'synced'
                      ? `Sincronizado con ${cloudSyncEmail}`
                      : cloudSyncStatus === 'syncing'
                        ? `Sincronizando con ${cloudSyncEmail}`
                        : `Error al sincronizar con ${cloudSyncEmail}`
                  }
                >
                  {cloudSyncStatus === 'syncing' ? (
                    <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
                  ) : cloudSyncStatus === 'error' ? (
                    <X className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="shrink-0">
                    {cloudSyncStatus === 'syncing'
                      ? 'Sincronizando'
                      : cloudSyncStatus === 'error'
                        ? 'Error al sincronizar'
                        : 'Sincronizado'}
                  </span>
                  <span className="hidden sm:inline text-slate-500 dark:text-slate-400 font-normal truncate max-w-[200px]">
                    · {cloudSyncEmail}
                  </span>
                </div>
              )}

            <button
              type="button"
              onClick={() => handleSelect('inicio')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#162642] dark:text-[#f4f1ea] hover:text-[#4c1d4c] dark:hover:text-[#d9bb73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 sm:px-10 pb-12 pt-4">{children}</main>
      </div>
    </div>
  );
}
