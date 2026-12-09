import React, { useEffect, useId, useRef, useState } from 'react';
import { Navigation2 } from 'lucide-react';
import { BhumiAnimationState, BhumiMotionPreference, BhumiPose } from '../../types/training';
import {
  ANIMATION_STATE_LABELS,
  ANIMATION_STATE_TO_POSE,
  BHUMI_RIG_META
} from '../../data/bhumiRigMeta';
import {
  advanceMotionSolver,
  createInitialMotionSolverState,
  MotionSolverState
} from '../../services/bhumiMotionEngine';

export interface WalkTelemetry {
  speedPxPerSec: number;
  vxPxPerSec: number;
  distanceMovedPx: number;
}

export interface BhumiAnimatedMascotProps {
  animationState?: BhumiAnimationState;
  pose?: BhumiPose;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'stage';
  variant?: 'card' | 'free';
  motionPreference?: BhumiMotionPreference;
  targetDirectionDeg?: number | null;
  walkTelemetryRef?: React.MutableRefObject<WalkTelemetry>;
  forceBlinkTest?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BhumiAnimatedMascotProps['size']>, string> = {
  xs: 'w-12 h-11 rounded-lg',
  sm: 'w-16 h-14 rounded-xl',
  md: 'w-24 h-20 rounded-xl',
  lg: 'w-32 h-24 sm:w-40 sm:h-28 rounded-xl',
  xl: 'w-44 h-32 rounded-2xl',
  stage: 'w-[106px] h-[79px] sm:w-[136px] sm:h-[101px]'
};

let rigPreloaded = false;
export function preloadBhumiRigAssets(): void {
  if (rigPreloaded || typeof window === 'undefined') return;
  rigPreloaded = true;
  Object.values(BHUMI_RIG_META).forEach(meta => {
    const urls = [
      meta.layers.head,
      meta.layers.torso,
      meta.layers.legL,
      meta.layers.legR,
      meta.layers.armL,
      meta.layers.armR,
      meta.layers.bulb
    ].filter(Boolean) as string[];
    urls.forEach(url => {
      const im = new Image();
      im.src = url;
    });
  });
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (ev: MediaQueryListEvent) => setReduced(ev.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  return reduced;
}

export const BhumiAnimatedMascot: React.FC<BhumiAnimatedMascotProps> = ({
  animationState = 'IDLE',
  pose,
  size = 'md',
  variant = 'card',
  motionPreference = 'active',
  targetDirectionDeg = null,
  walkTelemetryRef,
  forceBlinkTest = false,
  className = ''
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const osReduced = usePrefersReducedMotion();
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  const [isBlinking, setIsBlinking] = useState(false);

  const resolvedPose: BhumiPose = pose || ANIMATION_STATE_TO_POSE[animationState];
  const [prevPose, setPrevPose] = useState<BhumiPose | null>(null);
  const prevPoseRef = useRef<BhumiPose>(resolvedPose);

  // Refs for direct 60fps SVG joint transforms (zero per-frame React re-renders)
  const solverRef = useRef<MotionSolverState>(createInitialMotionSolverState());
  const stateRef = useRef<BhumiAnimationState>(animationState);
  stateRef.current = animationState;

  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const bodyRef = useRef<SVGGElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const armLRef = useRef<SVGGElement | null>(null);
  const armRRef = useRef<SVGGElement | null>(null);
  const legLRef = useRef<SVGGElement | null>(null);
  const legRRef = useRef<SVGGElement | null>(null);
  const bulbRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    preloadBhumiRigAssets();
  }, []);

  // Cross-blend pose softly over 180ms so transitions never snap abruptly
  useEffect(() => {
    if (prevPoseRef.current !== resolvedPose) {
      const prior = prevPoseRef.current;
      prevPoseRef.current = resolvedPose;
      setPrevPose(prior);
      const t = setTimeout(() => setPrevPose(null), 185);
      return () => clearTimeout(t);
    }
  }, [resolvedPose]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setIsPageVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const effectiveMotion: 'active' | 'reduced' | 'hidden' =
    motionPreference === 'hidden'
      ? 'hidden'
      : osReduced || motionPreference === 'reduced' || animationState === 'MINIMIZED'
      ? 'reduced'
      : 'active';

  const rig = BHUMI_RIG_META[resolvedPose];
  const canAnimate = effectiveMotion === 'active' && isPageVisible;

  // 60fps Frame-rate-independent rAF physics & overlapping action solver
  useEffect(() => {
    const resetJoints = () => {
      [shadowRef.current, bodyRef.current, headRef.current, armLRef.current, armRRef.current, legLRef.current, legRRef.current, bulbRef.current].forEach(
        el => {
          if (el) el.style.transform = '';
        }
      );
    };

    if (!canAnimate) {
      resetJoints();
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const walkInput = walkTelemetryRef?.current;
      const p = advanceMotionSolver(solverRef.current, stateRef.current, dt, walkInput);
      // Clear frame distance delta cleanly after consuming it
      if (walkTelemetryRef?.current) {
        walkTelemetryRef.current.distanceMovedPx = 0;
      }

      const scaleX = 1 / Math.max(0.86, Math.min(1.12, p.squashY));

      if (bodyRef.current) {
        bodyRef.current.style.transform = `translate3d(${p.bodyX.toFixed(2)}px, ${p.bodyY.toFixed(2)}px, 0) rotate(${p.bodyTilt.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${p.squashY.toFixed(3)})`;
      }
      if (headRef.current) {
        headRef.current.style.transform = `translate3d(0px, ${p.headY.toFixed(2)}px, 0) rotate(${p.headAngle.toFixed(2)}deg)`;
      }
      if (armLRef.current) {
        armLRef.current.style.transform = `translate3d(${p.armLX.toFixed(2)}px, ${p.armLY.toFixed(2)}px, 0) rotate(${p.armLAngle.toFixed(2)}deg)`;
      }
      if (armRRef.current) {
        armRRef.current.style.transform = `rotate(${p.armRAngle.toFixed(2)}deg)`;
      }
      if (legLRef.current) {
        legLRef.current.style.transform = `translate3d(0px, ${p.legLY.toFixed(2)}px, 0) rotate(${p.legLAngle.toFixed(2)}deg)`;
      }
      if (legRRef.current) {
        legRRef.current.style.transform = `translate3d(0px, ${p.legRY.toFixed(2)}px, 0) rotate(${p.legRAngle.toFixed(2)}deg)`;
      }
      if (bulbRef.current) {
        bulbRef.current.style.transform = `translate3d(0px, ${p.bulbY.toFixed(2)}px, 0) scale(${p.bulbScale.toFixed(3)})`;
        bulbRef.current.style.filter = `drop-shadow(0 0 ${(6 + p.bulbGlow * 10).toFixed(1)}px rgba(250, 204, 21, ${(0.45 + p.bulbGlow * 0.5).toFixed(2)}))`;
      }
      if (shadowRef.current) {
        shadowRef.current.style.transform = `scale(${p.shadowScale.toFixed(3)}, 1)`;
        shadowRef.current.style.opacity = p.shadowOpacity.toFixed(3);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [canAnimate, walkTelemetryRef]);

  // Natural non-distracting eye blink scheduler (auto-stops on hidden/reduced/unmount)
  useEffect(() => {
    if (!canAnimate) {
      setIsBlinking(false);
      return;
    }

    let timerA: ReturnType<typeof setTimeout> | null = null;
    let timerB: ReturnType<typeof setTimeout> | null = null;
    let timerDouble: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      const waitMs = 2600 + Math.round(Math.random() * 2600);
      timerA = setTimeout(() => {
        setIsBlinking(true);
        timerB = setTimeout(() => {
          setIsBlinking(false);
          if (Math.random() < 0.24 && (animationState === 'IDLE' || animationState === 'WELCOME' || animationState === 'WAITING')) {
            timerDouble = setTimeout(() => {
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 115);
            }, 170);
          }
          scheduleBlink();
        }, 145);
      }, waitMs);
    };

    scheduleBlink();
    return () => {
      if (timerA) clearTimeout(timerA);
      if (timerB) clearTimeout(timerB);
      if (timerDouble) clearTimeout(timerDouble);
    };
  }, [canAnimate, animationState]);

  if (effectiveMotion === 'hidden') {
    return null;
  }

  const showClosedBlink = forceBlinkTest || isBlinking;
  const eyeClipL = `bhumi-eye-l-${safeId}`;
  const eyeClipR = `bhumi-eye-r-${safeId}`;
  const eyeGradL = `bhumi-eyelid-grad-l-${safeId}`;
  const eyeGradR = `bhumi-eyelid-grad-r-${safeId}`;

  const containerStyleClass =
    variant === 'free'
      ? `relative overflow-visible bg-transparent border-0 shrink-0 flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${className}`
      : `relative overflow-visible bg-gradient-to-b from-slate-50 to-[#e6eef6] border border-slate-200/90 shrink-0 flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${className}`;

  const prevRig = prevPose ? BHUMI_RIG_META[prevPose] : null;

  return (
    <div
      data-bhumi-animated="true"
      data-bhumi-variant={variant}
      data-bhumi-state={animationState}
      data-rig-pose={resolvedPose}
      data-bhumi-motion={effectiveMotion}
      data-bhumi-blinking={showClosedBlink ? 'true' : 'false'}
      aria-label={`BHUMI (${ANIMATION_STATE_LABELS[animationState]})`}
      className={containerStyleClass}
    >
      {/* Articulated 2.5D Layered SVG Puppet Rig Driven at 60fps by Spring Solver */}
      <svg
        viewBox="0 0 776 574"
        className="w-full h-full overflow-visible pointer-events-none"
        style={
          variant === 'free'
            ? { filter: 'drop-shadow(0 10px 18px rgba(15, 23, 42, 0.16))' }
            : undefined
        }
        role="img"
        aria-label={`Animasi Karakter Resmi BHUMI — ${ANIMATION_STATE_LABELS[animationState]}`}
      >
        <defs>
          <clipPath id={eyeClipL}>
            <ellipse cx={rig.eyeL.cx} cy={rig.eyeL.cy} rx={rig.eyeL.rx} ry={rig.eyeL.ry} />
          </clipPath>
          <clipPath id={eyeClipR}>
            <ellipse cx={rig.eyeR.cx} cy={rig.eyeR.cy} rx={rig.eyeR.rx} ry={rig.eyeR.ry} />
          </clipPath>
          <linearGradient id={eyeGradL} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={rig.eyeL.topSkin} />
            <stop offset="100%" stopColor={rig.eyeL.midSkin} />
          </linearGradient>
          <linearGradient id={eyeGradR} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={rig.eyeR.topSkin} />
            <stop offset="100%" stopColor={rig.eyeR.midSkin} />
          </linearGradient>
        </defs>

        {/* Ground Contact Shadow */}
        <ellipse
          ref={shadowRef}
          cx={rig.centerX}
          cy={554}
          rx={122}
          ry={15}
          fill="#0f172a"
          opacity={variant === 'free' ? 0.25 : 0.2}
          className="bhumi-rig-part"
          style={{ transformOrigin: `${rig.centerX}px 554px` }}
        />

        {/* Brief Cross-Dissolve Prior Pose Layer (prevents 1-frame pose snap) */}
        {prevRig && (
          <g style={{ opacity: 0, transition: 'opacity 180ms ease-out' }} aria-hidden="true">
            <image href={prevRig.layers.full} x="0" y="0" width="776" height="574" />
          </g>
        )}

        {/* Body Root Group (Jump / Breathing / Walking Bounce / Lean) */}
        <g
          ref={bodyRef}
          data-rig-part="body-root"
          className="bhumi-rig-part"
          style={{ transformOrigin: `${rig.centerX}px 540px` }}
        >
          {/* Legs (Synchronized Alternating Stride & Jump Tuck) */}
          <g
            ref={legLRef}
            data-rig-part="leg-l"
            className="bhumi-rig-part"
            style={{ transformOrigin: `${rig.centerX - 42}px ${rig.hipY}px` }}
          >
            <image href={rig.layers.legL} x="0" y="0" width="776" height="574" />
          </g>
          <g
            ref={legRRef}
            data-rig-part="leg-r"
            className="bhumi-rig-part"
            style={{ transformOrigin: `${rig.centerX + 42}px ${rig.hipY}px` }}
          >
            <image href={rig.layers.legR} x="0" y="0" width="776" height="574" />
          </g>

          {/* Left Arm */}
          {rig.layers.armL && rig.shoulderL && (
            <g
              ref={armLRef}
              data-rig-part="arm-l"
              className="bhumi-rig-part"
              style={{ transformOrigin: `${rig.shoulderL.x}px ${rig.shoulderL.y}px` }}
            >
              <image href={rig.layers.armL} x="0" y="0" width="776" height="574" />
            </g>
          )}

          {/* Right Arm */}
          {rig.layers.armR && rig.shoulderR && (
            <g
              ref={armRRef}
              data-rig-part="arm-r"
              className="bhumi-rig-part"
              style={{ transformOrigin: `${rig.shoulderR.x}px ${rig.shoulderR.y}px` }}
            >
              <image href={rig.layers.armR} x="0" y="0" width="776" height="574" />
            </g>
          )}

          {/* Torso with Preserved Original "Bumi" Wordmark */}
          <g
            data-rig-part="torso"
            className="bhumi-rig-part"
            style={{ transformOrigin: `${rig.centerX}px ${rig.hipY}px` }}
          >
            <image href={rig.layers.torso} x="0" y="0" width="776" height="574" />
          </g>

          {/* Head + Anatomical Eyelid Blink Curtains */}
          <g
            ref={headRef}
            data-rig-part="head"
            className="bhumi-rig-part"
            style={{ transformOrigin: `${rig.centerX}px ${rig.neckY}px` }}
          >
            <image href={rig.layers.head} x="0" y="0" width="776" height="574" />

            <g clipPath={`url(#${eyeClipL})`}>
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: `${rig.eyeL.cx}px ${rig.eyeL.cy - rig.eyeL.ry}px`,
                  transform: showClosedBlink ? 'scaleY(1)' : 'scaleY(0)',
                  transition: 'transform 70ms ease-in-out'
                }}
              >
                <rect
                  x={rig.eyeL.cx - rig.eyeL.rx - 2}
                  y={rig.eyeL.cy - rig.eyeL.ry - 2}
                  width={rig.eyeL.rx * 2 + 4}
                  height={rig.eyeL.ry * 2 + 4}
                  fill={`url(#${eyeGradL})`}
                />
                <path
                  d={`M ${rig.eyeL.cx - rig.eyeL.rx * 0.72} ${rig.eyeL.cy + rig.eyeL.ry * 0.14} Q ${rig.eyeL.cx} ${rig.eyeL.cy + rig.eyeL.ry * 0.48} ${rig.eyeL.cx + rig.eyeL.rx * 0.72} ${rig.eyeL.cy + rig.eyeL.ry * 0.14}`}
                  fill="none"
                  stroke={rig.eyeL.lashColor}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </g>
            </g>

            <g clipPath={`url(#${eyeClipR})`}>
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: `${rig.eyeR.cx}px ${rig.eyeR.cy - rig.eyeR.ry}px`,
                  transform: showClosedBlink ? 'scaleY(1)' : 'scaleY(0)',
                  transition: 'transform 70ms ease-in-out'
                }}
              >
                <rect
                  x={rig.eyeR.cx - rig.eyeR.rx - 2}
                  y={rig.eyeR.cy - rig.eyeR.ry - 2}
                  width={rig.eyeR.rx * 2 + 4}
                  height={rig.eyeR.ry * 2 + 4}
                  fill={`url(#${eyeGradR})`}
                />
                <path
                  d={`M ${rig.eyeR.cx - rig.eyeR.rx * 0.72} ${rig.eyeR.cy + rig.eyeR.ry * 0.14} Q ${rig.eyeR.cx} ${rig.eyeR.cy + rig.eyeR.ry * 0.48} ${rig.eyeR.cx + rig.eyeR.rx * 0.72} ${rig.eyeR.cy + rig.eyeR.ry * 0.14}`}
                  fill="none"
                  stroke={rig.eyeR.lashColor}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>

          {/* Detached Floating Lightbulb Layer in THINKING */}
          {rig.layers.bulb && (
            <g
              ref={bulbRef}
              data-rig-part="thinking-bulb"
              className="bhumi-rig-part"
              style={{ transformOrigin: '568px 98px' }}
            >
              <image href={rig.layers.bulb} x="0" y="0" width="776" height="574" />
            </g>
          )}
        </g>
      </svg>

      {/* Separate Directional Pointer Indicator only for Card variant (free stage uses curved SVG connector arc) */}
      {variant !== 'free' && animationState === 'GUIDING' && typeof targetDirectionDeg === 'number' && size !== 'xs' && (
        <div
          data-bhumi-direction-arrow="true"
          title="Arah elemen yang sedang dipelajari"
          className="absolute -top-1.5 -right-1 w-5 h-5 rounded-full bg-[#0369A1] text-white border border-white shadow-sm flex items-center justify-center pointer-events-none"
          style={{
            transform: `rotate(${targetDirectionDeg + 90}deg)`,
            transition: 'transform 220ms ease-out'
          }}
        >
          <Navigation2 className="w-2.5 h-2.5 fill-current" />
        </div>
      )}

      {(animationState === 'SUCCESS' || animationState === 'CELEBRATION') && variant === 'card' && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-xs"
        />
      )}
    </div>
  );
};
