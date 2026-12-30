import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError } from '../firebase';
import { createInitialSeedState } from '../data/seedData';
import {
  CourseStatus,
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
  DEFAULT_HORARIO,
  EsquemaNotas,
  MateriaCatalogoItem,
  NotaDetalle,
  Noticia,
  OperationType,
  PortalCatalogs,
  PortalConfig,
  PortalState,
  PortalUser,
  RecordStatus,
  Registro,
  SolicitudModificacion,
  UserRole,
} from '../types';

// Keep STORAGE_KEY unchanged so existing localStorage data (users, courses, catalogs)
// on the original device is preserved and automatically migrated to Cloud Firestore.
const STORAGE_KEY = 'upr_portal_state_v4';
const THEME_KEY = 'upr_portal_theme_v1';
const SESSION_KEY = 'upr_portal_session_v4';
const CLOUD_MIGRATED_KEY = 'upr_cloud_migrated_v1';

const VALID_USER_ROLES = ['alumno', 'docente', 'gestor'];
const VALID_NOTICIA_PUB = [true, false];
const VALID_CURSO_STATUS = ['no_iniciado', 'en_curso', 'concluido'];
const VALID_REGISTRO_STATUS = ['en_curso', 'aprobado', 'reprobado', 'retirado'];
const VALID_SOLICITUD_STATUS = ['pendiente', 'aceptada', 'rechazada'];

let cloudSyncEnabled = false;

export function setCloudSyncEnabled(enabled: boolean): void {
  cloudSyncEnabled = enabled;
}

function canSyncCloud(): boolean {
  return cloudSyncEnabled && Boolean(auth.currentUser);
}

const DEFAULT_CARRERAS = [
  'Ingeniería de Sistemas',
  'Ingeniería en Videojuegos y Diseño Digital',
  'Administración de Empresas',
];
const DEFAULT_COURSE_IDS = new Set(['cur-101', 'cur-102', 'cur-103']);
const DEFAULT_COURSE_CODES = new Set(['SIS-101', 'MAT-101', 'SIS-104']);
const DEFAULT_MATERIA_CODES = new Set([
  'SIS-101',
  'MAT-101',
  'SIS-104',
  'SIS-201',
  'SIS-204',
  'SIS-208',
  'SIS-301',
  'SIS-305',
  'SIS-401',
  'SIS-501',
  'VID-101',
  'VID-201',
]);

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

export function sanitizeId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export function savePortalState(state: PortalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('No se pudo guardar en localStorage:', err);
  }
}

function normalizeEsquema(raw: unknown): EsquemaNotas {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clampCount = (v: unknown) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(50, Math.round(n));
  };
  return {
    primerExamen: clampCount(obj.primerExamen ?? DEFAULT_ESQUEMA_NOTAS.primerExamen),
    practicos: clampCount(obj.practicos ?? DEFAULT_ESQUEMA_NOTAS.practicos),
    examenFinal: clampCount(obj.examenFinal ?? DEFAULT_ESQUEMA_NOTAS.examenFinal),
  };
}

function normalizeScoreArray(raw: unknown): (number | null)[] {
  if (!Array.isArray(raw)) return [null];
  return raw.slice(0, 50).map((item) => {
    if (item === null || item === undefined || item === '') return null;
    const n = Number(item);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 100) / 100)) : null;
  });
}

function normalizeNotaDetalle(raw: unknown): NotaDetalle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  return {
    primerExamen: normalizeScoreArray(obj.primerExamen),
    practicos: normalizeScoreArray(obj.practicos),
    examenFinal: normalizeScoreArray(obj.examenFinal),
  };
}

function normalizeCatalogs(raw: unknown, fallback: PortalCatalogs): PortalCatalogs {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const strList = (val: unknown, fb: string[], max: number) =>
    Array.isArray(val)
      ? val
          .map((item) => String(item || '').trim().slice(0, 140))
          .filter(Boolean)
          .slice(0, max)
      : fb;

  const materias: MateriaCatalogoItem[] = Array.isArray(obj.materias)
    ? obj.materias
        .map((m) => {
          const rec = m && typeof m === 'object' ? (m as Record<string, unknown>) : {};
          const codigo = String(rec.codigo || '').trim().toUpperCase().slice(0, 40);
          const nombre = String(rec.nombre || '').trim().slice(0, 160);
          return codigo && nombre ? { codigo, nombre } : null;
        })
        .filter((x): x is MateriaCatalogoItem => x !== null)
        .slice(0, 300)
    : fallback.materias;

  return {
    carreras: strList(obj.carreras, fallback.carreras, 1000),
    anios: strList(obj.anios, fallback.anios, 30),
    meses: strList(obj.meses, fallback.meses, 30),
    docentes: strList(obj.docentes, fallback.docentes, 200),
    horarios: strList(obj.horarios, fallback.horarios, 50),
    materias,
  };
}

export async function loadPortalState(): Promise<PortalState> {
  const seed = await createInitialSeedState();
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as PortalState;
        if (parsed && parsed.config && parsed.catalogs && Array.isArray(parsed.users)) {
          return {
            ...parsed,
            catalogs: normalizeCatalogs(parsed.catalogs, seed.catalogs),
            cursos: Array.isArray(parsed.cursos)
              ? parsed.cursos.map((c) => ({
                  ...c,
                  notasBloqueadas:
                    typeof c.notasBloqueadas === 'boolean'
                      ? c.notasBloqueadas
                      : Boolean(c.notasPublicadas),
                  esquemaNotas: normalizeEsquema(c.esquemaNotas),
                }))
              : [],
            noticias: Array.isArray(parsed.noticias) ? parsed.noticias : [],
            registros: Array.isArray(parsed.registros) ? parsed.registros : [],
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
  savePortalState(seed);
  return seed;
}

// ------------------------------------------------------------------
// Serializers (guarantee strict adherence to firestore.rules)
// ------------------------------------------------------------------
function serializeUser(u: PortalUser) {
  const payload: Record<string, unknown> = {
    id: sanitizeId(u.id),
    nombre: String(u.nombre || 'Usuario').trim().slice(0, 120) || 'Usuario',
    usuario: String(u.usuario || '').trim().slice(0, 60) || 'user',
    email: String(u.email || '').trim().slice(0, 160),
    codigo: String(u.codigo || '').trim().slice(0, 40),
    carrera: String(u.carrera || '').trim().slice(0, 140),
    role:
      u.role === UserRole.ALUMNO || u.role === UserRole.DOCENTE || u.role === UserRole.GESTOR
        ? u.role
        : UserRole.ALUMNO,
    telefono: String(u.telefono || '').trim().slice(0, 40),
    avatarStyle: u.avatarStyle === 'initials' ? 'initials' : 'silhouette',
    avatarColor: String(u.avatarColor || '#162642').trim().slice(0, 24),
    updatedAt: serverTimestamp(),
  };
  if (Array.isArray(u.carreras) && u.carreras.length > 0) {
    payload.carreras = u.carreras
      .map((c) => String(c || '').trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 1000);
  }
  if (typeof u.anio === 'string' && u.anio.trim()) {
    payload.anio = u.anio.trim().slice(0, 40);
  }
  if (typeof u.passwordHash === 'string' && u.passwordHash.trim()) {
    payload.passwordHash = u.passwordHash.trim().slice(0, 128);
  }
  if (u.authSource === 'local' || u.authSource === 'firebase') {
    payload.authSource = u.authSource;
  }
  return payload;
}

function serializeNoticia(n: Noticia) {
  return {
    id: sanitizeId(n.id),
    titulo: String(n.titulo || 'Sin título').trim().slice(0, 200) || 'Sin título',
    resumen: String(n.resumen || '').trim().slice(0, 500),
    contenido: String(n.contenido || '').trim().slice(0, 5000),
    categoria: String(n.categoria || '').trim().slice(0, 80),
    autor: String(n.autor || '').trim().slice(0, 120),
    fecha: String(n.fecha || '').trim().slice(0, 40),
    publicado: Boolean(n.publicado),
    updatedAt: serverTimestamp(),
  };
}

function serializeCurso(c: Curso) {
  const validStatus: CourseStatus =
    c.estadoCurso === 'en_curso' || c.estadoCurso === 'concluido'
      ? c.estadoCurso
      : 'no_iniciado';
  return {
    id: sanitizeId(c.id),
    codigo: String(c.codigo || 'COD').trim().slice(0, 40) || 'COD',
    nombre: String(c.nombre || 'Materia').trim().slice(0, 160) || 'Materia',
    carrera: String(c.carrera || '').trim().slice(0, 140),
    anio: String(c.anio || '').trim().slice(0, 40),
    mes: String(c.mes || '').trim().slice(0, 40),
    docente: String(c.docente || '').trim().slice(0, 140),
    horario: String(c.horario || DEFAULT_HORARIO).trim().slice(0, 140),
    cupos: Math.max(0, Math.min(1000, Number(c.cupos) || 0)),
    inscritos: Math.max(0, Math.min(1000, Number(c.inscritos) || 0)),
    descripcion: String(c.descripcion || '').trim().slice(0, 2000),
    publicado: Boolean(c.publicado),
    estadoCurso: validStatus,
    notasPublicadas: Boolean(c.notasPublicadas),
    notasBloqueadas: Boolean(c.notasBloqueadas),
    esquemaNotas: normalizeEsquema(c.esquemaNotas),
    updatedAt: serverTimestamp(),
  };
}

function serializeRegistro(r: Registro) {
  const validEstado = (val: unknown): RecordStatus =>
    val === 'aprobado' || val === 'reprobado' || val === 'retirado' ? val : 'en_curso';
  const payload: Record<string, unknown> = {
    id: sanitizeId(r.id),
    userId: sanitizeId(r.userId),
    estudianteNombre: String(r.estudianteNombre || 'Estudiante').trim().slice(0, 140) || 'Estudiante',
    cursoId: sanitizeId(r.cursoId),
    cursoCodigo: String(r.cursoCodigo || '').trim().slice(0, 40),
    cursoNombre: String(r.cursoNombre || '').trim().slice(0, 160),
    carrera: String(r.carrera || '').trim().slice(0, 140),
    anio: String(r.anio || '').trim().slice(0, 40),
    mes: String(r.mes || '').trim().slice(0, 40),
    docente: String(r.docente || '').trim().slice(0, 140),
    periodo: String(r.periodo || '').trim().slice(0, 40),
    estadoDocente: validEstado(r.estadoDocente),
    publicado: Boolean(r.publicado),
    estado: validEstado(r.estado),
    updatedAt: serverTimestamp(),
  };
  if (r.detalle) payload.detalle = normalizeNotaDetalle(r.detalle);
  if (typeof r.nota === 'number' && Number.isFinite(r.nota)) {
    payload.nota = Math.max(0, Math.min(100, r.nota));
  }
  if (r.detallePublicado) payload.detallePublicado = normalizeNotaDetalle(r.detallePublicado);
  if (typeof r.notaPublicada === 'number' && Number.isFinite(r.notaPublicada)) {
    payload.notaPublicada = Math.max(0, Math.min(100, r.notaPublicada));
  }
  return payload;
}

function serializeSolicitud(s: SolicitudModificacion) {
  const payload: Record<string, unknown> = {
    id: sanitizeId(s.id),
    cursoId: sanitizeId(s.cursoId),
    cursoCodigo: String(s.cursoCodigo || '').trim().slice(0, 40),
    cursoNombre: String(s.cursoNombre || '').trim().slice(0, 160),
    docenteId: sanitizeId(s.docenteId),
    docenteNombre: String(s.docenteNombre || '').trim().slice(0, 140),
    motivo: String(s.motivo || 'Sin motivo').trim().slice(0, 1500) || 'Sin motivo',
    fecha: String(s.fecha || '').trim().slice(0, 40),
    estado:
      s.estado === 'aceptada' || s.estado === 'rechazada' ? s.estado : 'pendiente',
    updatedAt: serverTimestamp(),
  };
  if (typeof s.respuestaGestor === 'string' && s.respuestaGestor.trim()) {
    payload.respuestaGestor = s.respuestaGestor.trim().slice(0, 1000);
  }
  return payload;
}

function serializeConfigDoc(config: PortalConfig, catalogs: PortalCatalogs) {
  return {
    noticiasHabilitadas: Boolean(config.noticiasHabilitadas),
    cursosHabilitados: Boolean(config.cursosHabilitados),
    mensajeNoticias:
      String(config.mensajeNoticias || 'Las Noticias Se habilitaran Proximamente')
        .trim()
        .slice(0, 200) || 'Las Noticias Se habilitaran Proximamente',
    mensajeCursos:
      String(config.mensajeCursos || 'Los Cursos Se habilitaran Proximamente')
        .trim()
        .slice(0, 200) || 'Los Cursos Se habilitaran Proximamente',
    cicloActivo: String(config.cicloActivo || '2026').trim().slice(0, 40) || '2026',
    catalogs: {
      carreras: catalogs.carreras.map((v) => String(v).trim().slice(0, 140)).filter(Boolean).slice(0, 1000),
      anios: catalogs.anios.map((v) => String(v).trim().slice(0, 40)).filter(Boolean).slice(0, 30),
      meses: catalogs.meses.map((v) => String(v).trim().slice(0, 40)).filter(Boolean).slice(0, 30),
      docentes: catalogs.docentes.map((v) => String(v).trim().slice(0, 140)).filter(Boolean).slice(0, 200),
      horarios: catalogs.horarios.map((v) => String(v).trim().slice(0, 140)).filter(Boolean).slice(0, 50),
      materias: catalogs.materias
        .map((m) => ({
          codigo: String(m.codigo || '').trim().toUpperCase().slice(0, 40),
          nombre: String(m.nombre || '').trim().slice(0, 160),
        }))
        .filter((m) => m.codigo && m.nombre)
        .slice(0, 300),
    },
    updatedAt: serverTimestamp(),
  };
}

// ------------------------------------------------------------------
// Deserializers
// ------------------------------------------------------------------
function deserializeUser(id: string, data: Record<string, unknown>): PortalUser {
  const user: PortalUser = {
    id: String(data.id || id),
    nombre: String(data.nombre || ''),
    usuario: String(data.usuario || ''),
    email: String(data.email || ''),
    codigo: String(data.codigo || ''),
    carrera: String(data.carrera || ''),
    role: (data.role as UserRole) || UserRole.ALUMNO,
    telefono: String(data.telefono || ''),
    avatarStyle: data.avatarStyle === 'initials' ? 'initials' : 'silhouette',
    avatarColor: String(data.avatarColor || '#162642'),
  };
  if (Array.isArray(data.carreras)) {
    user.carreras = data.carreras.map(String);
  }
  if (typeof data.anio === 'string') user.anio = data.anio;
  if (typeof data.passwordHash === 'string') user.passwordHash = data.passwordHash;
  if (data.authSource === 'local' || data.authSource === 'firebase') {
    user.authSource = data.authSource;
  }
  return user;
}

function deserializeNoticia(id: string, data: Record<string, unknown>): Noticia {
  return {
    id: String(data.id || id),
    titulo: String(data.titulo || ''),
    resumen: String(data.resumen || ''),
    contenido: String(data.contenido || ''),
    categoria: String(data.categoria || ''),
    autor: String(data.autor || ''),
    fecha: String(data.fecha || ''),
    publicado: Boolean(data.publicado),
  };
}

function deserializeCurso(id: string, data: Record<string, unknown>): Curso {
  return {
    id: String(data.id || id),
    codigo: String(data.codigo || ''),
    nombre: String(data.nombre || ''),
    carrera: String(data.carrera || ''),
    anio: String(data.anio || ''),
    mes: String(data.mes || ''),
    docente: String(data.docente || ''),
    horario: String(data.horario || DEFAULT_HORARIO),
    cupos: Number(data.cupos || 0),
    inscritos: Number(data.inscritos || 0),
    descripcion: String(data.descripcion || ''),
    publicado: Boolean(data.publicado),
    estadoCurso: (data.estadoCurso as CourseStatus) || 'no_iniciado',
    notasPublicadas: Boolean(data.notasPublicadas),
    notasBloqueadas: Boolean(data.notasBloqueadas),
    esquemaNotas: normalizeEsquema(data.esquemaNotas),
  };
}

function deserializeRegistro(id: string, data: Record<string, unknown>): Registro {
  const reg: Registro = {
    id: String(data.id || id),
    userId: String(data.userId || ''),
    estudianteNombre: String(data.estudianteNombre || ''),
    cursoId: String(data.cursoId || ''),
    cursoCodigo: String(data.cursoCodigo || ''),
    cursoNombre: String(data.cursoNombre || ''),
    carrera: String(data.carrera || ''),
    anio: String(data.anio || ''),
    mes: String(data.mes || ''),
    docente: String(data.docente || ''),
    periodo: String(data.periodo || ''),
    estadoDocente: (data.estadoDocente as RecordStatus) || 'en_curso',
    publicado: Boolean(data.publicado),
    estado: (data.estado as RecordStatus) || 'en_curso',
  };
  const det = normalizeNotaDetalle(data.detalle);
  if (det) reg.detalle = det;
  if (typeof data.nota === 'number') reg.nota = data.nota;
  const detPub = normalizeNotaDetalle(data.detallePublicado);
  if (detPub) reg.detallePublicado = detPub;
  if (typeof data.notaPublicada === 'number') reg.notaPublicada = data.notaPublicada;
  return reg;
}

function deserializeSolicitud(id: string, data: Record<string, unknown>): SolicitudModificacion {
  const sol: SolicitudModificacion = {
    id: String(data.id || id),
    cursoId: String(data.cursoId || ''),
    cursoCodigo: String(data.cursoCodigo || ''),
    cursoNombre: String(data.cursoNombre || ''),
    docenteId: String(data.docenteId || ''),
    docenteNombre: String(data.docenteNombre || ''),
    motivo: String(data.motivo || ''),
    fecha: String(data.fecha || ''),
    estado: (data.estado as SolicitudModificacion['estado']) || 'pendiente',
  };
  if (typeof data.respuestaGestor === 'string') sol.respuestaGestor = data.respuestaGestor;
  return sol;
}

// ------------------------------------------------------------------
// Custom data detection (protects Images 1 & 2 from being overwritten by defaults)
// ------------------------------------------------------------------
export function hasCustomLocalData(state: PortalState): boolean {
  if (state.users.some((u) => u.id !== 'u-gestor-01')) return true;
  if (state.registros.length > 0) return true;
  if (state.solicitudesModificacion.length > 0) return true;
  if (state.config.noticiasHabilitadas || state.config.cursosHabilitados) return true;
  if (state.cursos.length !== 3) return true;
  if (
    state.cursos.some(
      (c) =>
        !DEFAULT_COURSE_IDS.has(c.id) ||
        !DEFAULT_COURSE_CODES.has(c.codigo) ||
        c.nombre === 'Cálculo I' ||
        c.carrera !== 'Ingeniería de Sistemas' ||
        c.estadoCurso !== 'no_iniciado' ||
        c.docente !== 'Por asignar',
    )
  ) {
    return true;
  }
  if (state.catalogs.carreras.some((c) => !DEFAULT_CARRERAS.includes(c))) return true;
  if (state.catalogs.docentes.some((d) => d !== 'Por asignar')) return true;
  if (state.catalogs.horarios.some((h) => h !== DEFAULT_HORARIO)) return true;
  if (state.catalogs.materias.some((m) => !DEFAULT_MATERIA_CODES.has(m.codigo))) return true;
  if (state.noticias.length !== 2) return true;
  return false;
}

// ------------------------------------------------------------------
// Cloud Write Helpers (called immediately on every user mutation)
// ------------------------------------------------------------------
async function markCloudHasCustomData() {
  await setDoc(doc(db, 'uprMeta', 'state'), {
    initialized: true,
    hasCustomData: true,
    schemaVersion: 1,
    updatedAt: serverTimestamp(),
  });
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CLOUD_MIGRATED_KEY, 'true');
  }
}

export async function pushConfigToCloud(
  config: PortalConfig,
  catalogs: PortalCatalogs,
): Promise<void> {
  if (!canSyncCloud()) return;
  try {
    await setDoc(doc(db, 'uprConfig', 'main'), serializeConfigDoc(config, catalogs));
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'uprConfig/main');
  }
}

export async function pushUserToCloud(user: PortalUser): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(user.id);
  try {
    await setDoc(doc(db, 'uprUsers', safeId), serializeUser({ ...user, id: safeId }));
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `uprUsers/${safeId}`);
  }
}

export async function deleteUserFromCloud(userId: string): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(userId);
  if (safeId === 'u-gestor-01') return;
  try {
    await deleteDoc(doc(db, 'uprUsers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `uprUsers/${safeId}`);
  }
}

export async function pushNoticiaToCloud(noticia: Noticia): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(noticia.id);
  try {
    await setDoc(doc(db, 'uprNoticias', safeId), serializeNoticia({ ...noticia, id: safeId }));
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `uprNoticias/${safeId}`);
  }
}

export async function deleteNoticiaFromCloud(id: string): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'uprNoticias', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `uprNoticias/${safeId}`);
  }
}

export async function pushCursoToCloud(curso: Curso): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(curso.id);
  try {
    await setDoc(doc(db, 'uprCursos', safeId), serializeCurso({ ...curso, id: safeId }));
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `uprCursos/${safeId}`);
  }
}

export async function deleteCursoFromCloud(id: string): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'uprCursos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `uprCursos/${safeId}`);
  }
}

export async function pushRegistroToCloud(registro: Registro): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(registro.id);
  try {
    await setDoc(doc(db, 'uprRegistros', safeId), serializeRegistro({ ...registro, id: safeId }));
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `uprRegistros/${safeId}`);
  }
}

export async function pushRegistrosBatchToCloud(registros: Registro[]): Promise<void> {
  if (!canSyncCloud() || registros.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const r of registros) {
      const safeId = sanitizeId(r.id);
      batch.set(doc(db, 'uprRegistros', safeId), serializeRegistro({ ...r, id: safeId }));
    }
    await batch.commit();
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'uprRegistros');
  }
}

export async function pushSolicitudToCloud(solicitud: SolicitudModificacion): Promise<void> {
  if (!canSyncCloud()) return;
  const safeId = sanitizeId(solicitud.id);
  try {
    await setDoc(
      doc(db, 'uprSolicitudes', safeId),
      serializeSolicitud({ ...solicitud, id: safeId }),
    );
    await markCloudHasCustomData();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `uprSolicitudes/${safeId}`);
  }
}

export async function pushFullStateToCloud(
  state: PortalState,
  staleCursoIdsToDelete: string[] = [],
): Promise<void> {
  if (!canSyncCloud()) return;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'uprConfig', 'main'), serializeConfigDoc(state.config, state.catalogs));
    for (const u of state.users) {
      const safeId = sanitizeId(u.id);
      batch.set(doc(db, 'uprUsers', safeId), serializeUser({ ...u, id: safeId }));
    }
    for (const n of state.noticias) {
      const safeId = sanitizeId(n.id);
      batch.set(doc(db, 'uprNoticias', safeId), serializeNoticia({ ...n, id: safeId }));
    }
    for (const id of staleCursoIdsToDelete) {
      batch.delete(doc(db, 'uprCursos', sanitizeId(id)));
    }
    for (const c of state.cursos) {
      const safeId = sanitizeId(c.id);
      batch.set(doc(db, 'uprCursos', safeId), serializeCurso({ ...c, id: safeId }));
    }
    for (const r of state.registros) {
      const safeId = sanitizeId(r.id);
      batch.set(doc(db, 'uprRegistros', safeId), serializeRegistro({ ...r, id: safeId }));
    }
    for (const s of state.solicitudesModificacion) {
      const safeId = sanitizeId(s.id);
      batch.set(doc(db, 'uprSolicitudes', safeId), serializeSolicitud({ ...s, id: safeId }));
    }
    batch.set(doc(db, 'uprMeta', 'state'), {
      initialized: true,
      hasCustomData: true,
      schemaVersion: 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CLOUD_MIGRATED_KEY, 'true');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'uprMeta/state');
  }
}

function mergeCatalogs(a: PortalCatalogs, b: PortalCatalogs): PortalCatalogs {
  const uniq = (x: string[], y: string[]) => Array.from(new Set([...x, ...y].filter(Boolean)));
  const matMap = new Map<string, MateriaCatalogoItem>();
  for (const m of [...a.materias, ...b.materias]) {
    if (m.codigo && m.nombre) matMap.set(m.codigo.toUpperCase(), m);
  }
  return {
    carreras: uniq(a.carreras, b.carreras),
    anios: uniq(a.anios, b.anios),
    meses: uniq(a.meses, b.meses),
    docentes: uniq(a.docentes, b.docentes),
    horarios: uniq(a.horarios, b.horarios),
    materias: Array.from(matMap.values()),
  };
}

function mergeById<T extends { id: string }>(cloudItems: T[], localItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of cloudItems) map.set(item.id, item);
  for (const item of localItems) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

// ------------------------------------------------------------------
// Initial Cloud Bootstrap + Safe Non-Destructive Local -> Cloud Migration
// ------------------------------------------------------------------
export async function bootstrapCloudSync(local: PortalState): Promise<PortalState> {
  if (!canSyncCloud()) return local;
  try {
    const [metaSnap, configSnap, usersSnap, noticiasSnap, cursosSnap, regsSnap, solsSnap] =
      await Promise.all([
        getDoc(doc(db, 'uprMeta', 'state')),
        getDoc(doc(db, 'uprConfig', 'main')),
        getDocs(query(collection(db, 'uprUsers'), where('role', 'in', VALID_USER_ROLES), limit(500))),
        getDocs(
          query(collection(db, 'uprNoticias'), where('publicado', 'in', VALID_NOTICIA_PUB), limit(200)),
        ),
        getDocs(
          query(collection(db, 'uprCursos'), where('estadoCurso', 'in', VALID_CURSO_STATUS), limit(500)),
        ),
        getDocs(
          query(collection(db, 'uprRegistros'), where('estado', 'in', VALID_REGISTRO_STATUS), limit(500)),
        ),
        getDocs(
          query(collection(db, 'uprSolicitudes'), where('estado', 'in', VALID_SOLICITUD_STATUS), limit(200)),
        ),
      ]);

    const meta = metaSnap.exists() ? metaSnap.data() : null;
    const cloudHasCustom = Boolean(meta?.hasCustomData);
    const localHasCustom = hasCustomLocalData(local);
    const alreadyMigrated =
      typeof window !== 'undefined' &&
      window.localStorage.getItem(CLOUD_MIGRATED_KEY) === 'true';

    const cloudUsers = usersSnap.docs.map((d) => deserializeUser(d.id, d.data()));
    const cloudNoticias = noticiasSnap.docs.map((d) => deserializeNoticia(d.id, d.data()));
    const cloudCursos = cursosSnap.docs.map((d) => deserializeCurso(d.id, d.data()));
    const cloudRegistros = regsSnap.docs.map((d) => deserializeRegistro(d.id, d.data()));
    const cloudSolicitudes = solsSnap.docs.map((d) => deserializeSolicitud(d.id, d.data()));

    let cloudConfig = local.config;
    let cloudCatalogs = local.catalogs;
    if (configSnap.exists()) {
      const cfg = configSnap.data();
      cloudConfig = {
        noticiasHabilitadas: Boolean(cfg.noticiasHabilitadas),
        cursosHabilitados: Boolean(cfg.cursosHabilitados),
        mensajeNoticias: String(cfg.mensajeNoticias || local.config.mensajeNoticias),
        mensajeCursos: String(cfg.mensajeCursos || local.config.mensajeCursos),
        cicloActivo: String(cfg.cicloActivo || local.config.cicloActivo),
        updatedAt: new Date().toISOString(),
      };
      cloudCatalogs = normalizeCatalogs(cfg.catalogs, local.catalogs);
    }

    // Case 1: This browser has real user-created local data not yet migrated to cloud!
    if (!alreadyMigrated && localHasCustom) {
      if (!cloudHasCustom) {
        // Cloud does NOT have custom data yet -> upload this device's COMPLETE exact state
        // (preserving Images 1 & 2 and removing any stale default seed courses not present locally).
        const localCourseIds = new Set(local.cursos.map((c) => c.id));
        const staleCloudCourseIds = cloudCursos
          .filter((c) => !localCourseIds.has(c.id))
          .map((c) => c.id);
        await pushFullStateToCloud(local, staleCloudCourseIds);
        savePortalState(local);
        return local;
      }

      // Cloud already has custom data -> merge non-destructively so NOTHING from either device is lost
      const merged: PortalState = {
        config: cloudConfig,
        catalogs: mergeCatalogs(cloudCatalogs, local.catalogs),
        users: mergeById(cloudUsers, local.users),
        noticias: mergeById(cloudNoticias, local.noticias),
        cursos: mergeById(cloudCursos, local.cursos),
        registros: mergeById(cloudRegistros, local.registros),
        solicitudesModificacion: mergeById(cloudSolicitudes, local.solicitudesModificacion),
      };
      await pushFullStateToCloud(merged);
      savePortalState(merged);
      return merged;
    }

    // Case 2: Cloud has real custom data -> cloud is the single source of truth across all devices
    if (cloudHasCustom || cloudUsers.length > 0 || cloudCursos.length > 0 || configSnap.exists()) {
      const next: PortalState = {
        config: cloudConfig,
        catalogs: cloudCatalogs,
        users: cloudUsers.length > 0 ? cloudUsers : local.users,
        noticias: cloudNoticias,
        cursos: cloudCursos,
        registros: cloudRegistros,
        solicitudesModificacion: cloudSolicitudes,
      };
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(CLOUD_MIGRATED_KEY, 'true');
      }
      savePortalState(next);
      return next;
    }

    // Case 3: Both cloud and this browser only have untouched default seed.
    // Push seed baseline once user is authenticated with Google so every device starts aligned
    // without blocking future real migrations from another device.
    return local;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'uprMeta/state');
  }
}

export async function fetchLatestUsersFromCloud(): Promise<PortalUser[]> {
  if (!auth.currentUser) return [];
  const snap = await getDocs(
    query(collection(db, 'uprUsers'), where('role', 'in', VALID_USER_ROLES), limit(500)),
  );
  return snap.docs.map((d) => deserializeUser(d.id, d.data()));
}

// ------------------------------------------------------------------
// Real-Time Cloud Subscription (keeps all devices/browsers/tabs live)
// ------------------------------------------------------------------
export function subscribeToPortalCloud(
  onPatch: (patch: Partial<PortalState>) => void,
  onSynced?: () => void,
  onError?: (error: unknown, path: string) => void,
): () => void {
  if (!canSyncCloud()) return () => {};
  const unsubs: (() => void)[] = [];

  const reportError = (error: unknown, path: string) => {
    if (onError) {
      onError(error, path);
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'uprConfig', 'main'),
      (snap) => {
        onSynced?.();
        if (!snap.exists()) return;
        const cfg = snap.data();
        onPatch({
          config: {
            noticiasHabilitadas: Boolean(cfg.noticiasHabilitadas),
            cursosHabilitados: Boolean(cfg.cursosHabilitados),
            mensajeNoticias: String(cfg.mensajeNoticias || 'Las Noticias Se habilitaran Proximamente'),
            mensajeCursos: String(cfg.mensajeCursos || 'Los Cursos Se habilitaran Proximamente'),
            cicloActivo: String(cfg.cicloActivo || '2026'),
            updatedAt: new Date().toISOString(),
          },
          catalogs: normalizeCatalogs(cfg.catalogs, {
            carreras: [],
            anios: [],
            meses: [],
            docentes: [],
            horarios: [],
            materias: [],
          }),
        });
      },
      (error) => reportError(error, 'uprConfig/main'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'uprUsers'), where('role', 'in', VALID_USER_ROLES), limit(500)),
      (snap) => {
        onSynced?.();
        if (snap.empty) return;
        onPatch({
          users: snap.docs.map((d) => deserializeUser(d.id, d.data())),
        });
      },
      (error) => reportError(error, 'uprUsers'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'uprCursos'), where('estadoCurso', 'in', VALID_CURSO_STATUS), limit(500)),
      (snap) => {
        onSynced?.();
        if (snap.empty && !hasEverSyncedCloud()) return;
        onPatch({
          cursos: snap.docs.map((d) => deserializeCurso(d.id, d.data())),
        });
      },
      (error) => reportError(error, 'uprCursos'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'uprNoticias'), where('publicado', 'in', VALID_NOTICIA_PUB), limit(200)),
      (snap) => {
        onSynced?.();
        if (snap.empty && !hasEverSyncedCloud()) return;
        onPatch({
          noticias: snap.docs.map((d) => deserializeNoticia(d.id, d.data())),
        });
      },
      (error) => reportError(error, 'uprNoticias'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'uprRegistros'), where('estado', 'in', VALID_REGISTRO_STATUS), limit(500)),
      (snap) => {
        onSynced?.();
        if (snap.empty && !hasEverSyncedCloud()) return;
        onPatch({
          registros: snap.docs.map((d) => deserializeRegistro(d.id, d.data())),
        });
      },
      (error) => reportError(error, 'uprRegistros'),
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'uprSolicitudes'), where('estado', 'in', VALID_SOLICITUD_STATUS), limit(200)),
      (snap) => {
        onSynced?.();
        if (snap.empty && !hasEverSyncedCloud()) return;
        onPatch({
          solicitudesModificacion: snap.docs.map((d) => deserializeSolicitud(d.id, d.data())),
        });
      },
      (error) => reportError(error, 'uprSolicitudes'),
    ),
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

function hasEverSyncedCloud(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.localStorage.getItem(CLOUD_MIGRATED_KEY) === 'true'
  );
}
