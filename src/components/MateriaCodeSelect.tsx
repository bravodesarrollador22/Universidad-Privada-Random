import { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { MateriaCatalogoItem } from '../types';

interface MateriaCodeSelectProps {
  id: string;
  codigoValue: string;
  nombreValue: string;
  materias: MateriaCatalogoItem[];
  onSelect: (codigo: string, nombre: string) => void;
  onAddMateria: (item: MateriaCatalogoItem) => void;
  onRemoveMateria: (codigo: string) => void;
  required?: boolean;
}

export function MateriaCodeSelect({
  id,
  codigoValue,
  nombreValue,
  materias,
  onSelect,
  onAddMateria,
  onRemoveMateria,
  required,
}: MateriaCodeSelectProps) {
  const [adding, setAdding] = useState(false);
  const [newCodigo, setNewCodigo] = useState('');
  const [newNombre, setNewNombre] = useState('');

  const handleConfirmAdd = () => {
    const c = newCodigo.trim().toUpperCase();
    const n = newNombre.trim();
    if (!c || !n) return;
    onAddMateria({ codigo: c, nombre: n });
    onSelect(c, n);
    setNewCodigo('');
    setNewNombre('');
    setAdding(false);
  };

  const handleDeleteCurrent = () => {
    if (!codigoValue) return;
    const remaining = materias.filter(
      (m) => m.codigo.toUpperCase() !== codigoValue.toUpperCase(),
    );
    onRemoveMateria(codigoValue);
    if (remaining.length > 0) {
      onSelect(remaining[0].codigo, remaining[0].nombre);
    } else {
      onSelect('', '');
    }
  };

  const hasCurrentInCatalog = materias.some(
    (m) => m.codigo.toUpperCase() === codigoValue.toUpperCase(),
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Código de materia
          </label>
          <div className="flex items-center gap-1.5">
            <select
              id={id}
              required={required}
              value={codigoValue}
              onChange={(e) => {
                const selectedCode = e.target.value;
                const match = materias.find(
                  (m) => m.codigo.toUpperCase() === selectedCode.toUpperCase(),
                );
                onSelect(selectedCode, match ? match.nombre : '');
              }}
              className="flex-1 min-w-0 h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
            >
              <option value="">Seleccionar código...</option>
              {!hasCurrentInCatalog && codigoValue && (
                <option value={codigoValue}>{codigoValue}</option>
              )}
              {materias.map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.codigo}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              title="Añadir código y nombre de materia"
              aria-label="Añadir código y nombre de materia"
              className="w-9 h-10 shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-[#162642] dark:text-[#d9bb73] cursor-pointer"
            >
              {adding ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleDeleteCurrent}
              disabled={!codigoValue || !hasCurrentInCatalog}
              title="Eliminar código y nombre seleccionado"
              aria-label="Eliminar código y nombre seleccionado"
              className="w-9 h-10 shrink-0 rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#0c1322] hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-red-600 dark:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Al elegir el código se completa el nombre automáticamente.
          </p>
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label
            htmlFor={`${id}-nombre`}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Nombre de la materia (automático)
          </label>
          <input
            id={`${id}-nombre`}
            type="text"
            required={required}
            readOnly
            value={nombreValue}
            placeholder="Selecciona un código o añade una nueva materia con +"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#121c30] text-sm text-slate-800 dark:text-slate-200 cursor-default"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Vinculado al código seleccionado. Borrar con la papelera elimina ambos.
          </p>
        </div>
      </div>

      {adding && (
        <div className="p-3.5 rounded-lg border border-[#e4dccb] dark:border-[#1e2d48] bg-[#f6f3ec] dark:bg-[#121c30] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-3 space-y-1">
            <label
              htmlFor={`${id}-new-cod`}
              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              Nuevo código
            </label>
            <input
              id={`${id}-new-cod`}
              type="text"
              value={newCodigo}
              onChange={(e) => setNewCodigo(e.target.value)}
              placeholder="Ej. SIS-309"
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs font-mono uppercase"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmAdd();
                }
              }}
            />
          </div>
          <div className="sm:col-span-7 space-y-1">
            <label
              htmlFor={`${id}-new-nom`}
              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              Nombre de la materia
            </label>
            <input
              id={`${id}-new-nom`}
              type="text"
              value={newNombre}
              onChange={(e) => setNewNombre(e.target.value)}
              placeholder="Ej. Seguridad Informática"
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmAdd();
                }
              }}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="button"
              onClick={handleConfirmAdd}
              disabled={!newCodigo.trim() || !newNombre.trim()}
              className="w-full h-9 px-3 rounded-md bg-[#162642] hover:bg-[#0f1b30] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Añadir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
