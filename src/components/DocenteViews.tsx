import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Lock,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CourseStatus,
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
  DocenteTab,
  EsquemaNotas,
  NotaDetalle,
  PortalState,
  PortalUser,
  RecordStatus,
  SCORE_LIMITS,
  ScoreCategoryKey,
  calcularResumenNotas,
  clampScore,
  getAutoEstadoFromNota,
  sortByAcademicYear,
} from '../types';

interface DocenteViewsProps {
  tab: DocenteTab;
  user: PortalUser;
  state: PortalState;
  onUpdateCourseEsquema: (cursoId: string, esquema: EsquemaNotas) => void;
  onSaveCourseGrades: (
    cursoId: string,
    updates: { registroId: string; detalle: NotaDetalle; nota: number | null; estadoDocente: RecordStatus }[],
  ) => void;
  onPublishCourseGrades: (
    cursoId: string,
    updates: { registroId: string; detalle: NotaDetalle; nota: number | null; estadoDocente: RecordStatus }[],
  ) => void;
  onRequestGradeUnlock: (curso: Curso, motivo: string) => void;
}

const CURSO_STATUS_BADGE: Record<CourseStatus, { label: string; className: string; dotClass: string }> = {
  concluido: {
    label: 'Concluido',
    className:
      'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  en_curso: {
    label: 'En curso',
    className:
      'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  no_iniciado: {
    label: 'No iniciado',
    className:
      'bg-slate-100 dark:bg-slate-800/80 border-[#e4dccb] dark:border-slate-700 text-slate-600 dark:text-slate-300',
    dotClass: 'bg-slate-400',
  },
};

const SCORE_CATEGORIES: { key: ScoreCategoryKey; label: string; max: number }[] = [
  { key: 'primerExamen', label: 'Primer Examen', max: SCORE_LIMITS.primerExamen },
  { key: 'practicos', label: 'Prácticos', max: SCORE_LIMITS.practicos },
  { key: 'examenFinal', label: 'Examen Final', max: SCORE_LIMITS.examenFinal },
];

type DraftRow = Record<ScoreCategoryKey, string[]>;

function parseAndClamp(val: string, max: number): number | null {
  const trimmed = val.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  return clampScore(num, max);
}

function resizeStringArray(arr: string[] | undefined, count: number): string[] {
  const safeCount = Math.max(1, count);
  const next: string[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    next.push(arr && i < arr.length ? arr[i] : '');
  }
  return next;
}

function buildDetalleFromDraft(row: DraftRow, esquema: EsquemaNotas): NotaDetalle {
  return {
    primerExamen: resizeStringArray(row.primerExamen, esquema.primerExamen).map((v) =>
      parseAndClamp(v, SCORE_LIMITS.primerExamen),
    ),
    practicos: resizeStringArray(row.practicos, esquema.practicos).map((v) =>
      parseAndClamp(v, SCORE_LIMITS.practicos),
    ),
    examenFinal: resizeStringArray(row.examenFinal, esquema.examenFinal).map((v) =>
      parseAndClamp(v, SCORE_LIMITS.examenFinal),
    ),
  };
}

export function DocenteViews({
  tab,
  user,
  state,
  onUpdateCourseEsquema,
  onSaveCourseGrades,
  onPublishCourseGrades,
  onRequestGradeUnlock,
}: DocenteViewsProps) {
  const myCourses = useMemo(
    () =>
      state.cursos.filter(
        (c) =>
          c.docente.toLowerCase() === user.nombre.toLowerCase() ||
          c.docente.toLowerCase().includes(user.nombre.toLowerCase().split(' ').slice(-1)[0] || ''),
      ),
    [state.cursos, user.nombre],
  );

  const displayCourses = useMemo(
    () => sortByAcademicYear(myCourses.length > 0 ? myCourses : state.cursos),
    [myCourses, state.cursos],
  );

  const [carreraFilter, setCarreraFilter] = useState<string>('todas');
  const [anioFilter, setAnioFilter] = useState<string>('todos');
  const [showCourseExtraFilter, setShowCourseExtraFilter] = useState(false);
  const [courseSearch, setCourseSearch] = useState('');
  const [mesFilter, setMesFilter] = useState<string>('todos');
  const [estadoCursoFilter, setEstadoCursoFilter] = useState<string>('todos');

  const [showStudentFilter, setShowStudentFilter] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentEstadoFilter, setStudentEstadoFilter] = useState<string>('todos');

  const carrerasDisponibles = useMemo(
    () => Array.from(new Set(displayCourses.map((c) => c.carrera))),
    [displayCourses],
  );

  const aniosDisponibles = useMemo(
    () =>
      Array.from(
        new Set(
          displayCourses
            .filter((c) => carreraFilter === 'todas' || c.carrera === carreraFilter)
            .map((c) => c.anio),
        ),
      ),
    [displayCourses, carreraFilter],
  );

  const effectiveAnioFilter =
    anioFilter === 'todos' || aniosDisponibles.includes(anioFilter) ? anioFilter : 'todos';

  const mesesDisponibles = useMemo(
    () =>
      Array.from(
        new Set(
          displayCourses
            .filter(
              (c) =>
                (carreraFilter === 'todas' || c.carrera === carreraFilter) &&
                (effectiveAnioFilter === 'todos' || c.anio === effectiveAnioFilter),
            )
            .map((c) => c.mes)
            .filter(Boolean),
        ),
      ),
    [displayCourses, carreraFilter, effectiveAnioFilter],
  );

  const effectiveMesFilter =
    mesFilter === 'todos' || mesesDisponibles.includes(mesFilter) ? mesFilter : 'todos';

  const activeCourseExtraFilters =
    (courseSearch.trim() ? 1 : 0) +
    (effectiveMesFilter !== 'todos' ? 1 : 0) +
    (estadoCursoFilter !== 'todos' ? 1 : 0);

  const filteredCourses = useMemo(
    () =>
      displayCourses.filter((c) => {
        if (carreraFilter !== 'todas' && c.carrera !== carreraFilter) return false;
        if (effectiveAnioFilter !== 'todos' && c.anio !== effectiveAnioFilter) return false;
        if (effectiveMesFilter !== 'todos' && c.mes !== effectiveMesFilter) return false;
        if (estadoCursoFilter !== 'todos' && c.estadoCurso !== estadoCursoFilter) return false;
        const term = courseSearch.trim().toLowerCase();
        if (term) {
          return (
            c.codigo.toLowerCase().includes(term) ||
            c.nombre.toLowerCase().includes(term) ||
            c.mes.toLowerCase().includes(term)
          );
        }
        return true;
      }),
    [
      displayCourses,
      carreraFilter,
      effectiveAnioFilter,
      effectiveMesFilter,
      estadoCursoFilter,
      courseSearch,
    ],
  );

  const coursesByCareerYear = useMemo(
    () =>
      displayCourses.filter(
        (c) =>
          (carreraFilter === 'todas' || c.carrera === carreraFilter) &&
          (effectiveAnioFilter === 'todos' || c.anio === effectiveAnioFilter),
      ),
    [displayCourses, carreraFilter, effectiveAnioFilter],
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>(displayCourses[0]?.id || '');
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [notice, setNotice] = useState<{ type: 'save' | 'publish' | 'request'; text: string } | null>(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [motivoDraft, setMotivoDraft] = useState('');

  const activeCourse =
    coursesByCareerYear.find((c) => c.id === selectedCourseId) || coursesByCareerYear[0] || null;
  const activeCourseId = activeCourse?.id || '';
  const activeEsquema: EsquemaNotas = activeCourse?.esquemaNotas || DEFAULT_ESQUEMA_NOTAS;

  const courseRegistros = useMemo(
    () => state.registros.filter((r) => r.cursoId === activeCourseId),
    [state.registros, activeCourseId],
  );

  useEffect(() => {
    const nextDrafts: Record<string, DraftRow> = {};
    for (const reg of courseRegistros) {
      const toStrArr = (arr: (number | null)[] | undefined, count: number) => {
        const result: string[] = [];
        for (let i = 0; i < Math.max(1, count); i += 1) {
          const val = arr && i < arr.length ? arr[i] : null;
          result.push(typeof val === 'number' && Number.isFinite(val) ? String(val) : '');
        }
        return result;
      };
      nextDrafts[reg.id] = {
        primerExamen: toStrArr(reg.detalle?.primerExamen, activeEsquema.primerExamen),
        practicos: toStrArr(reg.detalle?.practicos, activeEsquema.practicos),
        examenFinal: toStrArr(reg.detalle?.examenFinal, activeEsquema.examenFinal),
      };
    }
    setDrafts(nextDrafts);
  }, [
    activeCourseId,
    courseRegistros,
    activeEsquema.primerExamen,
    activeEsquema.practicos,
    activeEsquema.examenFinal,
  ]);

  const publishedNoticias = state.noticias.filter((n) => n.publicado);

  const renderFilterBar = (idPrefix: string) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-carrera`}
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Carrera
            </label>
            <select
              id={`${idPrefix}-carrera`}
              value={carreraFilter}
              onChange={(e) => {
                setCarreraFilter(e.target.value);
                setAnioFilter('todos');
                setMesFilter('todos');
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
            >
              <option value="todas">Todas las carreras</option>
              {carrerasDisponibles.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-anio`}
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
            >
              Año
            </label>
            <select
              id={`${idPrefix}-anio`}
              value={effectiveAnioFilter}
              onChange={(e) => {
                setAnioFilter(e.target.value);
                setMesFilter('todos');
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
            >
              <option value="todos">Todos los años</option>
              {aniosDisponibles.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeCourseExtraFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                setCourseSearch('');
                setMesFilter('todos');
                setEstadoCursoFilter('todos');
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
            >
              Limpiar filtros
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCourseExtraFilter((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              showCourseExtraFilter || activeCourseExtraFilters > 0
                ? 'bg-[#162642] border-[#162642] text-white'
                : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filtrar{activeCourseExtraFilters > 0 ? ` (${activeCourseExtraFilters})` : ''}</span>
          </button>
        </div>
      </div>

      {showCourseExtraFilter && (
        <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-search`}
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Buscar
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id={`${idPrefix}-search`}
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Código o materia"
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-mes`}
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Mes
            </label>
            <select
              id={`${idPrefix}-mes`}
              value={effectiveMesFilter}
              onChange={(e) => setMesFilter(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
            >
              <option value="todos">Todos</option>
              {mesesDisponibles.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-estado`}
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Estado
            </label>
            <select
              id={`${idPrefix}-estado`}
              value={estadoCursoFilter}
              onChange={(e) => setEstadoCursoFilter(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
            >
              <option value="todos">Todos</option>
              <option value="no_iniciado">No iniciado</option>
              <option value="en_curso">En curso</option>
              <option value="concluido">Concluido</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );

  // ------------------------------------------------------------------
  // INICIO
  // ------------------------------------------------------------------
  if (tab === 'inicio') {
    const showNoticias = state.config.noticiasHabilitadas && publishedNoticias.length > 0;
    const showCursos = state.config.cursosHabilitados && displayCourses.length > 0;

    return (
      <div className="max-w-4xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Portal Docente
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {user.codigo} ·{' '}
              {(user.carreras && user.carreras.length > 0 ? user.carreras : [user.carrera]).join(
                ' · ',
              )}
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Ciclo {state.config.cicloActivo}
          </span>
        </div>

        <section className="pb-12">
          {!showNoticias ? (
            <h2 className="text-center text-xl font-bold text-slate-900 dark:text-slate-100 py-8">
              {state.config.mensajeNoticias}
            </h2>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
                Comunicados para Docentes
              </h2>
              <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
                {publishedNoticias.map((noticia) => (
                  <article key={noticia.id} className="p-5">
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {noticia.categoria} · <span className="font-mono tabular-nums">{noticia.fecha}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      {noticia.titulo}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{noticia.resumen}</p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section>
          {!showCursos ? (
            <h2 className="text-center text-xl font-bold text-slate-900 dark:text-slate-100 py-8">
              {state.config.mensajeCursos}
            </h2>
          ) : (
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">
                Resumen de Materias por Mes
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayCourses.map((curso) => {
                  const statusMeta = CURSO_STATUS_BADGE[curso.estadoCurso];
                  return (
                    <div
                      key={curso.id}
                      className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-5 bg-white dark:bg-[#121c30]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {curso.codigo} · {curso.mes}
                        </p>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                        {curso.nombre}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {curso.carrera} · {curso.anio} · {curso.horario}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // MIS CURSOS — Con filtros de Carrera y Año
  // ------------------------------------------------------------------
  if (tab === 'cursos') {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Mis Cursos</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Materias mensuales asignadas para el ciclo {state.config.cicloActivo}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                Concluido
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                En curso
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                No iniciado
              </span>
            </div>
          </div>

          {renderFilterBar('cursos')}
        </div>

        {filteredCourses.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
            No tienes materias para la carrera y el año seleccionados.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCourses.map((curso) => {
              const count = state.registros.filter(
                (r) => r.cursoId === curso.id && r.estadoDocente !== 'retirado',
              ).length;
              const statusMeta = CURSO_STATUS_BADGE[curso.estadoCurso];

              return (
                <div
                  key={curso.id}
                  className={`border rounded-xl p-5 flex flex-col justify-between transition-colors ${statusMeta.className}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-mono tabular-nums font-semibold">
                        {curso.codigo} · Mes: {curso.mes}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">
                      {curso.nombre}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mb-3">
                      {curso.carrera} · {curso.anio}
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mb-4 leading-relaxed">
                      {curso.descripcion}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs">
                    <span>{curso.horario}</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {count} estudiantes activos
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // NOTAS — 3 columnas grandes (Primer Examen 20%, Prácticos 45%, Examen Final 35%)
  // con cuadros dinámicos (+ / -), clamp automático [0, max] y promedio redondeado (>=0.5 sube)
  // ------------------------------------------------------------------
  if (tab === 'notas') {
    const isLocked = Boolean(activeCourse?.notasBloqueadas);
    const pendingSolicitud = state.solicitudesModificacion.find(
      (s) => s.cursoId === activeCourseId && s.estado === 'pendiente',
    );
    const latestSolicitud = state.solicitudesModificacion.find(
      (s) => s.cursoId === activeCourseId,
    );

    const handleAdjustBoxCount = (cat: ScoreCategoryKey, delta: 1 | -1) => {
      if (!activeCourse || isLocked) return;
      const nextCount = Math.max(1, activeEsquema[cat] + delta);
      if (nextCount === activeEsquema[cat]) return;
      const nextEsquema: EsquemaNotas = { ...activeEsquema, [cat]: nextCount };
      onUpdateCourseEsquema(activeCourse.id, nextEsquema);
      setDrafts((prev) => {
        const updated: Record<string, DraftRow> = {};
        for (const [regId, row] of Object.entries(prev)) {
          updated[regId] = {
            ...row,
            [cat]: resizeStringArray(row[cat], nextCount),
          };
        }
        return updated;
      });
    };

    const getEmptyRow = (): DraftRow => ({
      primerExamen: resizeStringArray([], activeEsquema.primerExamen),
      practicos: resizeStringArray([], activeEsquema.practicos),
      examenFinal: resizeStringArray([], activeEsquema.examenFinal),
    });

    const buildBatchPayload = () =>
      courseRegistros
        .filter((reg) => reg.estadoDocente !== 'retirado' && reg.estado !== 'retirado')
        .map((reg) => {
          const row = drafts[reg.id] || getEmptyRow();
          const detalle = buildDetalleFromDraft(row, activeEsquema);
          const resumen = calcularResumenNotas(detalle, activeEsquema);
          const estadoDocente = getAutoEstadoFromNota(resumen.notaFinal, false);
          return { registroId: reg.id, detalle, nota: resumen.notaFinal, estadoDocente };
        });

    const clampAllDraftsVisually = () => {
      setDrafts((prev) => {
        const next: Record<string, DraftRow> = {};
        for (const [regId, row] of Object.entries(prev)) {
          next[regId] = {
            primerExamen: resizeStringArray(row.primerExamen, activeEsquema.primerExamen).map((v) => {
              const p = parseAndClamp(v, SCORE_LIMITS.primerExamen);
              return p === null ? '' : String(p);
            }),
            practicos: resizeStringArray(row.practicos, activeEsquema.practicos).map((v) => {
              const p = parseAndClamp(v, SCORE_LIMITS.practicos);
              return p === null ? '' : String(p);
            }),
            examenFinal: resizeStringArray(row.examenFinal, activeEsquema.examenFinal).map((v) => {
              const p = parseAndClamp(v, SCORE_LIMITS.examenFinal);
              return p === null ? '' : String(p);
            }),
          };
        }
        return next;
      });
    };

    const handleSaveOnly = () => {
      if (!activeCourseId || isLocked) return;
      clampAllDraftsVisually();
      onSaveCourseGrades(activeCourseId, buildBatchPayload());
      setNotice({
        type: 'save',
        text: 'Notas guardadas solo para tu vista de docente. Los estudiantes seguirán viendo "En curso" hasta que pulses Publicar.',
      });
      setTimeout(() => setNotice(null), 4000);
    };

    const handlePublish = () => {
      if (!activeCourseId || isLocked) return;
      clampAllDraftsVisually();
      onPublishCourseGrades(activeCourseId, buildBatchPayload());
      setNotice({
        type: 'publish',
        text: 'Notas finales publicadas y bloqueadas. La materia pasó a Concluido (verde). Para futuros cambios deberás enviar una solicitud al Gestor.',
      });
      setTimeout(() => setNotice(null), 5000);
    };

    const handleSendRequest = (event: FormEvent) => {
      event.preventDefault();
      if (!activeCourse || !motivoDraft.trim()) return;
      onRequestGradeUnlock(activeCourse, motivoDraft.trim());
      setMotivoDraft('');
      setRequestModalOpen(false);
      setNotice({
        type: 'request',
        text: 'Solicitud enviada al Gestor del Portal. Cuando la apruebe podrás editar y volver a publicar las notas.',
      });
      setTimeout(() => setNotice(null), 4500);
    };

    const activeStudentFilters =
      (studentSearch.trim() ? 1 : 0) + (studentEstadoFilter !== 'todos' ? 1 : 0);

    const visibleCourseRegistros = courseRegistros.filter((reg) => {
      const term = studentSearch.trim().toLowerCase();
      if (term && !reg.estudianteNombre.toLowerCase().includes(term)) return false;
      if (studentEstadoFilter !== 'todos') {
        const isRetirado = reg.estadoDocente === 'retirado' || reg.estado === 'retirado';
        const row = drafts[reg.id] || getEmptyRow();
        const detalleCalc = buildDetalleFromDraft(row, activeEsquema);
        const resumen = isRetirado
          ? { primerExamen: null, practicos: null, examenFinal: null, notaFinal: null }
          : calcularResumenNotas(detalleCalc, activeEsquema);
        const autoEstado = getAutoEstadoFromNota(resumen.notaFinal, isRetirado);
        if (autoEstado !== studentEstadoFilter) return false;
      }
      return true;
    });

    const activeStatusMeta = activeCourse ? CURSO_STATUS_BADGE[activeCourse.estadoCurso] : null;

    return (
      <div className="max-w-7xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Notas</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {activeCourse
                ? `${activeCourse.mes} · ${activeCourse.carrera} · ${activeCourse.anio}`
                : 'Selecciona una materia'}
              {' · '}Suma de promedios redondeados (Primer Examen 20 + Prácticos 45 + Examen Final 35 = 100). Mínimo aprobación:{' '}
              <span className="font-mono font-semibold">61</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
            <div className="space-y-1">
              <label htmlFor="doc-notas-carrera" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                1. Carrera
              </label>
              <select
                id="doc-notas-carrera"
                value={carreraFilter}
                onChange={(e) => {
                  setCarreraFilter(e.target.value);
                  setAnioFilter('todos');
                  setMesFilter('todos');
                  setNotice(null);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
              >
                <option value="todas">Todas las carreras</option>
                {carrerasDisponibles.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-notas-anio" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                2. Año
              </label>
              <select
                id="doc-notas-anio"
                value={effectiveAnioFilter}
                onChange={(e) => {
                  setAnioFilter(e.target.value);
                  setMesFilter('todos');
                  setNotice(null);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
              >
                <option value="todos">Todos los años</option>
                {aniosDisponibles.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-notas-materia" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                3. Materia
              </label>
              <select
                id="doc-notas-materia"
                value={activeCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setNotice(null);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
              >
                {coursesByCareerYear.length === 0 ? (
                  <option value="">Sin materias</option>
                ) : (
                  coursesByCareerYear.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo} — {c.nombre} ({c.mes})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </div>

        {activeCourse && (
          <div className="hidden print:block mb-4 text-sm">
            <h2 className="font-bold text-lg">Universidad Privada Random — Registro de Notas</h2>
            <p>
              Materia: {activeCourse.codigo} — {activeCourse.nombre} | Mes: {activeCourse.mes} | Docente: {user.nombre}
            </p>
          </div>
        )}

        {activeStatusMeta && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`inline-flex items-center gap-1.5 font-semibold px-2.5 py-1 rounded border ${activeStatusMeta.className}`}>
                <span className={`w-2 h-2 rounded-full ${activeStatusMeta.dotClass}`} />
                Estado de la materia: {activeStatusMeta.label}
              </span>
              {isLocked ? (
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <Lock className="w-3.5 h-3.5" />
                  Notas publicadas y bloqueadas
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  Usa <strong>+</strong> / <strong>-</strong> en cada columna para añadir o quitar cuadros de nota.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 print:hidden">
              {activeStudentFilters > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentSearch('');
                    setStudentEstadoFilter('todos');
                  }}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowStudentFilter((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  showStudentFilter || activeStudentFilters > 0
                    ? 'bg-[#162642] border-[#162642] text-white'
                    : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filtrar{activeStudentFilters > 0 ? ` (${activeStudentFilters})` : ''}</span>
              </button>
            </div>
          </div>
        )}

        {showStudentFilter && (
          <div className="mb-4 border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="doc-student-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Buscar estudiante
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="doc-student-search"
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Nombre del estudiante"
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="doc-student-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Estado del estudiante
              </label>
              <select
                id="doc-student-estado"
                value={studentEstadoFilter}
                onChange={(e) => setStudentEstadoFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                <option value="en_curso">En curso</option>
                <option value="aprobado">Aprobado</option>
                <option value="reprobado">Reprobado</option>
                <option value="retirado">Retirado</option>
              </select>
            </div>
            <div className="sm:col-span-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Mostrando {visibleCourseRegistros.length} de {courseRegistros.length} estudiantes. Guardar y Publicar siempre incluyen a toda la lista del curso.
            </div>
          </div>
        )}

        {/* Lock / Modification Request Banner */}
        {isLocked && (
          <div className="mb-5 p-4 rounded-xl border border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Las notas ya fueron publicadas y no se pueden modificar directamente.
              </p>
              {pendingSolicitud ? (
                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                  Solicitud pendiente de revisión por el Gestor ({pendingSolicitud.fecha}): &quot;{pendingSolicitud.motivo}&quot;
                </p>
              ) : latestSolicitud?.estado === 'rechazada' ? (
                <p className="text-xs text-red-700 dark:text-red-400">
                  Última solicitud rechazada{latestSolicitud.respuestaGestor ? `: ${latestSolicitud.respuestaGestor}` : '.'}
                </p>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Si necesitas corregir alguna nota, envía una solicitud indicando el motivo para que el Gestor del portal la apruebe.
                </p>
              )}
            </div>

            {!pendingSolicitud && (
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Solicitar modificación
              </button>
            )}
          </div>
        )}

        {!isLocked && latestSolicitud?.estado === 'aceptada' && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300 print:hidden">
            Tu solicitud de modificación fue aceptada por el Gestor. Realiza los ajustes y vuelve a pulsar <strong>Publicar</strong> para bloquearlas nuevamente.
          </div>
        )}

        {notice && (
          <div
            className={`mb-4 px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 print:hidden ${
              notice.type === 'publish'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-[#f6f3ec] dark:bg-[#1a2844]/60 border-[#c9a24a]/40 dark:border-[#c9a24a]/30 text-[#162642] dark:text-[#d9bb73]'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        <div className="overflow-x-auto border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] text-xs font-semibold text-slate-700 dark:text-slate-200">
                <th className="py-3 px-4 align-bottom whitespace-nowrap min-w-[200px]">
                  Estudiante
                </th>

                {SCORE_CATEGORIES.map((cat) => {
                  const count = activeEsquema[cat.key];
                  return (
                    <th
                      key={cat.key}
                      className="py-2.5 px-3 border-l border-[#e4dccb] dark:border-[#1e2d48] align-top"
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {cat.label} ({cat.max}%)
                          </div>
                          <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            Rango: 0 a {cat.max} · {count} {count === 1 ? 'cuadro' : 'cuadros'}
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1 print:hidden shrink-0">
                          <button
                            type="button"
                            disabled={isLocked || count <= 1}
                            onClick={() => handleAdjustBoxCount(cat.key, -1)}
                            title={`Quitar cuadro en ${cat.label}`}
                            aria-label={`Quitar cuadro en ${cat.label}`}
                            className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleAdjustBoxCount(cat.key, 1)}
                            title={`Añadir cuadro en ${cat.label}`}
                            aria-label={`Añadir cuadro en ${cat.label}`}
                            className="w-6 h-6 rounded border border-[#162642] bg-[#162642] text-white hover:bg-[#0f1b30] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {Array.from({ length: count }).map((_, idx) => (
                          <span key={idx} className="w-14 text-center">
                            N{idx + 1}
                          </span>
                        ))}
                        <span className="w-14 text-right text-[#162642] dark:text-[#d9bb73] pl-1">
                          Prom.
                        </span>
                      </div>
                    </th>
                  );
                })}

                <th className="py-3 px-3 border-l border-[#e4dccb] dark:border-[#1e2d48] text-right align-bottom whitespace-nowrap">
                  Nota Final
                </th>
                <th className="py-3 px-4 align-bottom whitespace-nowrap">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] text-sm">
              {visibleCourseRegistros.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    {courseRegistros.length === 0
                      ? 'No hay estudiantes inscritos en esta materia todavía.'
                      : 'No hay estudiantes que coincidan con los filtros seleccionados.'}
                  </td>
                </tr>
              ) : (
                visibleCourseRegistros.map((reg) => {
                  const isRetirado =
                    reg.estadoDocente === 'retirado' || reg.estado === 'retirado';
                  const rowDisabled = isRetirado || isLocked;
                  const row = drafts[reg.id] || getEmptyRow();
                  const detalleCalc = buildDetalleFromDraft(row, activeEsquema);
                  const resumen = isRetirado
                    ? { primerExamen: null, practicos: null, examenFinal: null, notaFinal: null }
                    : calcularResumenNotas(detalleCalc, activeEsquema);
                  const autoEstado = getAutoEstadoFromNota(resumen.notaFinal, isRetirado);

                  const updateCell = (cat: ScoreCategoryKey, idx: number, value: string) => {
                    if (rowDisabled) return;
                    setDrafts((prev) => {
                      const currentRow = prev[reg.id] || getEmptyRow();
                      const nextArr = resizeStringArray(currentRow[cat], activeEsquema[cat]);
                      nextArr[idx] = value;
                      return {
                        ...prev,
                        [reg.id]: {
                          ...currentRow,
                          [cat]: nextArr,
                        },
                      };
                    });
                  };

                  const clampCellOnBlur = (cat: ScoreCategoryKey, idx: number, max: number) => {
                    if (rowDisabled) return;
                    setDrafts((prev) => {
                      const currentRow = prev[reg.id] || getEmptyRow();
                      const nextArr = resizeStringArray(currentRow[cat], activeEsquema[cat]);
                      const parsed = parseAndClamp(nextArr[idx], max);
                      nextArr[idx] = parsed === null ? '' : String(parsed);
                      return {
                        ...prev,
                        [reg.id]: {
                          ...currentRow,
                          [cat]: nextArr,
                        },
                      };
                    });
                  };

                  return (
                    <tr
                      key={reg.id}
                      className={
                        isRetirado
                          ? 'bg-slate-100 dark:bg-[#121c30]/70 text-slate-400 dark:text-slate-500'
                          : isLocked
                            ? 'bg-slate-50/70 dark:bg-[#121c30]/40'
                            : 'bg-white dark:bg-[#0c1322]'
                      }
                    >
                      <td
                        className={`py-3 px-4 font-medium ${
                          isRetirado
                            ? 'text-slate-400 dark:text-slate-500 line-through'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {reg.estudianteNombre}
                      </td>

                      {SCORE_CATEGORIES.map((cat) => {
                        const count = activeEsquema[cat.key];
                        const vals = resizeStringArray(row[cat.key], count);
                        const avg = resumen[cat.key];

                        return (
                          <td
                            key={cat.key}
                            className="py-2.5 px-3 border-l border-[#e4dccb] dark:border-[#1e2d48] align-middle"
                          >
                            <div className="flex items-center gap-1.5">
                              {vals.map((val, idx) => (
                                <input
                                  key={`${reg.id}-${cat.key}-${idx}`}
                                  type="number"
                                  min={0}
                                  max={cat.max}
                                  step="any"
                                  disabled={rowDisabled}
                                  value={isRetirado ? '' : val}
                                  onChange={(e) => updateCell(cat.key, idx, e.target.value)}
                                  onBlur={() => clampCellOnBlur(cat.key, idx, cat.max)}
                                  placeholder="—"
                                  aria-label={`${cat.label} nota ${idx + 1} de ${reg.estudianteNombre}`}
                                  className="w-14 h-9 px-1.5 text-center font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] disabled:bg-slate-200/70 dark:disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-xs"
                                />
                              ))}
                              <span
                                className="w-14 pl-1 text-right font-mono tabular-nums text-xs font-bold text-[#162642] dark:text-[#d9bb73] shrink-0"
                                title={`Promedio redondeado de ${cat.label} (máx ${cat.max})`}
                              >
                                {avg !== null ? avg : '—'}
                              </span>
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 border-l border-[#e4dccb] dark:border-[#1e2d48] text-right font-mono tabular-nums text-base font-bold">
                        {resumen.notaFinal !== null ? resumen.notaFinal : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        {autoEstado === 'retirado' && (
                          <span className="text-slate-500 dark:text-slate-400">Retirado</span>
                        )}
                        {autoEstado === 'aprobado' && (
                          <span className="text-emerald-700 dark:text-emerald-400">Aprobado</span>
                        )}
                        {autoEstado === 'reprobado' && (
                          <span className="text-red-700 dark:text-red-400">Reprobado</span>
                        )}
                        {autoEstado === 'en_curso' && (
                          <span className="text-amber-700 dark:text-amber-400">En curso</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom action bar */}
        {courseRegistros.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir registro
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={handleSaveOnly}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#162642] hover:bg-[#0f1b30] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Guardar
            </button>

            <button
              type="button"
              disabled={isLocked}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Publicar
            </button>
          </div>
        )}

        {/* Request modification modal */}
        {requestModalOpen && activeCourse && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-md w-full bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Solicitar modificación de notas
                </h2>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(false)}
                  aria-label="Cerrar ventana"
                  className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSendRequest} className="p-6 space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Materia:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {activeCourse.codigo} — {activeCourse.nombre}
                  </strong>
                </p>
                <div className="space-y-1.5">
                  <label htmlFor="motivo-mod" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Motivo de la modificación
                  </label>
                  <textarea
                    id="motivo-mod"
                    required
                    minLength={8}
                    rows={4}
                    value={motivoDraft}
                    onChange={(e) => setMotivoDraft(e.target.value)}
                    placeholder="Explica por qué necesitas corregir las notas ya publicadas (ej. error de transcripción, examen reprogramado)..."
                    className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRequestModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
                  >
                    Enviar solicitud
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // HORARIO — Con filtros de Carrera/Año y colores de estado (verde, amarillo, gris)
  // ------------------------------------------------------------------
  return (
    <div className="max-w-5xl mx-auto">
      <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Horario</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Materias mensuales asignadas · Ciclo {state.config.cicloActivo}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              Concluido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              En curso
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
              No iniciado
            </span>
          </div>
        </div>

        {renderFilterBar('horario')}
      </div>

      {filteredCourses.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
          No hay horarios para la carrera y el año seleccionados.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCourses.map((curso) => {
            const statusMeta = CURSO_STATUS_BADGE[curso.estadoCurso];
            return (
              <div
                key={curso.id}
                className={`p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${statusMeta.className}`}
              >
                <div>
                  <p className="text-xs mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono tabular-nums font-bold">{curso.codigo}</span>
                    <span aria-hidden="true">·</span>
                    <span>{curso.carrera}</span>
                    <span aria-hidden="true">·</span>
                    <span>{curso.anio}</span>
                    <span aria-hidden="true">·</span>
                    <span>{curso.mes}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-bold">
                      <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </span>
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {curso.nombre}
                  </h3>
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                  {curso.horario}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
