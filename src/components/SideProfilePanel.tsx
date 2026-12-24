import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ComputedSightGeometry,
  DEG_TO_RAD,
  MODEL,
  SIDE_VIEW,
  SightState,
  computeSideRigidTransform,
  projectTargetFacePoint,
} from '../model/sightModel';
import { SightlineBrand } from './SightlineBrand';

interface SideProfilePanelProps {
  state: SightState;
  geom: ComputedSightGeometry;
  onSetAngles: (yawRad: number, pitchRad: number) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onBrandClick: () => void;
}

function buildTargetRingPath(radiusNorm: number, segments = 44): string {
  const pts: string[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const p = projectTargetFacePoint(Math.cos(a) * radiusNorm, Math.sin(a) * radiusNorm);
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

function rotateLocal(
  lx: number,
  ly: number,
  pivotX: number,
  pivotY: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = angleDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: pivotX + lx * c - ly * s,
    y: pivotY + lx * s + ly * c,
  };
}

export const SideProfilePanel: React.FC<SideProfilePanelProps> = ({
  state,
  geom,
  onSetAngles,
  onDragStart,
  onDragEnd,
  onBrandClick,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRectRef = useRef<DOMRect | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [svgScale, setSvgScale] = useState(1);
  const [isAnyTablet, setIsAnyTablet] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(any-pointer: coarse) and (min-width: 700px) and (min-height: 700px)').matches)
      : false
  );
  const [isLargeTablet, setIsLargeTablet] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(any-pointer: coarse) and (min-width: 780px) and (min-height: 780px)').matches)
      : false
  );
  const [isDesktopPointer, setIsDesktopPointer] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(pointer: fine) and (min-width: 640px) and (min-height: 500px)').matches)
      : false
  );
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number }>({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
  });

  useEffect(() => {
    const mqTablet = window.matchMedia?.('(any-pointer: coarse) and (min-width: 700px) and (min-height: 700px)');
    const mqLarge = window.matchMedia?.('(any-pointer: coarse) and (min-width: 780px) and (min-height: 780px)');
    const mqDesktop = window.matchMedia?.('(pointer: fine) and (min-width: 640px) and (min-height: 500px)');
    const sync = () => {
      if (mqTablet) setIsAnyTablet(mqTablet.matches);
      if (mqLarge) setIsLargeTablet(mqLarge.matches);
      if (mqDesktop) setIsDesktopPointer(mqDesktop.matches);
    };
    sync();
    mqTablet?.addEventListener?.('change', sync);
    mqLarge?.addEventListener?.('change', sync);
    mqDesktop?.addEventListener?.('change', sync);
    return () => {
      mqTablet?.removeEventListener?.('change', sync);
      mqLarge?.removeEventListener?.('change', sync);
      mqDesktop?.removeEventListener?.('change', sync);
    };
  }, []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSvgScale(Math.min(rect.width / SIDE_VIEW.width, rect.height / SIDE_VIEW.height));
      }
    };
    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const isHandgun = state.weaponType === 'handgun';
  const spec = geom.spec;

  // Target board facing shooter (left), angled slightly toward viewer:
  //   LEFT edge (tx = -1, farther) -> SMALLER vertically
  //   RIGHT edge (tx = +1, closer) -> BIGGER vertically
  const target = useMemo(() => {
    const h = 1.08;
    const tl = projectTargetFacePoint(-h, h);
    const tr = projectTargetFacePoint(h, h);
    const br = projectTargetFacePoint(h, -h);
    const bl = projectTargetFacePoint(-h, -h);
    const leftMid = projectTargetFacePoint(-h, 0);
    const rightMid = projectTargetFacePoint(h, 0);
    const topMid = projectTargetFacePoint(0, h);
    const bottomMid = projectTargetFacePoint(0, -h);
    const center = projectTargetFacePoint(0, 0);

    return {
      tl,
      tr,
      br,
      bl,
      leftMid,
      rightMid,
      topMid,
      bottomMid,
      center,
      outer: buildTargetRingPath(0.96),
      ring2: buildTargetRingPath(0.72),
      ring3: buildTargetRingPath(0.48),
      ring4: buildTargetRingPath(0.25),
      bull: buildTargetRingPath(0.09),
    };
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Safe fallback
      }
      dragRectRef.current = event.currentTarget.getBoundingClientRect();
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        yaw: state.yawRad,
        pitch: state.pitchRad,
      };
      onDragStart();
      setIsDragging(true);
    },
    [onDragStart, state.pitchRad, state.yawRad]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (!isDragging) return;
      const rect = dragRectRef.current;
      const pxPerSvgUnit = rect
        ? Math.max(0.25, Math.min(rect.width / SIDE_VIEW.width, rect.height / SIDE_VIEW.height))
        : 0.65;
      const dxSvg = (event.clientX - dragStartRef.current.x) / pxPerSvgUnit;
      const dySvg = (event.clientY - dragStartRef.current.y) / pxPerSvgUnit;

      const yawSensitivity = (MODEL.maxYawDeg * DEG_TO_RAD) / 110;
      const pitchSensitivity = (MODEL.maxPitchDeg * DEG_TO_RAD) / 95;
      onSetAngles(
        dragStartRef.current.yaw + dxSvg * yawSensitivity,
        dragStartRef.current.pitch - dySvg * pitchSensitivity
      );
    },
    [isDragging, onSetAngles]
  );

  const handlePointerEnd = useCallback((event: React.PointerEvent<SVGSVGElement>) => {
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Safe cleanup
    }
    dragRectRef.current = null;
    onDragEnd();
    setIsDragging(false);
  }, [onDragEnd]);

  // Single rigid weapon transform + mathematically straight laser ray straight to targetHit!
  const rig = computeSideRigidTransform(geom);

  // Smooth front-to-back perspective taper helper:
  //   x <= 0 (stock/grip) -> stays anchored at scale 1.0
  //   x = muzzleOffset    -> smoothly scales to rig.frontScale (smaller left / bigger right)
  const scaleAt = (lx: number): number => {
    if (lx <= 0) return 1;
    const t = Math.min(1, lx / spec.sideMuzzleOffsetPx);
    return 1 + t * (rig.frontScale - 1);
  };
  const lenAt = (lx: number): number => (lx <= 0 ? lx : lx * rig.lengthScale);

  // Exact world coordinates of sights & hands attached rigidly to the tapered weapon
  const rearLocalX = lenAt(spec.sideRearOffsetPx);
  const frontLocalX = lenAt(spec.sideFrontOffsetPx);
  const muzzleLocalX = lenAt(spec.sideMuzzleOffsetPx);
  const rearS = scaleAt(spec.sideRearOffsetPx);
  const frontS = scaleAt(spec.sideFrontOffsetPx);
  const muzzleS = scaleAt(spec.sideMuzzleOffsetPx);

  const rearWorld = rotateLocal(rearLocalX, -6 * rearS, rig.pivotX, rig.pivotY, rig.rotateDeg);
  const frontWorld = rotateLocal(frontLocalX, -6 * frontS, rig.pivotX, rig.pivotY, rig.rotateDeg);

  // Natural hand attachment points rigidly computed on the rotated weapon
  const foreEndLocalX = lenAt(80);
  const rifleSupportHand = rotateLocal(
    foreEndLocalX,
    12 * scaleAt(80),
    rig.pivotX,
    rig.pivotY,
    rig.rotateDeg
  );
  const pistolHand = rotateLocal(2, 18, rig.pivotX, rig.pivotY, rig.rotateDeg);

  // Subtle ground projection beneath laser ray showing left/right depth
  const muzzleGroundY = SIDE_VIEW.groundY + 2;
  const hitGroundY = 294 + ((rig.targetHitX - target.bl.x) / (target.br.x - target.bl.x)) * 32;

  return (
    <section
      aria-label="Side Angle View"
      className="relative flex flex-col min-h-0 min-w-0 bg-[#CFDDE2] overflow-hidden"
    >
      {/* Minimal panel header: matched responsive height so side-by-side borders & titles align identically */}
      <div className="panel-header panel-header-side relative z-10 border-b border-[#D6CFC2] bg-[#F5F1EA] shrink-0">
        <div className="panel-header-inner flex items-center justify-between gap-2">
          <h2 className="panel-title text-[12.5px] sm:text-[13.5px] lg:text-[14.5px] font-semibold tracking-tight text-[#2C2925] whitespace-nowrap">
            Side Angle
          </h2>
          <SightlineBrand className="brand-portrait-only shrink-0" onClick={onBrandClick} />
        </div>
      </div>

      {/* Full-bleed edge-to-edge outdoor range SVG */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIDE_VIEW.width} ${SIDE_VIEW.height}`}
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full max-h-full overflow-visible svg-interactive-stage ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          role="img"
          aria-label="Side-angle outdoor range scene with standing shooter, rigid weapon, straight sightline laser, and angled target facing the shooter."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <defs>
            <linearGradient id="side-sky-bleed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C9D8DE" />
              <stop offset="65%" stopColor="#DFE7E4" />
              <stop offset="100%" stopColor="#ECEAE1" />
            </linearGradient>
            <linearGradient id="side-ground-bleed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C8BCA6" />
              <stop offset="40%" stopColor="#BBAE96" />
              <stop offset="100%" stopColor="#A69982" />
            </linearGradient>
            <linearGradient id="walnut-stock" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#826247" />
              <stop offset="55%" stopColor="#6B4F37" />
              <stop offset="100%" stopColor="#523C29" />
            </linearGradient>
            <linearGradient id="gunmetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5A626A" />
              <stop offset="50%" stopColor="#34393E" />
              <stop offset="100%" stopColor="#23272B" />
            </linearGradient>
            <linearGradient id="target-paper" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#E6DFCE" />
              <stop offset="100%" stopColor="#F8F4E9" />
            </linearGradient>
          </defs>

          {/* Infinite sky */}
          <rect x="-1500" y="-900" width="3800" height="1180" fill="url(#side-sky-bleed)" />

          {/* Rolling sage hills */}
          <path
            d="M -1500 250 Q -1100 218 -700 236 T -220 220 T 200 234 T 620 218 T 1120 234 T 1650 220 L 2300 240 L 2300 300 L -1500 300 Z"
            fill="#A6B39E"
          />
          <path
            d="M -1500 264 Q -980 242 -420 254 T 180 244 T 640 252 T 1200 240 T 1780 254 L 2300 262 L 2300 310 L -1500 310 Z"
            fill="#92A088"
          />

          {/* Earth berm backstop behind target */}
          <path
            d="M 430 292 Q 505 210 620 206 Q 745 202 880 252 L 980 316 L 430 316 Z"
            fill="#B7AA92"
          />
          <path
            d="M 472 296 Q 550 242 655 238 Q 765 236 890 278 L 980 320 L 472 320 Z"
            fill="#A89B83"
            opacity="0.65"
          />

          {/* Infinite dirt range ground */}
          <rect x="-1500" y="278" width="3800" height="1100" fill="url(#side-ground-bleed)" />
          <line x1="-1500" y1="278" x2="2300" y2="278" stroke="#9B8E78" strokeWidth="1" opacity="0.6" />

          {/* Subtle natural range details */}
          <g aria-hidden="true">
            <g transform="translate(-48, 282)">
              <ellipse cx="0" cy="0" rx="28" ry="12" fill="#7B8971" />
              <ellipse cx="-14" cy="-3" rx="16" ry="11" fill="#89977E" />
              <ellipse cx="14" cy="-4" rx="18" ry="10" fill="#6F7D66" />
            </g>
            <g transform="translate(740, 286)">
              <ellipse cx="0" cy="0" rx="34" ry="13" fill="#7B8971" />
              <ellipse cx="-16" cy="-5" rx="18" ry="12" fill="#89977E" />
              <ellipse cx="18" cy="-3" rx="19" ry="10" fill="#6F7D66" />
            </g>
            <g transform="translate(462, 279)">
              <ellipse cx="0" cy="0" rx="20" ry="8" fill="#829078" opacity="0.85" />
              <ellipse cx="9" cy="-3" rx="12" ry="7" fill="#6E7C65" opacity="0.85" />
            </g>
            <g transform="translate(388, 278)">
              <rect x="-3" y="-26" width="6" height="30" rx="1" fill="#7C6850" />
              <rect x="-3" y="-26" width="2" height="30" fill="#927B60" opacity="0.7" />
              <ellipse cx="2" cy="4" rx="10" ry="2.2" fill="#5D5346" opacity="0.22" />
            </g>
            <g stroke="#9B8E76" strokeWidth="1" opacity="0.4">
              <line x1="-1500" y1="308" x2="2300" y2="304" strokeDasharray="18 24" />
              <line x1="-1500" y1="354" x2="2300" y2="348" strokeDasharray="10 22" />
            </g>
            <g stroke="#7A8268" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.65">
              <path d="M 192 292 L 188 283 M 192 292 L 194 281 M 192 292 L 198 285" />
              <path d="M 326 306 L 323 298 M 326 306 L 329 297 M 326 306 L 333 301" />
              <path d="M 480 328 L 476 320 M 480 328 L 483 319" />
              <path d="M -18 318 L -22 309 M -18 318 L -15 308" />
              <path d="M 696 320 L 692 312 M 696 320 L 700 311" />
            </g>
          </g>

          {/* Subtle ground projection beneath laser ray */}
          <g aria-hidden="true">
            <line
              x1={rig.muzzleX}
              y1={muzzleGroundY}
              x2={rig.targetHitX}
              y2={hitGroundY}
              stroke="#6C6253"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.42"
            />
            <circle cx={rig.targetHitX} cy={hitGroundY} r="2.6" fill="#6C6253" opacity="0.48" />
          </g>

          {/* Ground shadows */}
          <ellipse cx="104" cy="336" rx="44" ry="8" fill="#5A5043" opacity="0.24" />
          <ellipse cx="604" cy="316" rx="86" ry="12" fill="#5A5043" opacity="0.2" />

          {/* =================================================================
              TARGET STAND — facing shooter (left), angled slightly toward viewer:
                - LEFT leg (farther) ends higher on ground (y=294)
                - RIGHT leg (closer) ends lower on ground (y=326)
                - Rear support braces recede cleanly behind-right into the berm
              ================================================================= */}
          <g aria-hidden="true">
            {/* Rear ground runner feet extending back-right behind stand */}
            <line
              x1={target.bl.x + 3}
              y1="294"
              x2={target.bl.x + 42}
              y2="284"
              stroke="#534232"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <line
              x1={target.br.x - 4}
              y1="326"
              x2={target.br.x + 46}
              y2="306"
              stroke="#4D3D2D"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            {/* Rear diagonal braces behind the board */}
            <line
              x1={target.bl.x + 3}
              y1="242"
              x2={target.bl.x + 40}
              y2="284"
              stroke="#5A4735"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <line
              x1={target.br.x - 4}
              y1="246"
              x2={target.br.x + 42}
              y2="306"
              stroke="#52402F"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Far LEFT vertical leg (smaller/higher ground contact) */}
            <line
              x1={target.bl.x + 3}
              y1={target.bl.y - 2}
              x2={target.bl.x + 3}
              y2="294"
              stroke="#665340"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            {/* Near RIGHT vertical leg (larger/lower ground contact) */}
            <line
              x1={target.br.x - 4}
              y1={target.br.y - 2}
              x2={target.br.x - 4}
              y2="326"
              stroke="#7A624A"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            {/* Perspective lower crossbar connecting both legs */}
            <line
              x1={target.bl.x + 3}
              y1="286"
              x2={target.br.x - 4}
              y2="316"
              stroke="#624E3B"
              strokeWidth="4.8"
            />
          </g>

          {/* Backing board side thickness edge (farther-right outer edge receding backward) */}
          <polygon
            points={`
              ${target.tr.x},${target.tr.y}
              ${target.tr.x + 8},${target.tr.y + 3}
              ${target.br.x + 8},${target.br.y - 3}
              ${target.br.x},${target.br.y}
            `}
            fill="#837461"
            stroke="#594D3F"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />

          {/* Main Cream Paper Target Face (Left edge SMALLER/farther, Right edge BIGGER/closer!) */}
          <g>
            <polygon
              points={`
                ${target.tl.x},${target.tl.y}
                ${target.tr.x},${target.tr.y}
                ${target.br.x},${target.br.y}
                ${target.bl.x},${target.bl.y}
              `}
              fill="url(#target-paper)"
              stroke="#6B6052"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d={target.outer} fill="none" stroke="#8C8375" strokeWidth="1.15" />
            <path d={target.ring2} fill="none" stroke="#756C5E" strokeWidth="1.15" />
            <path d={target.ring3} fill="#E4DDD0" stroke="#5A5349" strokeWidth="1.2" />
            <path d={target.ring4} fill="#46423C" stroke="#2F2C27" strokeWidth="1.05" />
            <path d={target.bull} fill="#2C2925" />

            <line
              x1={target.leftMid.x}
              y1={target.leftMid.y}
              x2={target.rightMid.x}
              y2={target.rightMid.y}
              stroke="#57524A"
              strokeWidth="0.8"
              strokeDasharray="3 3"
              opacity="0.42"
            />
            <line
              x1={target.topMid.x}
              y1={target.topMid.y}
              x2={target.bottomMid.x}
              y2={target.bottomMid.y}
              stroke="#57524A"
              strokeWidth="0.8"
              strokeDasharray="3 3"
              opacity="0.42"
            />
          </g>

          {/* Standing Shooter Silhouette */}
          <g aria-hidden="true">
            {/* Back & front legs */}
            <path d="M 84 236 L 78 328 L 94 330 L 104 240 Z" fill="#72685A" />
            <path d="M 102 238 L 116 330 L 132 329 L 118 236 Z" fill="#857A69" />
            <path d="M 76 327 L 96 328 L 98 335 L 74 335 Z" fill="#3D3730" />
            <path d="M 114 328 L 135 327 L 138 335 L 113 335 Z" fill="#3D3730" />

            {/* Torso / jacket */}
            <path
              d="M 80 172 Q 100 164 116 174 L 122 240 Q 102 246 80 240 Z"
              fill="#5C665A"
              stroke="#434B41"
              strokeWidth="1.2"
            />

            {/* Arms tracking EXACT rotated grip coordinates */}
            {isHandgun ? (
              <path
                d={`M 104 184 L ${(104 + pistolHand.x) / 2} ${(184 + pistolHand.y) / 2 + 2} L ${pistolHand.x} ${pistolHand.y}`}
                fill="none"
                stroke="#4D564B"
                strokeWidth="11.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d={`M 102 182 L ${(102 + rifleSupportHand.x) / 2 - 4} ${Math.max(198, rifleSupportHand.y + 20)} L ${rifleSupportHand.x} ${rifleSupportHand.y}`}
                fill="none"
                stroke="#4D564B"
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Neck & Head */}
            <rect x="92" y="154" width="15" height="18" rx="4" fill="#C9A88E" />
            <ellipse
              cx="102"
              cy="149"
              rx="13.5"
              ry="15.5"
              fill="#C9A88E"
              stroke="#9B7E68"
              strokeWidth="0.9"
            />
            <path
              d="M 88 146 Q 91 131 107 132 Q 117 133 117 142 L 124 144 L 111 144 Q 98 142 91 149 Z"
              fill="#464038"
            />
          </g>

          {/* =================================================================
              TAPERED RIGID WEAPON GROUP
              Stock/grip stay anchored at scale 1.0; front scales smaller when
              angled left (away) and larger when angled right (toward viewer).
              ================================================================= */}
          <g transform={`translate(${rig.pivotX}, ${rig.pivotY}) rotate(${rig.rotateDeg})`}>
            {isHandgun ? (
              <g>
                {/* Anchored solid handgun grip + frame */}
                <path
                  d="M -6 10 L 14 10 L 10 18 L 2 40 L -14 37 L -6 18 Z"
                  fill="url(#walnut-stock)"
                  stroke="#3C2B1D"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Trigger guard */}
                <path
                  d="M 10 14 L 22 14 L 20 22 L 8 22"
                  fill="none"
                  stroke="#2B3035"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                {/* Perspective-tapered lower frame */}
                <polygon
                  points={`
                    -8,8
                    ${muzzleLocalX - 2},${(8 - 5) * muzzleS + 5}
                    ${muzzleLocalX - 2},${(14 - 5) * muzzleS + 5}
                    -8,14
                  `}
                  fill="#2A2F34"
                />
                {/* Perspective-tapered slide centered around y=5 (muzzle scales up/down!) */}
                <polygon
                  points={`
                    -10,1.5
                    ${muzzleLocalX},${(1.5 - 5) * muzzleS + 5}
                    ${muzzleLocalX},${(10.5 - 5) * muzzleS + 5}
                    -10,10.5
                  `}
                  fill="url(#gunmetal)"
                  stroke="#1E2226"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
                {/* Brushed steel slide highlight */}
                <line
                  x1="-8"
                  y1="3.5"
                  x2={muzzleLocalX - 2}
                  y2={(3.5 - 5) * muzzleS + 5}
                  stroke="#858E96"
                  strokeWidth="1"
                  opacity="0.65"
                />
                {/* Rear notch sight mounted on slide */}
                <g transform={`translate(${rearLocalX}, ${(1.5 - 5) * rearS + 5}) scale(${rearS})`}>
                  <path d="M -3 0 L -3 -6 L -1 -6 L -1 -3 L 1 -3 L 1 -6 L 3 -6 L 3 0 Z" fill="#23272B" />
                </g>
                {/* Front sight mounted on muzzle tip */}
                <g transform={`translate(${frontLocalX}, ${(1.5 - 5) * frontS + 5}) scale(${frontS})`}>
                  <rect x="-1.8" y="-5.5" width="3.6" height="6" fill="#1E2226" />
                  <circle cx="0" cy="-4.3" r="1" fill="#D4B06A" />
                </g>
                {/* Shooter hand gripping pistol */}
                <circle cx="2" cy="18" r="5.5" fill="#C9A88E" stroke="#9B7E68" strokeWidth="0.8" />
              </g>
            ) : (
              <g>
                {/* Anchored walnut buttstock, wrist, & perspective-tapered fore-end */}
                <polygon
                  points={`
                    -62,8
                    -58,2
                    -10,10
                    ${lenAt(96)},${(10 - 6) * scaleAt(96) + 6}
                    ${lenAt(92)},${(18 - 6) * scaleAt(92) + 6}
                    6,19
                    -16,20
                    -60,28
                  `}
                  fill="url(#walnut-stock)"
                  stroke="#3F2D1F"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Buttplate */}
                <line x1="-61.5" y1="8" x2="-60.5" y2="28" stroke="#2A2E33" strokeWidth="2.5" strokeLinecap="round" />
                {/* Trigger guard */}
                <path
                  d="M -4 18 L 8 18 L 6 25 L -6 24"
                  fill="none"
                  stroke="#2B3035"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Perspective-tapered matte-steel barrel (rear anchored at 1.0, muzzle tapers to frontScale!) */}
                <polygon
                  points={`
                    -14,2.5
                    ${muzzleLocalX},${(2.5 - 6) * muzzleS + 6}
                    ${muzzleLocalX},${(10 - 6) * muzzleS + 6}
                    -14,10
                  `}
                  fill="url(#gunmetal)"
                  stroke="#1E2226"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
                {/* Anchored receiver housing block */}
                <rect x="-12" y="1" width={Math.max(26, lenAt(22) + 12)} height="10" rx="1.5" fill="#2A2E33" stroke="#1E2226" strokeWidth="0.9" />
                {/* Brushed steel highlight straight along tapered barrel */}
                <line
                  x1="-10"
                  y1="4.4"
                  x2={muzzleLocalX - 2}
                  y2={(4.4 - 6) * muzzleS + 6}
                  stroke="#828B93"
                  strokeWidth="1"
                  opacity="0.6"
                />
                {/* Rear notch sight mounted on receiver */}
                <g transform={`translate(${rearLocalX}, ${(1.5 - 6) * rearS + 6}) scale(${rearS})`}>
                  <path d="M -3.6 0 L -3.6 -7.5 L -1.4 -7.5 L -1.4 -3.5 L 1.4 -3.5 L 1.4 -7.5 L 3.6 -7.5 L 3.6 0 Z" fill="#25292D" />
                </g>
                {/* Front sight mounted directly on tapered muzzle tip (scales smaller left / bigger right) */}
                <g transform={`translate(${frontLocalX}, ${(2.5 - 6) * frontS + 6}) scale(${frontS})`}>
                  <rect x="-3" y="-4.5" width="6" height="5" rx="0.8" fill="#25292D" />
                  <rect x="-1.5" y="-9" width="3" height="6" fill="#1F2327" />
                  <circle cx="0" cy="-7.7" r="1.1" fill="#D4B06A" />
                </g>
                {/* Hands holding stock & fore-end */}
                <circle cx={foreEndLocalX} cy={12 * scaleAt(80)} r={5 * scaleAt(80)} fill="#C9A88E" />
                <circle cx="2" cy="16" r="4.5" fill="#C9A88E" stroke="#9B7E68" strokeWidth="0.7" />
              </g>
            )}
          </g>

          {/* 100% STRAIGHT COLLINEAR LASER LINE (always active) */}
          <g aria-hidden="true">
            <line
              x1={rig.muzzleX}
              y1={rig.muzzleY}
              x2={rig.targetHitX}
              y2={rig.targetHitY}
              stroke="#B44A38"
              strokeWidth="1.6"
              strokeDasharray="6 3"
              opacity="0.9"
            />
            <circle cx={rig.targetHitX} cy={rig.targetHitY} r="6.2" fill="rgba(180, 74, 56, 0.2)" />
            <circle
              cx={rig.targetHitX}
              cy={rig.targetHitY}
              r="3.8"
              fill="#B44A38"
              stroke="#F5F0E4"
              strokeWidth="1.3"
            />
          </g>

          {/* Always-Visible Clean Component Labels (Rear sight & Front sight only) */}
          <g className="pointer-events-none select-none">
            {(() => {
              const targetScreenPx = isLargeTablet ? 16 : !isAnyTablet && isDesktopPointer ? 14 : 11;
              const sideLabelFontSize = Math.max(
                11,
                Math.min(30, targetScreenPx / Math.max(0.25, svgScale))
              );
              const isScaledUp = sideLabelFontSize > 12.5;
              const maxLabelY = isScaledUp ? 98 : 108;
              const minLabelY = sideLabelFontSize + 6;
              const labelY = Math.max(
                minLabelY,
                Math.min(maxLabelY, rearWorld.y - 26, frontWorld.y - 26)
              );

              const halfRearW = sideLabelFontSize * 2.6;
              const halfFrontW = sideLabelFontSize * 2.7;
              const sightSpan = frontWorld.x - rearWorld.x;
              const needsSplitAnchor = isHandgun || sightSpan < halfRearW + halfFrontW + 18;
              const midX = (rearWorld.x + frontWorld.x) / 2;

              const rearLabelX = needsSplitAnchor
                ? isScaledUp
                  ? midX - 10
                  : rearWorld.x - 10
                : rearWorld.x;
              const frontLabelX = needsSplitAnchor
                ? isScaledUp
                  ? midX + 10
                  : frontWorld.x + 10
                : frontWorld.x;
              const rearAnchor = needsSplitAnchor ? 'end' : 'middle';
              const frontAnchor = needsSplitAnchor ? 'start' : 'middle';
              const rearLineStartX = needsSplitAnchor
                ? isScaledUp
                  ? rearLabelX - sideLabelFontSize * 2.2
                  : rearWorld.x - 12
                : rearWorld.x;
              const frontLineStartX = needsSplitAnchor
                ? isScaledUp
                  ? frontLabelX + sideLabelFontSize * 2.3
                  : frontWorld.x + 12
                : frontWorld.x;

              const lineStartY = labelY + Math.max(5, sideLabelFontSize * 0.38);

              return (
                <>
                  <text
                    x={rearLabelX}
                    y={labelY}
                    textAnchor={rearAnchor}
                    fontSize={sideLabelFontSize}
                    fontWeight="500"
                    fill="#2C2925"
                  >
                    Rear sight
                  </text>
                  <line
                    x1={rearLineStartX}
                    y1={lineStartY}
                    x2={rearWorld.x}
                    y2={rearWorld.y - 8}
                    stroke="#57524A"
                    strokeWidth="0.85"
                    opacity="0.55"
                  />

                  <text
                    x={frontLabelX}
                    y={labelY}
                    textAnchor={frontAnchor}
                    fontSize={sideLabelFontSize}
                    fontWeight="500"
                    fill="#2C2925"
                  >
                    Front sight
                  </text>
                  <line
                    x1={frontLineStartX}
                    y1={lineStartY}
                    x2={frontWorld.x}
                    y2={frontWorld.y - 8}
                    stroke="#57524A"
                    strokeWidth="0.85"
                    opacity="0.55"
                  />
                </>
              );
            })()}
          </g>
        </svg>
      </div>
    </section>
  );
};
