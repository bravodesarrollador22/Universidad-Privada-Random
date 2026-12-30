import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EditableSelect } from './EditableSelect';
import { MateriaCodeSelect } from './MateriaCodeSelect';
import {
  exportCursosSpreadsheet,
  exportTemplateSpreadsheet,
  ParsedCourseRow,
  parseCoursesSpreadsheet,
  SpreadsheetParseResult,
  UNASSIGNED_LABEL,
} from '../utils/courseSpreadsheet';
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
  getUserCareers,
  normalizeCareerKey,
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
  onImportCourses: (options: {
    rows: ParsedCourseRow[];
    createCourses: boolean;
    defaultCarrera: string;
  }) => { materiasAdded: number; cursosCreated: number; cursosUpdated: number };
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
  onImportCourses,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onResolveSolicitud,
}: GestorViewsProps) {
  const [notice, setNotice] = useState<string | null>(null);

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

  // Spreadsheet import/export state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importResult, setImportResult] = useState<SpreadsheetParseResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importParsing, setImportParsing] = useState(false);
  const [importCreateCourses, setImportCreateCourses] = useState(true);
  const [importDefaultCarrera, setImportDefaultCarrera] = useState('');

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

  // Filter panels & values for Cursos, Usuarios, and Registros
  const [showCursosFilter, setShowCursosFilter] = useState(false);
  const [cursoFilterSearch, setCursoFilterSearch] = useState('');
  const [cursoFilterCarrera, setCursoFilterCarrera] = useState('todas');
  const [cursoFilterAnio, setCursoFilterAnio] = useState('todos');
  const [cursoFilterMes, setCursoFilterMes] = useState('todos');
  const [cursoFilterDocente, setCursoFilterDocente] = useState('todos');
  const [cursoFilterEstado, setCursoFilterEstado] = useState('todos');
  const [cursoFilterVisibilidad, setCursoFilterVisibilidad] = useState('todos');

  const [showUsuariosFilter, setShowUsuariosFilter] = useState(false);
  const [usuarioFilterSearch, setUsuarioFilterSearch] = useState('');
  const [usuarioFilterRol, setUsuarioFilterRol] = useState('todos');
  const [usuarioFilterCarrera, setUsuarioFilterCarrera] = useState('todas');

  const [showRegistrosFilter, setShowRegistrosFilter] = useState(false);
  const [registroFilterSearch, setRegistroFilterSearch] = useState('');
  const [registroFilterCarrera, setRegistroFilterCarrera] = useState('todas');
  const [showAlumnoRegFilter, setShowAlumnoRegFilter] = useState(false);
  const [alumnoRegFilterSearch, setAlumnoRegFilterSearch] = useState('');
  const [alumnoRegFilterMes, setAlumnoRegFilterMes] = useState('todos');
  const [alumnoRegFilterEstado, setAlumnoRegFilterEstado] = useState('todos');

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

    const handleSpreadsheetSelected = async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      setImportError(null);
      setImportParsing(true);
      try {
        const parsed = await parseCoursesSpreadsheet(file);
        if (parsed.rows.length === 0) {
          setImportError(
            'No se encontraron filas válidas con "Código" y "Nombre de materia". Verifica el archivo e intenta de nuevo.',
          );
          setImportResult(null);
        } else {
          setImportFileName(file.name);
          setImportDefaultCarrera('');
          setImportCreateCourses(true);
          setImportResult(parsed);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo leer la hoja de cálculo. Usa formato .xlsx, .xls o .csv.';
        setImportError(message);
        setImportResult(null);
      } finally {
        setImportParsing(false);
      }
    };

    const handleConfirmImport = () => {
      if (!importResult) return;
      const summary = onImportCourses({
        rows: importResult.rows,
        createCourses: importCreateCourses,
        defaultCarrera: importDefaultCarrera,
      });
      setImportResult(null);
      setImportFileName('');
      setImportError(null);
      if (importCreateCourses) {
        flash(
          `Importación completa: ${summary.materiasAdded} códigos nuevos, ${summary.cursosCreated} cursos creados, ${summary.cursosUpdated} cursos actualizados.`,
        );
      } else {
        flash(
          `Importación completa: ${summary.materiasAdded} códigos y nombres registrados en "Código de materia".`,
        );
      }
    };

    const hasRowsWithoutCarrera = Boolean(
      importResult?.rows.some((r) => !r.hasExplicitCarrera),
    );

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

        {importError && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-800 dark:text-red-300 flex items-center justify-between gap-3">
            <span>{importError}</span>
            <button
              type="button"
              onClick={() => setImportError(null)}
              aria-label="Cerrar aviso"
              className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-white dark:bg-[#121c30] mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#f6f3ec] dark:bg-[#1a2844] flex items-center justify-center shrink-0 text-[#162642] dark:text-[#d9bb73]">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Hoja de cálculo de materias
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Sube un archivo <strong>.xlsx</strong>, <strong>.xls</strong> o <strong>.csv</strong> con código, nombre, carrera, año y docente para registrarlos automáticamente. Los datos vacíos quedan en <strong>Por asignar</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleSpreadsheetSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => exportTemplateSpreadsheet()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Plantilla
            </button>
            <button
              type="button"
              disabled={state.cursos.length === 0}
              onClick={() => exportCursosSpreadsheet([...state.cursos].reverse())}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
            <button
              type="button"
              disabled={importParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {importParsing ? 'Leyendo...' : 'Importar hoja'}
            </button>
          </div>
        </div>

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

        {(() => {
          const allCursoCarreras = Array.from(
            new Set([...state.catalogs.carreras, ...state.cursos.map((c) => c.carrera)].filter(Boolean)),
          );
          const allCursoAnios = Array.from(
            new Set([...state.catalogs.anios, ...state.cursos.map((c) => c.anio)].filter(Boolean)),
          );
          const allCursoMeses = Array.from(
            new Set([...state.catalogs.meses, ...state.cursos.map((c) => c.mes)].filter(Boolean)),
          );
          const allCursoDocentes = Array.from(
            new Set([...state.catalogs.docentes, ...state.cursos.map((c) => c.docente)].filter(Boolean)),
          );

          const activeCursosFilters =
            (cursoFilterSearch.trim() ? 1 : 0) +
            (cursoFilterCarrera !== 'todas' ? 1 : 0) +
            (cursoFilterAnio !== 'todos' ? 1 : 0) +
            (cursoFilterMes !== 'todos' ? 1 : 0) +
            (cursoFilterDocente !== 'todos' ? 1 : 0) +
            (cursoFilterEstado !== 'todos' ? 1 : 0) +
            (cursoFilterVisibilidad !== 'todos' ? 1 : 0);

          const activeUsersByCourse = new Map<string, Set<string>>();
          for (const r of state.registros) {
            if (r.estado === 'retirado' || r.estadoDocente === 'retirado') continue;
            let set = activeUsersByCourse.get(r.cursoId);
            if (!set) {
              set = new Set<string>();
              activeUsersByCourse.set(r.cursoId, set);
            }
            set.add(r.userId);
          }

          const getEnrolledCount = (c: Curso) =>
            Math.max(c.inscritos || 0, activeUsersByCourse.get(c.id)?.size || 0);

          const filteredCursos = [...state.cursos]
            .reverse()
            .filter((c) => {
              if (cursoFilterCarrera !== 'todas' && c.carrera !== cursoFilterCarrera) return false;
              if (cursoFilterAnio !== 'todos' && c.anio !== cursoFilterAnio) return false;
              if (cursoFilterMes !== 'todos' && c.mes !== cursoFilterMes) return false;
              if (cursoFilterDocente !== 'todos' && c.docente !== cursoFilterDocente) return false;
              if (cursoFilterEstado !== 'todos' && c.estadoCurso !== cursoFilterEstado) return false;
              if (cursoFilterVisibilidad === 'visibles' && !c.publicado) return false;
              if (cursoFilterVisibilidad === 'ocultos' && c.publicado) return false;
              const term = cursoFilterSearch.trim().toLowerCase();
              if (term) {
                return (
                  c.codigo.toLowerCase().includes(term) ||
                  c.nombre.toLowerCase().includes(term) ||
                  c.docente.toLowerCase().includes(term) ||
                  c.carrera.toLowerCase().includes(term)
                );
              }
              return true;
            })
            .sort((a, b) => {
              const countA = getEnrolledCount(a);
              const countB = getEnrolledCount(b);
              const hasA = countA > 0;
              const hasB = countB > 0;
              const priority = (c: Curso, hasStudents: boolean) => {
                if (!hasStudents) return 2;
                return c.estadoCurso === 'no_iniciado' ? 0 : 1;
              };
              const pDiff = priority(a, hasA) - priority(b, hasB);
              if (pDiff !== 0) return pDiff;
              if (hasA && hasB && countB !== countA) return countB - countA;
              return 0;
            });

          const clearCursosFilters = () => {
            setCursoFilterSearch('');
            setCursoFilterCarrera('todas');
            setCursoFilterAnio('todos');
            setCursoFilterMes('todos');
            setCursoFilterDocente('todos');
            setCursoFilterEstado('todos');
            setCursoFilterVisibilidad('todos');
          };

          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredCursos.length} de {state.cursos.length} materias
                </p>
                <div className="flex items-center gap-2">
                  {activeCursosFilters > 0 && (
                    <button
                      type="button"
                      onClick={clearCursosFilters}
                      className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCursosFilter((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      showCursosFilter || activeCursosFilters > 0
                        ? 'bg-[#162642] border-[#162642] text-white'
                        : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filtrar{activeCursosFilters > 0 ? ` (${activeCursosFilters})` : ''}</span>
                  </button>
                </div>
              </div>

              {showCursosFilter && (
                <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1 sm:col-span-2 lg:col-span-2">
                    <label htmlFor="cf-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Buscar
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="cf-search"
                        type="text"
                        value={cursoFilterSearch}
                        onChange={(e) => setCursoFilterSearch(e.target.value)}
                        placeholder="Código, materia o docente"
                        className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-carrera" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Carrera
                    </label>
                    <select
                      id="cf-carrera"
                      value={cursoFilterCarrera}
                      onChange={(e) => setCursoFilterCarrera(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todas">Todas</option>
                      {allCursoCarreras.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-anio" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Año
                    </label>
                    <select
                      id="cf-anio"
                      value={cursoFilterAnio}
                      onChange={(e) => setCursoFilterAnio(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      {allCursoAnios.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-mes" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Mes
                    </label>
                    <select
                      id="cf-mes"
                      value={cursoFilterMes}
                      onChange={(e) => setCursoFilterMes(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      {allCursoMeses.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-docente" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Docente
                    </label>
                    <select
                      id="cf-docente"
                      value={cursoFilterDocente}
                      onChange={(e) => setCursoFilterDocente(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      {allCursoDocentes.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Estado
                    </label>
                    <select
                      id="cf-estado"
                      value={cursoFilterEstado}
                      onChange={(e) => setCursoFilterEstado(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      <option value="no_iniciado">No iniciado</option>
                      <option value="en_curso">Iniciado</option>
                      <option value="concluido">Concluido</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cf-visibilidad" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Visibilidad
                    </label>
                    <select
                      id="cf-visibilidad"
                      value={cursoFilterVisibilidad}
                      onChange={(e) => setCursoFilterVisibilidad(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      <option value="visibles">Visibles</option>
                      <option value="ocultos">Ocultos</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
                {filteredCursos.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No hay cursos que coincidan con los filtros seleccionados.
                  </div>
                ) : (
                  filteredCursos.map((c) => {
                    const st = COURSE_STATUS_META[c.estadoCurso];
                    const isConcluido = c.estadoCurso === 'concluido';
                    const enrolledCount = getEnrolledCount(c);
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
                            <span
                              className={`font-mono tabular-nums ${
                                enrolledCount > 0
                                  ? 'font-semibold text-[#162642] dark:text-[#d9bb73]'
                                  : ''
                              }`}
                            >
                              {enrolledCount}/{c.cupos} cupos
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
                  })
                )}
              </div>
            </>
          );
        })()}

        {/* Spreadsheet Import Preview Modal */}
        {importResult && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-5xl w-full bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    Vista previa: {importFileName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Hoja &quot;{importResult.sheetName}&quot; · {importResult.rows.length} materias detectadas
                    {importResult.skippedRows > 0
                      ? ` · ${importResult.skippedRows} filas incompletas omitidas`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportResult(null)}
                  aria-label="Cerrar vista previa"
                  className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start bg-[#f6f3ec]/60 dark:bg-[#0c1322]/60 border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4">
                  <div className="space-y-2.5 text-xs">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={importCreateCourses}
                        onChange={(e) => setImportCreateCourses(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span className="text-slate-700 dark:text-slate-200">
                        <strong>Crear o actualizar cursos automáticamente</strong> (los cursos nuevos nacen como <em>No iniciado</em> y los datos vacíos quedan en <em>{UNASSIGNED_LABEL}</em>).
                      </span>
                    </label>
                    {importCreateCourses && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Si una materia ya existe en la misma carrera (mismo código y carrera), <strong>se actualiza sin duplicarse</strong> y conserva sus inscritos, notas y estado.
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Todos los códigos y nombres se registran automáticamente en el selector de <strong>Código de materia</strong>.
                    </p>
                  </div>

                  {hasRowsWithoutCarrera && (
                    <div className="space-y-1">
                      <label
                        htmlFor="import-default-carrera"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Carrera para filas sin carrera en la hoja
                      </label>
                      <input
                        id="import-default-carrera"
                        type="text"
                        list="import-carreras-list"
                        value={importDefaultCarrera}
                        onChange={(e) => setImportDefaultCarrera(e.target.value)}
                        placeholder={UNASSIGNED_LABEL}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                      />
                      <datalist id="import-carreras-list">
                        {state.catalogs.carreras.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Si lo dejas vacío, se guardará como <strong>{UNASSIGNED_LABEL}</strong>.
                      </p>
                    </div>
                  )}
                </div>

                <div className="max-h-80 overflow-auto border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#f6f3ec] dark:bg-[#1a2844] text-slate-700 dark:text-slate-200 border-b border-[#e4dccb] dark:border-[#1e2d48]">
                      <tr>
                        {importCreateCourses && (
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Acción</th>
                        )}
                        <th className="py-2.5 px-3 font-semibold">Código</th>
                        <th className="py-2.5 px-3 font-semibold">Nombre de materia</th>
                        <th className="py-2.5 px-3 font-semibold">Carrera</th>
                        <th className="py-2.5 px-3 font-semibold">Año</th>
                        <th className="py-2.5 px-3 font-semibold">Mes</th>
                        <th className="py-2.5 px-3 font-semibold">Docente</th>
                        <th className="py-2.5 px-3 font-semibold">Horario</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Cupos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48]">
                      {(() => {
                        const existingKeys = new Set(
                          state.cursos.map(
                            (c) => `${c.codigo.toUpperCase()}||${c.carrera.toLowerCase()}`,
                          ),
                        );
                        const seenKeys = new Set<string>();
                        return importResult.rows.map((row) => {
                          const carreraPreview = row.hasExplicitCarrera
                            ? row.carrera
                            : importDefaultCarrera.trim() || UNASSIGNED_LABEL;
                          const key = `${row.codigo.toUpperCase()}||${carreraPreview.toLowerCase()}`;
                          const isUpdate = existingKeys.has(key) || seenKeys.has(key);
                          seenKeys.add(key);
                          return (
                            <tr key={`${row.rowIndex}-${row.codigo}`} className="bg-white dark:bg-[#0c1322]">
                              {importCreateCourses && (
                                <td className="py-2 px-3 whitespace-nowrap">
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      isUpdate
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {isUpdate ? 'Actualizar' : 'Nuevo'}
                                  </span>
                                </td>
                              )}
                              <td className="py-2 px-3 font-mono font-semibold whitespace-nowrap">
                                {row.codigo}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {row.nombre}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                {carreraPreview}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {row.anio}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {row.mes}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                {row.docente}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                {row.horario}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                                {row.cupos}
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setImportResult(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Importar y registrar ({importResult.rows.length})
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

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
    const dedupeCareers = (list: string[]): string[] => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of list) {
        const trimmed = (item || '').trim();
        if (!trimmed) continue;
        const key = normalizeCareerKey(trimmed);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(trimmed);
      }
      return out;
    };

    const handleAddExtraCarrera = (carrera: string) => {
      const targetKey = normalizeCareerKey(carrera);
      if (!targetKey || targetKey === normalizeCareerKey(uCarrera)) return;
      if (uCarrerasExtra.some((item) => normalizeCareerKey(item) === targetKey)) return;
      setUCarrerasExtra((prev) => [...prev, carrera]);
    };

    const handleAddUser = async (event: FormEvent) => {
      event.preventDefault();
      if (!uNombre.trim() || !uUsuario.trim() || uClave.length < 4) return;
      const prefix =
        uRole === UserRole.ALUMNO ? 'UPR-2026' : uRole === UserRole.DOCENTE ? 'DOC' : 'ADM';
      const primaryCarrera = uCarrera || state.catalogs.carreras[0] || 'Dirección Académica';
      const allCarreras = dedupeCareers([primaryCarrera, ...uCarrerasExtra]);
      await onCreateUser(
        {
          nombre: uNombre.trim(),
          usuario: uUsuario.trim().toLowerCase(),
          email: uEmail.trim() || '',
          codigo: `${prefix}-${String(Math.floor(100 + Math.random() * 899))}`,
          carrera: primaryCarrera,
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
      const list = getUserCareers(u);
      const primaryCarrera =
        list.find((c) => normalizeCareerKey(c) === normalizeCareerKey(u.carrera)) ||
        list[0] ||
        u.carrera;
      const primaryKey = normalizeCareerKey(primaryCarrera);
      setEditingUser({
        id: u.id,
        nombre: u.nombre,
        usuario: u.usuario,
        email: u.email,
        role: u.role,
        carrera: primaryCarrera,
        carrerasExtra: list.filter((c) => normalizeCareerKey(c) !== primaryKey),
        newPassword: '',
      });
    };

    const handleSaveEditedUser = async (event: FormEvent) => {
      event.preventDefault();
      if (!editingUser || !editingUser.nombre.trim() || !editingUser.usuario.trim()) return;
      const allCarreras = dedupeCareers([editingUser.carrera, ...editingUser.carrerasExtra]);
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
            onChange={(val) => {
              setUCarrera(val);
              const nextKey = normalizeCareerKey(val);
              setUCarrerasExtra((prev) =>
                prev.filter((item) => normalizeCareerKey(item) !== nextKey),
              );
            }}
            onAddOption={(val) => onAddCatalogOption('carreras', val)}
            onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
            addPlaceholder="Nueva carrera o facultad"
          />

          {(uRole === UserRole.ALUMNO || uRole === UserRole.DOCENTE) &&
            state.catalogs.carreras.length > 1 && (
              <div className="pt-1 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {uRole === UserRole.DOCENTE
                    ? 'Carreras adicionales del docente (sin límite)'
                    : 'Carreras adicionales del alumno (si estudia o cursó más de una)'}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {state.catalogs.carreras
                    .filter((c) => normalizeCareerKey(c) !== normalizeCareerKey(uCarrera))
                    .map((carrera) => {
                      const selected = uCarrerasExtra.some(
                        (item) => normalizeCareerKey(item) === normalizeCareerKey(carrera),
                      );
                      return (
                        <button
                          key={carrera}
                          type="button"
                          onClick={() =>
                            selected
                              ? setUCarrerasExtra((prev) =>
                                  prev.filter(
                                    (item) =>
                                      normalizeCareerKey(item) !== normalizeCareerKey(carrera),
                                  ),
                                )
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

        {(() => {
          const allUserCarreras = Array.from(
            new Set(
              [
                ...state.catalogs.carreras,
                ...state.users.flatMap((u) => getUserCareers(u)),
              ].filter(Boolean),
            ),
          );

          const activeUsuariosFilters =
            (usuarioFilterSearch.trim() ? 1 : 0) +
            (usuarioFilterRol !== 'todos' ? 1 : 0) +
            (usuarioFilterCarrera !== 'todas' ? 1 : 0);

          const filteredUsers = state.users.filter((u) => {
            if (usuarioFilterRol !== 'todos' && u.role !== usuarioFilterRol) return false;
            const list = getUserCareers(u);
            if (
              usuarioFilterCarrera !== 'todas' &&
              !list.some((c) => normalizeCareerKey(c) === normalizeCareerKey(usuarioFilterCarrera))
            ) {
              return false;
            }
            const term = usuarioFilterSearch.trim().toLowerCase();
            if (term) {
              return (
                u.nombre.toLowerCase().includes(term) ||
                u.usuario.toLowerCase().includes(term) ||
                (u.email && u.email.toLowerCase().includes(term))
              );
            }
            return true;
          });

          const clearUsuariosFilters = () => {
            setUsuarioFilterSearch('');
            setUsuarioFilterRol('todos');
            setUsuarioFilterCarrera('todas');
          };

          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredUsers.length} de {state.users.length} usuarios
                </p>
                <div className="flex items-center gap-2">
                  {activeUsuariosFilters > 0 && (
                    <button
                      type="button"
                      onClick={clearUsuariosFilters}
                      className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
                    >
                      Limpiar filtros
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowUsuariosFilter((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      showUsuariosFilter || activeUsuariosFilters > 0
                        ? 'bg-[#162642] border-[#162642] text-white'
                        : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filtrar{activeUsuariosFilters > 0 ? ` (${activeUsuariosFilters})` : ''}</span>
                  </button>
                </div>
              </div>

              {showUsuariosFilter && (
                <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="uf-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Buscar
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="uf-search"
                        type="text"
                        value={usuarioFilterSearch}
                        onChange={(e) => setUsuarioFilterSearch(e.target.value)}
                        placeholder="Nombre, usuario o correo"
                        className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="uf-rol" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Rol
                    </label>
                    <select
                      id="uf-rol"
                      value={usuarioFilterRol}
                      onChange={(e) => setUsuarioFilterRol(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todos">Todos</option>
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="uf-carrera" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Carrera
                    </label>
                    <select
                      id="uf-carrera"
                      value={usuarioFilterCarrera}
                      onChange={(e) => setUsuarioFilterCarrera(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                    >
                      <option value="todas">Todas</option>
                      {allUserCarreras.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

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
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                          No hay usuarios que coincidan con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const carrerasList = getUserCareers(u);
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
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          );
        })()}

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
                  onChange={(val) => {
                    const nextKey = normalizeCareerKey(val);
                    setEditingUser({
                      ...editingUser,
                      carrera: val,
                      carrerasExtra: editingUser.carrerasExtra.filter(
                        (c) => normalizeCareerKey(c) !== nextKey,
                      ),
                    });
                  }}
                  onAddOption={(val) => onAddCatalogOption('carreras', val)}
                  onRemoveOption={(val) => onRemoveCatalogOption('carreras', val)}
                />

                {(editingUser.role === UserRole.ALUMNO || editingUser.role === UserRole.DOCENTE) &&
                  state.catalogs.carreras.length > 1 && (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {editingUser.role === UserRole.DOCENTE
                          ? 'Carreras adicionales del docente (sin límite)'
                          : 'Carreras adicionales'}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {state.catalogs.carreras
                          .filter(
                            (c) =>
                              normalizeCareerKey(c) !== normalizeCareerKey(editingUser.carrera),
                          )
                          .map((carrera) => {
                            const selected = editingUser.carrerasExtra.some(
                              (c) => normalizeCareerKey(c) === normalizeCareerKey(carrera),
                            );
                            return (
                              <button
                                key={carrera}
                                type="button"
                                onClick={() =>
                                  setEditingUser({
                                    ...editingUser,
                                    carrerasExtra: selected
                                      ? editingUser.carrerasExtra.filter(
                                          (c) =>
                                            normalizeCareerKey(c) !== normalizeCareerKey(carrera),
                                        )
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

    const regByCourseId = new Map<string, (typeof alumnoRegs)[number]>();
    for (const r of alumnoRegs) {
      const existing = regByCourseId.get(r.cursoId);
      if (!existing) {
        regByCourseId.set(r.cursoId, r);
      } else {
        const existingRetirado =
          existing.estado === 'retirado' || existing.estadoDocente === 'retirado';
        const currentRetirado = r.estado === 'retirado' || r.estadoDocente === 'retirado';
        if (existingRetirado && !currentRetirado) {
          regByCourseId.set(r.cursoId, r);
        }
      }
    }

    const mesesDisponibles = Array.from(
      new Set(materiasDelAnio.map((m) => m.mes).filter(Boolean)),
    );
    const activeAlumnoRegFilters =
      (alumnoRegFilterSearch.trim() ? 1 : 0) +
      (alumnoRegFilterMes !== 'todos' ? 1 : 0) +
      (alumnoRegFilterEstado !== 'todos' ? 1 : 0);

    const materiasFiltradas = materiasDelAnio.filter((materia) => {
      if (alumnoRegFilterMes !== 'todos' && materia.mes !== alumnoRegFilterMes) return false;
      const term = alumnoRegFilterSearch.trim().toLowerCase();
      if (
        term &&
        !materia.codigo.toLowerCase().includes(term) &&
        !materia.nombre.toLowerCase().includes(term)
      ) {
        return false;
      }
      if (alumnoRegFilterEstado !== 'todos') {
        const reg = regByCourseId.get(materia.id);
        const eff = reg ? (reg.publicado ? reg.estado : reg.estadoDocente) : 'sin_estado';
        if (eff !== alumnoRegFilterEstado) return false;
      }
      return true;
    });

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

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div
            role="tablist"
            aria-label="Seleccionar año académico"
            className="flex flex-wrap items-center gap-2"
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

          <div className="flex items-center gap-2">
            {activeAlumnoRegFilters > 0 && (
              <button
                type="button"
                onClick={() => {
                  setAlumnoRegFilterSearch('');
                  setAlumnoRegFilterMes('todos');
                  setAlumnoRegFilterEstado('todos');
                }}
                className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAlumnoRegFilter((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showAlumnoRegFilter || activeAlumnoRegFilters > 0
                  ? 'bg-[#162642] border-[#162642] text-white'
                  : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filtrar{activeAlumnoRegFilters > 0 ? ` (${activeAlumnoRegFilters})` : ''}</span>
            </button>
          </div>
        </div>

        {showAlumnoRegFilter && (
          <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="arf-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Buscar
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="arf-search"
                  type="text"
                  value={alumnoRegFilterSearch}
                  onChange={(e) => setAlumnoRegFilterSearch(e.target.value)}
                  placeholder="Código o materia"
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="arf-mes" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Mes
              </label>
              <select
                id="arf-mes"
                value={alumnoRegFilterMes}
                onChange={(e) => setAlumnoRegFilterMes(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                {mesesDisponibles.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="arf-estado" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Estado
              </label>
              <select
                id="arf-estado"
                value={alumnoRegFilterEstado}
                onChange={(e) => setAlumnoRegFilterEstado(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              >
                <option value="todos">Todos</option>
                <option value="en_curso">En curso</option>
                <option value="aprobado">Aprobado</option>
                <option value="reprobado">Reprobado</option>
                <option value="retirado">Retirado</option>
                <option value="sin_estado">Sin estado</option>
              </select>
            </div>
          </div>
        )}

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
              {materiasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {materiasDelAnio.length === 0 ? (
                      <>
                        No hay materias registradas en el plan de <strong>{carrera}</strong> para <strong>{selectedYear}</strong>. Puedes crearlas desde la sección Cursos.
                      </>
                    ) : (
                      'No hay materias que coincidan con los filtros seleccionados.'
                    )}
                  </td>
                </tr>
              ) : (
                materiasFiltradas.map((materia) => {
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

  const allRegistroCarreras = Array.from(
    new Set(
      [
        ...state.catalogs.carreras,
        ...alumnos.flatMap((a) => getUserCareers(a)),
      ].filter(Boolean),
    ),
  );

  const activeRegistrosFilters =
    (registroFilterSearch.trim() ? 1 : 0) + (registroFilterCarrera !== 'todas' ? 1 : 0);

  const filteredAlumnos = alumnos
    .map((alumno) => {
      const carrerasList = getUserCareers(alumno);
      return { alumno, carrerasList };
    })
    .filter(({ alumno, carrerasList }) => {
      if (
        registroFilterCarrera !== 'todas' &&
        !carrerasList.some(
          (c) => normalizeCareerKey(c) === normalizeCareerKey(registroFilterCarrera),
        )
      ) {
        return false;
      }
      const term = registroFilterSearch.trim().toLowerCase();
      if (term) {
        return (
          alumno.nombre.toLowerCase().includes(term) ||
          alumno.usuario.toLowerCase().includes(term)
        );
      }
      return true;
    });

  return (
    <div className="max-w-5xl mx-auto">
      <div className="pb-5 border-b border-[#e4dccb] dark:border-[#1e2d48] mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Registros</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Selecciona <strong>Ver notas</strong> junto a la carrera del alumno para revisar su avance de 1er a 5to año.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {filteredAlumnos.length} de {alumnos.length} alumnos
        </p>
        <div className="flex items-center gap-2">
          {activeRegistrosFilters > 0 && (
            <button
              type="button"
              onClick={() => {
                setRegistroFilterSearch('');
                setRegistroFilterCarrera('todas');
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#162642] dark:hover:text-[#d9bb73] cursor-pointer"
            >
              Limpiar filtros
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRegistrosFilter((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              showRegistrosFilter || activeRegistrosFilters > 0
                ? 'bg-[#162642] border-[#162642] text-white'
                : 'bg-white dark:bg-[#121c30] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filtrar{activeRegistrosFilters > 0 ? ` (${activeRegistrosFilters})` : ''}</span>
          </button>
        </div>
      </div>

      {showRegistrosFilter && (
        <div className="border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl p-4 bg-[#f6f3ec]/60 dark:bg-[#121c30] mb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="rf-search" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Buscar
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="rf-search"
                type="text"
                value={registroFilterSearch}
                onChange={(e) => setRegistroFilterSearch(e.target.value)}
                placeholder="Nombre o usuario del alumno"
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="rf-carrera" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              Carrera
            </label>
            <select
              id="rf-carrera"
              value={registroFilterCarrera}
              onChange={(e) => setRegistroFilterCarrera(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
            >
              <option value="todas">Todas</option>
              {allRegistroCarreras.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="divide-y divide-[#e4dccb] dark:divide-[#1e2d48] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl bg-white dark:bg-[#121c30]">
        {filteredAlumnos.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {alumnos.length === 0
              ? 'No hay alumnos registrados todavía.'
              : 'No hay alumnos que coincidan con los filtros seleccionados.'}
          </div>
        ) : (
          filteredAlumnos.map(({ alumno, carrerasList }) => {
            const visibleCarreras =
              registroFilterCarrera === 'todas'
                ? carrerasList
                : carrerasList.filter((c) => c === registroFilterCarrera);

            return (
              <div key={alumno.id} className="p-5 flex flex-col gap-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {alumno.nombre}
                </h2>
                <div className="space-y-2">
                  {visibleCarreras.map((carrera) => (
                    <div
                      key={carrera}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 px-3.5 rounded-lg bg-[#f6f3ec] dark:bg-slate-800/60"
                    >
                      <span className="text-sm text-slate-800 dark:text-slate-200">{carrera}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedYear(ACADEMIC_YEARS[0]);
                          setAlumnoRegFilterSearch('');
                          setAlumnoRegFilterMes('todos');
                          setAlumnoRegFilterEstado('todos');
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
