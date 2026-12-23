import React, { useEffect } from 'react';
import { SightlineBrand } from './SightlineBrand';

interface WelcomeModalProps {
  open: boolean;
  onDismiss: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onDismiss }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2925]/40 backdrop-blur-[2px]"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div
        className="w-full max-w-[356px] rounded-xl bg-[#F8F5EF] border border-[#D6CFC2] shadow-lg p-6 text-center text-[#2C2925]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex justify-center mb-4">
          <SightlineBrand size="lg" />
        </div>

        <h1
          id="welcome-title"
          className="text-[16px] font-semibold tracking-tight text-[#2C2925] mb-2"
        >
          Welcome to SightLine
        </h1>

        <p className="text-[13.5px] leading-relaxed text-[#57524A] mb-5">
          Drag on either view to tilt the weapon left, right, up, or down and watch both perspectives move together.
        </p>

        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className="focus-ring w-full inline-flex items-center justify-center min-h-[42px] px-4 rounded-lg text-[13.5px] font-semibold bg-[#34393E] text-[#F8F5EF] hover:bg-[#262A2E] active:bg-[#1C1F22] transition-colors"
        >
          Start exploring
        </button>
      </div>
    </div>
  );
};
