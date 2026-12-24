import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ComputedSightGeometry,
  MODEL,
  POV_VIEW,
  SightState,
  projectAngularToPOV,
} from '../model/sightModel';

import { SightlineBrand } from './SightlineBrand';

interface ShooterPerspectivePanelProps {
  state: SightState;
  geom: ComputedSightGeometry;
  onSetAngles: (yawRad: number, pitchRad: number) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onBrandClick: () => void;
}

const CX = POV_VIEW.centerX;
const CY = POV_VIEW.centerY;
const S = POV_VIEW.angularScale;
const TARGET_SCREEN_RADIUS = (MODEL.targetRadius / MODEL.targetZ) * S;
// Extend far enough below (0, 0) to clear tall landscape tablets even at max upward pitch,
// while trimming ~310 SVG units of invisible steel out of the blur filter bitmap.
const LOCAL_SIGHT_BOTTOM_Y = 450;

export const ShooterPerspectivePanel: React.FC<ShooterPerspectivePanelProps> = ({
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
  const [isSmallTabletPortrait, setIsSmallTabletPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(
          window.matchMedia?.(
            '(any-pointer: coarse) and (orientation: portrait) and (min-width: 700px) and (max-width: 779px)'
          ).matches
        )
      : false
  );
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number }>({
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
  });

  useEffect(() => {
    const mq = window.matchMedia?.(
      '(any-pointer: coarse) and (orientation: portrait) and (min-width: 700px) and (max-width: 779px)'
    );
    if (!mq) return;
    const sync = () => setIsSmallTabletPortrait(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSvgScale(Math.min(rect.width / POV_VIEW.width, rect.height / POV_VIEW.height));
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

  // Free 2D drag on main canvas — cache bounding rect on pointerdown to avoid per-move layout thrashing
  const handleCanvasDown = useCallback(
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

  const handleCanvasMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (!isDragging) return;
      const rect = dragRectRef.current;
      // True 1:1 tracking: convert screen pixel drag directly into SVG viewBox units
      const pxPerSvgUnit = rect
        ? Math.max(0.25, Math.min(rect.width / POV_VIEW.width, rect.height / POV_VIEW.height))
        : 0.8;
      const dxSvg = (event.clientX - dragStartRef.current.x) / pxPerSvgUnit;
      const dySvg = (event.clientY - dragStartRef.current.y) / pxPerSvgUnit;
      const radPerSvgUnit = 1 / POV_VIEW.angularScale;
      onSetAngles(
        dragStartRef.current.yaw + dxSvg * radPerSvgUnit,
        dragStartRef.current.pitch - dySvg * radPerSvgUnit
      );
    },
    [isDragging, onSetAngles]
  );

  const handleCanvasEnd = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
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
    },
    [onDragEnd]
  );

  const spec = geom.spec;
  const rearPt = projectAngularToPOV(geom.rearAngular);
  const frontPt = projectAngularToPOV(geom.frontAngular);
  const hitPt = projectAngularToPOV(geom.hitAngular);

  const notchDepth = (spec.notchDepth / spec.rearSight.z) * S;

  // 3 Eye Focus Modes (left-to-right): Target focus, Front focus (correct default), Rear focus
  // Every out-of-focus sight shares the exact same blur (2.6); out-of-focus target stays soft (1.8).
  const targetIsBlurred = state.focusMode !== 'target';
  const targetFilter = targetIsBlurred ? 'url(#blur-target-soft)' : undefined;
  const frontFilter = state.focusMode === 'front' ? undefined : 'url(#front-blur-sight)';
  const rearFilter = state.focusMode === 'rear' ? undefined : 'url(#rear-blur-sight)';

  // Memoized static background scenery — never re-rendered during drag
  const staticBackground = useMemo(
    () => (
      <>
        <rect x="-1200" y="-900" width="2880" height="1150" fill="url(#pov-sky-bleed)" />
        <path
          d="M -1200 186 Q -780 154 -360 174 T 140 162 T 580 172 T 1040 156 T 1480 172 L 1680 164 L 1680 260 L -1200 260 Z"
          fill="#A1AD99"
        />
        <path
          d="M -1200 212 Q -720 192 -280 206 T 200 198 T 640 208 T 1100 192 T 1560 206 L 1680 200 L 1680 270 L -1200 270 Z"
          fill="#8E9C85"
        />
        <rect x="-1200" y="232" width="2880" height="1200" fill="url(#pov-berm-bleed)" />
        <line x1="-1200" y1="232" x2="1680" y2="232" stroke="#9F937F" strokeWidth="1" opacity="0.5" />
        <g aria-hidden="true" opacity="0.88">
          <g transform="translate(-44, 240)">
            <ellipse cx="0" cy="0" rx="34" ry="15" fill="#7D8B73" />
            <ellipse cx="-16" cy="-5" rx="19" ry="12" fill="#8C9A82" />
            <ellipse cx="16" cy="-3" rx="18" ry="11" fill="#6F7D66" />
          </g>
          <g transform="translate(526, 242)">
            <ellipse cx="0" cy="0" rx="36" ry="14" fill="#7D8B73" />
            <ellipse cx="-16" cy="-4" rx="18" ry="11" fill="#8C9A82" />
            <ellipse cx="18" cy="-4" rx="20" ry="12" fill="#6F7D66" />
          </g>
          <g transform="translate(56, 250)">
            <rect x="-2.5" y="-18" width="5" height="22" fill="#78644D" opacity="0.7" />
          </g>
          <g stroke="#7A8268" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.55">
            <path d="M 18 320 L 14 310 M 18 320 L 20 308 M 18 320 L 25 313" />
            <path d="M 426 332 L 422 322 M 426 332 L 430 321" />
            <path d="M -90 368 L -95 356 M -90 368 L -85 358" />
            <path d="M 590 356 L 585 346 M 590 356 L 594 345" />
          </g>
        </g>
      </>
    ),
    []
  );

  // Memoized static target board (moving red dot pulled outside so WebKit never re-blurs the target during drag)
  const staticTargetLayer = useMemo(
    () => (
      <g filter={targetFilter} aria-hidden="true">
        <rect
          x={CX - TARGET_SCREEN_RADIUS * 0.88}
          y={CY + TARGET_SCREEN_RADIUS * 0.82}
          width="14"
          height="170"
          fill="#6F5B46"
        />
        <rect
          x={CX + TARGET_SCREEN_RADIUS * 0.88 - 14}
          y={CY + TARGET_SCREEN_RADIUS * 0.82}
          width="14"
          height="170"
          fill="#6F5B46"
        />
        <rect
          x={CX - TARGET_SCREEN_RADIUS * 1.06}
          y={CY - TARGET_SCREEN_RADIUS * 1.06}
          width={TARGET_SCREEN_RADIUS * 2.12}
          height={TARGET_SCREEN_RADIUS * 2.12}
          rx="3"
          fill="url(#paper-vignette)"
          stroke="#B2A794"
          strokeWidth="1.5"
        />
        <circle cx={CX} cy={CY} r={TARGET_SCREEN_RADIUS * 0.94} fill="none" stroke="#9A9182" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r={TARGET_SCREEN_RADIUS * 0.7} fill="none" stroke="#857C6D" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r={TARGET_SCREEN_RADIUS * 0.46} fill="#E7E0D2" stroke="#686055" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r={TARGET_SCREEN_RADIUS * 0.24} fill="#46423C" />
        <circle cx={CX} cy={CY} r={TARGET_SCREEN_RADIUS * 0.08} fill="#2C2925" />
        <line x1={CX - TARGET_SCREEN_RADIUS} y1={CY} x2={CX + TARGET_SCREEN_RADIUS} y2={CY} stroke="#7A7265" strokeWidth="0.7" strokeDasharray="4 4" opacity="0.32" />
        <line x1={CX} y1={CY - TARGET_SCREEN_RADIUS} x2={CX} y2={CY + TARGET_SCREEN_RADIUS} stroke="#7A7265" strokeWidth="0.7" strokeDasharray="4 4" opacity="0.32" />
      </g>
    ),
    [targetFilter]
  );

  const staticCenterHairlines = useMemo(
    () => (
      <g aria-hidden="true" stroke="#3F6680" strokeWidth="1" opacity="0.4">
        <line x1={CX - 12} y1={CY} x2={CX - 5} y2={CY} />
        <line x1={CX + 5} y1={CY} x2={CX + 12} y2={CY} />
        <line x1={CX} y1={CY - 12} x2={CX} y2={CY - 5} />
        <line x1={CX} y1={CY + 5} x2={CX} y2={CY + 12} />
      </g>
    ),
    []
  );

  // Cached static front sight SVG — centered at (CX, CY) and moved on its own GPU-composited layer via translate3d
  const frontSightLayerSvg = useMemo(() => {
    const frontHalfW = (spec.frontPostHalfWidth / spec.frontSight.z) * S;
    const frontShoulderY = CY + (state.weaponType === 'handgun' ? 46 : 74);
    const frontBaseY = CY + LOCAL_SIGHT_BOTTOM_Y;
    const frontPostPath = `
      M ${CX - frontHalfW} ${CY}
      L ${CX + frontHalfW} ${CY}
      L ${CX + frontHalfW} ${frontShoulderY}
      L ${CX + frontHalfW * 2.4} ${frontShoulderY + 14}
      L ${CX + frontHalfW * 2.4} ${frontBaseY}
      L ${CX - frontHalfW * 2.4} ${frontBaseY}
      L ${CX - frontHalfW * 2.4} ${frontShoulderY + 14}
      L ${CX - frontHalfW} ${frontShoulderY}
      Z
    `;
    return (
      <svg
        viewBox={`0 0 ${POV_VIEW.width} ${POV_VIEW.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="front-steel-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1E2226" />
            <stop offset="45%" stopColor="#353B42" />
            <stop offset="100%" stopColor="#1C2024" />
          </linearGradient>
          <filter
            id="front-blur-sight"
            filterUnits="userSpaceOnUse"
            x="176"
            y="220"
            width="128"
            height="486"
          >
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        </defs>
        <g filter={frontFilter}>
          <path
            d={frontPostPath}
            fill="url(#front-steel-grad)"
            stroke="#171A1D"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <line
            x1={CX - frontHalfW + 1}
            y1={CY + 1.2}
            x2={CX + frontHalfW - 1}
            y2={CY + 1.2}
            stroke="#7E868E"
            strokeWidth="1.2"
            opacity="0.65"
          />
          <circle
            cx={CX}
            cy={CY + 6.5}
            r="3"
            fill="#DCD6C8"
            stroke="#1E2125"
            strokeWidth="0.6"
          />
        </g>
      </svg>
    );
  }, [frontFilter, spec.frontPostHalfWidth, spec.frontSight.z, state.weaponType]);

  // Cached static rear sight SVG — centered at (CX, CY) and moved on its own GPU-composited layer via translate3d
  const rearSightLayerSvg = useMemo(() => {
    const notchHalfW = (spec.notchHalfWidth / spec.rearSight.z) * S;
    const rearNotchDepth = (spec.notchDepth / spec.rearSight.z) * S;
    const notchWingHalfW = (spec.notchWingHalfWidth / spec.rearSight.z) * S;
    const bladeBottomY = CY + LOCAL_SIGHT_BOTTOM_Y;
    const notchBladePath = `
      M ${CX - notchWingHalfW} ${bladeBottomY}
      L ${CX - notchWingHalfW} ${CY + 6}
      L ${CX - notchWingHalfW + 10} ${CY}
      L ${CX - notchHalfW} ${CY}
      L ${CX - notchHalfW} ${CY + rearNotchDepth}
      L ${CX + notchHalfW} ${CY + rearNotchDepth}
      L ${CX + notchHalfW} ${CY}
      L ${CX + notchWingHalfW - 10} ${CY}
      L ${CX + notchWingHalfW} ${CY + 6}
      L ${CX + notchWingHalfW} ${bladeBottomY}
      Z
    `;
    return (
      <svg
        viewBox={`0 0 ${POV_VIEW.width} ${POV_VIEW.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="rear-steel-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#454C54" />
            <stop offset="50%" stopColor="#2E3338" />
            <stop offset="100%" stopColor="#22262A" />
          </linearGradient>
          <filter
            id="rear-blur-sight"
            filterUnits="userSpaceOnUse"
            x="82"
            y="220"
            width="316"
            height="486"
          >
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        </defs>
        <g filter={rearFilter}>
          <path
            d={notchBladePath}
            fill="url(#rear-steel-grad)"
            stroke="#181B1E"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <line
            x1={CX - notchWingHalfW + 11}
            y1={CY + 1.5}
            x2={CX - notchHalfW - 1}
            y2={CY + 1.5}
            stroke="#7B838B"
            strokeWidth="1.2"
            opacity="0.65"
          />
          <line
            x1={CX + notchHalfW + 1}
            y1={CY + 1.5}
            x2={CX + notchWingHalfW - 11}
            y2={CY + 1.5}
            stroke="#7B838B"
            strokeWidth="1.2"
            opacity="0.65"
          />
          <circle cx={CX - notchHalfW - 22} cy={CY + 22} r="3.4" fill="#DCD6C8" opacity="0.85" />
          <circle cx={CX + notchHalfW + 22} cy={CY + 22} r="3.4" fill="#DCD6C8" opacity="0.85" />
        </g>
      </svg>
    );
  }, [rearFilter, spec.notchDepth, spec.notchHalfWidth, spec.notchWingHalfWidth, spec.rearSight.z]);

  const frontTxPx = (frontPt.x - CX) * svgScale;
  const frontTyPx = (frontPt.y - CY) * svgScale;
  const rearTxPx = (rearPt.x - CX) * svgScale;
  const rearTyPx = (rearPt.y - CY) * svgScale;

  const targetStatusScreenPx = isSmallTabletPortrait ? 16 : 13;
  const statusFontSize = Math.max(
    14.5,
    Math.min(40, targetStatusScreenPx / Math.max(0.25, svgScale))
  );
  const glowScale = statusFontSize / 14.5;
  const notchBottom = rearPt.y + notchDepth;
  const desiredStatusY =
    notchBottom + Math.max(42, (POV_VIEW.height - notchBottom) * 0.34);
  const minStatusY = notchBottom + statusFontSize * 0.85;
  const maxStatusY = POV_VIEW.height - statusFontSize * 0.78;
  const statusY =
    minStatusY <= maxStatusY
      ? Math.max(minStatusY, Math.min(maxStatusY, desiredStatusY))
      : Math.min(maxStatusY, Math.max(notchBottom + statusFontSize * 0.5, desiredStatusY));
  const statusLabel = geom.isOnBullseye ? 'On-center' : 'Off-center';
  const glowColor = geom.isOnBullseye ? '#4FD46F' : '#E05742';
  const innerGlow = geom.isOnBullseye ? '#7CE896' : '#F2806D';

  return (
    <section
      aria-label="Shooter’s View"
      className="relative flex flex-col min-h-0 min-w-0 bg-[#CFDCE1] overflow-hidden"
    >
      {/* Minimal header: matched responsive height so side-by-side borders & titles align identically */}
      <div className="panel-header panel-header-shooter relative z-10 border-b border-[#D6CFC2] bg-[#F5F1EA] shrink-0">
        <div className="panel-header-inner flex items-center justify-between gap-2">
          <h2 className="panel-title text-[12.5px] sm:text-[13.5px] lg:text-[14.5px] font-semibold tracking-tight text-[#2C2925] whitespace-nowrap">
            Shooter’s View
          </h2>
          <SightlineBrand className="brand-landscape-only shrink-0" onClick={onBrandClick} />
        </div>
      </div>

      {/* Edge-to-edge outdoor range SVG with cached GPU-composited sight layers */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        {/* Base interactive stage: static scenery, cached static target (blurred only once), fixed ticks, and filter-free moving red dot */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${POV_VIEW.width} ${POV_VIEW.height}`}
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full max-h-full overflow-visible svg-interactive-stage ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          role="img"
          aria-label="First-person iron sight view. Drag to adjust weapon aim."
          onPointerDown={handleCanvasDown}
          onPointerMove={handleCanvasMove}
          onPointerUp={handleCanvasEnd}
          onPointerCancel={handleCanvasEnd}
        >
          <defs>
            <linearGradient id="pov-sky-bleed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C9D8DE" />
              <stop offset="56%" stopColor="#E4EAE6" />
              <stop offset="100%" stopColor="#DFDCD1" />
            </linearGradient>
            <linearGradient id="pov-berm-bleed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C4B8A3" />
              <stop offset="100%" stopColor="#ACA08A" />
            </linearGradient>
            <radialGradient id="paper-vignette" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#F8F4E9" />
              <stop offset="100%" stopColor="#E7E0D0" />
            </radialGradient>
            {/* Pre-softened radial gradient matches the 1.8px target blur on the moving dot with zero Gaussian filter pass */}
            <radialGradient id="hit-dot-blurred" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B44A38" stopOpacity="0.94" />
              <stop offset="28%" stopColor="#B44A38" stopOpacity="0.78" />
              <stop offset="46%" stopColor="#EAE1D2" stopOpacity="0.62" />
              <stop offset="66%" stopColor="#B44A38" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#B44A38" stopOpacity="0" />
            </radialGradient>
            <filter
              id="blur-target-soft"
              filterUnits="userSpaceOnUse"
              x="42"
              y="42"
              width="396"
              height="524"
            >
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>

          {staticBackground}
          {staticTargetLayer}

          {/* Moving red hit marker moved outside the target blur group so target stays cached */}
          <g transform={`translate(${hitPt.x}, ${hitPt.y})`} aria-hidden="true">
            {targetIsBlurred ? (
              <circle cx="0" cy="0" r="10.2" fill="url(#hit-dot-blurred)" />
            ) : (
              <>
                <circle cx="0" cy="0" r="7.5" fill="rgba(180, 74, 56, 0.2)" />
                <circle cx="0" cy="0" r="4.2" fill="#B44A38" stroke="#F5F0E4" strokeWidth="1.4" />
              </>
            )}
          </g>

          {staticCenterHairlines}
        </svg>

        {/* Cached Front Sight Layer (moved on GPU via translate3d — never re-blurred during drag) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{
            transform: `translate3d(${frontTxPx}px, ${frontTyPx}px, 0)`,
            willChange: 'transform',
          }}
        >
          {frontSightLayerSvg}
        </div>

        {/* Cached Rear Sight Layer (moved on GPU via translate3d — never re-blurred during drag) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{
            transform: `translate3d(${rearTxPx}px, ${rearTyPx}px, 0)`,
            willChange: 'transform',
          }}
        >
          {rearSightLayerSvg}
        </div>

        {/* Unfiltered status glow text overlay (keeps exact bottom-edge clamping without invalidating rear sight blur cache) */}
        <svg
          viewBox={`0 0 ${POV_VIEW.width} ${POV_VIEW.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none select-none absolute inset-0 w-full h-full max-h-full overflow-visible"
          aria-hidden="true"
        >
          <g>
            <text
              x={rearPt.x}
              y={statusY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={statusFontSize}
              fontWeight="600"
              letterSpacing="0.04em"
              fill="none"
              stroke={glowColor}
              strokeWidth={6.5 * glowScale}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeOpacity="0.28"
            >
              {statusLabel}
            </text>
            <text
              x={rearPt.x}
              y={statusY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={statusFontSize}
              fontWeight="600"
              letterSpacing="0.04em"
              fill="none"
              stroke={innerGlow}
              strokeWidth={3.2 * glowScale}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeOpacity="0.58"
            >
              {statusLabel}
            </text>
            <text
              x={rearPt.x}
              y={statusY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={statusFontSize}
              fontWeight="600"
              letterSpacing="0.04em"
              fill="#FFFFFF"
            >
              {statusLabel}
            </text>
          </g>
        </svg>

        <span role="status" className="sr-only">
          {statusLabel}
        </span>
      </div>
    </section>
  );
};
