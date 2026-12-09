import React, { useEffect, useRef, useState } from 'react';
import { useTraining } from '../../context/TrainingContext';
import { BhumiAnimatedMascot, WalkTelemetry } from './BhumiAnimatedMascot';
import { BhumiAnimationState } from '../../types/training';

interface RectBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

function rectsOverlap(a: RectBox, b: RectBox, pad = 6): boolean {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  );
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeSafeMascotDestination(
  targetEl: HTMLElement | null,
  panelEl: HTMLElement | null,
  vw: number,
  vh: number,
  mw: number,
  mh: number
): { x: number; y: number; targetCenter: { x: number; y: number } | null } {
  const isMobile = vw < 768;
  const safeTop = isMobile ? 58 : 68;
  const safeBottom = isMobile ? vh - 78 : vh - 20;
  const safeLeft = 10;
  const safeRight = vw - 10;

  const panelRect: RectBox | null = panelEl ? panelEl.getBoundingClientRect() : null;
  const targetRaw = targetEl ? targetEl.getBoundingClientRect() : null;
  const hasVisibleTarget =
    Boolean(targetRaw) &&
    targetRaw!.width > 0 &&
    targetRaw!.height > 0 &&
    targetRaw!.bottom > 0 &&
    targetRaw!.top < vh;

  const targetRect: RectBox | null = hasVisibleTarget ? targetRaw : null;
  const targetCenter = targetRect
    ? { x: targetRect.left + targetRect.width / 2, y: targetRect.top + targetRect.height / 2 }
    : null;

  // Avoid active modal dialog center & visible form fields/buttons so BHUMI never obscures inputs
  const dialogEl = document.querySelector('#form-journal, [role="dialog"]:not([data-bhumi-ui="true"])') as HTMLElement | null;
  const dialogRect: RectBox | null = dialogEl ? dialogEl.getBoundingClientRect() : null;

  const formObstacles: RectBox[] = [];
  const mainEl = document.getElementById('main-content');
  if (mainEl) {
    const controls = mainEl.querySelectorAll('button, label, a, input, textarea, select, [data-tour]');
    for (let i = 0; i < controls.length && formObstacles.length < 48; i++) {
      const el = controls[i] as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.width > 12 && r.height > 12 && r.width < vw * 0.85 && r.bottom > safeTop && r.top < safeBottom) {
        formObstacles.push(r);
      }
    }
  }

  const candidates: { x: number; y: number }[] = [];

  if (targetRect) {
    // 1. Right of target (BHUMI's pointing arm faces viewer's left -> natural toward sidebar & left controls!)
    candidates.push({
      x: targetRect.right + 18,
      y: clamp(targetRect.top - (mh - targetRect.height) / 2, safeTop, safeBottom - mh)
    });
    // 2. Left of target
    candidates.push({
      x: targetRect.left - mw - 18,
      y: clamp(targetRect.top - (mh - targetRect.height) / 2, safeTop, safeBottom - mh)
    });
    // 3. Below-right of target
    candidates.push({
      x: clamp(targetRect.right + 12, safeLeft, safeRight - mw),
      y: targetRect.bottom + 18
    });
    // 4. Below target centered
    candidates.push({
      x: clamp(targetRect.left + (targetRect.width - mw) / 2, safeLeft, safeRight - mw),
      y: targetRect.bottom + 18
    });
    // 5. Above-right of target (extra 28px clearance for "Target BHUMI" badge above highlight)
    candidates.push({
      x: clamp(targetRect.right + 8, safeLeft, safeRight - mw),
      y: targetRect.top - mh - 28
    });
  }

  // Fallback perches anchored cleanly beside or perched on upper-right edge of Instruction Panel
  if (panelRect && panelRect.width > 0) {
    if (vw >= 1024 && panelRect.left - mw - 20 >= safeLeft) {
      candidates.push({
        x: panelRect.left - mw - 20,
        y: clamp(panelRect.top + 8, safeTop, safeBottom - mh)
      });
    }
    candidates.push({
      x: clamp(panelRect.right - mw - 8, safeLeft, safeRight - mw),
      y: clamp(panelRect.top - mh - 6, safeTop, safeBottom - mh)
    });
  }

  candidates.push({
    x: safeRight - mw - 14,
    y: clamp(safeBottom - mh - 14, safeTop, safeBottom - mh)
  });

  // Score candidates: strictly avoid overlapping targetRect, panelRect, form controls, dialogRect, and bottom nav!
  let best = candidates[0];
  let bestScore = Infinity;

  for (const c of candidates) {
    const cx = clamp(c.x, safeLeft, Math.max(safeLeft, safeRight - mw));
    const cy = clamp(c.y, safeTop, Math.max(safeTop, safeBottom - mh));
    const box: RectBox = { left: cx, top: cy, right: cx + mw, bottom: cy + mh, width: mw, height: mh };

    let score = 0;
    if (targetRect && rectsOverlap(box, targetRect, 14)) score += 12000;
    if (panelRect && panelRect.width > 0 && rectsOverlap(box, panelRect, 2)) score += 9000;
    if (dialogRect && dialogRect.width > 0 && rectsOverlap(box, dialogRect, 6)) score += 6000;
    for (const obs of formObstacles) {
      if (rectsOverlap(box, obs, 4)) {
        score += 4200;
        break;
      }
    }
    if (Math.abs(cx - c.x) > 8 || Math.abs(cy - c.y) > 8) score += 2800;

    if (targetCenter && score < 8000) {
      const dist = Math.hypot(cx + mw / 2 - targetCenter.x, cy + mh / 2 - targetCenter.y);
      score += dist * 0.2;
    }

    if (score < bestScore) {
      bestScore = score;
      best = { x: cx, y: cy };
    }
  }

  return { x: best.x, y: best.y, targetCenter };
}

export const BhumiFreeFloatingStage: React.FC = () => {
  const {
    isTrainingAvailable,
    isPracticeActive,
    isGuideMinimized,
    isWelcomeOpen,
    isContextualGuideMode,
    activeStep,
    bhumiAnimationState,
    motionPreference,
    activeErrorDiagnosis,
    replayStepNarration
  } = useTraining();

  const shouldRenderStage =
    isTrainingAvailable &&
    motionPreference !== 'hidden' &&
    !isWelcomeOpen &&
    (isPracticeActive ||
      isContextualGuideMode ||
      Boolean(activeErrorDiagnosis) ||
      bhumiAnimationState === 'CELEBRATION' ||
      bhumiAnimationState === 'GOODBYE') &&
    !(isPracticeActive && isGuideMinimized);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const walkTelemetryRef = useRef<WalkTelemetry>({
    speedPxPerSec: 0,
    vxPxPerSec: 0,
    distanceMovedPx: 0
  });

  const posRef = useRef<{ x: number; y: number; vx: number; vy: number; initialized: boolean }>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    initialized: false
  });
  const destRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isWalking, setIsWalking] = useState(false);
  const [connectorPts, setConnectorPts] = useState<{
    mx: number;
    my: number;
    tx: number;
    ty: number;
    angleDeg: number;
  } | null>(null);

  const stateBeforeWalkRef = useRef<BhumiAnimationState>(bhumiAnimationState);
  stateBeforeWalkRef.current = bhumiAnimationState;
  const selectorRef = useRef<string | undefined>(activeStep?.targetSelector);
  selectorRef.current = activeStep?.targetSelector;

  // Measure target + obstacle boxes continuously on layout changes (zero abrupt resets!)
  useEffect(() => {
    if (!shouldRenderStage) {
      posRef.current.initialized = false;
      setIsWalking(false);
      setConnectorPts(null);
      return;
    }

    const updateDestination = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw < 640;
      const mw = isMobile ? 106 : 136;
      const mh = isMobile ? 79 : 101;

      let targetEl: HTMLElement | null = null;
      if (selectorRef.current) {
        try {
          targetEl = document.querySelector(selectorRef.current) as HTMLElement | null;
        } catch {
          targetEl = null;
        }
      }
      const panelEl = document.querySelector('[aria-label="Panel Panduan Interaktif BHUMI"], [data-bhumi-panel="true"]') as HTMLElement | null;
      const { x, y, targetCenter } = computeSafeMascotDestination(targetEl, panelEl, vw, vh, mw, mh);
      destRef.current = { x, y };

      // Wait for targetEl if Step requires a selector (e.g. during lazy view Suspense mount) so BHUMI doesn't spawn behind panel
      const waitingLazyTarget = Boolean(selectorRef.current) && !targetEl;
      if (!posRef.current.initialized && !waitingLazyTarget) {
        const panelR = panelEl?.getBoundingClientRect();
        const safeStartX = Math.max(8, x - 34);
        // Never spawn inside panel bounding box
        posRef.current.x =
          panelR && safeStartX + mw > panelR.left && y + mh > panelR.top
            ? Math.max(8, panelR.left - mw - 20)
            : safeStartX;
        posRef.current.y = y;
        posRef.current.vx = 0;
        posRef.current.vy = 0;
        posRef.current.initialized = true;
        if (stageRef.current) {
          stageRef.current.style.transform = `translate3d(${posRef.current.x.toFixed(1)}px, ${posRef.current.y.toFixed(1)}px, 0)`;
        }
      } else {
        // Clamp cleanly on viewport shrink / mobile rotation so BHUMI never lingers offscreen
        posRef.current.x = clamp(posRef.current.x, 8, Math.max(8, vw - mw - 8));
        posRef.current.y = clamp(posRef.current.y, isMobile ? 58 : 68, Math.max(68, (isMobile ? vh - 78 : vh - 20) - mh));
      }

      if (targetCenter && stateBeforeWalkRef.current === 'GUIDING') {
        const mx = posRef.current.x + mw * 0.25;
        const my = posRef.current.y + mh * 0.52;
        const dist = Math.hypot(targetCenter.x - mx, targetCenter.y - my);
        if (dist > 36) {
          const angleDeg = Math.round((Math.atan2(targetCenter.y - my, targetCenter.x - mx) * 180) / Math.PI);
          setConnectorPts({ mx, my, tx: targetCenter.x, ty: targetCenter.y, angleDeg });
        } else {
          setConnectorPts(null);
        }
      } else {
        setConnectorPts(null);
      }
    };

    updateDestination();
    const t1 = setTimeout(updateDestination, 120);
    const t2 = setTimeout(updateDestination, 450);
    const interval = setInterval(updateDestination, 380);
    window.addEventListener('resize', updateDestination);
    window.addEventListener('scroll', updateDestination, true);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearInterval(interval);
      window.removeEventListener('resize', updateDestination);
      window.removeEventListener('scroll', updateDestination, true);
    };
  }, [shouldRenderStage, activeStep?.id, activeStep?.targetSelector, bhumiAnimationState]);

  // Critically damped locomotion loop coupling velocity -> walking leg/arm cycle!
  useEffect(() => {
    if (!shouldRenderStage) return;

    let rafId = 0;
    let lastTs = performance.now();
    let walkingActive = false;

    const tick = (now: number) => {
      const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const cur = posRef.current;
      const dest = destRef.current;

      if (motionPreference === 'reduced') {
        cur.x = dest.x;
        cur.y = dest.y;
        cur.vx = 0;
        cur.vy = 0;
        walkTelemetryRef.current = { speedPxPerSec: 0, vxPxPerSec: 0, distanceMovedPx: 0 };
        if (walkingActive) {
          walkingActive = false;
          setIsWalking(false);
        }
      } else {
        // Critically-damped smooth spring arrival with panel-corridor avoidance
        const panelEl = document.querySelector('[aria-label="Panel Panduan Interaktif BHUMI"], [data-bhumi-panel="true"]') as HTMLElement | null;
        const pRect = panelEl?.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;
        const mw = isMobile ? 106 : 136;
        const mh = isMobile ? 79 : 101;
        let aimX = dest.x;
        let aimY = dest.y;
        // If crossing over the instruction panel mid-walk, arc smoothly above or left of the panel!
        if (pRect && pRect.width > 0 && cur.x + mw > pRect.left - 8 && cur.x < pRect.right && cur.y + mh > pRect.top - 4 && cur.y < pRect.bottom) {
          aimY = Math.max(58, pRect.top - mh - 14);
        }

        const stiffness = 36;
        const damping = 11.2;
        const fx = (aimX - cur.x) * stiffness;
        const fy = (aimY - cur.y) * stiffness;

        cur.vx = (cur.vx + fx * dt) * Math.exp(-damping * dt);
        cur.vy = (cur.vy + fy * dt) * Math.exp(-damping * dt);

        const maxV = 560;
        const curV = Math.hypot(cur.vx, cur.vy);
        if (curV > maxV) {
          cur.vx = (cur.vx / curV) * maxV;
          cur.vy = (cur.vy / curV) * maxV;
        }

        const stepX = cur.vx * dt;
        const stepY = cur.vy * dt;
        cur.x += stepX;
        cur.y += stepY;

        const distStep = Math.hypot(stepX, stepY);
        const speed = Math.hypot(cur.vx, cur.vy);
        const distRemain = Math.hypot(dest.x - cur.x, dest.y - cur.y);

        walkTelemetryRef.current.speedPxPerSec = speed;
        walkTelemetryRef.current.vxPxPerSec = cur.vx;
        walkTelemetryRef.current.distanceMovedPx += distStep;

        const nowWalking = speed > 22 && distRemain > 8;
        if (nowWalking !== walkingActive) {
          walkingActive = nowWalking;
          setIsWalking(nowWalking);
        }
      }

      if (stageRef.current) {
        stageRef.current.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [shouldRenderStage, motionPreference]);

  if (!shouldRenderStage) return null;

  // Preserve urgent celebratory/thinking reactions, else seamlessly switch to WALKING while moving!
  const effectiveStageState: BhumiAnimationState =
    isWalking &&
    bhumiAnimationState !== 'CELEBRATION' &&
    bhumiAnimationState !== 'THINKING' &&
    bhumiAnimationState !== 'GOODBYE'
      ? 'WALKING'
      : bhumiAnimationState;

  return (
    <div data-bhumi-stage-root="true" className="fixed inset-0 pointer-events-none z-[57]">
      {/* Organic Curved Connector Arc when BHUMI guides toward a distant button/field */}
      {connectorPts && !isWalking && effectiveStageState === 'GUIDING' && (
        <svg className="w-full h-full overflow-visible pointer-events-none" aria-hidden="true">
          <defs>
            <marker id="bhumi-guide-arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#0369A1" />
            </marker>
          </defs>
          <path
            d={`M ${connectorPts.mx} ${connectorPts.my} Q ${(connectorPts.mx + connectorPts.tx) / 2} ${Math.min(connectorPts.my, connectorPts.ty) - 24} ${connectorPts.tx} ${connectorPts.ty}`}
            fill="none"
            stroke="#0369A1"
            strokeOpacity={0.55}
            strokeWidth={2}
            strokeDasharray="5 5"
            markerEnd="url(#bhumi-guide-arrowhead)"
          />
        </svg>
      )}

      {/* Free-Floating Full-Body Character Layer (Zero Box Frame) */}
      <div
        ref={stageRef}
        data-bhumi-free-stage="true"
        data-bhumi-walking={isWalking ? 'true' : 'false'}
        onClick={() => replayStepNarration()}
        title="BHUMI — Klik untuk mengulang penjelasan suara"
        className="fixed top-0 left-0 pointer-events-auto cursor-pointer will-change-transform"
        style={{ transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)` }}
      >
        <BhumiAnimatedMascot
          animationState={effectiveStageState}
          size="stage"
          variant="free"
          motionPreference={motionPreference}
          targetDirectionDeg={connectorPts?.angleDeg ?? null}
          walkTelemetryRef={walkTelemetryRef}
        />
      </div>
    </div>
  );
};
