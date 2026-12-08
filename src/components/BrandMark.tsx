import React, { useState } from 'react';
import { Download, Flame, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

import { UNIVERSYGMA_LOGO } from '../data/assets';

export const BrandLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={UNIVERSYGMA_LOGO}
        alt="Logotipo UNIVERSYGMA"
        onError={() => setImgFailed(true)}
        className={`${className} object-contain rounded-md bg-[#172844] p-0.5 shrink-0`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="10" fill="#0A2540" />
      <rect x="3" y="3" width="58" height="58" rx="8" stroke="#1B4A73" strokeWidth="1.5" />
      <path d="M16 18H45L32 32L45 46H16V40.5H33.5L23.5 32L33.5 23.5H16V18Z" fill="#FFFFFF" />
      <path d="M44 18L50 25L44 31L39.5 25.8L44 18Z" fill="#00B4D8" />
      <path
        d="M44.5 33.5C48.5 36.8 50.2 41.1 47.8 44.8C46.3 47 43 47.5 41 45.7C43 43.7 43 41 41.2 38.7C42.8 37.2 43.8 35.5 44.5 33.5Z"
        fill="#EA580C"
      />
    </svg>
  );
};

export const ResilientImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}> = ({ src, alt, className = 'w-full h-full object-cover', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0A2540] text-white/85 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Flame className="w-8 h-8 text-[#00B4D8] mb-2" />
        <span className="font-display text-sm font-semibold">{fallbackTitle || alt}</span>
        <span className="text-xs text-white/60 mt-1">Acervo Técnico UNIVERSYGMA EPCID</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'light' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const baseCls =
    variant === 'dark'
      ? 'inline-flex items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F0F4F8] transition-colors whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseCls}>
        <Download className="w-3.5 h-3.5 text-[#087EA4]" />
        Instalar app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseCls}>
          <Download className="w-3.5 h-3.5 text-[#087EA4]" />
          Instalar no iOS
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-lg bg-white border border-[#DCE3EC] p-6 text-[#0A2540]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-semibold">Instalar no iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-500 hover:text-[#0A2540]"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-slate-600 space-y-2 list-decimal pl-5">
                <li>Toque no botão <strong>Compartilhar</strong> na barra do Safari.</li>
                <li>Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                <li>Confirme <strong>Adicionar</strong> para usar o EPCID offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-[#0A2540] py-2 text-xs font-medium text-white hover:bg-[#103558]"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-[#0A2540] border border-[#00B4D8]/50 px-3.5 py-2 text-xs font-medium text-white shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#00B4D8]" />
      <span>Modo offline — operando com banco IndexedDB local.</span>
    </div>
  );
};
