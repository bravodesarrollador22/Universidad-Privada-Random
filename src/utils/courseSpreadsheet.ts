import * as XLSX from 'xlsx';
import { Curso } from '../types';

export const UNASSIGNED_LABEL = 'Por asignar';

export interface ParsedCourseRow {
  rowIndex: number;
  codigo: string;
  nombre: string;
  carrera: string;
  anio: string;
  mes: string;
  docente: string;
  horario: string;
  cupos: number;
  descripcion: string;
  hasExplicitCarrera: boolean;
}

export interface SpreadsheetParseResult {
  sheetName: string;
  rows: ParsedCourseRow[];
  skippedRows: number;
  detectedColumns: string[];
}

function normalizeHeader(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeYearValue(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return UNASSIGNED_LABEL;
  const digitMap: Record<string, string> = {
    '1': '1er Año',
    '2': '2do Año',
    '3': '3er Año',
    '4': '4to Año',
    '5': '5to Año',
  };
  if (digitMap[cleaned]) return digitMap[cleaned];
  const lower = cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (lower === 'primero' || lower === 'primer ano' || lower === '1ro' || lower === '1er') {
    return '1er Año';
  }
  if (lower === 'segundo' || lower === '2do' || lower === '2do ano') return '2do Año';
  if (lower === 'tercero' || lower === '3ro' || lower === '3er' || lower === '3er ano') {
    return '3er Año';
  }
  if (lower === 'cuarto' || lower === '4to' || lower === '4to ano') return '4to Año';
  if (lower === 'quinto' || lower === '5to' || lower === '5to ano') return '5to Año';
  return cleaned;
}

function cleanCellString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

type CanonicalField =
  | 'codigo'
  | 'nombre'
  | 'carrera'
  | 'anio'
  | 'mes'
  | 'docente'
  | 'horario'
  | 'cupos'
  | 'descripcion';

function matchCanonicalField(normalizedHeader: string): CanonicalField | null {
  if (!normalizedHeader) return null;

  if (
    normalizedHeader === 'codigo' ||
    normalizedHeader === 'cod' ||
    normalizedHeader === 'sigla' ||
    normalizedHeader === 'clave' ||
    normalizedHeader === 'code' ||
    normalizedHeader.includes('codigo de materia') ||
    normalizedHeader.includes('codigo materia') ||
    normalizedHeader.includes('cod materia') ||
    normalizedHeader.includes('sigla materia') ||
    normalizedHeader.includes('codigo curso')
  ) {
    return 'codigo';
  }

  if (
    normalizedHeader === 'nombre' ||
    normalizedHeader === 'materia' ||
    normalizedHeader === 'asignatura' ||
    normalizedHeader === 'curso' ||
    normalizedHeader === 'name' ||
    normalizedHeader.includes('nombre de materia') ||
    normalizedHeader.includes('nombre materia') ||
    normalizedHeader.includes('nombre de la materia') ||
    normalizedHeader.includes('nombre curso') ||
    normalizedHeader.includes('nombre asignatura')
  ) {
    return 'nombre';
  }

  if (
    normalizedHeader === 'carrera' ||
    normalizedHeader === 'programa' ||
    normalizedHeader === 'especialidad' ||
    normalizedHeader === 'facultad' ||
    normalizedHeader.includes('carrera profesional')
  ) {
    return 'carrera';
  }

  if (
    normalizedHeader === 'ano' ||
    normalizedHeader === 'anio' ||
    normalizedHeader === 'nivel' ||
    normalizedHeader === 'semestre' ||
    normalizedHeader.includes('ano academico') ||
    normalizedHeader.includes('anio academico') ||
    normalizedHeader.includes('ano curso')
  ) {
    return 'anio';
  }

  if (
    normalizedHeader === 'mes' ||
    normalizedHeader === 'periodo' ||
    normalizedHeader.includes('mes en que se dicta') ||
    normalizedHeader.includes('mes curso')
  ) {
    return 'mes';
  }

  if (
    normalizedHeader === 'docente' ||
    normalizedHeader === 'profesor' ||
    normalizedHeader === 'profesora' ||
    normalizedHeader === 'catedratico' ||
    normalizedHeader === 'instructor' ||
    normalizedHeader.includes('docente asignado') ||
    normalizedHeader.includes('profesor asignado')
  ) {
    return 'docente';
  }

  if (
    normalizedHeader === 'horario' ||
    normalizedHeader === 'turno' ||
    normalizedHeader === 'dias' ||
    normalizedHeader === 'dia'
  ) {
    return 'horario';
  }

  if (
    normalizedHeader === 'cupos' ||
    normalizedHeader === 'cupo' ||
    normalizedHeader === 'capacidad' ||
    normalizedHeader === 'plazas' ||
    normalizedHeader === 'limite' ||
    normalizedHeader.includes('cupos maximos')
  ) {
    return 'cupos';
  }

  if (
    normalizedHeader === 'descripcion' ||
    normalizedHeader === 'resumen' ||
    normalizedHeader === 'detalle' ||
    normalizedHeader === 'observaciones' ||
    normalizedHeader === 'notas'
  ) {
    return 'descripcion';
  }

  return null;
}

export async function parseCoursesSpreadsheet(file: File): Promise<SpreadsheetParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('La hoja de cálculo no contiene pestañas.');
  }

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    throw new Error('El archivo está vacío.');
  }

  // Locate header row within the first 10 rows (helps when title rows exist above headers)
  let headerRowIdx = 0;
  let bestScore = -1;
  let bestMapping: Partial<Record<CanonicalField, number>> = {};
  let detectedColumns: string[] = [];

  for (let i = 0; i < Math.min(matrix.length, 10); i += 1) {
    const row = matrix[i];
    if (!Array.isArray(row)) continue;
    const mapping: Partial<Record<CanonicalField, number>> = {};
    const cols: string[] = [];
    let score = 0;

    row.forEach((cell, colIdx) => {
      const label = cleanCellString(cell);
      if (!label) return;
      cols.push(label);
      const field = matchCanonicalField(normalizeHeader(label));
      if (field && mapping[field] === undefined) {
        mapping[field] = colIdx;
        score += field === 'codigo' || field === 'nombre' ? 3 : 1;
      }
    });

    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = i;
      bestMapping = mapping;
      detectedColumns = cols;
    }
  }

  if (bestMapping.codigo === undefined && bestMapping.nombre === undefined) {
    throw new Error(
      'No se encontraron columnas de "Código" ni "Nombre de materia". Usa la plantilla o agrega esos encabezados en la primera fila.',
    );
  }

  const rows: ParsedCourseRow[] = [];
  let skippedRows = 0;

  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const getVal = (field: CanonicalField): string => {
      const idx = bestMapping[field];
      if (idx === undefined) return '';
      return cleanCellString(row[idx]);
    };

    const rawCodigo = getVal('codigo').toUpperCase();
    const rawNombre = getVal('nombre');

    // Require both codigo and nombre to register cleanly
    if (!rawCodigo || !rawNombre) {
      const hasAnyContent = row.some((cell) => cleanCellString(cell) !== '');
      if (hasAnyContent) skippedRows += 1;
      continue;
    }

    const rawCarrera = getVal('carrera');
    const rawAnio = getVal('anio');
    const rawMes = getVal('mes');
    const rawDocente = getVal('docente');
    const rawHorario = getVal('horario');
    const rawCupos = getVal('cupos');
    const rawDescripcion = getVal('descripcion');

    const parsedCuposNum = Number(rawCupos.replace(/[^\d.-]/g, ''));
    const cupos =
      rawCupos !== '' && Number.isFinite(parsedCuposNum) && parsedCuposNum > 0
        ? Math.max(1, Math.min(500, Math.round(parsedCuposNum)))
        : 35;

    rows.push({
      rowIndex: r + 1,
      codigo: rawCodigo,
      nombre: rawNombre,
      carrera: rawCarrera || UNASSIGNED_LABEL,
      anio: rawAnio ? normalizeYearValue(rawAnio) : UNASSIGNED_LABEL,
      mes: rawMes || UNASSIGNED_LABEL,
      docente: rawDocente || UNASSIGNED_LABEL,
      horario: rawHorario || UNASSIGNED_LABEL,
      cupos,
      descripcion: rawDescripcion,
      hasExplicitCarrera: rawCarrera !== '',
    });
  }

  return {
    sheetName,
    rows,
    skippedRows,
    detectedColumns,
  };
}

export function exportCursosSpreadsheet(cursos: Curso[], filename = 'materias_upr.xlsx'): void {
  const data = cursos.map((c) => ({
    Código: c.codigo,
    'Nombre de la materia': c.nombre,
    Carrera: c.carrera,
    Año: c.anio,
    Mes: c.mes,
    Docente: c.docente,
    Horario: c.horario,
    Cupos: c.cupos,
    Descripción: c.descripcion,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 36 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 28 },
    { wch: 28 },
    { wch: 10 },
    { wch: 40 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Materias');
  XLSX.writeFile(workbook, filename);
}

export function exportTemplateSpreadsheet(): void {
  const sampleData = [
    {
      Código: 'MAT-101',
      'Nombre de la materia': 'Cálculo I',
      Carrera: 'Ingeniería de Sistemas',
      Año: '1er Año',
      Mes: 'Enero',
      Docente: '',
      Horario: 'Lunes a Viernes todo el día',
      Cupos: 35,
      Descripción: 'Asignatura básica del primer año.',
    },
    {
      Código: 'SIS-102',
      'Nombre de la materia': 'Introducción a la Programación',
      Carrera: 'Ingeniería de Sistemas',
      Año: '1er Año',
      Mes: '',
      Docente: '',
      Horario: '',
      Cupos: '',
      Descripción: '',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 36 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 28 },
    { wch: 28 },
    { wch: 10 },
    { wch: 40 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Materias');
  XLSX.writeFile(workbook, 'plantilla_materias_upr.xlsx');
}
