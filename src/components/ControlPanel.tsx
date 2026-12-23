import React from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { FocusMode, WeaponType } from '../model/sightModel';

interface ControlPanelProps {
  weaponType: WeaponType;
  focusMode: FocusMode;
  onSelectWeaponType: (type: WeaponType) => void;
  onSelectFocusMode: (mode: FocusMode) => void;
  onReset: () => void;
}

const FOCUS_OPTIONS: readonly { mode: FocusMode; label: string; recommended?: boolean }[] = [
  { mode: 'target', label: 'Target focus' },
  { mode: 'front', label: 'Front focus', recommended: true },
  { mode: 'rear', label: 'Rear focus' },
];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  weaponType,
  focusMode,
  onSelectWeaponType,
  onSelectFocusMode,
  onReset,
}) => {
  return (
    <nav
      aria-label="Visualizer controls"
      className="flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-4 footer-pad bg-[#F5F1EA] border-t border-[#D6CFC2] shrink-0 overflow-x-auto"
    >
      {/* Weapon type & expanded Eye focus controls */}
      <div className="flex items-center gap-1 min-[390px]:gap-1.5 sm:gap-2 shrink-0">
        <div
          role="group"
          aria-label="Weapon type"
          className="inline-flex items-center p-0.5 rounded-md bg-[#E6E0D5] border border-[#D6CFC2] shrink-0"
        >
          <button
            type="button"
            onClick={() => onSelectWeaponType('rifle')}
            aria-pressed={weaponType === 'rifle'}
            className={`focus-ring inline-flex items-center min-h-[34px] px-1.5 min-[390px]:px-2 sm:px-2.5 rounded text-[10px] min-[390px]:text-[11px] sm:text-[12px] font-medium whitespace-nowrap transition-colors ${
              weaponType === 'rifle'
                ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                : 'text-[#57524A] hover:text-[#2C2925]'
            }`}
          >
            Rifle
          </button>
          <button
            type="button"
            onClick={() => onSelectWeaponType('handgun')}
            aria-pressed={weaponType === 'handgun'}
            className={`focus-ring inline-flex items-center min-h-[34px] px-1.5 min-[390px]:px-2 sm:px-2.5 rounded text-[10px] min-[390px]:text-[11px] sm:text-[12px] font-medium whitespace-nowrap transition-colors ${
              weaponType === 'handgun'
                ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                : 'text-[#57524A] hover:text-[#2C2925]'
            }`}
          >
            Handgun
          </button>
        </div>

        <div
          role="group"
          aria-label="Eye focus"
          className="inline-flex items-center p-0.5 rounded-md bg-[#E6E0D5] border border-[#D6CFC2] shrink-0"
        >
          {FOCUS_OPTIONS.map(({ mode, label, recommended }) => {
            const isActive = focusMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectFocusMode(mode)}
                aria-pressed={isActive}
                aria-label={recommended ? `${label} (recommended)` : label}
                title={recommended ? 'Recommended: keep the front sight sharp' : undefined}
                className={`focus-ring inline-flex items-center gap-1 min-h-[34px] px-1.5 min-[390px]:px-2 sm:px-2.5 rounded text-[10px] min-[390px]:text-[11px] sm:text-[12px] font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                    : 'text-[#57524A] hover:text-[#2C2925]'
                }`}
              >
                {recommended && (
                  <Check
                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                      isActive ? 'text-[#2B7A4B]' : 'text-[#3D8559]'
                    }`}
                    strokeWidth={2.6}
                    aria-hidden="true"
                  />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right action: Center reset */}
      <button
        type="button"
        onClick={onReset}
        className="focus-ring inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[38px] px-2 md:px-3 rounded-md text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 border bg-[#FAF8F3] border-[#D6CFC2] text-[#2C2925] hover:bg-[#EDE8DE] active:bg-[#E2DBD0]"
        title="Reset to center"
        aria-label="Reset to center"
      >
        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Center</span>
      </button>
    </nav>
  );
};
