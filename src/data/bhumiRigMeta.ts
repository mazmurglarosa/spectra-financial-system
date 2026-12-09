import { BhumiAnimationState, BhumiPose } from '../types/training';

export interface EyeRigMeta {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  topSkin: string;
  midSkin: string;
  lashColor: string;
}

export interface JointPoint {
  x: number;
  y: number;
}

export interface PoseRigMeta {
  pose: BhumiPose;
  width: 776;
  height: 574;
  centerX: number;
  neckY: number;
  hipY: number;
  shoulderL: JointPoint | null;
  shoulderR: JointPoint | null;
  eyeL: EyeRigMeta;
  eyeR: EyeRigMeta;
  layers: {
    head: string;
    torso: string;
    legL: string;
    legR: string;
    armL: string | null;
    armR: string | null;
    bulb?: string;
    full: string;
  };
}

const BASE = './assets/bhumi/animated';

export const BHUMI_RIG_META: Record<BhumiPose, PoseRigMeta> = {
  welcoming: {
    pose: 'welcoming',
    width: 776,
    height: 574,
    centerX: 388,
    neckY: 304,
    hipY: 446,
    shoulderL: { x: 274, y: 334 },
    shoulderR: { x: 484, y: 338 },
    eyeL: {
      cx: 342.5,
      cy: 198,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(140,173,188)',
      midSkin: 'rgb(105,186,205)',
      lashColor: '#0c2740'
    },
    eyeR: {
      cx: 443.5,
      cy: 198,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(186,227,231)',
      midSkin: 'rgb(134,198,210)',
      lashColor: '#0c2740'
    },
    layers: {
      head: `${BASE}/welcoming-head.png`,
      torso: `${BASE}/welcoming-torso.png`,
      armL: `${BASE}/welcoming-arm-l.png`,
      armR: `${BASE}/welcoming-arm-r.png`,
      legL: `${BASE}/welcoming-leg-l.png`,
      legR: `${BASE}/welcoming-leg-r.png`,
      full: `${BASE}/welcoming-full.png`
    }
  },
  celebration: {
    pose: 'celebration',
    width: 776,
    height: 574,
    centerX: 394,
    neckY: 296,
    hipY: 442,
    shoulderL: { x: 312, y: 326 },
    shoulderR: { x: 488, y: 326 },
    eyeL: {
      cx: 366,
      cy: 197.5,
      rx: 32,
      ry: 37,
      topSkin: 'rgb(99,180,209)',
      midSkin: 'rgb(103,184,203)',
      lashColor: '#0c2740'
    },
    eyeR: {
      cx: 445,
      cy: 198.5,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(167,220,228)',
      midSkin: 'rgb(140,204,214)',
      lashColor: '#0c2740'
    },
    layers: {
      head: `${BASE}/celebration-head.png`,
      torso: `${BASE}/celebration-torso.png`,
      armL: `${BASE}/celebration-arm-l.png`,
      armR: `${BASE}/celebration-arm-r.png`,
      legL: `${BASE}/celebration-leg-l.png`,
      legR: `${BASE}/celebration-leg-r.png`,
      full: `${BASE}/celebration-full.png`
    }
  },
  thinking: {
    pose: 'thinking',
    width: 776,
    height: 574,
    centerX: 388,
    neckY: 302,
    hipY: 446,
    shoulderL: null,
    shoulderR: { x: 482, y: 338 },
    eyeL: {
      cx: 344.5,
      cy: 198.5,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(101,188,208)',
      midSkin: 'rgb(94,179,200)',
      lashColor: '#0c2740'
    },
    eyeR: {
      cx: 426.5,
      cy: 198,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(183,222,227)',
      midSkin: 'rgb(140,204,214)',
      lashColor: '#0c2740'
    },
    layers: {
      head: `${BASE}/thinking-head.png`,
      torso: `${BASE}/thinking-torso.png`,
      armL: null,
      armR: `${BASE}/thinking-arm-r.png`,
      legL: `${BASE}/thinking-leg-l.png`,
      legR: `${BASE}/thinking-leg-r.png`,
      bulb: `${BASE}/thinking-bulb.png`,
      full: `${BASE}/thinking-full.png`
    }
  },
  guiding: {
    pose: 'guiding',
    width: 776,
    height: 574,
    centerX: 422,
    neckY: 297,
    hipY: 444,
    shoulderL: { x: 344, y: 334 },
    shoulderR: { x: 526, y: 338 },
    eyeL: {
      cx: 373.5,
      cy: 197,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(165,208,225)',
      midSkin: 'rgb(98,180,202)',
      lashColor: '#0c2740'
    },
    eyeR: {
      cx: 450.5,
      cy: 198,
      rx: 35,
      ry: 37,
      topSkin: 'rgb(145,185,197)',
      midSkin: 'rgb(107,182,201)',
      lashColor: '#0c2740'
    },
    layers: {
      head: `${BASE}/guiding-head.png`,
      torso: `${BASE}/guiding-torso.png`,
      armL: `${BASE}/guiding-arm-l.png`,
      armR: `${BASE}/guiding-arm-r.png`,
      legL: `${BASE}/guiding-leg-l.png`,
      legR: `${BASE}/guiding-leg-r.png`,
      full: `${BASE}/guiding-full.png`
    }
  }
};

export const ANIMATION_STATE_TO_POSE: Record<BhumiAnimationState, BhumiPose> = {
  IDLE: 'welcoming',
  WELCOME: 'welcoming',
  WALKING: 'welcoming',
  GUIDING: 'guiding',
  EXPLAINING: 'welcoming',
  THINKING: 'thinking',
  WAITING: 'welcoming',
  SUCCESS: 'welcoming',
  CELEBRATION: 'celebration',
  GOODBYE: 'welcoming',
  MINIMIZED: 'welcoming'
};

export const ANIMATION_STATE_LABELS: Record<BhumiAnimationState, string> = {
  IDLE: 'Siap Mendampingi',
  WELCOME: 'Menyambut Anda',
  WALKING: 'Menghampiri Target',
  GUIDING: 'Menunjuk Langkah',
  EXPLAINING: 'Menjelaskan Materi',
  THINKING: 'Memeriksa Input',
  WAITING: 'Menunggu Pengisian',
  SUCCESS: 'Berhasil Divalidasi!',
  CELEBRATION: 'Modul Selesai!',
  GOODBYE: 'Sampai Jumpa!',
  MINIMIZED: 'Diperkecil'
};
