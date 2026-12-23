import { useCallback, useRef, useState } from 'react';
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

  const beginDrag = useCallback(() => {
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
  }, []);

  const endDrag = useCallback(() => {
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
  }, []);

  /**
   * Directional (inward-only) magnetic snap:
   *  - Moving TOWARD center inside the platform snap radius -> snaps cleanly to (0, 0).
   *  - Moving AWAY from center -> releases immediately with zero pull-back or stickiness.
   */
  const setAngles = useCallback((yawRad: number, pitchRad: number) => {
    setState((prev) => {
      const clamped = clampAngles(yawRad, pitchRad);
      const rawDistPx = computeTargetHitDistancePx(clamped.yawRad, clamped.pitchRad, prev.weaponType);
      const prevDist = prevRawDistRef.current;
      prevRawDistRef.current = rawDistPx;

      // First sample of drag: seed previous distance without forcibly grabbing
      if (prevDist === null) {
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
        return {
          ...prev,
          yawRad: clamped.yawRad,
          pitchRad: clamped.pitchRad,
        };
      }

      // Approaching center inside the tight platform threshold: snap to exact center
      if (movingInward && rawDistPx <= snapRadius) {
        isSnappedRef.current = true;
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

      return {
        ...prev,
        yawRad: clamped.yawRad,
        pitchRad: clamped.pitchRad,
      };
    });
  }, []);

  const nudgeAngles = useCallback((deltaYawDeg: number, deltaPitchDeg: number) => {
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
  }, []);

  const setWeaponType = useCallback((weaponType: WeaponType) => {
    setState((prev) => ({ ...prev, weaponType }));
  }, []);

  const setFocusMode = useCallback((focusMode: FocusMode) => {
    setState((prev) => ({ ...prev, focusMode }));
  }, []);

  /** Resets only angle to center (keeps current weapon & focus) */
  const reset = useCallback(() => {
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
    setState((prev) => ({
      ...INITIAL_SIGHT_STATE,
      weaponType: prev.weaponType,
      focusMode: prev.focusMode,
    }));
  }, []);

  /** Resets everything (weapon, focus, angle) back to defaults */
  const fullReset = useCallback(() => {
    prevRawDistRef.current = null;
    isSnappedRef.current = false;
    setState(INITIAL_SIGHT_STATE);
  }, []);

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
