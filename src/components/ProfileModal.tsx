import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { PortalUser, UserRole, getUserCareers } from '../types';

const AVATAR_COLORS = ['#162642', '#4c1d4c', '#b89038', '#166534', '#2a5a78', '#96261d'];

interface ProfileModalProps {
  user: PortalUser;
  onClose: () => void;
  onSave: (updated: Pick<PortalUser, 'nombre' | 'carrera' | 'telefono' | 'avatarStyle' | 'avatarColor'>) => void;
}

export function ProfileModal({ user, onClose, onSave }: ProfileModalProps) {
  const [nombre, setNombre] = useState(user.nombre);
  const [carrera, setCarrera] = useState(user.carrera);
  const [telefono, setTelefono] = useState(user.telefono);
  const [avatarStyle, setAvatarStyle] = useState<'silhouette' | 'initials'>(user.avatarStyle);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#162642');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (nombre.trim().length < 2) return;
    onSave({
      nombre: nombre.trim().slice(0, 120),
      carrera: carrera.trim().slice(0, 120),
      telefono: telefono.trim().slice(0, 30),
      avatarStyle,
      avatarColor,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#121c30] border border-[#e4dccb] dark:border-[#1e2d48] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4dccb] dark:border-[#1e2d48]">
          <h2 id="profile-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
            Editar perfil
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Nombre completo
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {user.role === UserRole.ALUMNO ? 'Carreras registradas' : 'Carrera o unidad académica'}
            </label>
            {user.role === UserRole.ALUMNO ? (
              <div className="space-y-1">
                <input
                  type="text"
                  value={getUserCareers(user).join(' · ') || 'Sin carrera asignada'}
                  readOnly
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0c1322]/60 text-sm text-slate-600 dark:text-slate-400 cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Asignadas por el Gestor académico.
                </p>
              </div>
            ) : (
              <input
                type="text"
                value={carrera}
                onChange={(e) => setCarrera(e.target.value)}
                maxLength={120}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Teléfono
            </label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              maxLength={30}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0c1322] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#162642]/40"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Estilo de avatar
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAvatarStyle('silhouette')}
                className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  avatarStyle === 'silhouette'
                    ? 'border-[#162642] bg-[#162642]/10 text-[#162642] dark:text-[#d9bb73]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Silueta clásica
              </button>
              <button
                type="button"
                onClick={() => setAvatarStyle('initials')}
                className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  avatarStyle === 'initials'
                    ? 'border-[#162642] bg-[#162642]/10 text-[#162642] dark:text-[#d9bb73]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Iniciales con color
              </button>
            </div>
          </div>

          {avatarStyle === 'initials' && (
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Color institucional
              </span>
              <div className="flex items-center gap-2.5">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    aria-label={`Seleccionar color ${color}`}
                    className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                      avatarColor === color ? 'ring-2 ring-offset-2 ring-[#162642] scale-105' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#e4dccb] dark:border-[#1e2d48]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#162642] hover:bg-[#0f1b30] text-white text-sm font-semibold cursor-pointer"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
