import { DEFAULT_ESQUEMA_NOTAS, DEFAULT_HORARIO, PortalState, UserRole } from '../types';

export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}::upr-v1::${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

export async function createInitialSeedState(): Promise<PortalState> {
  const adminHash = await hashPassword('adminjhon22', 'u-gestor-01');

  return {
    config: {
      noticiasHabilitadas: false,
      cursosHabilitados: false,
      mensajeNoticias: 'Las Noticias Se habilitaran Proximamente',
      mensajeCursos: 'Los Cursos Se habilitaran Proximamente',
      cicloActivo: '2026',
      updatedAt: new Date().toISOString(),
    },
    catalogs: {
      carreras: [
        'Ingeniería de Sistemas',
        'Ingeniería en Videojuegos y Diseño Digital',
        'Administración de Empresas',
      ],
      anios: ['1er Año', '2do Año', '3er Año', '4to Año', '5to Año'],
      meses: [
        'Enero',
        'Febrero',
        'Marzo',
        'Abril',
        'Mayo',
        'Junio',
        'Julio',
        'Agosto',
        'Septiembre',
        'Octubre',
        'Noviembre',
        'Diciembre',
      ],
      docentes: ['Por asignar'],
      horarios: [DEFAULT_HORARIO],
      materias: [
        { codigo: 'SIS-101', nombre: 'Introducción a la Ingeniería de Sistemas' },
        { codigo: 'MAT-101', nombre: 'Álgebra Lineal y Geometría' },
        { codigo: 'SIS-104', nombre: 'Programación I' },
        { codigo: 'SIS-201', nombre: 'Estructuras de Datos y Algoritmos' },
        { codigo: 'SIS-204', nombre: 'Arquitectura de Base de Datos' },
        { codigo: 'SIS-208', nombre: 'Sistemas Operativos' },
        { codigo: 'SIS-301', nombre: 'Ingeniería de Software I' },
        { codigo: 'SIS-305', nombre: 'Redes y Comunicaciones' },
        { codigo: 'SIS-401', nombre: 'Inteligencia Artificial Aplicada' },
        { codigo: 'SIS-501', nombre: 'Proyecto de Grado' },
        { codigo: 'VID-101', nombre: 'Fundamentos de Diseño de Videojuegos' },
        { codigo: 'VID-201', nombre: 'Motores Gráficos 2D y 3D' },
      ],
    },
    users: [
      {
        id: 'u-gestor-01',
        nombre: 'Administrador',
        usuario: 'Admin',
        email: '',
        codigo: 'ADM-001',
        carrera: 'Dirección Académica',
        role: UserRole.GESTOR,
        telefono: '',
        avatarStyle: 'silhouette',
        avatarColor: '#162642',
        passwordHash: adminHash,
        authSource: 'local',
      },
    ],
    noticias: [
      {
        id: 'not-01',
        titulo: 'Inicio de clases del ciclo 2026',
        resumen: 'La Dirección Académica publicó el calendario de materias mensuales para todas las carreras.',
        contenido:
          'Todos los estudiantes de la Universidad Privada Random podrán revisar sus materias mensuales desde la sección Registro y consultar el detalle de sus calificaciones en el apartado Notas.',
        categoria: 'Académico',
        autor: 'Dirección Académica',
        fecha: '2026-12-20',
        publicado: true,
      },
      {
        id: 'not-02',
        titulo: 'Apertura del nuevo Laboratorio de Robótica y Videojuegos',
        resumen: 'El campus central incorpora 24 estaciones equipadas para desarrollo interactivo y simulación.',
        contenido:
          'A partir del próximo mes los docentes podrán reservar el laboratorio en modalidad Lunes a Viernes todo el día para prácticas y proyectos integradores.',
        categoria: 'Campus',
        autor: 'Decanatura de Tecnología',
        fecha: '2026-12-18',
        publicado: true,
      },
    ],
    cursos: [
      {
        id: 'cur-101',
        codigo: 'SIS-101',
        nombre: 'Introducción a la Ingeniería de Sistemas',
        carrera: 'Ingeniería de Sistemas',
        anio: '1er Año',
        mes: 'Febrero',
        docente: 'Por asignar',
        horario: DEFAULT_HORARIO,
        cupos: 35,
        inscritos: 0,
        descripcion: 'Fundamentos de sistemas computacionales, lógica y resolución estructurada de problemas.',
        publicado: true,
        estadoCurso: 'no_iniciado',
        notasPublicadas: false,
        notasBloqueadas: false,
        esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
      },
      {
        id: 'cur-102',
        codigo: 'MAT-101',
        nombre: 'Álgebra Lineal y Geometría',
        carrera: 'Ingeniería de Sistemas',
        anio: '1er Año',
        mes: 'Marzo',
        docente: 'Por asignar',
        horario: DEFAULT_HORARIO,
        cupos: 35,
        inscritos: 0,
        descripcion: 'Vectores, matrices, transformaciones lineales y aplicaciones informáticas.',
        publicado: true,
        estadoCurso: 'no_iniciado',
        notasPublicadas: false,
        notasBloqueadas: false,
        esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
      },
      {
        id: 'cur-103',
        codigo: 'SIS-104',
        nombre: 'Programación I',
        carrera: 'Ingeniería de Sistemas',
        anio: '1er Año',
        mes: 'Abril',
        docente: 'Por asignar',
        horario: DEFAULT_HORARIO,
        cupos: 35,
        inscritos: 0,
        descripcion: 'Algoritmos, estructuras de control, funciones y arreglos.',
        publicado: true,
        estadoCurso: 'no_iniciado',
        notasPublicadas: false,
        notasBloqueadas: false,
        esquemaNotas: { ...DEFAULT_ESQUEMA_NOTAS },
      },
    ],
    registros: [],
    solicitudesModificacion: [],
  };
}
