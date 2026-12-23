import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SightlineBrand } from './SightlineBrand';

interface WelcomeModalProps {
  open: boolean;
  onDismiss: () => void;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true
  );
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onDismiss }) => {
  const [isStandalone, setIsStandalone] = useState<boolean>(() => isRunningStandalone());

  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const sync = () => setIsStandalone(isRunningStandalone());
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss();
        return;
      }
      if (event.key === 'Enter') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('summary')) {
          return;
        }
        event.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2925]/40 backdrop-blur-[2px] overflow-y-auto"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div
        className="w-full max-w-[356px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl bg-[#F8F5EF] border border-[#D6CFC2] shadow-lg p-6 text-center text-[#2C2925]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-center mb-4">
          <SightlineBrand size="lg" />
        </div>

        <h1 id="welcome-title" className="sr-only">
          Welcome to SightLine
        </h1>

        <p className="text-[13.5px] leading-relaxed text-[#57524A] mb-5">
          Drag to tilt the gun left, right, up, or down and watch both perspectives move together.
        </p>

        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="focus-ring w-full inline-flex items-center justify-center min-h-[42px] px-4 rounded-lg text-[13.5px] font-semibold bg-[#34393E] text-[#F8F5EF] hover:bg-[#262A2E] active:bg-[#1C1F22] transition-colors"
        >
          Start exploring
        </button>

        {!isStandalone && (
          <details className="group mt-4">
            <summary className="focus-ring inline-flex items-center justify-center gap-1 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden rounded px-1 py-0.5 text-[12px] font-medium text-[#57524A] hover:text-[#2C2925] underline underline-offset-2 decoration-[#B9B0A1]">
              <span>Add to home screen to use offline</span>
              <ChevronDown
                className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-3 text-left rounded-lg border border-[#DDD6C9] bg-[#F2EDE4]/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#57524A]">
              <ul className="space-y-1.5 list-disc pl-4">
                <li>
                  <span className="font-medium text-[#2C2925]">iPhone/iPad (Safari):</span> Share &gt; Add to Home Screen &gt; Add
                </li>
                <li>
                  <span className="font-medium text-[#2C2925]">Android (Chrome):</span> ⋮ menu &gt; Add to Home screen or Install app
                </li>
                <li>
                  <span className="font-medium text-[#2C2925]">Desktop (Chrome/Edge):</span> Install icon in the address bar
                </li>
                <li>
                  <span className="font-medium text-[#2C2925]">Mac (Safari, Sonoma or later):</span> File &gt; Add to Dock
                </li>
              </ul>
              <p className="mt-2.5 text-[11.5px] text-[#6E685F]">
                Open it once while online before you need it offline.
              </p>
            </div>
          </details>
        )}
      </div>
    </div>
  );
};
