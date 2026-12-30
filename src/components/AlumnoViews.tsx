import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  AlumnoTab,
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
  Noticia,
  PortalState,
  PortalUser,
  RecordStatus,
  Registro,
  SCORE_LIMITS,
  calcularResumenNotas,
  getUserCareers,
  isCareerAssignedToUser,
  normalizeDetalleArray,
  sortByAcademicYear,
} from '../types';

interface AlumnoViewsProps {
  tab: AlumnoTab;
  user: PortalUser;
  state: PortalState;
  selectedRegistroId: string | null;
  onSelectRegistroForNotas: (registroId: string) => void;
  onEnrollCourse: (curso: Curso) => void;
  onWithdrawCourse: (registroId: string) => void;
}

const ESTADO_LABEL: Record<RecordStatus, { text: string; className: string }> = {
  en_curso: { text: 'En curso', className: 'text-amber-700 dark:text-amber-400' },
  aprobado: { text: 'Aprobado', className: 'text-emerald-700 dark:text-emerald-400' },
  reprobado: { text: 'Reprobado', className: 'text-red-700 dark:text-red-400' },
  retirado: { text: 'Retirado', className: 'text-slate-500 dark:text-slate-400' },
};

function getVisibleStatusForStudent(reg: Registro): RecordStatus {
  if (reg.estado === 'retirado' || reg.estadoDocente === 'retirado') return 'retirado';
  if (!reg.publicado) return 'en_curso';
  return reg.estado;
}

function getVisibleNotaForStudent(reg: Registro): number | null {
  if (reg.estado === 'retirado' || reg.estadoDocente === 'retirado') return null;
  if (!reg.publicado) return null;
  return typeof reg.notaPublicada === 'number'
    ? reg.notaPublicada
    : typeof reg.nota === 'number'
      ? reg.nota
      : null;
}

export function AlumnoViews({
  tab,
  user,
  state,
  selectedRegistroId,
  onSelectRegistroForNotas,
  onEnrollCourse,
  onWithdrawCourse,
}: AlumnoViewsProps) {
  const [selectedNoticia, setSelectedNoticia] = useState<Noticia | null>(null);
  const [histCarreraFilter, setHistCarreraFilter] = useState<string>('todas');
  const [histAnioFilter, setHistAnioFilter] = useState<string>('todos');
  const [regCarreraFilter, setRegCarreraFilter] = useState<string>('todas');
  const [regAnioFilter, setRegAnioFilter] = useState<string>('todos');
  const [notasCarreraFilter, setNotasCarreraFilter] = useState<string>('');
  const [notasAnioFilter, setNotasAnioFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Extra convenient filter panels & states
  const [showHistFilter, setShowHistFilter] = useState(false);
  const [histSearch, setHistSearch] = useState('');
  const [histMesFilter, setHistMesFilter] = useState<string>('todos');
  const [histEstadoFilter, setHistEstadoFilter] = useState<string>('todos');

  const [showNotasFilter, setShowNotasFilter] = useState(false);
  const [notasMesFilter, setNotasMesFilter] = useState<string>('todos');
  const [notasEstadoFilter, setNotasEstadoFilter] = useState<string>('todos');

  const [showRegFilter, setShowRegFilter] = useState(false);
  const [regMesFilter, setRegMesFilter] = useState<string>('todos');
  const [regDocenteFilter, setRegDocenteFilter] = useState<string>('todos');
  const [regEstadoCursoFilter, setRegEstadoCursoFilter] = useState<string>('todos');
  const [regInscripcionFilter, setRegInscripcionFilter] = useState<string>('todas');

  const publishedNoticias = useMemo(
    () => state.noticias.filter((n) => n.publicado),
    [state.noticias],
  );
  const assignedCarreras = useMemo(
    () => getUserCareers(user),
    [user.carrera, user.carreras],
  );

  const publishedCursos = useMemo(
    () =>
      sortByAcademicYear(
        state.cursos.filter((c) => c.publicado && isCareerAssignedToUser(user, c.carrera)),
      ),
    [state.cursos, user.carrera, user.carreras],
  );
  const myRegistros = useMemo(() => {
    const byCourse = new Map<string, Registro>();
    for (const r of state.registros) {
      if (r.userId !== user.id) continue;
      if (!isCareerAssignedToUser(user, r.carrera)) continue;
      const existing = byCourse.get(r.cursoId);
      if (!existing) {
        byCourse.set(r.cursoId, r);
      } else {
        const existingRetirado =
          existing.estado === 'retirado' || existing.estadoDocente === 'retirado';
        const currentRetirado = r.estado === 'retirado' || r.estadoDocente === 'retirado';
        if (existingRetirado && !currentRetirado) {
          byCourse.set(r.cursoId, r);
        }
      }
    }
    return sortByAcademicYear(Array.from(byCourse.values()));
  }, [state.registros, user.id, user.carrera, user.carreras]);

  const carrerasEnMisRegistros = useMemo(
    () => Array.from(new Set(myRegistros.map((r) => r.carrera))),
    [myRegistros],
  );

  const carrerasEnCursosPublicados = useMemo(
    () => Array.from(new Set(publishedCursos.map((c) => c.carrera))),
    [publishedCursos],
  );

  // Sync cascading filters in Notas when navigating from Registro Historico or Registro
  useEffect(() => {
    if (tab !== 'notas') return;
    if (selectedRegistroId) {
      const target = myRegistros.find((r) => r.id === selectedRegistroId);
      if (target) {
        setNotasCarreraFilter(target.carrera);
        setNotasAnioFilter(target.anio);
        return;
      }
    }
    if (!notasCarreraFilter && carrerasEnMisRegistros.length > 0) {
      setNotasCarreraFilter(carrerasEnMisRegistros[0]);
    }
  }, [tab, selectedRegistroId, myRegistros, carrerasEnMisRegistros, notasCarreraFilter]);

  // ------------------------------------------------------------------
  // INICIO — Mirrors the 2nd attached reference screenshot
  // ------------------------------------------------------------------
  if (tab === 'inicio') {
    const showNoticias = state.config.noticiasHabilitadas && publishedNoticias.length > 0;
    const showCursos = state.config.cursosHabilitados && publishedCursos.length > 0;

    return (
      <div className="max-w-4xl mx-auto">
        <section className="pt-4 pb-16">
          {!showNoticias ? (
            <h2 className="text-center text-xl sm:text-[22px] font-bold text-slate-900 dark:text-slate-100 tracking-tight [text-wrap:balance]">
              {state.config.mensajeNoticias}
            </h2>
          ) : (
            <div>
              <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Noticias Institucionales
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Ciclo {state.config.cicloActivo}
                </span>
              </div>
              <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48]">
                {publishedNoticias.map((noticia) => (
                  <article key={noticia.id} className="py-5 first:pt-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      <span>{noticia.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{noticia.fecha}</span>
                      <span aria-hidden="true">·</span>
                      <span>{noticia.autor}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                      {noticia.titulo}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                      {noticia.resumen}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedNoticia(noticia)}
                      className="text-xs font-semibold text-[#162642] dark:text-[#d9bb73] hover:underline cursor-pointer"
                    >
                      Leer comunicado completo
                    </button>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="pt-2 pb-12">
          {!showCursos ? (
            <h2 className="text-center text-xl sm:text-[22px] font-bold text-slate-900 dark:text-slate-100 tracking-tight [text-wrap:balance]">
              {state.config.mensajeCursos}
            </h2>
          ) : (
            <div>
              <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Cursos Disponibles
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {publishedCursos.length} materias
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {publishedCursos.map((curso) => (
                  <div
                    key={curso.id}
                    className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-5 bg-white dark:bg-[#121c30] flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-mono tabular-nums">{curso.codigo}</span> · {curso.anio} · {curso.mes}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                        {curso.nombre}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
                        {curso.docente}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                        {curso.descripcion}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#1e2d48] text-xs text-slate-500 dark:text-slate-400">
                      <span>{curso.horario}</span>
                      <span className="font-mono tabular-nums">
                        {curso.inscritos}/{curso.cupos} cupos
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {selectedNoticia && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-lg w-full bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedNoticia.categoria} · {selectedNoticia.fecha}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedNoticia(null)}
                  className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Cerrar noticia"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6">
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                  {selectedNoticia.titulo}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Publicado por {selectedNoticia.autor}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {selectedNoticia.contenido}
                </p>
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedNoticia(null)}
                    className="px-4 py-2 rounded-lg bg-[#162642] text-white text-sm font-medium cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // REGISTRO HISTORICO — Carrera + Año; Nota Final + botón Ver notas
  // ------------------------------------------------------------------
  if (tab === 'historico') {
    const effectiveHistCarrera =
      histCarreraFilter === 'todas' || carrerasEnMisRegistros.includes(histCarreraFilter)
        ? histCarreraFilter
        : 'todas';

    const aniosParaCarrera = Array.from(
      new Set(
        myRegistros
          .filter((r) => effectiveHistCarrera === 'todas' || r.carrera === effectiveHistCarrera)
          .map((r) => r.anio),
      ),
    );
    const effectiveAnioFilter =
      histAnioFilter === 'todos' || aniosParaCarrera.includes(histAnioFilter)
        ? histAnioFilter
        : 'todos';

    const mesesParaHist = Array.from(
      new Set(
        myRegistros
          .filter(
            (r) =>
              (effectiveHistCarrera === 'todas' || r.carrera === effectiveHistCarrera) &&
              (effectiveAnioFilter === 'todos' || r.anio === effectiveAnioFilter),
          )
          .map((r) => r.mes)
          .filter(Boolean),
      ),
    );
    const effectiveHistMes =
      histMesFilter === 'todos' || mesesParaHist.includes(histMesFilter) ? histMesFilter : 'todos';

    const activeHistExtraFilters =
      (histSearch.trim() ? 1 : 0) +
      (effectiveHistMes !== 'todos' ? 1 : 0) +
      (histEstadoFilter !== 'todos' ? 1 : 0);

    const filtered = myRegistros.filter((r) => {
      if (effectiveHistCarrera !== 'todas' && r.carrera !== effectiveHistCarrera) return false;
      if (effectiveAnioFilter !== 'todos' && r.anio !== effectiveAnioFilter) return false;
      if (effectiveHistMes !== 'todos' && r.mes !== effectiveHistMes) return false;
      if (histEstadoFilter !== 'todos' && getVisibleStatusForStudent(r) !== histEstadoFilter) {
        return false;
      }
      const term = histSearch.trim().toLowerCase();
      if (term) {
        return (
          r.cursoCodigo.toLowerCase().includes(term) ||
          r.cursoNombre.toLowerCase().includes(term) ||
          r.docente.toLowerCase().includes(term) ||
          r.mes.toLowerCase().includes(term)
        );
      }
      return true;
    });

    const clearHistFilters = () => {
      setHistSearch('');
      setHistMesFilter('todos');
      setHistEstadoFilter('todos');
    };

    const publicadasConNota = filtered
      .map((r) => getVisibleNotaForStudent(r))
      .filter((n): n is number => n !== null);
    const promedio =
      publicadasConNota.length > 0
        ? publicadasConNota.reduce((acc, n) => acc + n, 0) / publicadasConNota.length
        : 0;
    const aprobadas = filtered.filter((r) => getVisibleStatusForStudent(r) === 'aprobado').length;

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Registro Historico
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {user.codigo} · Selecciona primero la carrera y luego el año para filtrar tus materias.
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
              <div className="space-y-1">
                <label htmlFor="hist-carrera-filter" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  1. Carrera
                </label>
                <select
                  id="hist-carrera-filter"
                  value={effectiveHistCarrera}
                  onChange={(e) => {
                    setHistCarreraFilter(e.target.value);
                    setHistAnioFilter('todos');
                    setHistMesFilter('todos');
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <option value="todas">Todas las carreras</option>
                  {carrerasEnMisRegistros.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="hist-anio-filter" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  2. Año
                </label>
                <select
                  id="hist-anio-filter"
                  value={effectiveAnioFilter}
                  onChange={(e) => {
                    setHistAnioFilter(e.target.value);
                    setHistMesFilter('todos');
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <option value="todos">Todos los años</option>
                  {aniosParaCarrera.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeHistExtraFilters > 0 && (
                <button
                  type="button"
                  onClick={clearHistFilters}
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                >
                  Limpiar filtros
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHistFilter((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  showHistFilter || activeHistExtraFilters > 0
                    ? 'bg-[#162642] border-[#162642] text-white'
                    : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filtrar{activeHistExtraFilters > 0 ? ` (${activeHistExtraFilters})` : ''}</span>
              </button>
            </div>
          </div>

          {showHistFilter && (
            <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="hist-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Buscar
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hist-search"
                    type="text"
                    value={histSearch}
                    onChange={(e) => setHistSearch(e.target.value)}
                    placeholder="Código, materia o docente"
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="hist-mes" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Mes
                </label>
                <select
                  id="hist-mes"
                  value={effectiveHistMes}
                  onChange={(e) => setHistMesFilter(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                >
                  <option value="todos">Todos</option>
                  {mesesParaHist.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="hist-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Estado
                </label>
                <select
                  id="hist-estado"
                  value={histEstadoFilter}
                  onChange={(e) => setHistEstadoFilter(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                >
                  <option value="todos">Todos</option>
                  <option value="en_curso">En curso</option>
                  <option value="aprobado">Aprobado</option>
                  <option value="reprobado">Reprobado</option>
                  <option value="retirado">Retirado</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-4 mb-6 border-b border-[#e4dccb] dark:border-[#1e2d48]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Promedio publicado</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {publicadasConNota.length > 0 ? promedio.toFixed(1) : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Materias aprobadas</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {aprobadas}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Materias mostradas</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {filtered.length}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Año / Mes</th>
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Asignatura</th>
                <th className="py-3 px-4">Docente</th>
                <th className="py-3 px-4 text-right">Nota Final</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No existen registros para la carrera y el año seleccionados.
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => {
                  const status = getVisibleStatusForStudent(reg);
                  const notaVisible = getVisibleNotaForStudent(reg);
                  const meta = ESTADO_LABEL[status];
                  return (
                    <tr
                      key={reg.id}
                      onClick={() => onSelectRegistroForNotas(reg.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {reg.anio} · {reg.mes}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-medium text-slate-800 dark:text-slate-200">
                        {reg.cursoCodigo}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        <div>{reg.cursoNombre}</div>
                        <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          {reg.carrera}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {reg.docente}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {notaVisible !== null ? notaVisible : '—'}
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold ${meta.className}`}>
                        {meta.text}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectRegistroForNotas(reg.id);
                          }}
                          className="text-xs font-semibold text-[#162642] dark:text-[#d9bb73] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          Ver notas
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // NOTAS — Orden estricto: 1. Carrera -> 2. Año -> 3. Materia
  // ------------------------------------------------------------------
  if (tab === 'notas') {
    const activeCarrera =
      notasCarreraFilter && carrerasEnMisRegistros.includes(notasCarreraFilter)
        ? notasCarreraFilter
        : carrerasEnMisRegistros[0] || '';

    const registrosDeCarrera = myRegistros.filter((r) => r.carrera === activeCarrera);
    const aniosDeCarrera = Array.from(new Set(registrosDeCarrera.map((r) => r.anio)));
    const activeAnio =
      notasAnioFilter && aniosDeCarrera.includes(notasAnioFilter)
        ? notasAnioFilter
        : aniosDeCarrera[0] || '';

    const registrosDeAnioBase = registrosDeCarrera.filter((r) => r.anio === activeAnio);
    const mesesDeNotas = Array.from(new Set(registrosDeAnioBase.map((r) => r.mes).filter(Boolean)));
    const effectiveNotasMes =
      notasMesFilter === 'todos' || mesesDeNotas.includes(notasMesFilter) ? notasMesFilter : 'todos';

    const activeNotasExtraFilters =
      (effectiveNotasMes !== 'todos' ? 1 : 0) + (notasEstadoFilter !== 'todos' ? 1 : 0);

    const registrosDeAnio = registrosDeAnioBase.filter((r) => {
      if (effectiveNotasMes !== 'todos' && r.mes !== effectiveNotasMes) return false;
      if (notasEstadoFilter !== 'todos' && getVisibleStatusForStudent(r) !== notasEstadoFilter) {
        return false;
      }
      return true;
    });

    const activeReg =
      registrosDeAnio.find((r) => r.id === selectedRegistroId) ||
      registrosDeAnio[0] ||
      null;

    const cursoAsociado = activeReg
      ? state.cursos.find((c) => c.id === activeReg.cursoId)
      : undefined;
    const esquema = cursoAsociado?.esquemaNotas || DEFAULT_ESQUEMA_NOTAS;

    const visibleStatus = activeReg ? getVisibleStatusForStudent(activeReg) : 'en_curso';
    const visibleNota = activeReg ? getVisibleNotaForStudent(activeReg) : null;
    const detalle =
      activeReg && activeReg.publicado
        ? activeReg.detallePublicado || activeReg.detalle
        : undefined;
    const resumen = calcularResumenNotas(detalle, esquema);

    const categorias = [
      {
        key: 'primerExamen' as const,
        label: 'Primer Examen',
        max: SCORE_LIMITS.primerExamen,
        count: esquema.primerExamen,
        values: normalizeDetalleArray(
          detalle?.primerExamen,
          esquema.primerExamen,
          SCORE_LIMITS.primerExamen,
        ),
        promedio: resumen.primerExamen,
      },
      {
        key: 'practicos' as const,
        label: 'Prácticos',
        max: SCORE_LIMITS.practicos,
        count: esquema.practicos,
        values: normalizeDetalleArray(
          detalle?.practicos,
          esquema.practicos,
          SCORE_LIMITS.practicos,
        ),
        promedio: resumen.practicos,
      },
      {
        key: 'examenFinal' as const,
        label: 'Examen Final',
        max: SCORE_LIMITS.examenFinal,
        count: esquema.examenFinal,
        values: normalizeDetalleArray(
          detalle?.examenFinal,
          esquema.examenFinal,
          SCORE_LIMITS.examenFinal,
        ),
        promedio: resumen.examenFinal,
      },
    ];

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Notas</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Selecciona en orden: Carrera, Año y Materia para ver el detalle completo de evaluación.
            </p>
          </div>

          {myRegistros.length > 0 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="notas-carrera" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    1. Carrera
                  </label>
                  <select
                    id="notas-carrera"
                    value={activeCarrera}
                    onChange={(e) => {
                      const nextCarrera = e.target.value;
                      setNotasCarreraFilter(nextCarrera);
                      const nextRegs = myRegistros.filter((r) => r.carrera === nextCarrera);
                      const nextAnio = nextRegs[0]?.anio || '';
                      setNotasAnioFilter(nextAnio);
                      setNotasMesFilter('todos');
                      const firstReg = nextRegs.find((r) => r.anio === nextAnio);
                      if (firstReg) onSelectRegistroForNotas(firstReg.id);
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-sm font-medium"
                  >
                    {carrerasEnMisRegistros.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="notas-anio" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    2. Año
                  </label>
                  <select
                    id="notas-anio"
                    value={activeAnio}
                    onChange={(e) => {
                      const nextAnio = e.target.value;
                      setNotasAnioFilter(nextAnio);
                      setNotasMesFilter('todos');
                      const firstReg = registrosDeCarrera.find((r) => r.anio === nextAnio);
                      if (firstReg) onSelectRegistroForNotas(firstReg.id);
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-sm font-medium"
                  >
                    {aniosDeCarrera.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="notas-materia" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    3. Materia
                  </label>
                  <select
                    id="notas-materia"
                    value={activeReg?.id || ''}
                    onChange={(e) => onSelectRegistroForNotas(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-sm font-medium"
                  >
                    {registrosDeAnio.length === 0 ? (
                      <option value="">Sin materias para estos filtros</option>
                    ) : (
                      registrosDeAnio.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.cursoCodigo} — {r.cursoNombre} ({r.mes})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {registrosDeAnio.length} de {registrosDeAnioBase.length} materias en {activeAnio}
                </p>
                <div className="flex items-center gap-2">
                  {activeNotasExtraFilters > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotasMesFilter('todos');
                        setNotasEstadoFilter('todos');
                      }}
                      className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNotasFilter((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      showNotasFilter || activeNotasExtraFilters > 0
                        ? 'bg-[#162642] border-[#162642] text-white'
                        : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filtrar{activeNotasExtraFilters > 0 ? ` (${activeNotasExtraFilters})` : ''}</span>
                  </button>
                </div>
              </div>

              {showNotasFilter && (
                <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                  <div className="space-y-1">
                    <label htmlFor="notas-filter-mes" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Mes
                    </label>
                    <select
                      id="notas-filter-mes"
                      value={effectiveNotasMes}
                      onChange={(e) => setNotasMesFilter(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      {mesesDeNotas.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="notas-filter-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Estado
                    </label>
                    <select
                      id="notas-filter-estado"
                      value={notasEstadoFilter}
                      onChange={(e) => setNotasEstadoFilter(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      <option value="en_curso">En curso</option>
                      <option value="aprobado">Aprobado</option>
                      <option value="reprobado">Reprobado</option>
                      <option value="retirado">Retirado</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {!activeReg ? (
          <div className="py-16 text-center text-slate-500 dark:text-slate-400">
            {myRegistros.length === 0
              ? 'Aún no tienes materias registradas.'
              : 'No hay materias que coincidan con los filtros seleccionados.'}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-6 bg-white dark:bg-[#121c30]">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span className="font-mono tabular-nums">{activeReg.cursoCodigo}</span> ·{' '}
                    {activeReg.carrera} · {activeReg.anio} · {activeReg.mes}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeReg.cursoNombre}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    Docente: {activeReg.docente}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Estado</p>
                  <p className={`text-base font-bold mt-0.5 ${ESTADO_LABEL[visibleStatus].className}`}>
                    {ESTADO_LABEL[visibleStatus].text}
                  </p>
                </div>
              </div>

              {visibleStatus === 'retirado' ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Esta materia fue retirada. No existen calificaciones finales.
                </div>
              ) : !activeReg.publicado ? (
                <div className="py-10 text-center">
                  <p className="text-base font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    Materia en curso
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                    El docente aún no ha publicado las notas finales de esta asignatura. Cuando sean publicadas aparecerá aquí el desglose completo.
                  </p>
                </div>
              ) : (
                <div className="pt-5 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {categorias.map((cat) => (
                      <div
                        key={cat.key}
                        className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#0c1322]/60 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2 pb-2.5 mb-3 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {cat.label}
                            </h3>
                            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              Máx {cat.max} ({cat.max}%)
                            </span>
                          </div>
                          <div className="space-y-2">
                            {cat.values.map((val, idx) => (
                              <div
                                key={`${cat.key}-${idx}`}
                                className="flex items-center justify-between text-sm"
                              >
                                <span className="text-xs text-slate-600 dark:text-slate-400">
                                  Nota {idx + 1}
                                </span>
                                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                                  {val !== null ? `${val} / ${cat.max}` : '—'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="mt-4 pt-2.5 border-t border-[#e4dccb] dark:border-[#1e2d48] flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Promedio
                          </span>
                          <span className="text-base font-bold font-mono tabular-nums text-[#162642] dark:text-[#d9bb73]">
                            {cat.promedio !== null ? `${cat.promedio} / ${cat.max}` : '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30]">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Nota Final (suma de los 3 promedios)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Mínimo de aprobación: 61 sobre 100
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
                      {visibleNota !== null ? visibleNota : '—'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {registrosDeAnio.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                  Otras materias de {activeAnio}:
                </span>
                {registrosDeAnio
                  .filter((r) => r.id !== activeReg.id)
                  .map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectRegistroForNotas(r.id)}
                      className="px-3 py-1.5 rounded-lg border border-[#e4dccb] dark:border-[#1e2d48] hover:bg-slate-50 dark:hover:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      {r.cursoCodigo} · {r.cursoNombre}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // REGISTRO (Inscripción a cursos publicados con filtros Carrera + Año)
  // ------------------------------------------------------------------
  const activeByCourse = new Map(
    myRegistros
      .filter((r) => r.estado !== 'retirado' && r.estadoDocente !== 'retirado')
      .map((r) => [r.cursoId, r]),
  );

  const effectiveRegCarrera =
    regCarreraFilter === 'todas' || carrerasEnCursosPublicados.includes(regCarreraFilter)
      ? regCarreraFilter
      : 'todas';

  const aniosCursosParaCarrera = Array.from(
    new Set(
      publishedCursos
        .filter((c) => effectiveRegCarrera === 'todas' || c.carrera === effectiveRegCarrera)
        .map((c) => c.anio),
    ),
  );
  const effectiveRegAnio =
    regAnioFilter === 'todos' || aniosCursosParaCarrera.includes(regAnioFilter)
      ? regAnioFilter
      : 'todos';

  const mesesCursosDisponibles = Array.from(
    new Set(
      publishedCursos
        .filter(
          (c) =>
            (effectiveRegCarrera === 'todas' || c.carrera === effectiveRegCarrera) &&
            (effectiveRegAnio === 'todos' || c.anio === effectiveRegAnio),
        )
        .map((c) => c.mes)
        .filter(Boolean),
    ),
  );
  const effectiveRegMes =
    regMesFilter === 'todos' || mesesCursosDisponibles.includes(regMesFilter)
      ? regMesFilter
      : 'todos';

  const docentesCursosDisponibles = Array.from(
    new Set(publishedCursos.map((c) => c.docente).filter(Boolean)),
  );
  const effectiveRegDocente =
    regDocenteFilter === 'todos' || docentesCursosDisponibles.includes(regDocenteFilter)
      ? regDocenteFilter
      : 'todos';

  const activeRegExtraFilters =
    (effectiveRegMes !== 'todos' ? 1 : 0) +
    (effectiveRegDocente !== 'todos' ? 1 : 0) +
    (regEstadoCursoFilter !== 'todos' ? 1 : 0) +
    (regInscripcionFilter !== 'todas' ? 1 : 0);

  const filteredCursos = publishedCursos.filter((c) => {
    if (effectiveRegCarrera !== 'todas' && c.carrera !== effectiveRegCarrera) return false;
    if (effectiveRegAnio !== 'todos' && c.anio !== effectiveRegAnio) return false;
    if (effectiveRegMes !== 'todos' && c.mes !== effectiveRegMes) return false;
    if (effectiveRegDocente !== 'todos' && c.docente !== effectiveRegDocente) return false;
    if (regEstadoCursoFilter !== 'todos' && c.estadoCurso !== regEstadoCursoFilter) return false;
    const isEnrolled = activeByCourse.has(c.id);
    if (regInscripcionFilter === 'inscritas' && !isEnrolled) return false;
    if (regInscripcionFilter === 'no_inscritas' && isEnrolled) return false;
    if (regInscripcionFilter === 'con_cupos' && (c.inscritos >= c.cupos || c.estadoCurso === 'concluido')) {
      return false;
    }
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    return (
      c.nombre.toLowerCase().includes(term) ||
      c.codigo.toLowerCase().includes(term) ||
      c.docente.toLowerCase().includes(term) ||
      c.mes.toLowerCase().includes(term)
    );
  });

  const clearRegExtraFilters = () => {
    setRegMesFilter('todos');
    setRegDocenteFilter('todos');
    setRegEstadoCursoFilter('todos');
    setRegInscripcionFilter('todas');
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Registro</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inscripción de materias mensuales · Ciclo {state.config.cicloActivo}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="reg-carrera-filter" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              1. Carrera
            </label>
            <select
              id="reg-carrera-filter"
              value={effectiveRegCarrera}
              onChange={(e) => {
                setRegCarreraFilter(e.target.value);
                setRegAnioFilter('todos');
                setRegMesFilter('todos');
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
            >
              <option value="todas">Todas las carreras</option>
              {carrerasEnCursosPublicados.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-anio-filter" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              2. Año
            </label>
            <select
              id="reg-anio-filter"
              value={effectiveRegAnio}
              onChange={(e) => {
                setRegAnioFilter(e.target.value);
                setRegMesFilter('todos');
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs font-medium"
            >
              <option value="todos">Todos los años</option>
              {aniosCursosParaCarrera.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-search" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Buscar
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Materia, mes o docente"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-xs focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredCursos.length} de {publishedCursos.length} materias
          </p>
          <div className="flex items-center gap-2">
            {activeRegExtraFilters > 0 && (
              <button
                type="button"
                onClick={clearRegExtraFilters}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRegFilter((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showRegFilter || activeRegExtraFilters > 0
                  ? 'bg-[#162642] border-[#162642] text-white'
                  : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filtrar{activeRegExtraFilters > 0 ? ` (${activeRegExtraFilters})` : ''}</span>
            </button>
          </div>
        </div>

        {showRegFilter && (
          <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="reg-filter-mes" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Mes
              </label>
              <select
                id="reg-filter-mes"
                value={effectiveRegMes}
                onChange={(e) => setRegMesFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                {mesesCursosDisponibles.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="reg-filter-docente" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Docente
              </label>
              <select
                id="reg-filter-docente"
                value={effectiveRegDocente}
                onChange={(e) => setRegDocenteFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                {docentesCursosDisponibles.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="reg-filter-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Estado del curso
              </label>
              <select
                id="reg-filter-estado"
                value={regEstadoCursoFilter}
                onChange={(e) => setRegEstadoCursoFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                <option value="no_iniciado">No iniciado</option>
                <option value="en_curso">Iniciado</option>
                <option value="concluido">Concluido</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="reg-filter-insc" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Disponibilidad
              </label>
              <select
                id="reg-filter-insc"
                value={regInscripcionFilter}
                onChange={(e) => setRegInscripcionFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todas">Todas</option>
                <option value="inscritas">Ya inscritas</option>
                <option value="no_inscritas">No inscritas</option>
                <option value="con_cupos">Con cupos disponibles</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {!state.config.cursosHabilitados ? (
        <div className="py-16 text-center">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            {state.config.mensajeCursos}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Cuando la Dirección del Portal habilite los cursos, podrás inscribir o retirar materias desde esta pantalla.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl overflow-hidden">
          {filteredCursos.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400 bg-white dark:bg-[#121c30]">
              {assignedCarreras.length === 0
                ? 'Aún no tienes carreras asignadas. Contacta al Gestor académico.'
                : publishedCursos.length === 0
                  ? `No hay materias disponibles para tus carreras registradas (${assignedCarreras.join(' · ')}).`
                  : 'No hay materias disponibles para los filtros seleccionados.'}
            </div>
          ) : (
            filteredCursos.map((curso) => {
              const existingReg = activeByCourse.get(curso.id);
              const lleno = curso.inscritos >= curso.cupos;
              const yaPublicado = existingReg?.publicado;
              return (
                <div
                  key={curso.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121c30]"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <span className="font-mono tabular-nums">{curso.codigo}</span> · {curso.carrera} · {curso.anio} · {curso.mes} ·{' '}
                      <span className="font-mono tabular-nums">
                        {curso.inscritos}/{curso.cupos} cupos
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {curso.nombre}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {curso.docente} · {curso.horario}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {existingReg ? (
                      yaPublicado ? (
                        <button
                          type="button"
                          onClick={() => onSelectRegistroForNotas(existingReg.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                          Ver notas
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onWithdrawCourse(existingReg.id)}
                          className="px-4 py-2 rounded-lg border border-red-300 dark:border-red-900/70 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
                        >
                          Retirar materia
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={lleno || curso.estadoCurso === 'concluido'}
                        onClick={() => onEnrollCourse(curso)}
                        className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {curso.estadoCurso === 'concluido'
                          ? 'Concluida'
                          : lleno
                            ? 'Sin cupos'
                            : 'Inscribirme'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
