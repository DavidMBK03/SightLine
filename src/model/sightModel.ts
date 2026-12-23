/**
 * Single Source of Truth — Unified 3D Rigid Weapon & Static Eye Model
 *
 * World coordinate system (right-handed, meters):
 *   +X = shooter's right  (deeper into screen away from camera on Side Angle)
 *   +Y = up
 *   +Z = downrange toward target
 */

export type SightType = 'notch' | 'ring';
export type WeaponType = 'rifle' | 'handgun';
export type FocusMode = 'target' | 'front' | 'rear';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SightState {
  yawRad: number;
  pitchRad: number;
  weaponType: WeaponType;
  focusMode: FocusMode;
}

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export interface WeaponSpec {
  id: WeaponType;
  label: string;
  pivot: Vec3;
  rearSight: Vec3;
  frontSight: Vec3;
  muzzle: Vec3;
  // Side-angle rigid SVG coordinates relative to pivot (0, 0) in px
  // All parts live inside ONE rigid group rotated around sidePivotX/sightAxisY
  sidePivotX: number;
  sideMuzzleOffsetPx: number;
  sideRearOffsetPx: number;
  sideFrontOffsetPx: number;
  sideTargetX: number;
  // Angular aperture/notch dimensions for Shooter's POV (relative to fixed eye)
  peepInnerRadius: number;
  peepOuterRadius: number;
  notchHalfWidth: number;
  notchDepth: number;
  notchWingHalfWidth: number;
  frontPostHalfWidth: number;
}

export const WEAPON_SPECS: Record<WeaponType, WeaponSpec> = {
  rifle: {
    id: 'rifle',
    label: 'Rifle',
    pivot: { x: 0, y: 0, z: 0.24 },
    rearSight: { x: 0, y: 0, z: 0.44 },
    frontSight: { x: 0, y: 0, z: 1.12 },
    muzzle: { x: 0, y: 0, z: 1.2 },
    // Rigid rifle proportions relative to shooter shoulder (x=102, eye=114, sightAxisY=160)
    sidePivotX: 162,
    sideRearOffsetPx: 14,
    sideFrontOffsetPx: 142,
    sideMuzzleOffsetPx: 158,
    sideTargetX: 586,
    peepInnerRadius: 0.024,
    peepOuterRadius: 0.035,
    notchHalfWidth: 0.0102,
    notchDepth: 0.024,
    notchWingHalfWidth: 0.036,
    frontPostHalfWidth: 0.0082,
  },
  handgun: {
    id: 'handgun',
    label: 'Handgun',
    pivot: { x: 0, y: 0, z: 0.54 },
    rearSight: { x: 0, y: 0, z: 0.58 },
    frontSight: { x: 0, y: 0, z: 0.78 },
    muzzle: { x: 0, y: 0, z: 0.8 },
    // Realistic arm's-length handgun position & compact scale relative to standing shooter
    sidePivotX: 174,
    sideRearOffsetPx: 4,
    sideFrontOffsetPx: 46,
    sideMuzzleOffsetPx: 50,
    sideTargetX: 586,
    peepInnerRadius: 0.03,
    peepOuterRadius: 0.044,
    notchHalfWidth: 0.0145,
    notchDepth: 0.028,
    notchWingHalfWidth: 0.045,
    frontPostHalfWidth: 0.0085,
  },
};

export const MODEL = {
  eye: { x: 0, y: 0, z: 0 } as Vec3,
  targetZ: 5.5,
  targetRadius: 0.56,
  maxYawDeg: 5.6,
  maxPitchDeg: 5.2,
  alignedToleranceDeg: 0.08,
} as const;

export const SIDE_VIEW = {
  width: 740,
  height: 390,
  sightAxisY: 160,
  groundY: 326,
  eyeScreenX: 112,
  // Amplified visual pitch so rifle/handgun tilt matches the exact straight laser line!
  visualPitchGain: 1.95,
  // Target board perspective (facing toward shooter on left, angled slightly toward viewer):
  //   LEFT edge (tx = -1, farther from viewer)  -> SMALLER (0.80x height)
  //   RIGHT edge (tx = +1, closer to viewer)    -> BIGGER  (1.20x height)
  targetCenterX: 586,
  targetHalfW: 54,
  targetBaseHalfH: 76,
  targetPerspectiveTaper: 0.2,
} as const;

export const POV_VIEW = {
  width: 480,
  height: 480,
  centerX: 240,
  centerY: 240,
  angularScale: 1700,
} as const;

/** Default opens with Notch sight, Rifle, Front sight focus (correct focal plane) */
export const INITIAL_SIGHT_STATE: SightState = {
  yawRad: 0,
  pitchRad: 0,
  weaponType: 'rifle',
  focusMode: 'front',
};

export interface AimPreset {
  id: string;
  title: string;
  yawDeg: number;
  pitchDeg: number;
}

export const AIM_PRESETS: readonly AimPreset[] = [
  { id: 'centered', title: 'Centered', yawDeg: 0, pitchDeg: 0 },
  { id: 'high', title: 'Up', yawDeg: 0, pitchDeg: 3.4 },
  { id: 'left', title: 'Left', yawDeg: -3.8, pitchDeg: 0 },
  { id: 'low-right', title: 'Down & right', yawDeg: 3.2, pitchDeg: -2.8 },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function clampAngles(yawRad: number, pitchRad: number): { yawRad: number; pitchRad: number } {
  const maxYaw = MODEL.maxYawDeg * DEG_TO_RAD;
  const maxPitch = MODEL.maxPitchDeg * DEG_TO_RAD;
  return {
    yawRad: clamp(yawRad, -maxYaw, maxYaw),
    pitchRad: clamp(pitchRad, -maxPitch, maxPitch),
  };
}

/** Exact visual radii in Shooter's POV SVG units */
export const TARGET_INNER_BLACK_PX = (MODEL.targetRadius / MODEL.targetZ) * POV_VIEW.angularScale * 0.08;
export const LASER_OUTER_WHITE_PX = 4.9; // inner red r=4.2 + outer white stroke 1.4/2

/**
 * Platform-aware magnetic center snap radius in Shooter's POV SVG pixels:
 *   - Mobile:  touch assist (~9.5px, well inside darkest center circle)
 *   - Tablet:  lighter touch assist (~6.2px)
 *   - Desktop: tight assist (~2.8px, mouse/trackpad precision)
 */
export function getSnapRadiusPx(): number {
  if (typeof window === 'undefined') return 6.2;
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const finePointer = Boolean(window.matchMedia?.('(pointer: fine)').matches);

  if (finePointer && window.innerWidth >= 900) return 2.8;
  if (minDim < 550) return 9.5;
  if (minDim < 880) return 6.2;
  return 2.8;
}

/** Distance in Shooter's POV SVG pixels from exact target center for raw weapon angles */
export function computeTargetHitDistancePx(
  yawRad: number,
  pitchRad: number,
  weaponType: WeaponType
): number {
  const clamped = clampAngles(yawRad, pitchRad);
  const spec = WEAPON_SPECS[weaponType];
  const forwardDir = weaponForwardDir(clamped.yawRad, clamped.pitchRad);
  const safeDz = Math.max(0.1, forwardDir.z);
  const t = (MODEL.targetZ - spec.pivot.z) / safeDz;
  const hitX = spec.pivot.x + forwardDir.x * t;
  const hitY = spec.pivot.y + forwardDir.y * t;

  const pxX = (hitX / MODEL.targetZ) * POV_VIEW.angularScale;
  const pxY = (hitY / MODEL.targetZ) * POV_VIEW.angularScale;
  return Math.hypot(pxX, pxY);
}

export function transformWeaponPoint(
  localPt: Vec3,
  spec: WeaponSpec,
  yawRad: number,
  pitchRad: number
): Vec3 {
  const dx = localPt.x - spec.pivot.x;
  const dy = localPt.y - spec.pivot.y;
  const dz = localPt.z - spec.pivot.z;

  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const x1 = dx;
  const y1 = dy * cp + dz * sp;
  const z1 = -dy * sp + dz * cp;

  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;

  return {
    x: spec.pivot.x + x2,
    y: spec.pivot.y + y2,
    z: spec.pivot.z + z2,
  };
}

export function weaponForwardDir(yawRad: number, pitchRad: number): Vec3 {
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  return { x: sy * cp, y: sp, z: cy * cp };
}

export interface ComputedSightGeometry {
  spec: WeaponSpec;
  yawRad: number;
  pitchRad: number;
  yawDeg: number;
  pitchDeg: number;
  rearAngular: Vec2;
  frontAngular: Vec2;
  hitAngular: Vec2;
  targetHitNorm: Vec2;
  isOnBullseye: boolean;
}

export function computeSightGeometry(state: SightState): ComputedSightGeometry {
  const spec = WEAPON_SPECS[state.weaponType];
  const { yawRad, pitchRad } = state;

  const rearSight = transformWeaponPoint(spec.rearSight, spec, yawRad, pitchRad);
  const frontSight = transformWeaponPoint(spec.frontSight, spec, yawRad, pitchRad);
  const forwardDir = weaponForwardDir(yawRad, pitchRad);

  const safeDz = Math.max(0.1, forwardDir.z);
  const t = (MODEL.targetZ - spec.pivot.z) / safeDz;
  const hitX = spec.pivot.x + forwardDir.x * t;
  const hitY = spec.pivot.y + forwardDir.y * t;

  const projectAng = (pt: Vec3): Vec2 => ({
    x: (pt.x - MODEL.eye.x) / Math.max(0.1, pt.z - MODEL.eye.z),
    y: (pt.y - MODEL.eye.y) / Math.max(0.1, pt.z - MODEL.eye.z),
  });

  const rearAngular = projectAng(rearSight);
  const frontAngular = projectAng(frontSight);
  const hitAngular = projectAng({ x: hitX, y: hitY, z: MODEL.targetZ });

  const yawDeg = yawRad * RAD_TO_DEG;
  const pitchDeg = pitchRad * RAD_TO_DEG;

  return {
    spec,
    yawRad,
    pitchRad,
    yawDeg,
    pitchDeg,
    rearAngular,
    frontAngular,
    hitAngular,
    targetHitNorm: {
      x: hitX / MODEL.targetRadius,
      y: hitY / MODEL.targetRadius,
    },
    isOnBullseye: Math.hypot(yawDeg, pitchDeg) <= MODEL.alignedToleranceDeg,
  };
}

/**
 * Projects a normalized point (tx, ty) ∈ [-1..1] onto the target face facing
 * TOWARD the shooter (left) AND angled slightly toward the viewer:
 *   - tx = -1 (LEFT edge, farther from camera) -> SMALLER (shorter vertically)
 *   - tx = +1 (RIGHT edge, closer to camera)  -> BIGGER  (taller vertically)
 */
export function projectTargetFacePoint(tx: number, ty: number): { x: number; y: number } {
  const persp = 1 + tx * SIDE_VIEW.targetPerspectiveTaper;
  return {
    x: SIDE_VIEW.targetCenterX + tx * SIDE_VIEW.targetHalfW,
    y: SIDE_VIEW.sightAxisY - ty * SIDE_VIEW.targetBaseHalfH * persp,
  };
}

/**
 * Computes the exact rigid weapon screen rotation angle (SVG degrees, + = clockwise/down)
 * and the exact collinear laser line from muzzle straight onto the angled target face!
 */
export function computeSideRigidTransform(geom: ComputedSightGeometry): {
  pivotX: number;
  pivotY: number;
  rotateDeg: number;
  frontScale: number;
  lengthScale: number;
  muzzleX: number;
  muzzleY: number;
  targetHitX: number;
  targetHitY: number;
} {
  const { spec, yawRad, pitchRad, targetHitNorm } = geom;
  const pivotX = spec.sidePivotX;
  const pivotY = SIDE_VIEW.sightAxisY;

  const targetPt = projectTargetFacePoint(targetHitNorm.x, targetHitNorm.y);
  const targetHitX = targetPt.x;
  const targetHitY = targetPt.y;

  const dx = targetHitX - pivotX;
  const dy = targetHitY - pivotY;
  const angleRad = Math.atan2(dy, dx);
  const rotateDeg = angleRad * RAD_TO_DEG;

  // Front-to-back perspective taper for horizontal yaw while stock/grip stay anchored at 1.0:
  //   yaw < 0 (swung LEFT away from viewer) -> front scales SMALLER (down to ~0.64x)
  //   yaw > 0 (swung RIGHT toward viewer)   -> front scales BIGGER (up to ~1.36x)
  // Matches the target board where the left edge is farther/smaller and right edge is closer/bigger.
  const maxYawSin = Math.sin(MODEL.maxYawDeg * DEG_TO_RAD);
  const yawNorm = clamp(Math.sin(yawRad) / maxYawSin, -1, 1);
  const frontScale = 1 + yawNorm * 0.36;

  // Subtle horizontal length foreshortening as weapon angles toward or away from camera
  const lengthScale = 1 - Math.abs(yawNorm) * 0.14;

  // Exact muzzle tip matching the foreshortened rigid barrel
  const muzzleLen = spec.sideMuzzleOffsetPx * lengthScale;
  const muzzleX = pivotX + Math.cos(angleRad) * muzzleLen;
  const muzzleY = pivotY + Math.sin(angleRad) * muzzleLen;

  void pitchRad;

  return {
    pivotX,
    pivotY,
    rotateDeg,
    frontScale,
    lengthScale,
    muzzleX,
    muzzleY,
    targetHitX,
    targetHitY,
  };
}

/** Projects an angular coordinate into Shooter's POV SVG coords */
export function projectAngularToPOV(ang: Vec2): { x: number; y: number } {
  return {
    x: POV_VIEW.centerX + ang.x * POV_VIEW.angularScale,
    y: POV_VIEW.centerY - ang.y * POV_VIEW.angularScale,
  };
}

export const SIGHT_TYPE_INFO: Record<SightType, { name: string; cue: string }> = {
  notch: {
    name: 'Open Notch Sight',
    cue: 'Line the top edge of the front post evenly with the two rear notch shoulders, with equal space on both sides.',
  },
  ring: {
    name: 'Ring (Peep) Sight',
    cue: 'Center the front post tip inside the circular rear ring while keeping your eye still behind the sight.',
  },
};
