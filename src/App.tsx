import { useEffect, useState } from 'react';
import { AlumnoViews } from './components/AlumnoViews';
import { DocenteViews } from './components/DocenteViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GestorViews } from './components/GestorViews';
import { LoginView } from './components/LoginView';
import { PortalLayout } from './components/PortalLayout';
import { ProfileModal } from './components/ProfileModal';
import { hashPassword } from './data/seedData';
import { testConnection } from './firebase';
import {
  deleteCursoFromFirestore,
  deleteNoticiaFromFirestore,
  getSavedSessionUserId,
  getSavedTheme,
  isFirebaseAdminActive,
  loadPortalState,
  pullPublishedFromFirestore,
  savePortalState,
  saveSessionUserId,
  saveTheme,
  syncConfigToFirestore,
  syncNoticiaToFirestore,
} from './services/portalStore';
import {
  AlumnoTab,
  Curso,
  DocenteTab,
  EsquemaNotas,
  GestorTab,
  MateriaCatalogoItem,
  NotaDetalle,
  Noticia,
  PortalCatalogs,
  PortalConfig,
  PortalState,
  PortalTab,
  PortalUser,
  RecordStatus,
  Registro,
  UserRole,
} from './types';

type StringCatalogKey = Exclude<keyof PortalCatalogs, 'materias'>;

function PortalApp() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getSavedTheme());
  const [state, setState] = useState<PortalState | null>(null);
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>('inicio');
  const [selectedRegistroId, setSelectedRegistroId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Boot portal state + Firestore reachability check
  useEffect(() => {
    let active = true;
    (async () => {
      const initial = await loadPortalState();
      if (!active) return;

      const remotePatch = await pullPublishedFromFirestore(initial);
      const merged: PortalState = remotePatch ? { ...initial, ...remotePatch } : initial;
      if (!active) return;
      setState(merged);
      if (remotePatch) {
        savePortalState(merged);
      }

      const savedId = getSavedSessionUserId();
      if (savedId) {
        const found = merged.users.find((u) => u.id === savedId);
        if (found) {
          setCurrentUser(found);
        }
      }

      await testConnection();
    })();

    return () => {
      active = false;
    };
  }, []);

  const persistState = (updater: (prev: PortalState) => PortalState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      savePortalState(next);
      return next;
    });
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogin = async (
    role: UserRole,
    usuarioInput: string,
    password: string,
  ): Promise<string | null> => {
    if (!state) return 'El portal aún está cargando. Intenta en un segundo.';
    const normalized = usuarioInput.trim().toLowerCase();

    const matched = state.users.find(
      (u) =>
        u.usuario.toLowerCase() === normalized ||
        u.codigo.toLowerCase() === normalized ||
        (u.email && u.email.toLowerCase() === normalized),
    );

    if (!matched) {
      return 'Usuario o contraseña incorrectos. Verifica tus credenciales.';
    }

    if (matched.role !== role) {
      const label =
        matched.role === UserRole.ALUMNO
          ? 'Alumnos'
          : matched.role === UserRole.DOCENTE
            ? 'Docentes'
            : 'Gestor';
      return `Esta cuenta pertenece al portal de ${label}. Selecciona la pestaña correcta arriba.`;
    }

    if (matched.passwordHash) {
      const attemptHash = await hashPassword(password, matched.id);
      if (attemptHash !== matched.passwordHash) {
        return 'Contraseña incorrecta. Intenta nuevamente.';
      }
    }

    setCurrentUser(matched);
    saveSessionUserId(matched.id);
    setActiveTab('inicio');
    setSelectedRegistroId(null);
    return null;
  };

  const handleLogout = () => {
    saveSessionUserId(null);
    setCurrentUser(null);
    setActiveTab('inicio');
    setSelectedRegistroId(null);
    setProfileOpen(false);
  };

  const handleSaveProfile = (
    updated: Pick<PortalUser, 'nombre' | 'carrera' | 'telefono' | 'avatarStyle' | 'avatarColor'>,
  ) => {
    if (!currentUser) return;
    const nextUser: PortalUser = { ...currentUser, ...updated };
    setCurrentUser(nextUser);
    persistState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === nextUser.id ? nextUser : u)),
    }));
  };

  // Student handlers
  const handleSelectRegistroForNotas = (registroId: string) => {
    setSelectedRegistroId(registroId);
    setActiveTab('notas');
  };

  const handleEnrollCourse = (curso: Curso) => {
    if (!currentUser || !state) return;
    const already = state.registros.some(
      (r) =>
        r.userId === currentUser.id &&
        r.cursoId === curso.id &&
        r.estado !== 'retirado' &&
        r.estadoDocente !== 'retirado',
    );
    if (already || curso.inscritos >= curso.cupos) return;
    const newReg: Registro = {
      id: `reg-${Date.now()}`,
      userId: currentUser.id,
      estudianteNombre: currentUser.nombre,
      cursoId: curso.id,
      cursoCodigo: curso.codigo,
      cursoNombre: curso.nombre,
      carrera: curso.carrera,
      anio: curso.anio,
      mes: curso.mes,
      docente: curso.docente,
      periodo: state.config.cicloActivo,
      estadoDocente: 'en_curso',
      publicado: false,
      estado: 'en_curso',
    };
    persistState((prev) => ({
      ...prev,
      registros: [newReg, ...prev.registros],
      cursos: prev.cursos.map((c) =>
        c.id === curso.id
          ? {
              ...c,
              inscritos: c.inscritos + 1,
              estadoCurso: c.estadoCurso === 'no_iniciado' ? 'en_curso' : c.estadoCurso,
            }
          : c,
      ),
    }));
  };

  const handleWithdrawCourse = (registroId: string) => {
    persistState((prev) => {
      const target = prev.registros.find((r) => r.id === registroId);
      return {
        ...prev,
        registros: prev.registros.map((r) =>
          r.id === registroId
            ? { ...r, estado: 'retirado', estadoDocente: 'retirado' }
            : r,
        ),
        cursos: target
          ? prev.cursos.map((c) =>
              c.id === target.cursoId
                ? { ...c, inscritos: Math.max(0, c.inscritos - 1) }
                : c,
            )
          : prev.cursos,
      };
    });
  };

  // Docente handlers: Guardar (solo docente) vs Publicar (visible a estudiantes + verde Concluido)
  const handleSaveCourseGrades = (
    cursoId: string,
    updates: {
      registroId: string;
      detalle: NotaDetalle;
      nota: number | null;
      estadoDocente: RecordStatus;
    }[],
  ) => {
    const map = new Map(updates.map((u) => [u.registroId, u]));
    persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.map((c) =>
        c.id === cursoId && c.estadoCurso === 'no_iniciado'
          ? { ...c, estadoCurso: 'en_curso' }
          : c,
      ),
      registros: prev.registros.map((r) => {
        const patch = map.get(r.id);
        if (!patch || r.estadoDocente === 'retirado' || r.estado === 'retirado') return r;
        return {
          ...r,
          detalle: patch.detalle,
          nota: patch.nota ?? undefined,
          estadoDocente: patch.estadoDocente,
          // Keep student-facing state as 'en_curso' until teacher explicitly publishes
          estado: r.publicado ? patch.estadoDocente : 'en_curso',
        };
      }),
    }));
  };

  const handlePublishCourseGrades = (
    cursoId: string,
    updates: {
      registroId: string;
      detalle: NotaDetalle;
      nota: number | null;
      estadoDocente: RecordStatus;
    }[],
  ) => {
    const map = new Map(updates.map((u) => [u.registroId, u]));
    persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.map((c) =>
        c.id === cursoId
          ? { ...c, estadoCurso: 'concluido', notasPublicadas: true, notasBloqueadas: true }
          : c,
      ),
      registros: prev.registros.map((r) => {
        const patch = map.get(r.id);
        if (!patch || r.estadoDocente === 'retirado' || r.estado === 'retirado') return r;
        return {
          ...r,
          detalle: patch.detalle,
          nota: patch.nota ?? undefined,
          estadoDocente: patch.estadoDocente,
          publicado: true,
          detallePublicado: patch.detalle,
          notaPublicada: patch.nota ?? undefined,
          estado: patch.estadoDocente,
        };
      }),
    }));
  };

  const handleRequestGradeUnlock = (curso: Curso, motivo: string) => {
    if (!currentUser) return;
    persistState((prev) => ({
      ...prev,
      solicitudesModificacion: [
        {
          id: `sol-${Date.now()}`,
          cursoId: curso.id,
          cursoCodigo: curso.codigo,
          cursoNombre: curso.nombre,
          docenteId: currentUser.id,
          docenteNombre: currentUser.nombre,
          motivo,
          fecha: new Date().toISOString().slice(0, 10),
          estado: 'pendiente',
        },
        ...prev.solicitudesModificacion,
      ],
    }));
  };

  const handleResolveSolicitud = (
    solicitudId: string,
    decision: 'aceptada' | 'rechazada',
    respuesta: string,
  ) => {
    persistState((prev) => {
      const target = prev.solicitudesModificacion.find((s) => s.id === solicitudId);
      return {
        ...prev,
        solicitudesModificacion: prev.solicitudesModificacion.map((s) =>
          s.id === solicitudId
            ? {
                ...s,
                estado: decision,
                respuestaGestor: respuesta || undefined,
              }
            : s,
        ),
        cursos:
          decision === 'aceptada' && target
            ? prev.cursos.map((c) =>
                c.id === target.cursoId
                  ? { ...c, notasBloqueadas: false, estadoCurso: 'en_curso' }
                  : c,
              )
            : prev.cursos,
      };
    });
  };

  // Gestor handlers
  const handleUpdateConfig = (next: PortalConfig) => {
    persistState((prev) => ({ ...prev, config: next }));
    if (isFirebaseAdminActive()) {
      void syncConfigToFirestore(next);
    }
  };

  const handleAddCatalogOption = (key: StringCatalogKey, value: string) => {
    const cleaned = value.trim();
    if (!cleaned) return;
    persistState((prev) => {
      const existing = prev.catalogs[key];
      if (existing.some((opt) => opt.toLowerCase() === cleaned.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        catalogs: {
          ...prev.catalogs,
          [key]: [...existing, cleaned],
        },
      };
    });
  };

  const handleRemoveCatalogOption = (key: StringCatalogKey, value: string) => {
    persistState((prev) => ({
      ...prev,
      catalogs: {
        ...prev.catalogs,
        [key]: prev.catalogs[key].filter((opt) => opt !== value),
      },
    }));
  };

  const handleAddMateriaCatalog = (item: MateriaCatalogoItem) => {
    const codigo = item.codigo.trim().toUpperCase();
    const nombre = item.nombre.trim();
    if (!codigo || !nombre) return;
    persistState((prev) => {
      const filtered = prev.catalogs.materias.filter(
        (m) => m.codigo.toUpperCase() !== codigo,
      );
      return {
        ...prev,
        catalogs: {
          ...prev.catalogs,
          materias: [...filtered, { codigo, nombre }],
        },
      };
    });
  };

  const handleRemoveMateriaCatalog = (codigo: string) => {
    const target = codigo.trim().toUpperCase();
    persistState((prev) => ({
      ...prev,
      catalogs: {
        ...prev.catalogs,
        materias: prev.catalogs.materias.filter(
          (m) => m.codigo.toUpperCase() !== target,
        ),
      },
    }));
  };

  const handleUpdateCourseEsquema = (cursoId: string, esquema: EsquemaNotas) => {
    persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.map((c) =>
        c.id === cursoId ? { ...c, esquemaNotas: esquema } : c,
      ),
    }));
  };

  const handleSaveNoticia = (noticia: Noticia, isNew: boolean) => {
    persistState((prev) => ({
      ...prev,
      noticias: isNew
        ? [noticia, ...prev.noticias]
        : prev.noticias.map((n) => (n.id === noticia.id ? noticia : n)),
    }));
    if (isFirebaseAdminActive()) {
      void syncNoticiaToFirestore(noticia, isNew);
    }
  };

  const handleDeleteNoticia = (id: string) => {
    persistState((prev) => ({
      ...prev,
      noticias: prev.noticias.filter((n) => n.id !== id),
    }));
    if (isFirebaseAdminActive()) {
      void deleteNoticiaFromFirestore(id);
    }
  };

  const handleSaveCurso = (curso: Curso, isNew: boolean) => {
    persistState((prev) => ({
      ...prev,
      cursos: isNew
        ? [curso, ...prev.cursos]
        : prev.cursos.map((c) => (c.id === curso.id ? curso : c)),
    }));
  };

  const handleDeleteCurso = (id: string) => {
    persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.filter((c) => c.id !== id),
    }));
    if (isFirebaseAdminActive()) {
      void deleteCursoFromFirestore(id);
    }
  };

  const handleCreateUser = async (
    userData: Omit<PortalUser, 'id' | 'passwordHash'>,
    plainPassword: string,
  ) => {
    const id = `u-${userData.role}-${Date.now()}`;
    const passwordHash = await hashPassword(plainPassword, id);
    const created: PortalUser = { ...userData, id, passwordHash };
    persistState((prev) => ({ ...prev, users: [...prev.users, created] }));
  };

  const handleUpdateUser = async (
    id: string,
    patch: Partial<Omit<PortalUser, 'id' | 'passwordHash'>>,
    newPlainPassword?: string,
  ) => {
    const newHash = newPlainPassword ? await hashPassword(newPlainPassword, id) : undefined;
    persistState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== id) return u;
        return {
          ...u,
          ...patch,
          passwordHash: newHash ?? u.passwordHash,
        };
      }),
    }));
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, ...patch } : prev));
    }
  };

  const handleDeleteUser = (id: string) => {
    persistState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== id),
    }));
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0c1322] text-slate-600 dark:text-slate-300 text-sm">
        Cargando portal académico...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <>
      <PortalLayout
        user={currentUser}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      >
        {currentUser.role === UserRole.ALUMNO && (
          <AlumnoViews
            tab={activeTab as AlumnoTab}
            user={currentUser}
            state={state}
            selectedRegistroId={selectedRegistroId}
            onSelectRegistroForNotas={handleSelectRegistroForNotas}
            onEnrollCourse={handleEnrollCourse}
            onWithdrawCourse={handleWithdrawCourse}
          />
        )}
        {currentUser.role === UserRole.DOCENTE && (
          <DocenteViews
            tab={activeTab as DocenteTab}
            user={currentUser}
            state={state}
            onUpdateCourseEsquema={handleUpdateCourseEsquema}
            onSaveCourseGrades={handleSaveCourseGrades}
            onPublishCourseGrades={handlePublishCourseGrades}
            onRequestGradeUnlock={handleRequestGradeUnlock}
          />
        )}
        {currentUser.role === UserRole.GESTOR && (
          <GestorViews
            tab={activeTab as GestorTab}
            state={state}
            onUpdateConfig={handleUpdateConfig}
            onAddCatalogOption={handleAddCatalogOption}
            onRemoveCatalogOption={handleRemoveCatalogOption}
            onAddMateriaCatalog={handleAddMateriaCatalog}
            onRemoveMateriaCatalog={handleRemoveMateriaCatalog}
            onSaveNoticia={handleSaveNoticia}
            onDeleteNoticia={handleDeleteNoticia}
            onSaveCurso={handleSaveCurso}
            onDeleteCurso={handleDeleteCurso}
            onCreateUser={handleCreateUser}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onResolveSolicitud={handleResolveSolicitud}
          />
        )}
      </PortalLayout>

      {profileOpen && (
        <ProfileModal
          user={currentUser}
          onClose={() => setProfileOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalApp />
    </ErrorBoundary>
  );
}
