import { FormEvent, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { UPR_LOGO_PATH, UserRole } from '../types';

interface LoginViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogin: (role: UserRole, usuario: string, password: string) => Promise<string | null>;
}

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  description: string;
  icon: typeof GraduationCap;
}[] = [
  {
    role: UserRole.ALUMNO,
    label: 'Alumnos',
    description: 'Consulta tu registro histórico, materias y calificaciones publicadas.',
    icon: GraduationCap,
  },
  {
    role: UserRole.DOCENTE,
    label: 'Docentes',
    description: 'Gestiona tus cursos mensuales, horarios y registro de notas.',
    icon: BookOpen,
  },
  {
    role: UserRole.GESTOR,
    label: 'Gestor',
    description: 'Administra noticias, cursos, usuarios, registros y solicitudes del portal.',
    icon: ShieldCheck,
  },
];

export function LoginView({ theme, onToggleTheme, onLogin }: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.ALUMNO);
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const activeRoleMeta = ROLE_OPTIONS.find((item) => item.role === selectedRole) || ROLE_OPTIONS[0];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!usuario.trim() || !password) {
      setError('Ingresa tu usuario y contraseña para continuar.');
      return;
    }
    setLoading(true);
    try {
      const errMsg = await onLogin(selectedRole, usuario.trim(), password);
      if (errMsg) {
        setError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f3ec] dark:bg-[#0c1322] text-[#162642] dark:text-[#f4f1ea] flex flex-col justify-between relative overflow-hidden transition-colors duration-200">
      {/* Subtle crest-inspired ambient glows (navy + plum) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -left-32 w-[420px] h-[420px] rounded-full bg-[#4c1d4c]/[0.07] dark:bg-[#4c1d4c]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-36 -right-28 w-[460px] h-[460px] rounded-full bg-[#162642]/[0.08] dark:bg-[#1e355d]/30 blur-3xl"
      />

      {/* Top accent bar matching shield colors: navy -> gold -> plum */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#162642] via-[#c9a24a] to-[#4c1d4c] shrink-0"
      />

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        className="fixed top-5 right-5 z-20 w-10 h-10 rounded-full bg-[#162642] hover:bg-[#4c1d4c] dark:bg-[#c9a24a] dark:hover:bg-[#d9bb73] text-[#f6f3ec] dark:text-[#0c1322] flex items-center justify-center shadow-md border border-[#c9a24a]/40 transition-colors cursor-pointer"
      >
        {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[460px] bg-white/95 dark:bg-[#121c30]/95 backdrop-blur-xs border border-[#c9a24a]/35 dark:border-[#c9a24a]/25 rounded-2xl overflow-hidden shadow-[0_20px_50px_-20px_rgba(22,38,66,0.28)] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.65)]">
          {/* Crest band */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#162642] via-[#c9a24a] to-[#4c1d4c]" />

          <div className="p-8 sm:p-9">
            {/* Logo and university name */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="relative w-32 h-32 rounded-full p-1 bg-gradient-to-br from-[#c9a24a] via-[#d9bb73] to-[#4c1d4c] shadow-md mb-4">
                <div className="w-full h-full rounded-full overflow-hidden bg-[#f6f3ec] flex items-center justify-center">
                  {!logoError ? (
                    <img
                      src={UPR_LOGO_PATH}
                      alt="Escudo de la Universidad Privada Random"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-cover scale-105"
                    />
                  ) : (
                    <GraduationCap className="w-12 h-12 text-[#162642]" />
                  )}
                </div>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#162642] dark:text-[#f6f3ec] leading-tight [text-wrap:balance]">
                Universidad Privada Random
              </h1>
              <div className="mt-2.5 flex items-center justify-center gap-2 w-36" aria-hidden="true">
                <span className="h-px flex-1 bg-[#c9a24a]/60" />
                <span className="w-1.5 h-1.5 rotate-45 bg-[#c9a24a]" />
                <span className="h-px flex-1 bg-[#c9a24a]/60" />
              </div>
              <p className="mt-2 text-xs font-medium tracking-wide uppercase text-[#4c1d4c] dark:text-[#d9bb73]">
                Portal Académico Institucional
              </p>
            </div>

            {/* 3-Role selector */}
            <div
              role="tablist"
              aria-label="Tipo de acceso al portal"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f1ece1] dark:bg-[#0c1322] border border-[#c9a24a]/25 mb-3"
            >
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isActive = selectedRole === option.role;
                return (
                  <button
                    key={option.role}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedRole(option.role);
                      setError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? option.role === UserRole.GESTOR
                          ? 'bg-[#4c1d4c] text-[#f6f3ec] shadow-sm'
                          : 'bg-[#162642] text-[#f6f3ec] shadow-sm'
                        : 'text-[#162642]/75 dark:text-[#d8d3c8] hover:bg-white/60 dark:hover:bg-[#1a2844]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#d9bb73]' : 'opacity-80'
                      }`}
                    />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300/80 text-center mb-5 min-h-[2rem]">
              {activeRoleMeta.description}
            </p>

            {/* Username & Password Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-usuario"
                  className="block text-xs font-semibold text-[#162642] dark:text-[#ebe5d8] mb-1.5"
                >
                  Usuario o código institucional
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#4c1d4c]/60 dark:text-[#c9a24a]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-usuario"
                    type="text"
                    autoComplete="username"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    placeholder="Ingresa tu usuario"
                    className="w-full h-11 pl-10 pr-3 rounded-lg border border-slate-300 dark:border-[#243554] bg-[#fdfcfa] dark:bg-[#0c1322] text-sm text-[#162642] dark:text-[#f6f3ec] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#c9a24a]/50 focus:border-[#162642] dark:focus:border-[#c9a24a]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#162642] dark:text-[#ebe5d8] mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#4c1d4c]/60 dark:text-[#c9a24a]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    className="w-full h-11 pl-10 pr-10 rounded-lg border border-slate-300 dark:border-[#243554] bg-[#fdfcfa] dark:bg-[#0c1322] text-sm text-[#162642] dark:text-[#f6f3ec] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#c9a24a]/50 focus:border-[#162642] dark:focus:border-[#c9a24a]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="w-9 h-9 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2.5"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full h-11 rounded-lg text-white text-sm font-semibold transition-colors shadow-sm disabled:opacity-60 cursor-pointer ${
                  selectedRole === UserRole.GESTOR
                    ? 'bg-[#4c1d4c] hover:bg-[#3a153a] border border-[#c9a24a]/40'
                    : 'bg-[#162642] hover:bg-[#0f1b30] border border-[#c9a24a]/40'
                }`}
              >
                {loading ? 'Ingresando...' : `Iniciar sesión como ${activeRoleMeta.label}`}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center text-xs text-[#162642]/60 dark:text-[#d8d3c8]/55">
        © 2026 - V1.5 · Portal-UPR · Universidad Privada Random
      </footer>
    </div>
  );
}
