import React, { useEffect, useId, useState } from 'react';
import { Navigation2 } from 'lucide-react';
import { BhumiAnimationState, BhumiMotionPreference, BhumiPose } from '../../types/training';
import {
  ANIMATION_STATE_LABELS,
  ANIMATION_STATE_TO_POSE,
  BHUMI_RIG_META
} from '../../data/bhumiRigMeta';

export interface BhumiAnimatedMascotProps {
  animationState?: BhumiAnimationState;
  pose?: BhumiPose;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  motionPreference?: BhumiMotionPreference;
  targetDirectionDeg?: number | null;
  forceBlinkTest?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BhumiAnimatedMascotProps['size']>, string> = {
  xs: 'w-12 h-11 rounded-lg',
  sm: 'w-16 h-14 rounded-xl',
  md: 'w-24 h-20 rounded-xl',
  lg: 'w-32 h-24 sm:w-40 sm:h-28 rounded-xl',
  xl: 'w-44 h-32 rounded-2xl'
};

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
  motionPreference = 'active',
  targetDirectionDeg = null,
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

  const resolvedPose: BhumiPose = pose || ANIMATION_STATE_TO_POSE[animationState];
  const rig = BHUMI_RIG_META[resolvedPose];
  const canAnimate = effectiveMotion === 'active' && isPageVisible;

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
      const waitMs = 2800 + Math.round(Math.random() * 2400);
      timerA = setTimeout(() => {
        setIsBlinking(true);
        timerB = setTimeout(() => {
          setIsBlinking(false);
          // Occasional natural double-blink when welcoming/idle
          if (Math.random() < 0.22 && (animationState === 'IDLE' || animationState === 'WELCOME')) {
            timerDouble = setTimeout(() => {
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 120);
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

  // Determine per-joint animation styles per state Machine state
  const getJointAnimations = (): {
    bodyAnim?: string;
    torsoAnim?: string;
    headAnim?: string;
    armLAnim?: string;
    armRAnim?: string;
    legLAnim?: string;
    legRAnim?: string;
    bulbAnim?: string;
    shadowAnim?: string;
  } => {
    if (!canAnimate) return {};

    switch (animationState) {
      case 'WELCOME':
      case 'GOODBYE':
        return {
          bodyAnim: 'bhumiBodyIdle 2.6s ease-in-out infinite',
          headAnim: 'bhumiHeadIdle 2.8s ease-in-out infinite',
          armLAnim: 'bhumiArmWave 1.15s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 2.6s ease-in-out infinite',
          legLAnim: 'bhumiLegShift 2.8s ease-in-out infinite'
        };
      case 'GUIDING':
        return {
          bodyAnim: 'bhumiBodyIdle 2.8s ease-in-out infinite',
          headAnim: 'bhumiHeadExplain 2.4s ease-in-out infinite',
          armLAnim: 'bhumiArmPoint 1.3s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 2.8s ease-in-out infinite'
        };
      case 'EXPLAINING':
        return {
          bodyAnim: 'bhumiBodyIdle 2.6s ease-in-out infinite',
          headAnim: 'bhumiHeadExplain 1.75s ease-in-out infinite',
          armLAnim: 'bhumiArmExplain 1.6s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 2.1s ease-in-out infinite'
        };
      case 'THINKING':
        return {
          bodyAnim: 'bhumiBodyIdle 3.2s ease-in-out infinite',
          headAnim: 'bhumiHeadThinking 2.6s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 3.2s ease-in-out infinite',
          bulbAnim: 'bhumiBulbFloat 1.8s ease-in-out infinite'
        };
      case 'WAITING':
        return {
          bodyAnim: 'bhumiBodyIdle 3.8s ease-in-out infinite',
          headAnim: 'bhumiHeadIdle 4.2s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 3.8s ease-in-out infinite'
        };
      case 'SUCCESS':
        return {
          bodyAnim: 'bhumiBodyIdle 1.6s ease-in-out infinite',
          headAnim: 'bhumiHeadNodSuccess 1.05s ease-in-out 2',
          armLAnim: 'bhumiArmWave 0.9s ease-in-out 2',
          armRAnim: 'bhumiArmHipSubtle 1.6s ease-in-out infinite'
        };
      case 'CELEBRATION':
        return {
          bodyAnim: 'bhumiCelebrateJump 1.15s cubic-bezier(0.36,0.07,0.19,0.97) infinite',
          headAnim: 'bhumiHeadExplain 1.15s ease-in-out infinite',
          armLAnim: 'bhumiCheerArmL 0.65s ease-in-out infinite',
          armRAnim: 'bhumiCheerArmR 0.65s ease-in-out infinite',
          legLAnim: 'bhumiLegTuckL 1.15s ease-in-out infinite',
          legRAnim: 'bhumiLegTuckR 1.15s ease-in-out infinite',
          shadowAnim: 'bhumiCelebrateShadow 1.15s ease-in-out infinite'
        };
      case 'IDLE':
      default:
        return {
          bodyAnim: 'bhumiBodyIdle 3.4s ease-in-out infinite',
          headAnim: 'bhumiHeadIdle 4s ease-in-out infinite',
          armRAnim: 'bhumiArmHipSubtle 3.4s ease-in-out infinite'
        };
    }
  };

  const anim = getJointAnimations();
  const showClosedBlink = forceBlinkTest || isBlinking;
  const eyeClipL = `bhumi-eye-l-${safeId}`;
  const eyeClipR = `bhumi-eye-r-${safeId}`;
  const eyeGradL = `bhumi-eyelid-grad-l-${safeId}`;
  const eyeGradR = `bhumi-eyelid-grad-r-${safeId}`;

  return (
    <div
      data-bhumi-animated="true"
      data-bhumi-state={animationState}
      data-rig-pose={resolvedPose}
      data-bhumi-motion={effectiveMotion}
      data-bhumi-blinking={showClosedBlink ? 'true' : 'false'}
      aria-label={`BHUMI (${ANIMATION_STATE_LABELS[animationState]})`}
      className={`relative overflow-visible bg-gradient-to-b from-slate-50 to-[#e6eef6] border border-slate-200/90 shrink-0 flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${
        effectiveMotion === 'reduced' ? 'bhumi-anim-reduced' : ''
      } ${!isPageVisible ? 'bhumi-anim-paused' : ''} ${className}`}
    >
      {/* Articulated 2.5D Layered SVG Puppet Rig (Exact Original Pixel Parts) */}
      <svg
        viewBox="0 0 776 574"
        className="w-full h-full overflow-visible pointer-events-none"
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

        {/* Ground contact shadow (shrinks authentically during CELEBRATION jump) */}
        <ellipse
          cx={rig.centerX}
          cy={554}
          rx={118}
          ry={14}
          fill="#64748b"
          opacity={0.22}
          className="bhumi-rig-part"
          style={{
            transformOrigin: `${rig.centerX}px 554px`,
            animation: anim.shadowAnim
          }}
        />

        {/* Body Root Group (Jump / Breathing) */}
        <g
          data-rig-part="body-root"
          className="bhumi-rig-part"
          style={{
            transformOrigin: `${rig.centerX}px 540px`,
            animation: anim.bodyAnim
          }}
        >
          {/* Legs (Independent Hip Articulation) */}
          <g
            data-rig-part="leg-l"
            className="bhumi-rig-part"
            style={{
              transformOrigin: `${rig.centerX - 42}px ${rig.hipY}px`,
              animation: anim.legLAnim
            }}
          >
            <image href={rig.layers.legL} x="0" y="0" width="776" height="574" />
          </g>
          <g
            data-rig-part="leg-r"
            className="bhumi-rig-part"
            style={{
              transformOrigin: `${rig.centerX + 42}px ${rig.hipY}px`,
              animation: anim.legRAnim
            }}
          >
            <image href={rig.layers.legR} x="0" y="0" width="776" height="574" />
          </g>

          {/* Left Arm (Shoulder Pivot: Waving, Pointing, Cheering, Explaining) */}
          {rig.layers.armL && rig.shoulderL && (
            <g
              data-rig-part="arm-l"
              className="bhumi-rig-part"
              style={{
                transformOrigin: `${rig.shoulderL.x}px ${rig.shoulderL.y}px`,
                animation: anim.armLAnim
              }}
            >
              <image href={rig.layers.armL} x="0" y="0" width="776" height="574" />
            </g>
          )}

          {/* Right Arm (Shoulder Pivot: Hip Sway, Cheering) */}
          {rig.layers.armR && rig.shoulderR && (
            <g
              data-rig-part="arm-r"
              className="bhumi-rig-part"
              style={{
                transformOrigin: `${rig.shoulderR.x}px ${rig.shoulderR.y}px`,
                animation: anim.armRAnim
              }}
            >
              <image href={rig.layers.armR} x="0" y="0" width="776" height="574" />
            </g>
          )}

          {/* Torso with Original "Bumi" Logo (Never Flipped Horizontally) */}
          <g
            data-rig-part="torso"
            className="bhumi-rig-part"
            style={{
              transformOrigin: `${rig.centerX}px ${rig.hipY}px`,
              animation: anim.torsoAnim
            }}
          >
            <image href={rig.layers.torso} x="0" y="0" width="776" height="574" />
          </g>

          {/* Head + Anatomical Blinking Eyelids (Neck Pivot) */}
          <g
            data-rig-part="head"
            className="bhumi-rig-part"
            style={{
              transformOrigin: `${rig.centerX}px ${rig.neckY}px`,
              animation: anim.headAnim
            }}
          >
            <image href={rig.layers.head} x="0" y="0" width="776" height="574" />

            {/* Left Eyelid Blink Curtain */}
            <g clipPath={`url(#${eyeClipL})`}>
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: `${rig.eyeL.cx}px ${rig.eyeL.cy - rig.eyeL.ry}px`,
                  transform: showClosedBlink ? 'scaleY(1)' : 'scaleY(0)',
                  transition: 'transform 75ms ease-in-out'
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

            {/* Right Eyelid Blink Curtain */}
            <g clipPath={`url(#${eyeClipR})`}>
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: `${rig.eyeR.cx}px ${rig.eyeR.cy - rig.eyeR.ry}px`,
                  transform: showClosedBlink ? 'scaleY(1)' : 'scaleY(0)',
                  transition: 'transform 75ms ease-in-out'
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

          {/* Detached Lightbulb Layer for THINKING State */}
          {rig.layers.bulb && (
            <g
              data-rig-part="thinking-bulb"
              className="bhumi-rig-part"
              style={{
                transformOrigin: '568px 98px',
                animation: anim.bulbAnim
              }}
            >
              <image href={rig.layers.bulb} x="0" y="0" width="776" height="574" />
            </g>
          )}
        </g>
      </svg>

      {/* Non-flipping Separate Directional Indicator Arrow when GUIDING points to off-left target */}
      {animationState === 'GUIDING' && typeof targetDirectionDeg === 'number' && size !== 'xs' && (
        <div
          data-bhumi-direction-arrow="true"
          title="Arah elemen yang sedang dipelajari"
          className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#0369A1] text-white border border-white shadow-sm flex items-center justify-center pointer-events-none"
          style={{
            transform: `rotate(${targetDirectionDeg + 90}deg)`,
            transition: 'transform 220ms ease-out'
          }}
        >
          <Navigation2 className="w-2.5 h-2.5 fill-current" />
        </div>
      )}

      {/* Subtle State Dot for Quick Visual Feedback on Larger Avatars */}
      {(animationState === 'SUCCESS' || animationState === 'CELEBRATION') && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-xs"
        />
      )}
    </div>
  );
};
