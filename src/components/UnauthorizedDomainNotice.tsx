import { useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, X } from 'lucide-react';
import { FIREBASE_AUTH_SETTINGS_URL } from '../firebase';

interface UnauthorizedDomainNoticeProps {
  onDismiss?: () => void;
}

export function UnauthorizedDomainNotice({ onDismiss }: UnauthorizedDomainNoticeProps) {
  const [copied, setCopied] = useState(false);
  const currentDomain =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentDomain);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = currentDomain;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-4 text-left text-xs text-amber-950 dark:text-amber-100 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-2.5">
            <p className="font-semibold text-[13px] leading-snug">
              Falta autorizar este dominio en Firebase Authentication
            </p>
            <p className="text-amber-900/85 dark:text-amber-200/90 leading-relaxed">
              Para activar el inicio de sesión y la sincronización automática con Google, agrega el
              siguiente dominio en <strong>Authentication → Settings → Authorized domains</strong>:
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <code className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0c1322] border border-amber-300/80 dark:border-amber-700/60 font-mono text-[11px] text-[#162642] dark:text-[#f6f3ec] break-all select-all">
                {currentDomain}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#162642] hover:bg-[#4c1d4c] text-white text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado' : 'Copiar dominio'}</span>
              </button>
            </div>

            <a
              href={FIREBASE_AUTH_SETTINGS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#162642] dark:text-[#d9bb73] underline underline-offset-2 hover:text-[#4c1d4c] dark:hover:text-[#f6f3ec]"
            >
              <span>Abrir configuración de Firebase Authentication</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="p-1 rounded-md text-amber-800/70 hover:text-amber-950 dark:text-amber-300/70 dark:hover:text-amber-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
