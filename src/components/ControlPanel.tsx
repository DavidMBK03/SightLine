import React, { useEffect, useId, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FocusMode, WeaponType } from '../model/sightModel';

interface ControlPanelProps {
  weaponType: WeaponType;
  focusMode: FocusMode;
  onSelectWeaponType: (type: WeaponType) => void;
  onSelectFocusMode: (mode: FocusMode) => void;
  onReset: () => void;
}

const FOCUS_OPTIONS: readonly {
  mode: FocusMode;
  shortLabel: string;
  label: string;
  sublabel: string;
}[] = [
  { mode: 'target', shortLabel: 'Target', label: 'Target focus', sublabel: '(sometimes)' },
  { mode: 'front', shortLabel: 'Front', label: 'Front focus', sublabel: '(most often)' },
  { mode: 'rear', shortLabel: 'Rear', label: 'Rear focus', sublabel: '(never)' },
];

function useMediaMatches(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(window.matchMedia?.(query).matches) : false
  );

  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const sync = () => setMatches(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, [query]);

  return matches;
}

export const ControlPanel: React.FC<ControlPanelProps> = React.memo(({
  weaponType,
  focusMode,
  onSelectWeaponType,
  onSelectFocusMode,
  onReset,
}) => {
  const isPortraitPhone = useMediaMatches('(orientation: portrait) and (max-width: 639px)');
  const isLandscapePhone = useMediaMatches('(orientation: landscape) and (max-height: 499px)');
  const isTablet = useMediaMatches('(any-pointer: coarse) and (min-width: 700px) and (min-height: 700px)');
  const isLargeTablet = useMediaMatches('(any-pointer: coarse) and (min-width: 780px) and (min-height: 780px)');
  const isDesktop = !isPortraitPhone && !isLandscapePhone && !isTablet;
  const prefersReducedMotion = useMediaMatches('(prefers-reduced-motion: reduce)');

  const sliderTrackRef = useRef<HTMLDivElement | null>(null);
  const focusLabelId = useId();
  const [trackWidth, setTrackWidth] = useState(190);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [slideAnim, setSlideAnim] = useState<{
    ghostRel: 2 | -2;
    wrapMode: FocusMode;
    shiftPx: number;
    phase: 'prepare' | 'run';
  } | null>(null);

  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const clearAnimTimers = () => {
    if (raf1Ref.current !== null) {
      cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  };

  useEffect(() => clearAnimTimers, []);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    dragging: boolean;
  }>({ pointerId: null, startX: 0, dragging: false });
  const suppressClickRef = useRef(false);

  const activeIdx = Math.max(
    0,
    FOCUS_OPTIONS.findIndex((o) => o.mode === focusMode)
  );

  const currentRels = FOCUS_OPTIONS.reduce(
    (acc, opt, idx) => {
      const raw = (idx - activeIdx + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length;
      acc[opt.mode] = raw === 2 ? -1 : raw;
      return acc;
    },
    {} as Record<FocusMode, number>
  );

  useEffect(() => {
    if (!isPortraitPhone) return;
    const el = sliderTrackRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setTrackWidth(w);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isPortraitPhone]);

  // Tuck only the outer few pixels of each side word past the track edge so most of every word stays recognizable
  const stepPx = Math.max(52, (trackWidth - 2) / 2 - 8.5);

  const startSlideTransition = (ghostRel: 2 | -2, wrapMode: FocusMode, startShiftPx: number) => {
    clearAnimTimers();
    if (prefersReducedMotion || Math.abs(startShiftPx) < 0.5) {
      setSlideAnim(null);
      return;
    }
    setSlideAnim({ ghostRel, wrapMode, shiftPx: startShiftPx, phase: 'prepare' });
    raf1Ref.current = requestAnimationFrame(() => {
      raf2Ref.current = requestAnimationFrame(() => {
        setSlideAnim((prev) => (prev ? { ...prev, shiftPx: 0, phase: 'run' } : null));
        settleTimerRef.current = window.setTimeout(() => {
          setSlideAnim(null);
        }, 370);
      });
    });
  };

  const selectWithSlide = (nextMode: FocusMode, dir: 1 | -1, startDragPx = 0) => {
    if (nextMode === focusMode && Math.abs(startDragPx) < 0.5) return;
    const nextIdx = FOCUS_OPTIONS.findIndex((o) => o.mode === nextMode);
    if (nextIdx === -1) return;
    const wrapIdx = dir === 1 ? (nextIdx + 1) % FOCUS_OPTIONS.length : (nextIdx - 1 + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length;
    const wrapMode = FOCUS_OPTIONS[wrapIdx].mode;
    const startShiftPx = startDragPx + dir * stepPx;
    onSelectFocusMode(nextMode);
    startSlideTransition(dir === 1 ? -2 : 2, wrapMode, startShiftPx);
  };

  const handleSliderPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isPortraitPhone) return;
    clearAnimTimers();
    setSlideAnim(null);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      dragging: false,
    };
    suppressClickRef.current = false;
  };

  const handleSliderPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isPortraitPhone) return;
    const ds = dragStateRef.current;
    if (ds.pointerId !== event.pointerId) return;
    const dx = event.clientX - ds.startX;
    if (!ds.dragging && Math.abs(dx) > 6) {
      ds.dragging = true;
      setIsDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Safe fallback
      }
    }
    if (ds.dragging) {
      setDragOffsetPx(Math.max(-stepPx * 0.9, Math.min(stepPx * 0.9, dx)));
    }
  };

  const finishSliderPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isPortraitPhone) return;
    const ds = dragStateRef.current;
    if (ds.pointerId !== event.pointerId) return;
    const dx = event.clientX - ds.startX;
    const clampedDragPx = Math.max(-stepPx * 0.9, Math.min(stepPx * 0.9, dx));
    const wasDragging = ds.dragging;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Safe fallback
    }

    dragStateRef.current = { pointerId: null, startX: 0, dragging: false };
    setIsDragging(false);
    setDragOffsetPx(0);

    if (wasDragging) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);

      const threshold = 24;
      if (dx <= -threshold) {
        selectWithSlide(
          FOCUS_OPTIONS[(activeIdx + 1) % FOCUS_OPTIONS.length].mode,
          1,
          clampedDragPx
        );
      } else if (dx >= threshold) {
        selectWithSlide(
          FOCUS_OPTIONS[(activeIdx - 1 + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length].mode,
          -1,
          clampedDragPx
        );
      } else if (Math.abs(clampedDragPx) >= 1) {
        // Settle gently back to center if swipe didn't cross threshold
        const dir: 1 | -1 = clampedDragPx < 0 ? 1 : -1;
        const wrapIdx =
          dir === 1
            ? (activeIdx - 1 + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length
            : (activeIdx + 1) % FOCUS_OPTIONS.length;
        startSlideTransition(dir === 1 ? 2 : -2, FOCUS_OPTIONS[wrapIdx].mode, clampedDragPx);
      }
    }
  };

  const handleFocusClick = (mode: FocusMode) => {
    if (suppressClickRef.current) return;
    const rel = currentRels[mode];
    if (rel === 0) return;
    selectWithSlide(mode, rel === 1 ? 1 : -1);
  };

  const handleFocusKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isPortraitPhone) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      selectWithSlide(
        FOCUS_OPTIONS[(activeIdx - 1 + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length].mode,
        -1
      );
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      selectWithSlide(
        FOCUS_OPTIONS[(activeIdx + 1) % FOCUS_OPTIONS.length].mode,
        1
      );
    }
  };

  const weaponButtonClass = (active: boolean) =>
    isLargeTablet
      ? `focus-ring inline-flex items-center justify-center h-full px-2.5 min-[860px]:px-3 rounded text-[18px] font-medium whitespace-nowrap transition-colors ${
          active ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs' : 'text-[#57524A] hover:text-[#2C2925]'
        }`
      : isTablet
        ? `focus-ring inline-flex items-center justify-center h-full px-3 rounded text-[16px] font-medium whitespace-nowrap transition-colors ${
            active ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs' : 'text-[#57524A] hover:text-[#2C2925]'
          }`
        : isPortraitPhone || isLandscapePhone
          ? `focus-ring inline-flex items-center justify-center h-full px-2 rounded text-[13px] font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs' : 'text-[#57524A] hover:text-[#2C2925]'
            }`
          : `focus-ring inline-flex items-center justify-center h-full px-3 rounded text-[15px] font-medium whitespace-nowrap transition-colors ${
              active ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs' : 'text-[#57524A] hover:text-[#2C2925]'
            }`;

  return (
    <nav
      aria-label="Visualizer controls"
      className={`footer-bar bg-[#F5F1EA] border-t border-[#D6CFC2] shrink-0 ${
        isDesktop
          ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-3 overflow-x-auto'
          : isTablet
            ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 overflow-hidden'
            : isPortraitPhone
              ? 'flex items-center justify-between gap-1.5 overflow-hidden'
              : 'flex items-center justify-between gap-2 overflow-hidden'
      }`}
    >
      {/* Left: Rifle / Handgun */}
      <div
        role="group"
        aria-label="Weapon type"
        className={`inline-flex items-center p-0.5 rounded-md bg-[#E6E0D5] border border-[#D6CFC2] shrink-0 ${
          isLargeTablet
            ? 'h-[56px] justify-self-start'
            : isTablet
              ? 'h-[52px] justify-self-start'
              : isDesktop
                ? 'h-[48px] justify-self-start'
                : 'h-[44px]'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectWeaponType('rifle')}
          aria-pressed={weaponType === 'rifle'}
          className={weaponButtonClass(weaponType === 'rifle')}
        >
          Rifle
        </button>
        <button
          type="button"
          onClick={() => onSelectWeaponType('handgun')}
          aria-pressed={weaponType === 'handgun'}
          className={weaponButtonClass(weaponType === 'handgun')}
        >
          Handgun
        </button>
      </div>

      {/* Middle: Looping focus slider on portrait phones, compact row on landscape phones, unchanged on desktop */}
      {isPortraitPhone ? (
        <div className="relative flex-1 min-w-0 max-w-[148px]">
          <span
            id={focusLabelId}
            className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-[42%] z-30 px-2 py-[1px] rounded-full bg-[#F5F1EA] border border-[#CEC6B7] text-[11px] font-medium leading-none tracking-[0.01em] text-[#57524A] whitespace-nowrap"
          >
            Eye focus
          </span>
          <div
            ref={sliderTrackRef}
            role="group"
            aria-labelledby={focusLabelId}
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onPointerUp={finishSliderPointer}
            onPointerCancel={finishSliderPointer}
            onKeyDown={handleFocusKeyDown}
            className="focus-slider-track relative w-full h-[46px] rounded-md bg-[#E4DDD0] border border-[#CEC6B7] overflow-hidden select-none"
          >
            {/* Cylindrical drum shading: darkest at far edges, completely clear before centered item */}
            <div
              aria-hidden="true"
              className="focus-slider-drum-overlay pointer-events-none absolute inset-0 z-10"
            />
            {FOCUS_OPTIONS.map(({ mode, shortLabel, label, sublabel }) => {
              const isActive = focusMode === mode;
              const rel = currentRels[mode];
              const activeShiftPx = slideAnim ? slideAnim.shiftPx : dragOffsetPx;
              const translateX = rel * stepPx + activeShiftPx;
              const distanceNorm = Math.min(1, Math.abs(translateX) / stepPx);
              const scale = 1 - distanceNorm * 0.12;
              const opacity = 1 - distanceNorm * 0.28;
              const spokenSublabel = sublabel.slice(1, -1);
              const isRunning = slideAnim?.phase === 'run' && !prefersReducedMotion;

              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleFocusClick(mode)}
                  aria-pressed={isActive}
                  aria-label={`${label}, ${spokenSublabel}`}
                  style={{
                    transform: `translate(-50%, -50%) translateX(${translateX}px) scale(${scale})`,
                    opacity,
                    transition: isRunning
                      ? 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'none',
                    zIndex: isActive ? 20 : 5,
                  }}
                  className="focus-slider-item focus-ring absolute left-1/2 top-1/2 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded whitespace-nowrap cursor-pointer"
                >
                  {isActive ? (
                    <span className="mt-[8px] inline-flex flex-col items-center justify-center px-1.5 py-[2px] rounded bg-[#FAF8F3] border border-[#D0C8BA] text-[#2C2925] shadow-[0_1px_3px_rgba(44,41,37,0.14),0_1px_1px_rgba(44,41,37,0.08)]">
                      <span className="text-[13px] font-medium leading-[1.05]">
                        {shortLabel}
                      </span>
                      <span className="text-[11px] font-normal leading-none text-[#57524A]">
                        {sublabel}
                      </span>
                    </span>
                  ) : (
                    <span className="mt-[8px] px-0.5 text-[12px] font-medium leading-[1.05] text-[#57524A] hover:text-[#2C2925]">
                      {shortLabel}
                    </span>
                  )}
                </button>
              );
            })}
            {/* Visual-only wrapping ghost so circular wrap leaves one edge and enters the other in the same direction */}
            {(() => {
              let ghostMode: FocusMode | null = null;
              let ghostRel = 0;
              let shiftPx = 0;
              let isRunning = false;

              if (slideAnim) {
                ghostMode = slideAnim.wrapMode;
                ghostRel = slideAnim.ghostRel;
                shiftPx = slideAnim.shiftPx;
                isRunning = slideAnim.phase === 'run' && !prefersReducedMotion;
              } else if (isDragging && Math.abs(dragOffsetPx) > 0.5) {
                const dir: 1 | -1 = dragOffsetPx < 0 ? 1 : -1;
                const wrapIdx =
                  dir === 1
                    ? (activeIdx - 1 + FOCUS_OPTIONS.length) % FOCUS_OPTIONS.length
                    : (activeIdx + 1) % FOCUS_OPTIONS.length;
                ghostMode = FOCUS_OPTIONS[wrapIdx].mode;
                ghostRel = dir === 1 ? 2 : -2;
                shiftPx = dragOffsetPx;
              }

              if (!ghostMode) return null;
              const opt = FOCUS_OPTIONS.find((o) => o.mode === ghostMode);
              if (!opt) return null;

              const translateX = ghostRel * stepPx + shiftPx;
              const distanceNorm = Math.min(1, Math.abs(translateX) / stepPx);
              const scale = 1 - distanceNorm * 0.12;
              const opacity = 1 - distanceNorm * 0.28;

              return (
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translate(-50%, -50%) translateX(${translateX}px) scale(${scale})`,
                    opacity,
                    transition: isRunning
                      ? 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'none',
                  }}
                  className="focus-slider-item pointer-events-none absolute left-1/2 top-1/2 z-[5] inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#57524A] whitespace-nowrap"
                >
                  <span className="mt-[8px] px-0.5 text-[12px] font-medium leading-[1.05]">
                    {opt.shortLabel}
                  </span>
                </span>
              );
            })()}
          </div>
        </div>
      ) : (
        <div
          role="group"
          aria-label="Eye focus"
          className={`inline-flex items-center p-0.5 rounded-md bg-[#E6E0D5] border border-[#D6CFC2] shrink-0 ${
            isLandscapePhone
              ? 'h-[44px]'
              : isLargeTablet
                ? 'h-[56px] justify-self-center'
                : isTablet
                  ? 'h-[52px] justify-self-center'
                  : 'h-[48px] justify-self-center'
          }`}
        >
          {FOCUS_OPTIONS.map(({ mode, label, sublabel }) => {
            const isActive = focusMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectFocusMode(mode)}
                aria-pressed={isActive}
                aria-label={`${label} ${sublabel}`}
                className={
                  isLargeTablet
                    ? `focus-ring inline-flex flex-col items-center justify-center h-full px-2.5 min-[860px]:px-3.5 py-0.5 rounded whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                          : 'text-[#57524A] hover:text-[#2C2925]'
                      }`
                    : isTablet
                      ? `focus-ring inline-flex flex-col items-center justify-center h-full px-3 py-0.5 rounded whitespace-nowrap transition-colors ${
                          isActive
                            ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                            : 'text-[#57524A] hover:text-[#2C2925]'
                        }`
                      : isLandscapePhone
                        ? `focus-ring inline-flex flex-col items-center justify-center h-full px-2.5 py-0.5 rounded whitespace-nowrap transition-colors ${
                            isActive
                              ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                              : 'text-[#57524A] hover:text-[#2C2925]'
                          }`
                        : `focus-ring inline-flex flex-col items-center justify-center h-full px-3 py-0.5 rounded whitespace-nowrap transition-colors ${
                            isActive
                              ? 'bg-[#FAF8F3] text-[#2C2925] shadow-xs'
                              : 'text-[#57524A] hover:text-[#2C2925]'
                          }`
                }
              >
                <span
                  className={
                    isLargeTablet
                      ? 'text-[18px] font-medium leading-[1.1]'
                      : isTablet
                        ? 'text-[16px] font-medium leading-[1.1]'
                        : isLandscapePhone
                          ? 'text-[13px] font-medium leading-[1.1]'
                          : 'text-[15px] font-medium leading-[1.1]'
                  }
                >
                  {label}
                </span>
                <span
                  className={
                    isLargeTablet
                      ? 'text-[14px] font-normal leading-[1.05] text-[#57524A]'
                      : isTablet
                        ? 'text-[13px] font-normal leading-[1.05] text-[#57524A]'
                        : isLandscapePhone
                          ? 'text-[11px] font-normal leading-[1.05] text-[#57524A]'
                          : 'text-[12px] font-normal leading-[1.05] text-[#57524A]'
                  }
                >
                  {sublabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Right action: Center reset */}
      <button
        type="button"
        onClick={onReset}
        className={
          isLargeTablet
            ? 'focus-ring inline-flex items-center justify-center gap-1.5 h-[56px] px-2.5 min-[860px]:px-3.5 justify-self-end rounded-md text-[18px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 border bg-[#FAF8F3] border-[#D6CFC2] text-[#2C2925] hover:bg-[#EDE8DE] active:bg-[#E2DBD0]'
            : isTablet
              ? 'focus-ring inline-flex items-center justify-center gap-1.5 h-[52px] px-3 justify-self-end rounded-md text-[16px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 border bg-[#FAF8F3] border-[#D6CFC2] text-[#2C2925] hover:bg-[#EDE8DE] active:bg-[#E2DBD0]'
              : isPortraitPhone || isLandscapePhone
                ? 'focus-ring inline-flex items-center justify-center gap-1 h-[44px] px-2 rounded-md text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 border bg-[#FAF8F3] border-[#D6CFC2] text-[#2C2925] hover:bg-[#EDE8DE] active:bg-[#E2DBD0]'
                : 'focus-ring inline-flex items-center justify-center gap-1.5 h-[48px] px-3 justify-self-end rounded-md text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 border bg-[#FAF8F3] border-[#D6CFC2] text-[#2C2925] hover:bg-[#EDE8DE] active:bg-[#E2DBD0]'
        }
        title="Reset to center"
        aria-label="Reset to center"
      >
        <RotateCcw
          className={
            isLargeTablet
              ? 'w-[18px] h-[18px] shrink-0'
              : isTablet || isDesktop
                ? 'w-4 h-4 shrink-0'
                : 'w-3.5 h-3.5 shrink-0'
          }
          aria-hidden="true"
        />
        <span>Center</span>
      </button>
    </nav>
  );
});

ControlPanel.displayName = 'ControlPanel';
