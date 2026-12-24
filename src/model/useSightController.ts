import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEG_TO_RAD,
  FocusMode,
  INITIAL_SIGHT_STATE,
  SightState,
  WeaponType,
  clampAngles,
  computeTargetHitDistancePx,
  getSnapRadiusPx,
} from './sightModel';

export function useSightController() {
  const [state, setState] = useState<SightState>(INITIAL_SIGHT_STATE);
  const prevRawDistRef = useRef<number | null>(null);
  const isSnappedRef = useRef(false);
  const pendingAnglesRef = useRef<{ yawRad: number; pitchRad: number } | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const cancelPendingFrame = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingAnglesRef.current = null;
  }, []);

  useEffect(() => cancelPendingFrame, [cancelPendingFrame]);

  /**
   * Directional (inward-only) magnetic snap:
   *  - Moving TOWARD center inside the platform snap radius -> snaps cleanly to (0, 0).
   *  - Moving AWAY from center -> releases immediately with zero pull-back or stickiness.
   */
  const applyAngles = useCallback((yawRad: number, pitchRad: number) => {
    setState((prev) => {
      const clamped = clampAngles(yawRad, pitchRad);
      const rawDistPx = computeTargetHitDistancePx(clamped.yawRad, clamped.pitchRad, prev.weaponType);
      const prevDist = prevRawDistRef.current;
      prevRawDistRef.current = rawDistPx;

      // First sample of drag: seed previous distance without forcibly grabbing
      if (prevDist === null) {
        if (prev.yawRad === clamped.yawRad && prev.pitchRad === clamped.pitchRad) {
          return prev;
        }
        return {
          ...prev,
          yawRad: clamped.yawRad,
          pitchRad: clamped.pitchRad,
        };
      }

      const movingInward = rawDistPx < prevDist - 0.05;
      const movingOutward = rawDistPx > prevDist + 0.05;
      const snapRadius = getSnapRadiusPx();

      // Pulling away: release immediately, never magnetize
      if (movingOutward) {
        isSnappedRef.current = false;
        if (prev.yawRad === clamped.yawRad && prev.pitchRad === clamped.pitchRad) {
          return prev;
        }
        return {
          ...prev,
          yawRad: clamped.yawRad,
          pitchRad: clamped.pitchRad,
        };
      }

      // Approaching center inside the tight platform threshold: snap to exact center
      if (movingInward && rawDistPx <= snapRadius) {
        isSnappedRef.current = true;
        if (prev.yawRad === 0 && prev.pitchRad === 0) {
          return prev;
        }
        return {
          ...prev,
          yawRad: 0,
          pitchRad: 0,
        };
      }

      // Micro-jitter pause: preserve snapped state without flickering
      if (isSnappedRef.current) {
        return prev;
      }

      if (prev.yawRad === clamped.yawRad && prev.pitchRad === clamped.pitchRad) {
        return prev;
      }

      return {
        ...prev,
        yawRad: clamped.yawRad,
        pitchRad: clamped.pitchRad,
      };
    });
  }, []);

  const beginDrag = useCallback(() => {
    cancelPendingFrame();
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
  }, [cancelPendingFrame]);

  const endDrag = useCallback(() => {
    const finalAngles = pendingAnglesRef.current;
    cancelPendingFrame();
    if (finalAngles) {
      applyAngles(finalAngles.yawRad, finalAngles.pitchRad);
    }
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
  }, [applyAngles, cancelPendingFrame]);

  // Coalesce high-frequency pointermove updates to at most one React state update per frame
  const setAngles = useCallback(
    (yawRad: number, pitchRad: number) => {
      pendingAnglesRef.current = { yawRad, pitchRad };
      if (rafIdRef.current !== null) return;
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        const next = pendingAnglesRef.current;
        pendingAnglesRef.current = null;
        if (next) {
          applyAngles(next.yawRad, next.pitchRad);
        }
      });
    },
    [applyAngles]
  );

  const nudgeAngles = useCallback(
    (deltaYawDeg: number, deltaPitchDeg: number) => {
      cancelPendingFrame();
      isSnappedRef.current = false;
      prevRawDistRef.current = null;
      setState((prev) => {
        const clamped = clampAngles(
          prev.yawRad + deltaYawDeg * DEG_TO_RAD,
          prev.pitchRad + deltaPitchDeg * DEG_TO_RAD
        );
        const halfYawStepRad = Math.abs(deltaYawDeg) * 0.5 * DEG_TO_RAD;
        const halfPitchStepRad = Math.abs(deltaPitchDeg) * 0.5 * DEG_TO_RAD;
        const yawRad =
          deltaYawDeg !== 0 && Math.abs(clamped.yawRad) <= halfYawStepRad ? 0 : clamped.yawRad;
        const pitchRad =
          deltaPitchDeg !== 0 && Math.abs(clamped.pitchRad) <= halfPitchStepRad ? 0 : clamped.pitchRad;
        return {
          ...prev,
          yawRad,
          pitchRad,
        };
      });
    },
    [cancelPendingFrame]
  );

  const setWeaponType = useCallback((weaponType: WeaponType) => {
    setState((prev) => (prev.weaponType === weaponType ? prev : { ...prev, weaponType }));
  }, []);

  const setFocusMode = useCallback((focusMode: FocusMode) => {
    setState((prev) => (prev.focusMode === focusMode ? prev : { ...prev, focusMode }));
  }, []);

  /** Resets only angle to center (keeps current weapon & focus) */
  const reset = useCallback(() => {
    cancelPendingFrame();
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
    setState((prev) => ({
      ...INITIAL_SIGHT_STATE,
      weaponType: prev.weaponType,
      focusMode: prev.focusMode,
    }));
  }, [cancelPendingFrame]);

  /** Resets everything (weapon, focus, angle) back to defaults */
  const fullReset = useCallback(() => {
    cancelPendingFrame();
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
    setState(INITIAL_SIGHT_STATE);
  }, [cancelPendingFrame]);

  return {
    state,
    beginDrag,
    endDrag,
    setAngles,
    nudgeAngles,
    setWeaponType,
    setFocusMode,
    reset,
    fullReset,
  };
}
