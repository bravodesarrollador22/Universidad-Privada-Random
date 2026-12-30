export enum UserRole {
  ALUMNO = 'alumno',
  DOCENTE = 'docente',
  GESTOR = 'gestor',
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type CourseStatus = 'no_iniciado' | 'en_curso' | 'concluido';
export type RecordStatus = 'en_curso' | 'aprobado' | 'reprobado' | 'retirado';

export const SCORE_LIMITS = {
  primerExamen: 20,
  practicos: 45,
  examenFinal: 35,
} as const;

export type ScoreCategoryKey = keyof typeof SCORE_LIMITS;

export interface EsquemaNotas {
  primerExamen: number;
  practicos: number;
  examenFinal: number;
}

export const DEFAULT_ESQUEMA_NOTAS: EsquemaNotas = {
  primerExamen: 1,
  practicos: 1,
  examenFinal: 1,
};

export interface NotaDetalle {
  primerExamen: (number | null)[];
  practicos: (number | null)[];
  examenFinal: (number | null)[];
}

export interface MateriaCatalogoItem {
  codigo: string;
  nombre: string;
}

export interface PortalUser {
  id: string;
  nombre: string;
  usuario: string;
  email: string;
  codigo: string;
  carrera: string;
  carreras?: string[];
  anio?: string;
  role: UserRole;
  telefono: string;
  avatarStyle: 'silhouette' | 'initials';
  avatarColor: string;
  passwordHash?: string;
  authSource?: 'local' | 'firebase';
}

export interface PortalConfig {
  noticiasHabilitadas: boolean;
  cursosHabilitados: boolean;
  mensajeNoticias: string;
  mensajeCursos: string;
  cicloActivo: string;
  updatedAt: string;
}

export interface PortalCatalogs {
  carreras: string[];
  anios: string[];
  meses: string[];
  docentes: string[];
  horarios: string[];
  materias: MateriaCatalogoItem[];
}

export interface Noticia {
  id: string;
  titulo: string;
  resumen: string;
  contenido: string;
  categoria: string;
  autor: string;
  fecha: string;
  publicado: boolean;
}

export interface Curso {
  id: string;
  codigo: string;
  nombre: string;
  carrera: string;
  anio: string;
  mes: string;
  docente: string;
  horario: string;
  cupos: number;
  inscritos: number;
  descripcion: string;
  publicado: boolean;
  estadoCurso: CourseStatus;
  notasPublicadas: boolean;
  notasBloqueadas: boolean;
  esquemaNotas: EsquemaNotas;
}

export interface SolicitudModificacion {
  id: string;
  cursoId: string;
  cursoCodigo: string;
  cursoNombre: string;
  docenteId: string;
  docenteNombre: string;
  motivo: string;
  fecha: string;
  estado: 'pendiente' | 'aceptada' | 'rechazada';
  respuestaGestor?: string;
}

export interface Registro {
  id: string;
  userId: string;
  estudianteNombre: string;
  cursoId: string;
  cursoCodigo: string;
  cursoNombre: string;
  carrera: string;
  anio: string;
  mes: string;
  docente: string;
  periodo: string;
  detalle?: NotaDetalle;
  nota?: number;
  estadoDocente: RecordStatus;
  publicado: boolean;
  detallePublicado?: NotaDetalle;
  notaPublicada?: number;
  estado: RecordStatus;
}

export interface PortalState {
  config: PortalConfig;
  catalogs: PortalCatalogs;
  users: PortalUser[];
  noticias: Noticia[];
  cursos: Curso[];
  registros: Registro[];
  solicitudesModificacion: SolicitudModificacion[];
}

export type AlumnoTab = 'inicio' | 'historico' | 'registro' | 'notas';
export type DocenteTab = 'inicio' | 'cursos' | 'notas' | 'horario';
export type GestorTab = 'inicio' | 'noticias' | 'cursos' | 'usuarios' | 'registros' | 'solicitudes';
export type PortalTab = AlumnoTab | DocenteTab | GestorTab;

export const UPR_LOGO_PATH =
  '/assets/aistudio/1798329512828-2474bbd2-bc45-4d67-b514-e11f045fe164-237f2d29-05d6-4c6e-8fc8-a41cf27fda5b_0bb5007a.jpg';

export const ACADEMIC_YEARS = ['1er Año', '2do Año', '3er Año', '4to Año', '5to Año'];
export const DEFAULT_HORARIO = 'Lunes a Viernes todo el día';

export function getAcademicYearOrder(anio: string): number {
  const lower = (anio || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const idx = ACADEMIC_YEARS.findIndex(
    (y) =>
      y
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim() === lower,
  );
  if (idx !== -1) return idx;
  const match = lower.match(/^(\d+)/);
  if (match) return Math.max(0, Number(match[1]) - 1);
  if (!lower || lower === 'por asignar') return 999;
  return 500;
}

export function sortByAcademicYear<T extends { anio: string }>(items: T[]): T[] {
  return [...items]
    .reverse()
    .sort((a, b) => getAcademicYearOrder(a.anio) - getAcademicYearOrder(b.anio));
}

export function normalizeCareerKey(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getUserCareers(user: Pick<PortalUser, 'carrera' | 'carreras'>): string[] {
  const raw =
    user.carreras && user.carreras.length > 0
      ? user.carreras
      : user.carrera
        ? [user.carrera]
        : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const trimmed = (item || '').trim();
    if (!trimmed) continue;
    const key = normalizeCareerKey(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function isCareerAssignedToUser(
  user: Pick<PortalUser, 'carrera' | 'carreras'>,
  carrera: string,
): boolean {
  const target = normalizeCareerKey(carrera);
  if (!target) return false;
  return getUserCareers(user).some((c) => normalizeCareerKey(c) === target);
}

export function clampScore(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value > max) return max;
  return Math.round(value * 100) / 100;
}

// Half-up rounding: >= 0.5 goes up to next integer, < 0.5 stays
export function roundHalfUp(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value + 0.5 + 1e-9);
}

export function normalizeDetalleArray(
  arr: (number | null)[] | undefined,
  count: number,
  max: number,
): (number | null)[] {
  const safeCount = Math.max(1, count);
  const result: (number | null)[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const raw = arr && i < arr.length ? arr[i] : null;
    result.push(typeof raw === 'number' && Number.isFinite(raw) ? clampScore(raw, max) : null);
  }
  return result;
}

export function calcularPromedioCategoria(
  values: (number | null)[] | undefined,
  max: number,
  numCuadros: number,
): number | null {
  const safeCount = Math.max(1, numCuadros);
  const normalized = normalizeDetalleArray(values, safeCount, max);
  const hasAnyValue = normalized.some((v) => v !== null);
  if (!hasAnyValue) return null;
  const sum = normalized.reduce<number>((acc, v) => acc + (v ?? 0), 0);
  return roundHalfUp(sum / safeCount);
}

export function calcularResumenNotas(
  detalle?: NotaDetalle,
  esquema: EsquemaNotas = DEFAULT_ESQUEMA_NOTAS,
): {
  primerExamen: number | null;
  practicos: number | null;
  examenFinal: number | null;
  notaFinal: number | null;
} {
  if (!detalle) {
    return { primerExamen: null, practicos: null, examenFinal: null, notaFinal: null };
  }
  const p1 = calcularPromedioCategoria(
    detalle.primerExamen,
    SCORE_LIMITS.primerExamen,
    esquema.primerExamen,
  );
  const pr = calcularPromedioCategoria(
    detalle.practicos,
    SCORE_LIMITS.practicos,
    esquema.practicos,
  );
  const ex = calcularPromedioCategoria(
    detalle.examenFinal,
    SCORE_LIMITS.examenFinal,
    esquema.examenFinal,
  );

  if (p1 === null && pr === null && ex === null) {
    return { primerExamen: null, practicos: null, examenFinal: null, notaFinal: null };
  }
  const total = Math.min(100, (p1 ?? 0) + (pr ?? 0) + (ex ?? 0));
  return {
    primerExamen: p1,
    practicos: pr,
    examenFinal: ex,
    notaFinal: total,
  };
}

export function getAutoEstadoFromNota(nota: number | null, isRetirado: boolean): RecordStatus {
  if (isRetirado) return 'retirado';
  if (nota === null) return 'en_curso';
  return nota >= 61 ? 'aprobado' : 'reprobado';
}
