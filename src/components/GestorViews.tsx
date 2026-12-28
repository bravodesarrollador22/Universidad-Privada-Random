import { FormEvent, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { EditableSelect } from './EditableSelect';
import { MateriaCodeSelect } from './MateriaCodeSelect';
import {
  ACADEMIC_YEARS,
  CourseStatus,
  Curso,
  DEFAULT_ESQUEMA_NOTAS,
  DEFAULT_HORARIO,
  GestorTab,
  MateriaCatalogoItem,
  Noticia,
  PortalCatalogs,
  PortalConfig,
  PortalState,
  PortalUser,
  UserRole,
} from '../types';

type StringCatalogKey = Exclude<keyof PortalCatalogs, 'materias'>;

interface GestorViewsProps {
  tab: GestorTab;
  state: PortalState;
  onUpdateConfig: (next: PortalConfig) => void;
  onAddCatalogOption: (key: StringCatalogKey, value: string) => void;
  onRemoveCatalogOption: (key: StringCatalogKey, value: string) => void;
  onAddMateriaCatalog: (item: MateriaCatalogoItem) => void;
  onRemoveMateriaCatalog: (codigo: string) => void;
  onSaveNoticia: (noticia: Noticia, isNew: boolean) => void;
  onDeleteNoticia: (id: string) => void;
  onSaveCurso: (curso: Curso, isNew: boolean) => void;
  onDeleteCurso: (id: string) => void;
  onCreateUser: (
    user: Omit<PortalUser, 'id' | 'passwordHash'>,
    plainPassword: string,
  ) => Promise<void>;
  onUpdateUser: (
    id: string,
    patch: Partial<Omit<PortalUser, 'id' | 'passwordHash'>>,
    newPlainPassword?: string,
  ) => Promise<void>;
  onDeleteUser: (id: string) => void;
  onResolveSolicitud: (solicitudId: string, decision: 'aceptada' | 'rechazada', respuesta: string) => void;
  onManualCloudSync?: () => Promise<void>;
}

const ROLE_OPTIONS = [
  { value: UserRole.ALUMNO, label: 'Alumno' },
  { value: UserRole.DOCENTE, label: 'Docente' },
  { value: UserRole.GESTOR, label: 'Gestor' },
];

const COURSE_STATUS_META: Record<CourseStatus, { label: string; className: string }> = {
  concluido: { label: 'Concluido', className: 'text-emerald-700 dark:text-emerald-400' },
  en_curso: { label: 'En curso', className: 'text-amber-700 dark:text-amber-400' },
  no_iniciado: { label: 'No iniciado', className: 'text-slate-500 dark:text-slate-400' },
};

export function GestorViews({
  tab,
  state,
  onUpdateConfig,
  onAddCatalogOption,
  onRemoveCatalogOption,
  onAddMateriaCatalog,
  onRemoveMateriaCatalog,
  onSaveNoticia,
  onDeleteNoticia,
  onSaveCurso,
  onDeleteCurso,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onResolveSolicitud,
  onManualCloudSync,
}: GestorViewsProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  // Config draft
  const [mensajeNoticias, setMensajeNoticias] = useState(state.config.mensajeNoticias);
  const [mensajeCursos, setMensajeCursos] = useState(state.config.mensajeCursos);
  const [cicloActivo, setCicloActivo] = useState(state.config.cicloActivo);

  // Noticia form
  const [noticiaTitle, setNoticiaTitle] = useState('');
  const [noticiaCat, setNoticiaCat] = useState('Académico');
  const [noticiaAutor, setNoticiaAutor] = useState('Dirección Académica');
  const [noticiaResumen, setNoticiaResumen] = useState('');
  const [noticiaContenido, setNoticiaContenido] = useState('');

  // Curso create form (status NOT set here — defaults to 'no_iniciado')
  const [cursoCodigo, setCursoCodigo] = useState('');
  const [cursoNombre, setCursoNombre] = useState('');
  const [cursoCarrera, setCursoCarrera] = useState(state.catalogs.carreras[0] || '');
  const [cursoAnio, setCursoAnio] = useState(state.catalogs.anios[0] || '1er Año');
  const [cursoMes, setCursoMes] = useState(state.catalogs.meses[0] || 'Enero');
  const [cursoDocente, setCursoDocente] = useState(state.catalogs.docentes[0] || '');
  const [cursoHorario, setCursoHorario] = useState(
    state.catalogs.horarios[0] || DEFAULT_HORARIO,
  );
  const [cursoCupos, setCursoCupos] = useState(35);
  const [cursoDesc, setCursoDesc] = useState('');

  // Curso edit modal
  const [editingCurso, setEditingCurso] = useState<Curso | null>(null);

  // Usuarios create form (NO Año field)
  const [uNombre, setUNombre] = useState('');
  const [uUsuario, setUUsuario] = useState('');
  const [uClave, setUClave] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>(UserRole.ALUMNO);
  const [uCarrera, setUCarrera] = useState(state.catalogs.carreras[0] || '');
  const [uCarrerasExtra, setUCarrerasExtra] = useState<string[]>([]);

  // Usuario edit modal
  const [editingUser, setEditingUser] = useState<{
    id: string;
    nombre: string;
    usuario: string;
    email: string;
    role: UserRole;
    carrera: string;
    carrerasExtra: string[];
    newPassword: string;
  } | null>(null);

  // Registros drilldown view
  const [selectedAlumnoView, setSelectedAlumnoView] = useState<{
    userId: string;
    carrera: string;
  } | null>(null);
  const [selectedYear, setSelectedYear] = useState<string>(ACADEMIC_YEARS[0]);

  // Solicitudes response drafts
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  };

  // ------------------------------------------------------------------
  // INICIO
  // ------------------------------------------------------------------
  if (tab === 'inicio') {
    const toggleSwitch = (key: 'noticiasHabilitadas' | 'cursosHabilitados') => {
      onUpdateConfig({
        ...state.config,
        [key]: !state.config[key],
        updatedAt: new Date().toISOString(),
      });
      flash('Visibilidad del portal actualizada.');
    };

    const handleSaveMessages = (event: FormEvent) => {
      event.preventDefault();
      onUpdateConfig({
        ...state.config,
        mensajeNoticias: mensajeNoticias.trim() || 'Las Noticias Se habilitaran Proximamente',
        mensajeCursos: mensajeCursos.trim() || 'Los Cursos Se habilitaran Proximamente',
        cicloActivo: cicloActivo.trim() || '2026',
        updatedAt: new Date().toISOString(),
      });
      flash('Mensajes del portal guardados.');
    };

    const totalAlumnos = state.users.filter((u) => u.role === UserRole.ALUMNO).length;
    const totalDocentes = state.users.filter((u) => u.role === UserRole.DOCENTE).length;
    const pendientes = state.solicitudesModificacion.filter((s) => s.estado === 'pendiente').length;

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Gestión del Portal
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Controla qué secciones ven alumnos y docentes al ingresar a Universidad Privada Random.
          </p>
        </div>

        {notice && (
          <div className="mb-5 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pb-6 mb-6 border-b border-[#e4dccb] dark:border-[#1e2d48]">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Materias registradas</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1">{state.cursos.length}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Alumnos</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1">{totalAlumnos}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Docentes</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1">{totalDocentes}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Solicitudes pendientes</p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-700 dark:text-amber-400">
              {pendientes}
            </p>
          </div>
        </div>

        <section className="mb-8">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Secciones visibles en el Inicio del portal
          </h2>
          <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
            {[
              {
                key: 'noticiasHabilitadas' as const,
                title: 'Mostrar Noticias',
                desc: state.config.noticiasHabilitadas
                  ? 'Los alumnos y docentes ven las noticias publicadas.'
                  : `Actualmente muestra: "${state.config.mensajeNoticias}"`,
              },
              {
                key: 'cursosHabilitados' as const,
                title: 'Mostrar Cursos',
                desc: state.config.cursosHabilitados
                  ? 'Los alumnos pueden ver e inscribirse en las materias mensuales.'
                  : `Actualmente muestra: "${state.config.mensajeCursos}"`,
              },
            ].map((item) => {
              const enabled = state.config[item.key];
              return (
                <div key={item.key} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleSwitch(item.key)}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                      enabled ? 'bg-[#162642]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-6 bg-white dark:bg-[#121c30]">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
            Mensajes cuando una sección está oculta
          </h2>
          <form onSubmit={handleSaveMessages} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mensaje de Noticias
                </label>
                <input
                  type="text"
                  value={mensajeNoticias}
                  onChange={(e) => setMensajeNoticias(e.target.value)}
                  maxLength={200}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mensaje de Cursos
                </label>
                <input
                  type="text"
                  value={mensajeCursos}
                  onChange={(e) => setMensajeCursos(e.target.value)}
                  maxLength={200}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                />
              </div>
            </div>
            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Gestión / Año académico activo
              </label>
              <input
                type="text"
                value={cicloActivo}
                onChange={(e) => setCicloActivo(e.target.value)}
                maxLength={40}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm font-mono"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
              >
                Guardar textos
              </button>
              {onManualCloudSync && (
                <button
                  type="button"
                  disabled={syncingCloud}
                  onClick={async () => {
                    setSyncingCloud(true);
                    try {
                      await onManualCloudSync();
                      flash('Todos los datos locales fueron sincronizados en la nube.');
                    } finally {
                      setSyncingCloud(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg border border-[#c9a24a]/60 bg-[#f6f3ec] dark:bg-[#1a2844] text-[#162642] dark:text-[#d9bb73] hover:bg-[#ebe5d8] dark:hover:bg-[#223457] disabled:opacity-50 text-xs font-semibold cursor-pointer"
                >
                  {syncingCloud ? 'Sincronizando...' : 'Sincronizar datos en la nube'}
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // NOTICIAS CRUD
  // ------------------------------------------------------------------
  if (tab === 'noticias') {
    const handleAdd = (event: FormEvent) => {
      event.preventDefault();
      if (!noticiaTitle.trim() || !noticiaResumen.trim()) return;
      onSaveNoticia(
        {
          id: `not-${Date.now()}`,
          titulo: noticiaTitle.trim(),
          resumen: noticiaResumen.trim(),
          contenido: noticiaContenido.trim() || noticiaResumen.trim(),
          categoria: noticiaCat.trim() || 'Académico',
          autor: noticiaAutor.trim() || 'Dirección Académica',
          fecha: new Date().toISOString().slice(0, 10),
          publicado: true,
        },
        true,
      );
      setNoticiaTitle('');
      setNoticiaResumen('');
      setNoticiaContenido('');
      flash('Noticia publicada en el portal.');
    };

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Gestión de Noticias
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Crea, oculta o elimina comunicados. Activa &quot;Mostrar Noticias&quot; en Inicio para exhibirlas.
          </p>
        </div>

        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form
          onSubmit={handleAdd}
          className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-5 bg-white dark:bg-[#121c30] mb-6 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Publicar nueva noticia
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Título del comunicado"
              value={noticiaTitle}
              onChange={(e) => setNoticiaTitle(e.target.value)}
              className="sm:col-span-2 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
            />
            <input
              type="text"
              placeholder="Categoría (ej. Campus)"
              value={noticiaCat}
              onChange={(e) => setNoticiaCat(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Resumen corto"
            value={noticiaResumen}
            onChange={(e) => setNoticiaResumen(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
          />
          <textarea
            rows={2}
            placeholder="Contenido completo (opcional)"
            value={noticiaContenido}
            onChange={(e) => setNoticiaContenido(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Autor o área emisora"
              value={noticiaAutor}
              onChange={(e) => setNoticiaAutor(e.target.value)}
              className="sm:w-64 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar noticia
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
          {state.noticias.map((n) => (
            <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {n.categoria} · <span className="font-mono tabular-nums">{n.fecha}</span> ·{' '}
                  <span
                    className={
                      n.publicado
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {n.publicado ? 'Publicada' : 'Oculta'}
                  </span>
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {n.titulo}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSaveNoticia({ ...n, publicado: !n.publicado }, false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {n.publicado ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {n.publicado ? 'Ocultar' : 'Publicar'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNoticia(n.id)}
                  aria-label="Eliminar noticia"
                  className="p-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // CURSOS CRUD — Sin selector de estado al crear; botón No iniciado/Iniciado al lado de Ocultar y Borrar;
  // editable al hacer clic o pulsar Editar
  // ------------------------------------------------------------------
  if (tab === 'cursos') {
    const handleAddCurso = (event: FormEvent) => {
      event.preventDefault();
      if (!cursoCodigo.trim() || !cursoNombre.trim() || !cursoCarrera.trim()) return;
      onSaveCurso(
        {
          id: `cur-${Date.now()}`,
          codigo: cursoCodigo.trim().toUpperCase(),
          nombre: cursoNombre.trim(),
          carrera: cursoCarrera,
          anio: cursoAnio || '1er Año',
          mes: cursoMes || 'Enero',
          docente: cursoDocente || 'Por asignar',
          horario: cursoHorario || DEFAULT_HORARIO,
          cupos: Math.max(1, Math.min(500, Number(cursoCupos) || 30)),
          inscritos: 0,
          descripcion: cursoDesc.trim() || 'Asignatura oficial mensual del plan de estudios.',
          publicado: true,
          estadoCurso: 'no_iniciado',
          notasPublicadas: false,
          notasBloqueadas: false,
          esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
        },
        true,
      );
      setCursoCodigo('');
      setCursoNombre('');
      setCursoDesc('');
      flash('Materia agregada como "No iniciado".');
    };

    const handleSaveEditedCurso = (event: FormEvent) => {
      event.preventDefault();
      if (!editingCurso || !editingCurso.codigo.trim() || !editingCurso.nombre.trim()) return;
      onSaveCurso(
        {
          ...editingCurso,
          codigo: editingCurso.codigo.trim().toUpperCase(),
          nombre: editingCurso.nombre.trim(),
          cupos: Math.max(1, Math.min(500, Number(editingCurso.cupos) || 30)),
        },
        false,
      );
      setEditingCurso(null);
      flash('Características del curso actualizadas.');
    };

    const handleToggleCourseStart = (curso: Curso) => {
      if (curso.estadoCurso === 'concluido') return;
      const nextStatus: CourseStatus =
        curso.estadoCurso === 'no_iniciado' ? 'en_curso' : 'no_iniciado';
      onSaveCurso({ ...curso, estadoCurso: nextStatus }, false);
      flash(
        nextStatus === 'en_curso'
          ? `"${curso.nombre}" marcada como Iniciada (En curso).`
          : `"${curso.nombre}" marcada como No iniciado.`,
      );
    };

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Gestión de Cursos
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Al crear un curso nace como <strong>No iniciado</strong>; usa el botón junto a <strong>Ocultar</strong> y <strong>Borrar</strong> para iniciarlo. Haz clic en <strong>Editar</strong> o sobre el curso para modificar sus características.
          </p>
        </div>

        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form
          onSubmit={handleAddCurso}
          className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-6 bg-white dark:bg-[#121c30] mb-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Registrar nueva materia mensual
          </h2>

          <MateriaCodeSelect
            id="c-codigo"
            codigoValue={cursoCodigo}
            nombreValue={cursoNombre}
            materias={state.catalogs.materias}
            onSelect={(codigo, nombre) => {
              setCursoCodigo(codigo);
              setCursoNombre(nombre);
            }}
            onAddMateria={onAddMateriaCatalog}
            onRemoveMateria={onRemoveMateriaCatalog}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <EditableSelect
              id="c-carrera"
              label="Carrera"
              helperText="Carrera a la que pertenece esta materia."
              value={cursoCarrera}
              options={state.catalogs.carreras}
              onChange={setCursoCarrera}
              onAddOption={(val) => onAddCatalogOption('carreras', val)}
              onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
              addPlaceholder="Ej. Ingeniería Civil"
              required
            />

            <EditableSelect
              id="c-anio"
              label="Año académico"
              helperText="Año del plan de estudios (1er a 5to Año)."
              value={cursoAnio}
              options={state.catalogs.anios}
              onChange={setCursoAnio}
              onAddOption={(val) => onAddCatalogOption('anios', val)}
              onRemoveOption={(val) => onRemoveCatalogOption('anios', val)}
              addPlaceholder="Ej. 6to Año"
              required
            />

            <EditableSelect
              id="c-mes"
              label="Mes en que se dicta"
              helperText="Mes asignado para esta materia."
              value={cursoMes}
              options={state.catalogs.meses}
              onChange={setCursoMes}
              onAddOption={(val) => onAddCatalogOption('meses', val)}
              onRemoveOption={(val) => onRemoveCatalogOption('meses', val)}
              addPlaceholder="Ej. Julio Especial"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <EditableSelect
              id="c-docente"
              label="Docente asignado"
              helperText="Profesor responsable de dictar y publicar notas."
              value={cursoDocente}
              options={state.catalogs.docentes}
              onChange={setCursoDocente}
              onAddOption={(val) => onAddCatalogOption('docentes', val)}
              onRemoveOption={(val) => onRemoveCatalogOption('docentes', val)}
              addPlaceholder="Nombre del docente"
            />

            <EditableSelect
              id="c-horario"
              label="Horario"
              helperText="Por defecto: Lunes a Viernes todo el día."
              value={cursoHorario}
              options={state.catalogs.horarios}
              onChange={setCursoHorario}
              onAddOption={(val) => onAddCatalogOption('horarios', val)}
              onRemoveOption={(val) => onRemoveCatalogOption('horarios', val)}
              addPlaceholder="Ej. Lunes a Viernes mañana"
            />

            <div className="space-y-1">
              <label htmlFor="c-cupos" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cupos máximos
              </label>
              <input
                id="c-cupos"
                type="number"
                min={1}
                max={500}
                value={cursoCupos}
                onChange={(e) => setCursoCupos(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm font-mono"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Cantidad máxima de alumnos inscritos.
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="c-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Descripción de la materia
            </label>
            <input
              id="c-desc"
              type="text"
              placeholder="Resumen breve de lo que se verá en la asignatura"
              value={cursoDesc}
              onChange={(e) => setCursoDesc(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Guardar curso
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
          {state.cursos.map((c) => {
            const st = COURSE_STATUS_META[c.estadoCurso];
            const isConcluido = c.estadoCurso === 'concluido';
            return (
              <div
                key={c.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setEditingCurso({ ...c })}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">{c.codigo}</span> · {c.carrera} · {c.anio} · {c.mes} ·{' '}
                    <span className={`font-semibold ${st.className}`}>{st.label}</span>
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {c.nombre}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {c.docente} · {c.horario} ·{' '}
                    <span className="font-mono tabular-nums">
                      {c.inscritos}/{c.cupos} cupos
                    </span>
                  </p>
                </button>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingCurso({ ...c })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>

                  {isConcluido ? (
                    <span className="px-3 py-1.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                      Concluido
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleCourseStart(c)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                        c.estadoCurso === 'en_curso'
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100/70'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70'
                      }`}
                    >
                      {c.estadoCurso === 'en_curso' ? 'Iniciado' : 'No iniciado'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSaveCurso({ ...c, publicado: !c.publicado }, false)}
                    className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {c.publicado ? 'Ocultar' : 'Mostrar'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteCurso(c.id)}
                    aria-label="Eliminar curso"
                    className="p-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Edit Curso Modal */}
        {editingCurso && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-2xl w-full bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Editar características del curso
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingCurso(null)}
                  className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEditedCurso} className="p-6 space-y-4">
                <MateriaCodeSelect
                  id="ec-codigo"
                  codigoValue={editingCurso.codigo}
                  nombreValue={editingCurso.nombre}
                  materias={state.catalogs.materias}
                  onSelect={(codigo, nombre) =>
                    setEditingCurso({ ...editingCurso, codigo, nombre })
                  }
                  onAddMateria={onAddMateriaCatalog}
                  onRemoveMateria={onRemoveMateriaCatalog}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <EditableSelect
                    id="ec-carrera"
                    label="Carrera"
                    value={editingCurso.carrera}
                    options={state.catalogs.carreras}
                    onChange={(val) => setEditingCurso({ ...editingCurso, carrera: val })}
                    onAddOption={(val) => onAddCatalogOption('carreras', val)}
                    onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
                  />
                  <EditableSelect
                    id="ec-anio"
                    label="Año"
                    value={editingCurso.anio}
                    options={state.catalogs.anios}
                    onChange={(val) => setEditingCurso({ ...editingCurso, anio: val })}
                    onAddOption={(val) => onAddCatalogOption('anios', val)}
                    onRemoveOption={(val) => onRemoveCatalogOption('anios', val)}
                  />
                  <EditableSelect
                    id="ec-mes"
                    label="Mes"
                    value={editingCurso.mes}
                    options={state.catalogs.meses}
                    onChange={(val) => setEditingCurso({ ...editingCurso, mes: val })}
                    onAddOption={(val) => onAddCatalogOption('meses', val)}
                    onRemoveOption={(val) => onRemoveCatalogOption('meses', val)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <EditableSelect
                    id="ec-docente"
                    label="Docente"
                    value={editingCurso.docente}
                    options={state.catalogs.docentes}
                    onChange={(val) => setEditingCurso({ ...editingCurso, docente: val })}
                    onAddOption={(val) => onAddCatalogOption('docentes', val)}
                    onRemoveOption={(val) => onRemoveCatalogOption('docentes', val)}
                  />
                  <EditableSelect
                    id="ec-horario"
                    label="Horario"
                    value={editingCurso.horario}
                    options={state.catalogs.horarios}
                    onChange={(val) => setEditingCurso({ ...editingCurso, horario: val })}
                    onAddOption={(val) => onAddCatalogOption('horarios', val)}
                    onRemoveOption={(val) => onRemoveCatalogOption('horarios', val)}
                  />
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Cupos máximos
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={editingCurso.cupos}
                      onChange={(e) =>
                        setEditingCurso({ ...editingCurso, cupos: Number(e.target.value) })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={editingCurso.descripcion}
                    onChange={(e) =>
                      setEditingCurso({ ...editingCurso, descripcion: e.target.value })
                    }
                    className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#e4dccb] dark:border-[#1e2d48]">
                  <button
                    type="button"
                    onClick={() => setEditingCurso(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
                  >
                    Guardar cambios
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
  // USUARIOS — Sin Año; clic en un usuario permite editar toda su información
  // ------------------------------------------------------------------
  if (tab === 'usuarios') {
    const handleAddExtraCarrera = (carrera: string) => {
      if (!carrera || carrera === uCarrera || uCarrerasExtra.includes(carrera)) return;
      setUCarrerasExtra((prev) => [...prev, carrera]);
    };

    const handleAddUser = async (event: FormEvent) => {
      event.preventDefault();
      if (!uNombre.trim() || !uUsuario.trim() || uClave.length < 4) return;
      const prefix =
        uRole === UserRole.ALUMNO ? 'UPR-2026' : uRole === UserRole.DOCENTE ? 'DOC' : 'ADM';
      const allCarreras = Array.from(new Set([uCarrera, ...uCarrerasExtra].filter(Boolean)));
      await onCreateUser(
        {
          nombre: uNombre.trim(),
          usuario: uUsuario.trim().toLowerCase(),
          email: uEmail.trim() || '',
          codigo: `${prefix}-${String(Math.floor(100 + Math.random() * 899))}`,
          carrera: uCarrera || state.catalogs.carreras[0] || 'Dirección Académica',
          carreras: allCarreras,
          role: uRole,
          telefono: '',
          avatarStyle: 'silhouette',
          avatarColor: '#162642',
          authSource: 'local',
        },
        uClave,
      );
      if (uRole === UserRole.DOCENTE && uNombre.trim()) {
        onAddCatalogOption('docentes', uNombre.trim());
      }
      setUNombre('');
      setUUsuario('');
      setUClave('');
      setUEmail('');
      setUCarrerasExtra([]);
      flash('Cuenta de usuario registrada.');
    };

    const openEditUser = (u: PortalUser) => {
      const list = u.carreras && u.carreras.length > 0 ? u.carreras : [u.carrera];
      setEditingUser({
        id: u.id,
        nombre: u.nombre,
        usuario: u.usuario,
        email: u.email,
        role: u.role,
        carrera: u.carrera,
        carrerasExtra: list.filter((c) => c !== u.carrera),
        newPassword: '',
      });
    };

    const handleSaveEditedUser = async (event: FormEvent) => {
      event.preventDefault();
      if (!editingUser || !editingUser.nombre.trim() || !editingUser.usuario.trim()) return;
      const allCarreras = Array.from(
        new Set([editingUser.carrera, ...editingUser.carrerasExtra].filter(Boolean)),
      );
      await onUpdateUser(
        editingUser.id,
        {
          nombre: editingUser.nombre.trim(),
          usuario: editingUser.usuario.trim().toLowerCase(),
          email: editingUser.email.trim(),
          role: editingUser.role,
          carrera: editingUser.carrera,
          carreras: allCarreras,
        },
        editingUser.newPassword.trim() || undefined,
      );
      setEditingUser(null);
      flash('Información del usuario actualizada.');
    };

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Usuarios</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Crea cuentas y haz clic sobre cualquier usuario de la tabla para modificar su información.
          </p>
        </div>

        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form
          onSubmit={handleAddUser}
          className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-6 bg-white dark:bg-[#121c30] mb-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Crear nuevo usuario
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="u-nombre" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nombre completo
              </label>
              <input
                id="u-nombre"
                type="text"
                required
                placeholder="Ej. Ana Lucía Torres"
                value={uNombre}
                onChange={(e) => setUNombre(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="u-rol" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Rol en el portal
              </label>
              <select
                id="u-rol"
                value={uRole}
                onChange={(e) => setURole(e.target.value as UserRole)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label htmlFor="u-usuario" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Usuario (inicio de sesión)
              </label>
              <input
                id="u-usuario"
                type="text"
                required
                placeholder="Ej. atorres"
                value={uUsuario}
                onChange={(e) => setUUsuario(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="u-clave" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Contraseña inicial
              </label>
              <input
                id="u-clave"
                type="password"
                required
                minLength={4}
                placeholder="Mínimo 4 caracteres"
                value={uClave}
                onChange={(e) => setUClave(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="u-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Correo electrónico (opcional)
              </label>
              <input
                id="u-email"
                type="email"
                placeholder="Opcional: correo@upr.edu.bo"
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
              />
            </div>
          </div>

          <EditableSelect
            id="u-carrera"
            label="Carrera o área principal"
            helperText="Usa + para añadir una nueva carrera o la papelera para quitarla."
            value={uCarrera}
            options={state.catalogs.carreras}
            onChange={setUCarrera}
            onAddOption={(val) => onAddCatalogOption('carreras', val)}
            onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
            addPlaceholder="Nueva carrera o facultad"
          />

          {uRole === UserRole.ALUMNO && state.catalogs.carreras.length > 1 && (
            <div className="pt-1 space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Carreras adicionales del alumno (si estudia o cursó más de una)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {state.catalogs.carreras
                  .filter((c) => c !== uCarrera)
                  .map((carrera) => {
                    const selected = uCarrerasExtra.includes(carrera);
                    return (
                      <button
                        key={carrera}
                        type="button"
                        onClick={() =>
                          selected
                            ? setUCarrerasExtra((prev) => prev.filter((item) => item !== carrera))
                            : handleAddExtraCarrera(carrera)
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#162642] border-[#162642] text-white'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {selected ? `✓ ${carrera}` : `+ ${carrera}`}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar usuario
            </button>
          </div>
        </form>

        <div className="overflow-x-auto border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Nombre</th>
                <th className="py-3 px-4">Usuario</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Carrera(s)</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] text-sm">
              {state.users.map((u) => {
                const carrerasList = u.carreras && u.carreras.length > 0 ? u.carreras : [u.carrera];
                return (
                  <tr
                    key={u.id}
                    onClick={() => openEditUser(u)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-medium">{u.nombre}</td>
                    <td className="py-3 px-4 font-mono text-xs">{u.usuario}</td>
                    <td className="py-3 px-4 text-xs capitalize font-semibold text-[#162642] dark:text-[#d9bb73]">
                      {u.role}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {carrerasList.join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditUser(u);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                        {u.id !== 'u-gestor-01' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteUser(u.id);
                            }}
                            aria-label={`Eliminar ${u.nombre}`}
                            className="p-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Edit Usuario Modal */}
        {editingUser && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-lg w-full bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Editar información de usuario
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEditedUser} className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    required
                    value={editingUser.nombre}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, nombre: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Usuario
                    </label>
                    <input
                      type="text"
                      required
                      value={editingUser.usuario}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, usuario: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Rol
                    </label>
                    <select
                      value={editingUser.role}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, role: e.target.value as UserRole })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Nueva contraseña (opcional)
                    </label>
                    <input
                      type="password"
                      minLength={4}
                      placeholder="Dejar vacío para mantener"
                      value={editingUser.newPassword}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, newPassword: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Correo (opcional)
                    </label>
                    <input
                      type="email"
                      value={editingUser.email}
                      onChange={(e) =>
                        setEditingUser({ ...editingUser, email: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm"
                    />
                  </div>
                </div>

                <EditableSelect
                  id="eu-carrera"
                  label="Carrera o área principal"
                  value={editingUser.carrera}
                  options={state.catalogs.carreras}
                  onChange={(val) => setEditingUser({ ...editingUser, carrera: val })}
                  onAddOption={(val) => onAddCatalogOption('carreras', val)}
                  onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
                />

                {editingUser.role === UserRole.ALUMNO && state.catalogs.carreras.length > 1 && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Carreras adicionales
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {state.catalogs.carreras
                        .filter((c) => c !== editingUser.carrera)
                        .map((carrera) => {
                          const selected = editingUser.carrerasExtra.includes(carrera);
                          return (
                            <button
                              key={carrera}
                              type="button"
                              onClick={() =>
                                setEditingUser({
                                  ...editingUser,
                                  carrerasExtra: selected
                                    ? editingUser.carrerasExtra.filter((c) => c !== carrera)
                                    : [...editingUser.carrerasExtra, carrera],
                                })
                              }
                              className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                selected
                                  ? 'bg-[#162642] border-[#162642] text-white'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {selected ? `✓ ${carrera}` : `+ ${carrera}`}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-[#e4dccb] dark:border-[#1e2d48]">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
                  >
                    Guardar cambios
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
  // SOLICITUDES — Aceptar / Rechazar solicitudes de modificación de notas
  // ------------------------------------------------------------------
  if (tab === 'solicitudes') {
    const pendientes = state.solicitudesModificacion.filter((s) => s.estado === 'pendiente');
    const historial = state.solicitudesModificacion.filter((s) => s.estado !== 'pendiente');

    return (
      <div className="max-w-5xl mx-auto">
        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Solicitudes de Modificación
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Revisa las solicitudes enviadas por docentes para corregir notas ya publicadas. Al <strong>Aceptar</strong>, se desbloquea la materia para el docente.
          </p>
        </div>

        {notice && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <section className="mb-8">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Pendientes ({pendientes.length})
          </h2>
          {pendientes.length === 0 ? (
            <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay solicitudes pendientes en este momento.
            </div>
          ) : (
            <div className="space-y-4">
              {pendientes.map((sol) => (
                <article
                  key={sol.id}
                  className="border border-amber-200 dark:border-amber-900/70 rounded-xl p-5 bg-amber-50/40 dark:bg-amber-950/20 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{sol.cursoCodigo}</span> · {sol.docenteNombre} ·{' '}
                        <span className="font-mono tabular-nums">{sol.fecha}</span>
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {sol.cursoNombre}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      Pendiente
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-lg p-3">
                    {sol.motivo}
                  </p>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      placeholder="Observación o respuesta (opcional)"
                      value={respuestas[sol.id] || ''}
                      onChange={(e) =>
                        setRespuestas((prev) => ({ ...prev, [sol.id]: e.target.value }))
                      }
                      className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onResolveSolicitud(sol.id, 'aceptada', (respuestas[sol.id] || '').trim());
                          flash(`Solicitud aceptada: se desbloqueó ${sol.cursoCodigo}.`);
                        }}
                        className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Aceptar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResolveSolicitud(sol.id, 'rechazada', (respuestas[sol.id] || '').trim());
                          flash('Solicitud rechazada. Las notas continúan bloqueadas.');
                        }}
                        className="px-4 py-2 rounded-lg border border-red-300 dark:border-red-900/70 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {historial.length > 0 && (
          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
              Historial de resoluciones
            </h2>
            <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
              {historial.map((sol) => (
                <div key={sol.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{sol.cursoCodigo}</span> · {sol.docenteNombre} ·{' '}
                      <span className="font-mono tabular-nums">{sol.fecha}</span>
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sol.cursoNombre}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Motivo: {sol.motivo}
                      {sol.respuestaGestor ? ` · Respuesta: ${sol.respuestaGestor}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      sol.estado === 'aceptada'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {sol.estado === 'aceptada' ? 'Aceptada' : 'Rechazada'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // REGISTROS
  // ------------------------------------------------------------------
  const alumnos = state.users.filter((u) => u.role === UserRole.ALUMNO);

  if (selectedAlumnoView) {
    const alumno = alumnos.find((a) => a.id === selectedAlumnoView.userId);
    const { carrera } = selectedAlumnoView;
    const yearsToShow = Array.from(new Set([...ACADEMIC_YEARS, ...state.catalogs.anios]));

    const materiasDelAnio = state.cursos.filter(
      (c) =>
        c.carrera.toLowerCase() === carrera.toLowerCase() &&
        c.anio.toLowerCase() === selectedYear.toLowerCase(),
    );

    const alumnoRegs = state.registros.filter(
      (r) =>
        r.userId === selectedAlumnoView.userId &&
        r.carrera.toLowerCase() === carrera.toLowerCase() &&
        r.anio.toLowerCase() === selectedYear.toLowerCase(),
    );

    const regByCourseId = new Map(alumnoRegs.map((r) => [r.cursoId, r]));

    return (
      <div className="max-w-5xl mx-auto">
        <button
          type="button"
          onClick={() => setSelectedAlumnoView(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162642] dark:text-[#d9bb73] hover:underline mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver a Registros
        </button>

        <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {alumno?.nombre || 'Estudiante'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {carrera} · Selecciona el año académico para revisar todas las materias y su estado.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seleccionar año académico"
          className="flex flex-wrap items-center gap-2 mb-6"
        >
          {yearsToShow.slice(0, 5).map((anio) => {
            const active = selectedYear === anio;
            return (
              <button
                key={anio}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedYear(anio)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#162642] border-[#162642] text-white'
                    : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {anio}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Materia</th>
                <th className="py-3 px-4">Mes</th>
                <th className="py-3 px-4 text-right">Nota Final</th>
                <th className="py-3 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] text-sm">
              {materiasDelAnio.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No hay materias registradas en el plan de <strong>{carrera}</strong> para <strong>{selectedYear}</strong>. Puedes crearlas desde la sección Cursos.
                  </td>
                </tr>
              ) : (
                materiasDelAnio.map((materia) => {
                  const reg = regByCourseId.get(materia.id);
                  const nota =
                    reg && reg.estadoDocente !== 'retirado'
                      ? typeof reg.nota === 'number'
                        ? reg.nota
                        : null
                      : null;

                  let estadoTexto = 'Sin estado';
                  let estadoClass = 'text-slate-400 dark:text-slate-500';
                  if (reg) {
                    const effective = reg.publicado ? reg.estado : reg.estadoDocente;
                    if (effective === 'aprobado') {
                      estadoTexto = reg.publicado ? 'Aprobado' : 'Aprobado (sin publicar)';
                      estadoClass = 'text-emerald-700 dark:text-emerald-400 font-semibold';
                    } else if (effective === 'reprobado') {
                      estadoTexto = reg.publicado ? 'Reprobado' : 'Reprobado (sin publicar)';
                      estadoClass = 'text-red-700 dark:text-red-400 font-semibold';
                    } else if (effective === 'retirado') {
                      estadoTexto = 'Retirado';
                      estadoClass = 'text-slate-500 dark:text-slate-400 font-semibold';
                    } else {
                      estadoTexto = 'En curso';
                      estadoClass = 'text-amber-700 dark:text-amber-400 font-semibold';
                    }
                  }

                  return (
                    <tr key={materia.id}>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                        {materia.codigo}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {materia.nombre}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {materia.mes}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {nota !== null ? (
                          nota
                        ) : (
                          <span className="font-sans font-normal text-xs text-slate-400">
                            Sin nota
                          </span>
                        )}
                      </td>
                      <td className={`py-3 px-4 text-xs ${estadoClass}`}>{estadoTexto}</td>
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

  return (
    <div className="max-w-5xl mx-auto">
      <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Registros</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Selecciona <strong>Ver notas</strong> junto a la carrera del alumno para revisar su avance de 1er a 5to año.
        </p>
      </div>

      <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
        {alumnos.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No hay alumnos registrados todavía.
          </div>
        ) : (
          alumnos.map((alumno) => {
            const carrerasList = Array.from(
              new Set(
                [
                  ...(alumno.carreras && alumno.carreras.length > 0
                    ? alumno.carreras
                    : [alumno.carrera]),
                  ...state.registros
                    .filter((r) => r.userId === alumno.id)
                    .map((r) => r.carrera),
                ].filter(Boolean),
              ),
            );

            return (
              <div key={alumno.id} className="p-5 flex flex-col gap-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {alumno.nombre}
                </h2>
                <div className="space-y-2">
                  {carrerasList.map((carrera) => (
                    <div
                      key={carrera}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 px-3.5 rounded-lg bg-[#f6f3ec] dark:bg-slate-800/60"
                    >
                      <span className="text-sm text-slate-800 dark:text-slate-200">{carrera}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedYear(ACADEMIC_YEARS[0]);
                          setSelectedAlumnoView({ userId: alumno.id, carrera });
                        }}
                        className="px-4 py-1.5 rounded-md bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto cursor-pointer"
                      >
                        Ver notas
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
