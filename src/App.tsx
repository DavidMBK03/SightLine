import { useCallback, useEffect, useMemo, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ShooterPerspectivePanel } from './components/ShooterPerspectivePanel';
import { SideProfilePanel } from './components/SideProfilePanel';
import { WelcomeModal } from './components/WelcomeModal';
import { computeSightGeometry } from './model/sightModel';
import { useSightController } from './model/useSightController';

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const {
    state,
    beginDrag,
    endDrag,
    setAngles,
    nudgeAngles,
    setWeaponType,
    setFocusMode,
    reset,
    fullReset,
  } = useSightController();

  const geom = useMemo(() => computeSightGeometry(state), [state]);

  const dismissWelcome = useCallback(() => {
    setShowWelcome(false);
  }, []);

  const handleBrandClick = useCallback(() => {
    fullReset();
    setShowWelcome(true);
  }, [fullReset]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showWelcome) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const stepDeg = event.shiftKey ? 0.6 : 0.25;

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        nudgeAngles(0, stepDeg);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        nudgeAngles(0, -stepDeg);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        nudgeAngles(-stepDeg, 0);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        nudgeAngles(stepDeg, 0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nudgeAngles, showWelcome]);

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-[#EBE6DD] text-[#2C2925] overflow-hidden pt-safe px-safe">
      {/* Dual-panel view: stacked 50/50 in portrait, side-by-side in landscape */}
      <main className="visualizer-grid flex-1 min-h-0 w-full">
        <SideProfilePanel
          state={state}
          geom={geom}
          onSetAngles={setAngles}
          onDragStart={beginDrag}
          onDragEnd={endDrag}
          onBrandClick={handleBrandClick}
        />

        <ShooterPerspectivePanel
          state={state}
          geom={geom}
          onSetAngles={setAngles}
          onDragStart={beginDrag}
          onDragEnd={endDrag}
          onBrandClick={handleBrandClick}
        />
      </main>

      <ControlPanel
        weaponType={state.weaponType}
        focusMode={state.focusMode}
        onSelectWeaponType={setWeaponType}
        onSelectFocusMode={setFocusMode}
        onReset={reset}
      />

      <WelcomeModal open={showWelcome} onDismiss={dismissWelcome} />
    </div>
  );
}
