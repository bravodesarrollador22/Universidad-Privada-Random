import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { UnauthorizedDomainNotice } from './UnauthorizedDomainNotice';
import { PortalUser, UPR_LOGO_PATH, UserRole } from '../types';

interface LoginViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onVerifyCredentials: (
    role: UserRole,
    usuario: string,
    password: string,
  ) => Promise<{
    error: string | null;
    user?: PortalUser;
    needsGoogle?: boolean;
    needsCloudCheck?: boolean;
  }>;
  onCompleteGoogleStep: (
    credentials: { role: UserRole; usuario: string; password: string },
    verifiedLocalUser?: PortalUser,
  ) => Promise<{ error: string | null; resetToCredentials?: boolean }>;
  googleLoading: boolean;
  unauthorizedDomain: boolean;
  onDismissUnauthorizedDomain: () => void;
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

function getRoleLabel(role: UserRole): string {
  if (role === UserRole.ALUMNO) return 'Alumno';
  if (role === UserRole.DOCENTE) return 'Docente';
  return 'Gestor';
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginView({
  theme,
  onToggleTheme,
  onVerifyCredentials,
  onCompleteGoogleStep,
  googleLoading,
  unauthorizedDomain,
  onDismissUnauthorizedDomain,
}: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.ALUMNO);
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [pendingStep, setPendingStep] = useState<{
    credentials: { role: UserRole; usuario: string; password: string };
    localUser?: PortalUser;
    needsCloudCheck: boolean;
  } | null>(null);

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
      const cleanedUsuario = usuario.trim();
      const result = await onVerifyCredentials(selectedRole, cleanedUsuario, password);
      if (result.error) {
        setError(result.error);
      } else if (result.needsGoogle) {
        setPendingStep({
          credentials: { role: selectedRole, usuario: cleanedUsuario, password },
          localUser: result.user,
          needsCloudCheck: Boolean(result.needsCloudCheck),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleStep = async () => {
    if (!pendingStep) return;
    setError(null);
    const outcome = await onCompleteGoogleStep(pendingStep.credentials, pendingStep.localUser);
    if (outcome.resetToCredentials) {
      setPendingStep(null);
    }
    if (outcome.error) {
      setError(outcome.error);
    }
  };

  const handleBackToCredentials = () => {
    setPendingStep(null);
    setError(null);
    onDismissUnauthorizedDomain();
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

            {!pendingStep ? (
              <>
                {/* STEP 1: Role selector + Username & Password ONLY */}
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
                    {loading ? 'Verificando...' : `Continuar como ${activeRoleMeta.label}`}
                  </button>
                </form>
              </>
            ) : (
              /* STEP 2: Connect Google account for automatic cloud sync BEFORE entering the portal */
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                      {pendingStep.localUser
                        ? `${pendingStep.localUser.nombre} · ${getRoleLabel(pendingStep.localUser.role)}`
                        : `${pendingStep.credentials.usuario} · ${getRoleLabel(pendingStep.credentials.role)}`}
                    </p>
                    <p className="text-emerald-800/85 dark:text-emerald-300/85 mt-0.5">
                      {pendingStep.needsCloudCheck
                        ? 'Conecta tu cuenta de Google para verificar tu usuario y cargar los datos actualizados desde la nube.'
                        : 'Usuario verificado. Ahora conecta tu cuenta de Google para sincronizar tus datos en la nube e ingresar al portal.'}
                    </p>
                  </div>
                </div>

                {unauthorizedDomain && (
                  <UnauthorizedDomainNotice onDismiss={onDismissUnauthorizedDomain} />
                )}

                {error && (
                  <div
                    role="alert"
                    className="text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg px-3 py-2.5"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGoogleStep}
                  disabled={googleLoading}
                  className="w-full h-11 rounded-lg bg-white dark:bg-[#0c1322] hover:bg-[#f6f3ec] dark:hover:bg-[#1a2844] border border-slate-300 dark:border-[#2a3c5e] text-[#162642] dark:text-[#f6f3ec] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  <GoogleIcon />
                  <span>
                    {googleLoading ? 'Sincronizando con Google...' : 'Continuar con Google'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleBackToCredentials}
                  disabled={googleLoading}
                  className="w-full py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Cambiar de usuario</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center text-xs text-[#162642]/60 dark:text-[#d8d3c8]/55">
        © 2026 - V1.5 · Portal-UPR · Universidad Privada Random
      </footer>
    </div>
  );
}
