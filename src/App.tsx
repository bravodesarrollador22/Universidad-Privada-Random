import { useEffect, useRef, useState } from 'react';
import { AlumnoViews } from './components/AlumnoViews';
import { DocenteViews } from './components/DocenteViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GestorViews } from './components/GestorViews';
import { LoginView } from './components/LoginView';
import { PortalLayout } from './components/PortalLayout';
import { ProfileModal } from './components/ProfileModal';
import { onAuthStateChanged } from 'firebase/auth';
import { hashPassword } from './data/seedData';
import {
  auth,
  isPopupClosedError,
  isUnauthorizedDomainError,
  ResolvedGoogleUser,
  resolveFirebaseUserInfo,
  signInWithGooglePopup,
  signOutFirebase,
  testConnection,
} from './firebase';
import {
  bootstrapCloudSync,
  deleteCursoFromCloud,
  deleteNoticiaFromCloud,
  deleteUserFromCloud,
  fetchLatestUsersFromCloud,
  getSavedSessionUserId,
  getSavedTheme,
  loadPortalState,
  pushConfigToCloud,
  pushCursoToCloud,
  pushNoticiaToCloud,
  pushRegistrosBatchToCloud,
  pushRegistroToCloud,
  pushSolicitudToCloud,
  pushUserToCloud,
  savePortalState,
  saveSessionUserId,
  saveTheme,
  setCloudSyncEnabled,
  subscribeToPortalCloud,
} from './services/portalStore';
import {
  AlumnoTab,
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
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
  SolicitudModificacion,
  UserRole,
  isCareerAssignedToUser,
} from './types';
import { ParsedCourseRow, UNASSIGNED_LABEL } from './utils/courseSpreadsheet';

type StringCatalogKey = Exclude<keyof PortalCatalogs, 'materias'>;

function PortalApp() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getSavedTheme());
  const [state, setState] = useState<PortalState | null>(null);
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>('inicio');
  const [selectedRegistroId, setSelectedRegistroId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<ResolvedGoogleUser | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>(
    'idle',
  );
  const [googleLoading, setGoogleLoading] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState(false);

  const stateRef = useRef<PortalState | null>(null);
  const currentUserRef = useRef<PortalUser | null>(null);
  const googleUserRef = useRef<ResolvedGoogleUser | null>(null);
  const cloudUnsubRef = useRef<(() => void) | null>(null);
  const activeSyncUidRef = useRef<string | null>(null);
  const syncInFlightRef = useRef<Promise<PortalState | null> | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    googleUserRef.current = googleUser;
  }, [googleUser]);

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

  const detachCloudListeners = () => {
    if (cloudUnsubRef.current) {
      cloudUnsubRef.current();
      cloudUnsubRef.current = null;
    }
    activeSyncUidRef.current = null;
  };

  const activateCloudSync = async (
    resolved: ResolvedGoogleUser,
    baseState: PortalState,
  ): Promise<PortalState | null> => {
    if (activeSyncUidRef.current === resolved.uid && syncInFlightRef.current) {
      return syncInFlightRef.current;
    }
    if (activeSyncUidRef.current === resolved.uid && cloudUnsubRef.current) {
      return stateRef.current || baseState;
    }

    detachCloudListeners();
    activeSyncUidRef.current = resolved.uid;
    googleUserRef.current = resolved;
    setGoogleUser(resolved);
    setCloudSyncEnabled(true);
    setCloudSyncStatus('syncing');

    const run = (async (): Promise<PortalState | null> => {
      try {
        await testConnection();
        const synced = await bootstrapCloudSync(baseState);
        if (activeSyncUidRef.current !== resolved.uid) return null;

        stateRef.current = synced;
        setState(synced);
        savePortalState(synced);

        cloudUnsubRef.current = subscribeToPortalCloud(
          (patch) => {
            setState((prev) => {
              if (!prev) return prev;
              const next: PortalState = { ...prev, ...patch };
              stateRef.current = next;
              savePortalState(next);
              return next;
            });
            if (patch.users) {
              setCurrentUser((prevUser) => {
                if (!prevUser) return prevUser;
                return patch.users?.find((u) => u.id === prevUser.id) || prevUser;
              });
            }
          },
          () => {
            if (activeSyncUidRef.current === resolved.uid) {
              setCloudSyncStatus('synced');
            }
          },
          (error, path) => {
            console.warn(`Sincronización interrumpida en ${path}:`, error);
            if (activeSyncUidRef.current === resolved.uid) {
              setCloudSyncStatus('error');
            }
          },
        );

        if (activeSyncUidRef.current === resolved.uid) {
          setCloudSyncStatus('synced');
        }
        return synced;
      } catch (error) {
        console.warn('No se pudo completar la sincronización inicial:', error);
        if (activeSyncUidRef.current === resolved.uid) {
          setCloudSyncStatus('error');
        }
        return null;
      } finally {
        syncInFlightRef.current = null;
      }
    })();

    syncInFlightRef.current = run;
    return run;
  };

  // Boot local portal state immediately; only restore portal session when BOTH saved user + verified Google exist
  useEffect(() => {
    let active = true;
    let authUnsub: (() => void) | null = null;

    (async () => {
      const local = await loadPortalState();
      if (!active) return;

      stateRef.current = local;
      setState(local);

      authUnsub = onAuthStateChanged(auth, async (fbUser) => {
        if (!active) return;
        if (!fbUser) {
          detachCloudListeners();
          setCloudSyncEnabled(false);
          googleUserRef.current = null;
          setGoogleUser(null);
          setCloudSyncStatus('idle');
          return;
        }

        const resolved = await resolveFirebaseUserInfo(fbUser);
        if (!active) return;

        if (!resolved.emailVerified) {
          detachCloudListeners();
          setCloudSyncEnabled(false);
          googleUserRef.current = null;
          setGoogleUser(null);
          setCloudSyncStatus('idle');
          return;
        }

        const synced = await activateCloudSync(resolved, stateRef.current || local);
        if (!active || !synced) return;

        // Restore session only if the user already completed username/password login earlier
        if (!currentUserRef.current) {
          const savedId = getSavedSessionUserId();
          if (savedId) {
            const matched = synced.users.find((u) => u.id === savedId);
            if (matched) {
              setCurrentUser(matched);
            }
          }
        }
      });
    })();

    return () => {
      active = false;
      detachCloudListeners();
      if (authUnsub) authUnsub();
    };
  }, []);

  const persistState = (updater: (prev: PortalState) => PortalState): PortalState | null => {
    const prev = stateRef.current;
    if (!prev) return null;
    const next = updater(prev);
    stateRef.current = next;
    setState(next);
    savePortalState(next);
    return next;
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const matchUserCredentials = async (
    users: PortalUser[],
    role: UserRole,
    usuarioInput: string,
    password: string,
  ): Promise<{ error: string | null; user?: PortalUser }> => {
    const normalized = usuarioInput.trim().toLowerCase();
    const matched = users.find(
      (u) =>
        u.usuario.toLowerCase() === normalized ||
        u.codigo.toLowerCase() === normalized ||
        (u.email && u.email.toLowerCase() === normalized),
    );

    if (!matched) {
      return { error: 'Usuario o contraseña incorrectos. Verifica tus credenciales.' };
    }

    if (matched.role !== role) {
      const label =
        matched.role === UserRole.ALUMNO
          ? 'Alumnos'
          : matched.role === UserRole.DOCENTE
            ? 'Docentes'
            : 'Gestor';
      return {
        error: `Esta cuenta pertenece al portal de ${label}. Selecciona la pestaña correcta arriba.`,
      };
    }

    if (matched.passwordHash) {
      const attemptHash = await hashPassword(password, matched.id);
      if (attemptHash !== matched.passwordHash) {
        return { error: 'Contraseña incorrecta. Intenta nuevamente.' };
      }
    }

    return { error: null, user: matched };
  };

  const handleVerifyCredentials = async (
    role: UserRole,
    usuarioInput: string,
    password: string,
  ): Promise<{
    error: string | null;
    user?: PortalUser;
    needsGoogle?: boolean;
    needsCloudCheck?: boolean;
  }> => {
    const currentState = stateRef.current || state;
    if (!currentState) {
      return { error: 'El portal aún está cargando. Intenta en un segundo.' };
    }

    const googleReady = Boolean(googleUserRef.current?.emailVerified && auth.currentUser);
    const localCheck = await matchUserCredentials(
      currentState.users,
      role,
      usuarioInput,
      password,
    );

    // If a verified Google account is already connected, validate against latest Firestore users before failing
    if (googleReady) {
      if (!localCheck.error && localCheck.user) {
        setCurrentUser(localCheck.user);
        saveSessionUserId(localCheck.user.id);
        setActiveTab('inicio');
        setSelectedRegistroId(null);
        return { error: null, user: localCheck.user, needsGoogle: false };
      }

      try {
        const cloudUsers = await fetchLatestUsersFromCloud();
        if (cloudUsers.length > 0) {
          persistState((prev) => ({ ...prev, users: cloudUsers }));
          const cloudCheck = await matchUserCredentials(cloudUsers, role, usuarioInput, password);
          if (!cloudCheck.error && cloudCheck.user) {
            setCurrentUser(cloudCheck.user);
            saveSessionUserId(cloudCheck.user.id);
            setActiveTab('inicio');
            setSelectedRegistroId(null);
            return { error: null, user: cloudCheck.user, needsGoogle: false };
          }
          return { error: cloudCheck.error };
        }
      } catch (err) {
        console.warn('No se pudo verificar usuarios en la nube:', err);
      }

      return { error: localCheck.error };
    }

    // Google is NOT connected yet in this browser:
    // If found locally and password matches -> advance to Step 2 with user preview.
    if (!localCheck.error && localCheck.user) {
      return { error: null, user: localCheck.user, needsGoogle: true, needsCloudCheck: false };
    }

    // If NOT found locally (or password differs because it was updated on another device),
    // do NOT reject yet! Advance to Step 2 so Google connects and verifies against Firestore.
    return { error: null, needsGoogle: true, needsCloudCheck: true };
  };

  const handleCompleteGoogleStep = async (
    credentials: { role: UserRole; usuario: string; password: string },
    verifiedLocalUser?: PortalUser,
  ): Promise<{ error: string | null; resetToCredentials?: boolean }> => {
    setUnauthorizedDomain(false);
    setGoogleLoading(true);
    try {
      const resolved = await signInWithGooglePopup();
      if (!resolved.emailVerified) {
        return {
          error: 'Tu cuenta de Google debe tener el correo verificado para sincronizar.',
        };
      }

      const base = stateRef.current || state;
      if (!base) {
        return { error: 'El portal aún está cargando. Intenta nuevamente.' };
      }

      const synced = await activateCloudSync(resolved, base);
      if (!synced) {
        return {
          error:
            'No se pudo sincronizar la base de datos en línea. Revisa tu conexión e intenta nuevamente.',
        };
      }

      // Always verify credentials against the freshly synced Firestore database
      const cloudCheck = await matchUserCredentials(
        synced.users,
        credentials.role,
        credentials.usuario,
        credentials.password,
      );

      if (cloudCheck.error || !cloudCheck.user) {
        // Fallback only if local user matched before sync AND cloud didn't have custom data yet
        const finalUser =
          verifiedLocalUser && synced.users.some((u) => u.id === verifiedLocalUser.id)
            ? null
            : verifiedLocalUser;
        if (!finalUser) {
          return {
            error: cloudCheck.error || 'Usuario o contraseña incorrectos en la base de datos.',
            resetToCredentials: true,
          };
        }
        setCurrentUser(finalUser);
        saveSessionUserId(finalUser.id);
        setActiveTab('inicio');
        setSelectedRegistroId(null);
        return { error: null };
      }

      setCurrentUser(cloudCheck.user);
      saveSessionUserId(cloudCheck.user.id);
      setActiveTab('inicio');
      setSelectedRegistroId(null);
      return { error: null };
    } catch (error) {
      if (isUnauthorizedDomainError(error)) {
        setUnauthorizedDomain(true);
        return { error: null };
      }
      if (isPopupClosedError(error)) {
        return { error: null };
      }
      return { error: 'No se pudo conectar con Google. Intenta nuevamente.' };
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogout = async () => {
    saveSessionUserId(null);
    setCurrentUser(null);
    setActiveTab('inicio');
    setSelectedRegistroId(null);
    setProfileOpen(false);
    setUnauthorizedDomain(false);
    detachCloudListeners();
    setCloudSyncEnabled(false);
    googleUserRef.current = null;
    setGoogleUser(null);
    setCloudSyncStatus('idle');
    await signOutFirebase();
  };

  const handleSaveProfile = (
    updated: Pick<PortalUser, 'nombre' | 'carrera' | 'telefono' | 'avatarStyle' | 'avatarColor'>,
  ) => {
    if (!currentUser) return;
    const latestUser =
      stateRef.current?.users.find((u) => u.id === currentUser.id) || currentUser;
    const nextUser: PortalUser =
      latestUser.role === UserRole.ALUMNO
        ? {
            ...latestUser,
            nombre: updated.nombre,
            telefono: updated.telefono,
            avatarStyle: updated.avatarStyle,
            avatarColor: updated.avatarColor,
          }
        : { ...latestUser, ...updated };
    setCurrentUser(nextUser);
    persistState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === nextUser.id ? nextUser : u)),
    }));
    void pushUserToCloud(nextUser);
  };

  // Student handlers
  const handleSelectRegistroForNotas = (registroId: string) => {
    setSelectedRegistroId(registroId);
    setActiveTab('notas');
  };

  const handleEnrollCourse = (curso: Curso) => {
    if (!currentUser || !stateRef.current) return;
    const current = stateRef.current;
    const latestUser = current.users.find((u) => u.id === currentUser.id) || currentUser;
    if (!isCareerAssignedToUser(latestUser, curso.carrera)) return;
    const alreadyActive = current.registros.some(
      (r) =>
        r.userId === currentUser.id &&
        r.cursoId === curso.id &&
        r.estado !== 'retirado' &&
        r.estadoDocente !== 'retirado',
    );
    if (alreadyActive || curso.inscritos >= curso.cupos) return;

    const existingWithdrawn = current.registros.find(
      (r) =>
        r.userId === currentUser.id &&
        r.cursoId === curso.id &&
        (r.estado === 'retirado' || r.estadoDocente === 'retirado'),
    );

    const targetReg: Registro = existingWithdrawn
      ? {
          ...existingWithdrawn,
          estudianteNombre: currentUser.nombre,
          cursoCodigo: curso.codigo,
          cursoNombre: curso.nombre,
          carrera: curso.carrera,
          anio: curso.anio,
          mes: curso.mes,
          docente: curso.docente,
          periodo: current.config.cicloActivo,
          estadoDocente: 'en_curso',
          publicado: false,
          estado: 'en_curso',
        }
      : {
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
          periodo: current.config.cicloActivo,
          estadoDocente: 'en_curso',
          publicado: false,
          estado: 'en_curso',
        };

    const updatedCurso: Curso = {
      ...curso,
      inscritos: curso.inscritos + 1,
    };

    persistState((prev) => ({
      ...prev,
      registros: existingWithdrawn
        ? prev.registros.map((r) => (r.id === existingWithdrawn.id ? targetReg : r))
        : [targetReg, ...prev.registros],
      cursos: prev.cursos.map((c) => (c.id === curso.id ? updatedCurso : c)),
    }));
    void pushRegistroToCloud(targetReg);
    void pushCursoToCloud(updatedCurso);
  };

  const handleWithdrawCourse = (registroId: string) => {
    const next = persistState((prev) => {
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
    if (next) {
      const updatedReg = next.registros.find((r) => r.id === registroId);
      if (updatedReg) {
        void pushRegistroToCloud(updatedReg);
        const updatedCurso = next.cursos.find((c) => c.id === updatedReg.cursoId);
        if (updatedCurso) void pushCursoToCloud(updatedCurso);
      }
    }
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
    const next = persistState((prev) => ({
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
          estado: r.publicado ? patch.estadoDocente : 'en_curso',
        };
      }),
    }));
    if (next) {
      const updatedCurso = next.cursos.find((c) => c.id === cursoId);
      if (updatedCurso) void pushCursoToCloud(updatedCurso);
      const changedRegs = next.registros.filter((r) => map.has(r.id));
      void pushRegistrosBatchToCloud(changedRegs);
    }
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
    const next = persistState((prev) => ({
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
    if (next) {
      const updatedCurso = next.cursos.find((c) => c.id === cursoId);
      if (updatedCurso) void pushCursoToCloud(updatedCurso);
      const changedRegs = next.registros.filter((r) => map.has(r.id));
      void pushRegistrosBatchToCloud(changedRegs);
    }
  };

  const handleRequestGradeUnlock = (curso: Curso, motivo: string) => {
    if (!currentUser) return;
    const nuevaSolicitud: SolicitudModificacion = {
      id: `sol-${Date.now()}`,
      cursoId: curso.id,
      cursoCodigo: curso.codigo,
      cursoNombre: curso.nombre,
      docenteId: currentUser.id,
      docenteNombre: currentUser.nombre,
      motivo,
      fecha: new Date().toISOString().slice(0, 10),
      estado: 'pendiente',
    };
    persistState((prev) => ({
      ...prev,
      solicitudesModificacion: [nuevaSolicitud, ...prev.solicitudesModificacion],
    }));
    void pushSolicitudToCloud(nuevaSolicitud);
  };

  const handleResolveSolicitud = (
    solicitudId: string,
    decision: 'aceptada' | 'rechazada',
    respuesta: string,
  ) => {
    const next = persistState((prev) => {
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
    if (next) {
      const updatedSol = next.solicitudesModificacion.find((s) => s.id === solicitudId);
      if (updatedSol) {
        void pushSolicitudToCloud(updatedSol);
        if (decision === 'aceptada') {
          const updatedCurso = next.cursos.find((c) => c.id === updatedSol.cursoId);
          if (updatedCurso) void pushCursoToCloud(updatedCurso);
        }
      }
    }
  };

  // Gestor handlers
  const handleUpdateConfig = (nextConfig: PortalConfig) => {
    const next = persistState((prev) => ({ ...prev, config: nextConfig }));
    if (next) void pushConfigToCloud(next.config, next.catalogs);
  };

  const handleAddCatalogOption = (key: StringCatalogKey, value: string) => {
    const cleaned = value.trim();
    if (!cleaned) return;
    const next = persistState((prev) => {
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
    if (next) void pushConfigToCloud(next.config, next.catalogs);
  };

  const handleRemoveCatalogOption = (key: StringCatalogKey, value: string) => {
    const next = persistState((prev) => ({
      ...prev,
      catalogs: {
        ...prev.catalogs,
        [key]: prev.catalogs[key].filter((opt) => opt !== value),
      },
    }));
    if (next) void pushConfigToCloud(next.config, next.catalogs);
  };

  const handleAddMateriaCatalog = (item: MateriaCatalogoItem) => {
    const codigo = item.codigo.trim().toUpperCase();
    const nombre = item.nombre.trim();
    if (!codigo || !nombre) return;
    const next = persistState((prev) => {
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
    if (next) void pushConfigToCloud(next.config, next.catalogs);
  };

  const handleRemoveMateriaCatalog = (codigo: string) => {
    const target = codigo.trim().toUpperCase();
    const next = persistState((prev) => ({
      ...prev,
      catalogs: {
        ...prev.catalogs,
        materias: prev.catalogs.materias.filter(
          (m) => m.codigo.toUpperCase() !== target,
        ),
      },
    }));
    if (next) void pushConfigToCloud(next.config, next.catalogs);
  };

  const handleUpdateCourseEsquema = (cursoId: string, esquema: EsquemaNotas) => {
    const next = persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.map((c) =>
        c.id === cursoId ? { ...c, esquemaNotas: esquema } : c,
      ),
    }));
    if (next) {
      const updatedCurso = next.cursos.find((c) => c.id === cursoId);
      if (updatedCurso) void pushCursoToCloud(updatedCurso);
    }
  };

  const handleSaveNoticia = (noticia: Noticia, isNew: boolean) => {
    persistState((prev) => ({
      ...prev,
      noticias: isNew
        ? [noticia, ...prev.noticias]
        : prev.noticias.map((n) => (n.id === noticia.id ? noticia : n)),
    }));
    void pushNoticiaToCloud(noticia);
  };

  const handleDeleteNoticia = (id: string) => {
    persistState((prev) => ({
      ...prev,
      noticias: prev.noticias.filter((n) => n.id !== id),
    }));
    void deleteNoticiaFromCloud(id);
  };

  const handleSaveCurso = (curso: Curso, isNew: boolean) => {
    persistState((prev) => ({
      ...prev,
      cursos: isNew
        ? [curso, ...prev.cursos]
        : prev.cursos.map((c) => (c.id === curso.id ? curso : c)),
    }));
    void pushCursoToCloud(curso);
  };

  const handleDeleteCurso = (id: string) => {
    persistState((prev) => ({
      ...prev,
      cursos: prev.cursos.filter((c) => c.id !== id),
    }));
    void deleteCursoFromCloud(id);
  };

  const handleImportCourses = (options: {
    rows: ParsedCourseRow[];
    createCourses: boolean;
    defaultCarrera: string;
  }) => {
    const { rows, createCourses, defaultCarrera } = options;
    let materiasAdded = 0;
    let cursosCreated = 0;
    let cursosUpdated = 0;
    const createdCursos: Curso[] = [];
    const updatedCursoIds = new Set<string>();

    const appendUnique = (list: string[], value: string): string[] => {
      const cleaned = value.trim();
      if (!cleaned || cleaned.toLowerCase() === UNASSIGNED_LABEL.toLowerCase()) return list;
      if (list.some((item) => item.toLowerCase() === cleaned.toLowerCase())) return list;
      return [...list, cleaned];
    };

    const baseTs = Date.now();
    const next = persistState((prev) => {
      let nextCarreras = prev.catalogs.carreras;
      let nextAnios = prev.catalogs.anios;
      let nextMeses = prev.catalogs.meses;
      let nextDocentes = prev.catalogs.docentes;
      let nextHorarios = prev.catalogs.horarios;
      const nextMaterias = [...prev.catalogs.materias];
      const existingMateriaIdx = new Map<string, number>();
      nextMaterias.forEach((m, idx) => existingMateriaIdx.set(m.codigo.toUpperCase(), idx));

      const nextCursos = [...prev.cursos];
      const existingCourseIdx = new Map<string, number>();
      nextCursos.forEach((c, idx) => {
        const key = `${c.codigo.toUpperCase()}||${c.carrera.toLowerCase()}`;
        if (!existingCourseIdx.has(key)) {
          existingCourseIdx.set(key, idx);
        }
      });

      rows.forEach((row, idx) => {
        const codigo = row.codigo.trim().toUpperCase();
        const nombre = row.nombre.trim();
        if (!codigo || !nombre) return;

        const carreraFinal = row.hasExplicitCarrera
          ? row.carrera
          : defaultCarrera.trim() || UNASSIGNED_LABEL;
        const anioFinal = row.anio || UNASSIGNED_LABEL;
        const mesFinal = row.mes || UNASSIGNED_LABEL;
        const docenteFinal = row.docente || UNASSIGNED_LABEL;
        const horarioFinal = row.horario || UNASSIGNED_LABEL;
        const cuposFinal = Math.max(1, Math.min(500, Number(row.cupos) || 35));

        const matIdx = existingMateriaIdx.get(codigo);
        if (matIdx === undefined) {
          existingMateriaIdx.set(codigo, nextMaterias.length);
          nextMaterias.push({ codigo, nombre });
          materiasAdded += 1;
        } else if (nextMaterias[matIdx].nombre !== nombre) {
          nextMaterias[matIdx] = { codigo, nombre };
        }

        nextCarreras = appendUnique(nextCarreras, carreraFinal);
        nextAnios = appendUnique(nextAnios, anioFinal);
        nextMeses = appendUnique(nextMeses, mesFinal);
        nextDocentes = appendUnique(nextDocentes, docenteFinal);
        nextHorarios = appendUnique(nextHorarios, horarioFinal);

        if (createCourses) {
          const dupKey = `${codigo}||${carreraFinal.toLowerCase()}`;
          const existingIdx = existingCourseIdx.get(dupKey);

          if (existingIdx !== undefined) {
            const current = nextCursos[existingIdx];
            const nextDesc = row.descripcion ? row.descripcion : current.descripcion;
            const changed =
              current.nombre !== nombre ||
              current.anio !== anioFinal ||
              current.mes !== mesFinal ||
              current.docente !== docenteFinal ||
              current.horario !== horarioFinal ||
              current.cupos !== cuposFinal ||
              current.descripcion !== nextDesc;

            nextCursos[existingIdx] = {
              ...current,
              nombre,
              anio: anioFinal,
              mes: mesFinal,
              docente: docenteFinal,
              horario: horarioFinal,
              cupos: cuposFinal,
              descripcion: nextDesc,
            };

            if (changed && !createdCursos.some((c) => c.id === current.id)) {
              if (!updatedCursoIds.has(current.id)) {
                updatedCursoIds.add(current.id);
                cursosUpdated += 1;
              }
            }
          } else {
            const curso: Curso = {
              id: `cur-${baseTs}-${idx}`,
              codigo,
              nombre,
              carrera: carreraFinal,
              anio: anioFinal,
              mes: mesFinal,
              docente: docenteFinal,
              horario: horarioFinal,
              cupos: cuposFinal,
              inscritos: 0,
              descripcion: row.descripcion || 'Asignatura registrada desde hoja de cálculo.',
              publicado: true,
              estadoCurso: 'no_iniciado',
              notasPublicadas: false,
              notasBloqueadas: false,
              esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
            };
            existingCourseIdx.set(dupKey, nextCursos.length);
            nextCursos.push(curso);
            createdCursos.push(curso);
            cursosCreated += 1;
          }
        }
      });

      // Keep newly created courses at the front (reversed so GestorViews's reverse renders sheet order)
      let finalCursos = nextCursos;
      if (createdCursos.length > 0) {
        const createdIds = new Set(createdCursos.map((c) => c.id));
        const existingOnly = nextCursos.filter((c) => !createdIds.has(c.id));
        const syncedCreated = nextCursos.filter((c) => createdIds.has(c.id));
        finalCursos = [...syncedCreated.reverse(), ...existingOnly];
      }

      return {
        ...prev,
        catalogs: {
          carreras: nextCarreras,
          anios: nextAnios,
          meses: nextMeses,
          docentes: nextDocentes,
          horarios: nextHorarios,
          materias: nextMaterias,
        },
        cursos: finalCursos,
      };
    });

    if (next) {
      void pushConfigToCloud(next.config, next.catalogs);
      const createdIds = new Set(createdCursos.map((c) => c.id));
      for (const curso of next.cursos) {
        if (createdIds.has(curso.id) || updatedCursoIds.has(curso.id)) {
          void pushCursoToCloud(curso);
        }
      }
    }

    return { materiasAdded, cursosCreated, cursosUpdated };
  };

  const handleCreateUser = async (
    userData: Omit<PortalUser, 'id' | 'passwordHash'>,
    plainPassword: string,
  ) => {
    const id = `u-${userData.role}-${Date.now()}`;
    const passwordHash = await hashPassword(plainPassword, id);
    const created: PortalUser = { ...userData, id, passwordHash };
    persistState((prev) => ({ ...prev, users: [...prev.users, created] }));
    void pushUserToCloud(created);
  };

  const handleUpdateUser = async (
    id: string,
    patch: Partial<Omit<PortalUser, 'id' | 'passwordHash'>>,
    newPlainPassword?: string,
  ) => {
    const newHash = newPlainPassword ? await hashPassword(newPlainPassword, id) : undefined;
    const next = persistState((prev) => ({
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
    if (next) {
      const updatedUser = next.users.find((u) => u.id === id);
      if (updatedUser) void pushUserToCloud(updatedUser);
    }
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, ...patch } : prev));
    }
  };

  const handleDeleteUser = (id: string) => {
    if (id === 'u-gestor-01') return;
    persistState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== id),
    }));
    void deleteUserFromCloud(id);
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f3ec] dark:bg-[#0c1322] text-[#162642] dark:text-[#d8d3c8] text-sm">
        Cargando portal académico...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onVerifyCredentials={handleVerifyCredentials}
        onCompleteGoogleStep={handleCompleteGoogleStep}
        googleLoading={googleLoading}
        unauthorizedDomain={unauthorizedDomain}
        onDismissUnauthorizedDomain={() => setUnauthorizedDomain(false)}
      />
    );
  }

  const activeUser = state.users.find((u) => u.id === currentUser.id) || currentUser;

  return (
    <>
      <PortalLayout
        user={activeUser}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        cloudSyncEmail={googleUser?.email || null}
        cloudSyncStatus={cloudSyncStatus}
      >
        {activeUser.role === UserRole.ALUMNO && (
          <AlumnoViews
            tab={activeTab as AlumnoTab}
            user={activeUser}
            state={state}
            selectedRegistroId={selectedRegistroId}
            onSelectRegistroForNotas={handleSelectRegistroForNotas}
            onEnrollCourse={handleEnrollCourse}
            onWithdrawCourse={handleWithdrawCourse}
          />
        )}
        {activeUser.role === UserRole.DOCENTE && (
          <DocenteViews
            tab={activeTab as DocenteTab}
            user={activeUser}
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
            onImportCourses={handleImportCourses}
            onCreateUser={handleCreateUser}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onResolveSolicitud={handleResolveSolicitud}
          />
        )}
      </PortalLayout>

      {profileOpen && (
        <ProfileModal
          user={activeUser}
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
