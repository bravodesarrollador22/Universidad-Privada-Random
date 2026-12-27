import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, handleFirestoreError } from '../firebase';
import { createInitialSeedState } from '../data/seedData';
import {
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
  DEFAULT_HORARIO,
  Noticia,
  OperationType,
  PortalConfig,
  PortalState,
} from '../types';

const STORAGE_KEY = 'upr_portal_state_v4';
const THEME_KEY = 'upr_portal_theme_v1';
const SESSION_KEY = 'upr_portal_session_v4';

export function getSavedTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: 'light' | 'dark') {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THEME_KEY, theme);
}

export function saveSessionUserId(userId: string | null) {
  if (typeof window === 'undefined') return;
  if (userId) {
    window.localStorage.setItem(SESSION_KEY, userId);
  } else {
    window.localStorage.removeItem(SESSION_KEY);
  }
}

export function getSavedSessionUserId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(SESSION_KEY);
}

export async function loadPortalState(): Promise<PortalState> {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as PortalState;
        if (parsed && parsed.config && parsed.catalogs && Array.isArray(parsed.users)) {
          return {
            ...parsed,
            catalogs: {
              ...parsed.catalogs,
              materias: Array.isArray(parsed.catalogs.materias) ? parsed.catalogs.materias : [],
            },
            cursos: Array.isArray(parsed.cursos)
              ? parsed.cursos.map((c) => ({
                  ...c,
                  notasBloqueadas:
                    typeof c.notasBloqueadas === 'boolean'
                      ? c.notasBloqueadas
                      : Boolean(c.notasPublicadas),
                  esquemaNotas: c.esquemaNotas || { ...DEFAULT_ESQUEMA_NOTAS },
                }))
              : [],
            solicitudesModificacion: Array.isArray(parsed.solicitudesModificacion)
              ? parsed.solicitudesModificacion
              : [],
          };
        }
      } catch {
        // Ignore corrupted cache and reseed cleanly
      }
    }
  }
  const initial = await createInitialSeedState();
  savePortalState(initial);
  return initial;
}

export function savePortalState(state: PortalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('No se pudo guardar en localStorage:', err);
  }
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export function isFirebaseAdminActive(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL);
}

export async function pullPublishedFromFirestore(
  current: PortalState,
): Promise<Partial<PortalState> | null> {
  try {
    const patch: Partial<PortalState> = {};

    const configSnap = await getDoc(doc(db, 'portalConfig', 'main'));
    if (configSnap.exists()) {
      const data = configSnap.data();
      patch.config = {
        noticiasHabilitadas: Boolean(data.noticiasHabilitadas),
        cursosHabilitados: Boolean(data.cursosHabilitados),
        mensajeNoticias: String(data.mensajeNoticias || current.config.mensajeNoticias),
        mensajeCursos: String(data.mensajeCursos || current.config.mensajeCursos),
        cicloActivo: String(data.cicloActivo || current.config.cicloActivo),
        updatedAt: new Date().toISOString(),
      };
    }

    const isAdmin = isFirebaseAdminActive();
    const noticiasQ = isAdmin
      ? query(collection(db, 'noticias'), limit(50))
      : query(collection(db, 'noticias'), where('publicado', '==', true), limit(50));
    const noticiasSnap = await getDocs(noticiasQ);
    if (!noticiasSnap.empty) {
      patch.noticias = noticiasSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          titulo: String(data.titulo || ''),
          resumen: String(data.resumen || ''),
          contenido: String(data.contenido || ''),
          categoria: String(data.categoria || 'Académico'),
          autor: String(data.autor || 'Dirección Académica'),
          fecha: String(data.fecha || ''),
          publicado: Boolean(data.publicado),
        };
      });
    }

    const cursosQ = isAdmin
      ? query(collection(db, 'cursos'), limit(50))
      : query(collection(db, 'cursos'), where('publicado', '==', true), limit(50));
    const cursosSnap = await getDocs(cursosQ);
    if (!cursosSnap.empty) {
      patch.cursos = cursosSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          codigo: String(data.codigo || ''),
          nombre: String(data.nombre || ''),
          carrera: String(data.carrera || 'Ingeniería de Sistemas'),
          anio: String(data.anio || '1er Año'),
          mes: String(data.mes || 'Enero'),
          docente: String(data.docente || ''),
          horario: String(data.horario || DEFAULT_HORARIO),
          cupos: Number(data.cupos || 30),
          inscritos: Number(data.inscritos || 0),
          descripcion: String(data.descripcion || ''),
          publicado: Boolean(data.publicado),
          estadoCurso: (data.estadoCurso as Curso['estadoCurso']) || 'no_iniciado',
          notasPublicadas: Boolean(data.notasPublicadas),
          notasBloqueadas: Boolean(data.notasBloqueadas ?? data.notasPublicadas),
          esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
        };
      });
    }

    return Object.keys(patch).length > 0 ? patch : null;
  } catch (error) {
    console.warn('No se pudo leer configuración remota de Firestore:', error);
    return null;
  }
}

export async function syncConfigToFirestore(config: PortalConfig): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !isFirebaseAdminActive()) return;
  try {
    await setDoc(doc(db, 'portalConfig', 'main'), {
      noticiasHabilitadas: Boolean(config.noticiasHabilitadas),
      cursosHabilitados: Boolean(config.cursosHabilitados),
      seminariosHabilitados: false,
      mensajeNoticias: config.mensajeNoticias.trim().slice(0, 200) || 'Las Noticias Se habilitaran Proximamente',
      mensajeCursos: config.mensajeCursos.trim().slice(0, 200) || 'Los Cursos Se habilitaran Proximamente',
      cicloActivo: config.cicloActivo.trim().slice(0, 40) || '2026',
      ownerId: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portalConfig/main');
  }
}

export async function syncNoticiaToFirestore(noticia: Noticia, isNew: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !isFirebaseAdminActive()) return;
  const safeId = sanitizeId(noticia.id);
  try {
    const existingSnap = !isNew ? await getDoc(doc(db, 'noticias', safeId)) : null;
    await setDoc(doc(db, 'noticias', safeId), {
      titulo: noticia.titulo.trim().slice(0, 160),
      resumen: noticia.resumen.trim().slice(0, 400),
      contenido: noticia.contenido.trim().slice(0, 4000),
      categoria: noticia.categoria.trim().slice(0, 60),
      autor: noticia.autor.trim().slice(0, 100),
      fecha: noticia.fecha.trim().slice(0, 40),
      publicado: Boolean(noticia.publicado),
      ownerId: existingSnap?.exists() ? String(existingSnap.data().ownerId || uid) : uid,
      createdAt: existingSnap?.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `noticias/${safeId}`);
  }
}

export async function deleteNoticiaFromFirestore(id: string): Promise<void> {
  if (!isFirebaseAdminActive()) return;
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'noticias', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `noticias/${safeId}`);
  }
}

export async function deleteCursoFromFirestore(id: string): Promise<void> {
  if (!isFirebaseAdminActive()) return;
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'cursos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cursos/${safeId}`);
  }
}
