import { BhumiAnimationState } from '../types/training';

export interface JointRigPose {
  bodyX: number;
  bodyY: number;
  bodyTilt: number;
  squashY: number;
  headAngle: number;
  headY: number;
  armLAngle: number;
  armLX: number;
  armLY: number;
  armRAngle: number;
  legLAngle: number;
  legLY: number;
  legRAngle: number;
  legRY: number;
  bulbY: number;
  bulbScale: number;
  bulbGlow: number;
  shadowScale: number;
  shadowOpacity: number;
}

export interface MotionChannelState {
  value: number;
  velocity: number;
}

export interface MotionSolverState {
  elapsed: number;
  stateEnteredAt: number;
  prevState: BhumiAnimationState;
  stridePhase: number;
  channels: {
    bodyX: MotionChannelState;
    bodyY: MotionChannelState;
    bodyTilt: MotionChannelState;
    squashY: MotionChannelState;
    headAngle: MotionChannelState;
    headY: MotionChannelState;
    armLAngle: MotionChannelState;
    armLX: MotionChannelState;
    armLY: MotionChannelState;
    armRAngle: MotionChannelState;
    legLAngle: MotionChannelState;
    legLY: MotionChannelState;
    legRAngle: MotionChannelState;
    legRY: MotionChannelState;
    bulbY: MotionChannelState;
    bulbScale: MotionChannelState;
    bulbGlow: MotionChannelState;
    shadowScale: MotionChannelState;
    shadowOpacity: MotionChannelState;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function stepSpring(
  ch: MotionChannelState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): void {
  const force = (target - ch.value) * stiffness;
  ch.velocity = (ch.velocity + force * dt) * Math.exp(-damping * dt);
  ch.value += ch.velocity * dt;
}

export function createInitialMotionSolverState(): MotionSolverState {
  const mk = (v = 0): MotionChannelState => ({ value: v, velocity: 0 });
  return {
    elapsed: 0,
    stateEnteredAt: 0,
    prevState: 'IDLE',
    stridePhase: 0,
    channels: {
      bodyX: mk(0),
      bodyY: mk(0),
      bodyTilt: mk(0),
      squashY: mk(1),
      headAngle: mk(0),
      headY: mk(0),
      armLAngle: mk(0),
      armLX: mk(0),
      armLY: mk(0),
      armRAngle: mk(0),
      legLAngle: mk(0),
      legLY: mk(0),
      legRAngle: mk(0),
      legRY: mk(0),
      bulbY: mk(0),
      bulbScale: mk(1),
      bulbGlow: mk(0.5),
      shadowScale: mk(1),
      shadowOpacity: mk(0.24)
    }
  };
}

/**
 * Computes one frame of frame-rate-independent articulated 2.5D character motion.
 * Integrates anticipation, overlapping action, follow-through, weight shifting, and stride-coupled walking.
 */
export function advanceMotionSolver(
  solver: MotionSolverState,
  state: BhumiAnimationState,
  dtRaw: number,
  walkInput?: {
    speedPxPerSec: number;
    vxPxPerSec: number;
    distanceMovedPx: number;
  }
): JointRigPose {
  const dt = clamp(dtRaw, 0.001, 0.045);
  solver.elapsed += dt;

  if (state !== solver.prevState) {
    solver.prevState = state;
    solver.stateEnteredAt = solver.elapsed;
    // Small organic impulse (anticipation) on state transitions
    if (state === 'CELEBRATION') {
      solver.channels.squashY.velocity -= 1.6;
    } else if (state === 'SUCCESS') {
      solver.channels.headAngle.velocity += 28;
    } else if (state === 'GUIDING') {
      solver.channels.armLAngle.velocity += 35;
    }
  }

  const t = solver.elapsed;
  const age = t - solver.stateEnteredAt;

  // Non-repeating layered organic base oscillators (incommensurate frequencies)
  const breath = Math.sin(t * 2.05) + 0.3 * Math.sin(t * 0.79);
  const headDrift = Math.sin(t * 1.18 + 0.5) * 0.7 + Math.sin(t * 0.53) * 0.3;
  const weightSway = Math.sin(t * 0.92);

  let targetBodyX = 0;
  let targetBodyY = breath * -2.6;
  let targetTilt = weightSway * 1.1;
  let targetSquashY = 1 + breath * 0.009;

  let targetHeadAngle = headDrift * 2.1;
  let targetHeadY = Math.sin(t * 2.05 - 0.55) * -1.4; // Overlapping delay after chest!

  let targetArmLAngle = Math.sin(t * 2.05 - 0.7) * 2.4;
  let targetArmLX = 0;
  let targetArmLY = 0;
  let targetArmRAngle = Math.sin(t * 2.05 - 0.9) * -2.0;

  let targetLegLAngle = weightSway * -0.9;
  let targetLegLY = 0;
  let targetLegRAngle = weightSway * 0.9;
  let targetLegRY = 0;

  let targetBulbY = 0;
  let targetBulbScale = 1;
  let targetBulbGlow = 0.4;

  const speed = walkInput?.speedPxPerSec ?? 0;
  const vx = walkInput?.vxPxPerSec ?? 0;
  const distMoved = walkInput?.distanceMovedPx ?? 0;

  // Couple walking cycle phase strictly to distance traveled -> zero foot sliding!
  if (distMoved > 0.05) {
    solver.stridePhase += distMoved * 0.088;
  }
  const walkBlend = state === 'WALKING' ? smoothstep(14, 110, speed) : smoothstep(20, 140, speed) * 0.65;

  if (state === 'WELCOME' || state === 'GOODBYE') {
    // Natural anticipation dip (first 160ms), then buoyant shoulder-elbow wave arc
    const waveSpeed = state === 'GOODBYE' ? 5.1 : 4.4;
    const waveMod = Math.sin(t * waveSpeed) + 0.25 * Math.sin(t * 2.1);
    if (age < 0.14) {
      targetSquashY = 0.95;
      targetBodyY = 3;
      targetArmLAngle = -5;
    } else {
      targetBodyX = weightSway * 2.5;
      targetTilt = Math.sin(t * 2.2) * 2.2;
      targetHeadAngle = Math.sin(t * 2.2 - 0.45) * 3.8;
      targetArmLAngle = 6 + waveMod * 12;
      targetArmLX = Math.sin(t * waveSpeed) * 2;
      targetArmLY = Math.cos(t * waveSpeed) * -3;
      targetArmRAngle = -3 + Math.sin(t * 2.2 - 0.7) * 3.5;
    }
  } else if (state === 'GUIDING') {
    // Organic double-pulse pointing with follow-through head check
    const pointWave = Math.sin(t * 2.75) * 0.65 + Math.sin(t * 1.4) * 0.35;
    targetBodyX = -3 + weightSway * 1.8;
    targetTilt = -2.2 + Math.sin(t * 1.5) * 1.1;
    targetHeadAngle = -2.0 + Math.sin(t * 1.9 - 0.5) * 3.2;
    targetArmLAngle = -5.5 + pointWave * 5.8;
    targetArmLX = -4 + Math.cos(t * 2.75) * -3.5;
    targetArmLY = Math.sin(t * 2.75) * -2.2;
    targetArmRAngle = Math.sin(t * 1.5 - 0.8) * 3.0;
  } else if (state === 'EXPLAINING') {
    const cadence = Math.sin(t * 3.3) * 0.7 + Math.sin(t * 1.65) * 0.3;
    targetBodyY = Math.sin(t * 2.6) * -3.2;
    targetTilt = Math.sin(t * 1.65) * 1.8;
    targetHeadAngle = cadence * 4.2;
    targetHeadY = Math.sin(t * 3.3 - 0.5) * 2.0;
    targetArmLAngle = 3 + Math.sin(t * 3.1 - 0.4) * 8.5;
    targetArmLY = Math.cos(t * 3.1) * -2.5;
    targetArmRAngle = Math.sin(t * 3.1 - 1.1) * -4.2;
  } else if (state === 'THINKING') {
    // Thoughtful head tilt toward glowing bulb + slow weight settle
    targetBodyX = 2.0;
    targetTilt = 1.6;
    targetHeadAngle = -4.2 + Math.sin(t * 1.45) * 2.4;
    targetHeadY = -2.5 + Math.sin(t * 1.9 - 0.5) * 1.5;
    targetArmRAngle = Math.sin(t * 1.9 - 0.8) * 2.4;
    targetBulbY = Math.sin(t * 2.8) * -8.5;
    targetBulbScale = 1.02 + Math.sin(t * 3.5) * 0.055;
    targetBulbGlow = 0.7 + 0.3 * Math.sin(t * 3.8);
  } else if (state === 'WAITING') {
    // Ultra calm, non-distracting patient posture while user types
    const calmBreath = Math.sin(t * 1.55);
    targetBodyX = Math.sin(t * 0.65) * 2.0;
    targetBodyY = calmBreath * -2.2;
    targetTilt = Math.sin(t * 0.65) * 0.9;
    targetSquashY = 1 + calmBreath * 0.008;
    targetHeadAngle = Math.sin(t * 0.85) * 2.2;
    targetArmLAngle = Math.sin(t * 1.55 - 0.6) * 1.8;
    targetArmRAngle = Math.sin(t * 1.55 - 0.9) * -1.5;
  } else if (state === 'SUCCESS') {
    // Crisp positive nod sequence + warm bounce follow-through
    const p = age < 1.2 ? age : 1.2;
    const nod = p < 0.95 ? Math.sin((p / 0.45) * Math.PI * 2) * (1 - p / 1.05) : Math.sin(t * 2.1) * 0.3;
    targetBodyY = -Math.abs(nod) * 6 + breath * -2;
    targetSquashY = 1 + nod * 0.025;
    targetHeadAngle = nod * 6.5;
    targetHeadY = nod * 5.0;
    targetArmLAngle = 4 + Math.max(0, nod) * 10 + Math.sin(t * 3.2) * 3;
    targetArmRAngle = -2 - Math.max(0, nod) * 4;
  } else if (state === 'CELEBRATION') {
    // Full jump cycle: Anticipation crouch (0..0.16) -> Jump arc -> Land compression -> Bounce settle
    const cycle = (age % 1.35) / 1.35;
    if (cycle < 0.14) {
      // Anticipation crouch before jump!
      const p = cycle / 0.14;
      targetBodyY = 9 * Math.sin(p * Math.PI * 0.5);
      targetSquashY = 0.92;
      targetHeadAngle = -2.5;
      targetArmLAngle = -5;
      targetArmRAngle = 5;
      targetLegLAngle = 4;
      targetLegRAngle = -4;
    } else if (cycle < 0.62) {
      // Airborne parabolic arc!
      const airT = (cycle - 0.14) / 0.48;
      const height = Math.sin(airT * Math.PI); // 0 -> 1 -> 0 smooth arc
      targetBodyY = -30 * height;
      targetSquashY = 1 + height * 0.035;
      targetHeadAngle = Math.sin(airT * Math.PI * 2) * 3.5;
      targetArmLAngle = 4 + height * 9;
      targetArmRAngle = -4 - height * 9;
      targetLegLAngle = height * 9;
      targetLegLY = height * -6;
      targetLegRAngle = -height * 9;
      targetLegRY = height * -6;
    } else if (cycle < 0.78) {
      // Landing cushion compression
      const landT = (cycle - 0.62) / 0.16;
      const comp = Math.sin(landT * Math.PI);
      targetBodyY = comp * 8;
      targetSquashY = 1 - comp * 0.07;
      targetHeadY = comp * 4; // Head follows down cleanly
      targetArmLAngle = -4 * comp;
      targetArmRAngle = 4 * comp;
    } else {
      // Settle breath & arm flourish
      const settleT = (cycle - 0.78) / 0.22;
      targetBodyY = Math.sin(settleT * Math.PI) * -4;
      targetArmLAngle = Math.sin(settleT * Math.PI) * 5;
      targetArmRAngle = -Math.sin(settleT * Math.PI) * 5;
    }
  }

  // Layer synchronized biomechanical walking cycle whenever character moves cleanly across screen
  if (walkBlend > 0.02) {
    const phi = solver.stridePhase;
    const s = Math.sin(phi);
    const c = Math.cos(phi);
    const stepLiftL = Math.max(0, s);
    const stepLiftR = Math.max(0, -s);

    targetBodyY = targetBodyY * (1 - walkBlend) + (-Math.abs(s) * 9.5) * walkBlend;
    targetBodyX = targetBodyX * (1 - walkBlend) + (c * 3.2) * walkBlend;
    targetTilt = clamp(vx * 0.018, -5.5, 5.5) * walkBlend + c * 2.1 * walkBlend;
    targetSquashY = 1 + (Math.abs(c) - 0.5) * 0.03 * walkBlend;

    // Alternating leg swing & vertical foot arc lift (no foot sliding)
    targetLegLAngle = (s * 12.5) * walkBlend;
    targetLegLY = (-stepLiftL * 11) * walkBlend;
    targetLegRAngle = (-s * 12.5) * walkBlend;
    targetLegRY = (-stepLiftR * 11) * walkBlend;

    // Counter-phase arm swing opposite to legs + head follow-through
    targetArmLAngle = (-s * 11 + 3) * walkBlend + targetArmLAngle * (1 - walkBlend);
    targetArmRAngle = (s * 8) * walkBlend + targetArmRAngle * (1 - walkBlend);
    targetHeadAngle = (-c * 2.8 + clamp(vx * 0.01, -3, 3)) * walkBlend;
    targetHeadY = (-Math.abs(Math.sin(phi - 0.4)) * 3.5) * walkBlend;
  }

  const targetShadowScale = clamp(1 + targetBodyY / 110, 0.58, 1.08);
  const targetShadowOpacity = clamp(0.24 + targetBodyY / 240, 0.08, 0.28);

  // Advance spring channels with staggered stiffness/damping -> true overlapping follow-through!
  const ch = solver.channels;
  stepSpring(ch.bodyX, targetBodyX, 110, 12, dt);
  stepSpring(ch.bodyY, targetBodyY, 150, 13, dt);
  stepSpring(ch.bodyTilt, targetTilt, 105, 11, dt);
  stepSpring(ch.squashY, targetSquashY, 210, 15, dt);

  // Head slightly softer/delayed for follow-through
  stepSpring(ch.headAngle, targetHeadAngle, 85, 9.5, dt);
  stepSpring(ch.headY, targetHeadY, 110, 11, dt);

  // Arms expressive & fluid
  stepSpring(ch.armLAngle, targetArmLAngle, 125, 11, dt);
  stepSpring(ch.armLX, targetArmLX, 130, 12, dt);
  stepSpring(ch.armLY, targetArmLY, 130, 12, dt);
  stepSpring(ch.armRAngle, targetArmRAngle, 115, 11, dt);

  // Legs responsive during gait & jump
  stepSpring(ch.legLAngle, targetLegLAngle, 175, 14, dt);
  stepSpring(ch.legLY, targetLegLY, 200, 15, dt);
  stepSpring(ch.legRAngle, targetLegRAngle, 175, 14, dt);
  stepSpring(ch.legRY, targetLegRY, 200, 15, dt);

  stepSpring(ch.bulbY, targetBulbY, 95, 10, dt);
  stepSpring(ch.bulbScale, targetBulbScale, 120, 11, dt);
  stepSpring(ch.bulbGlow, targetBulbGlow, 80, 9, dt);
  stepSpring(ch.shadowScale, targetShadowScale, 160, 14, dt);
  stepSpring(ch.shadowOpacity, targetShadowOpacity, 160, 14, dt);

  return {
    bodyX: ch.bodyX.value,
    bodyY: ch.bodyY.value,
    bodyTilt: ch.bodyTilt.value,
    squashY: ch.squashY.value,
    headAngle: ch.headAngle.value,
    headY: ch.headY.value,
    armLAngle: ch.armLAngle.value,
    armLX: ch.armLX.value,
    armLY: ch.armLY.value,
    armRAngle: ch.armRAngle.value,
    legLAngle: ch.legLAngle.value,
    legLY: ch.legLY.value,
    legRAngle: ch.legRAngle.value,
    legRY: ch.legRY.value,
    bulbY: ch.bulbY.value,
    bulbScale: ch.bulbScale.value,
    bulbGlow: ch.bulbGlow.value,
    shadowScale: ch.shadowScale.value,
    shadowOpacity: ch.shadowOpacity.value
  };
}
