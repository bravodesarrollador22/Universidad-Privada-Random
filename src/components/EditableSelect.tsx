import { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';

interface EditableSelectProps {
  id: string;
  label: string;
  helperText?: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  onAddOption: (newOption: string) => void;
  onRemoveOption: (optionToRemove: string) => void;
  addPlaceholder?: string;
  required?: boolean;
  minOptionsToKeep?: number;
}

export function EditableSelect({
  id,
  label,
  helperText,
  value,
  options,
  onChange,
  onAddOption,
  onRemoveOption,
  addPlaceholder = 'Escribir nueva opción...',
  required = false,
  minOptionsToKeep = 1,
}: EditableSelectProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const handleConfirmAdd = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    if (!options.some((opt) => opt.toLowerCase() === cleaned.toLowerCase())) {
      onAddOption(cleaned);
    }
    onChange(cleaned);
    setDraft('');
    setAdding(false);
  };

  const handleRemoveSelected = () => {
    if (!value || options.length <= minOptionsToKeep) return;
    const remaining = options.filter((opt) => opt !== value);
    onRemoveOption(value);
    if (remaining.length > 0) {
      onChange(remaining[0]);
    } else {
      onChange('');
    }
  };

  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        {label}
      </label>

      {!adding ? (
        <div className="flex items-center gap-1.5">
          <select
            id={id}
            value={value}
            required={required}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
          >
            {options.length === 0 && <option value="">Sin opciones</option>}
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAdding(true)}
            title={`Añadir opción a ${label}`}
            aria-label={`Añadir opción a ${label}`}
            className="w-10 h-10 shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#162642] dark:text-[#d9bb73] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!value || options.length <= minOptionsToKeep}
            onClick={handleRemoveSelected}
            title={`Eliminar "${value}" de la lista`}
            aria-label={`Eliminar opción seleccionada de ${label}`}
            className="w-10 h-10 shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleConfirmAdd();
              } else if (e.key === 'Escape') {
                setAdding(false);
                setDraft('');
              }
            }}
            placeholder={addPlaceholder}
            autoFocus
            className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-[#162642] bg-white dark:bg-[#0c1322] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
          />
          <button
            type="button"
            onClick={handleConfirmAdd}
            title="Guardar opción"
            aria-label="Guardar nueva opción"
            className="w-10 h-10 shrink-0 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white flex items-center justify-center cursor-pointer"
          >
            <Check className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setDraft('');
            }}
            title="Cancelar"
            aria-label="Cancelar nueva opción"
            className="w-10 h-10 shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121c30] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {helperText && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{helperText}</p>
      )}
    </div>
  );
}
