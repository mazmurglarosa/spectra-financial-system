import { Account, Transaction } from './accounting';
import { ActiveTab } from '../components/layout/Sidebar';
import { ProcurementWorkspaceState } from '../services/procurementService';
import { LandedCostScenarioInput } from '../services/landedCostService';
import { TaxEngineWorkspaceState } from '../services/taxEngineService';

export type BhumiPose = 'welcoming' | 'celebration' | 'thinking' | 'guiding';

export type BhumiAnimationState =
  | 'IDLE'
  | 'WELCOME'
  | 'WALKING'
  | 'GUIDING'
  | 'EXPLAINING'
  | 'THINKING'
  | 'WAITING'
  | 'SUCCESS'
  | 'CELEBRATION'
  | 'GOODBYE'
  | 'MINIMIZED';

export type BhumiMotionPreference = 'active' | 'reduced' | 'hidden';

export type TrainingLevelId = 1 | 2 | 3 | 4 | 5;

export type TrainingModuleStatus = 'not_started' | 'reading' | 'practicing' | 'completed';

export type WelcomeChoiceStatus = 'unseen' | 'dismissed' | 'started';

export interface TrainingValidationContext {
  isDemoMode: boolean;
  activeTab: string;
  accounts: Account[];
  transactions: Transaction[];
  procurementWorkspace: ProcurementWorkspaceState;
  landedCostScenario: LandedCostScenarioInput;
  taxIntelligenceState: TaxEngineWorkspaceState;
  demoRoleOverride: string;
  stepEnteredAt: number;
  baselineSnapshot: {
    txCount: number;
    accountCount: number;
    projectCount: number;
    orderCount: number;
    transferCount: number;
    whAStock: number;
    whDStock: number;
    inTransitStock: number;
    invoiceCount: number;
    paymentCount: number;
    handoverIssuedCount: number;
    formSnapshotsCount: number;
    approvalCount: number;
    additionalCostCount: number;
    qcCount: number;
    claimCount: number;
  };
  domEvents: Record<string, any>;
}

export interface StepValidationResult {
  passed: boolean;
  reason?: string;
  errorHint?: string;
}

export interface TrainingStep {
  id: string;
  moduleId: string;
  stepNumber: number;
  title: string;
  bhumiNarration: string;
  bhumiPose: BhumiPose;
  targetTab: ActiveTab | string;
  targetSelector?: string;
  instruction: string;
  exampleData?: string[];
  successConditionText: string;
  resultExplanation: string;
  errorExplanation: string;
  requiresAction: boolean;
  validate: (ctx: TrainingValidationContext) => StepValidationResult;
}

export interface TrainingModule {
  id: string;
  code: string;
  level: TrainingLevelId;
  levelTitle: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  targetTab: ActiveTab | string;
  relatedVideoId?: string;
  objectives: string[];
  keyTakeaways: string[];
  steps: TrainingStep[];
  userGuideSections: {
    overview: string;
    whenToUse: string;
    steps: string[];
    exampleInput: string;
    expectedResult: string;
    commonMistakes: string[];
    securityWarning: string;
    screenshotCaption?: string;
    screenshotSrc?: string;
  };
}

export interface ButtonGuideEntry {
  id: string;
  selector: string;
  tab: ActiveTab | string;
  name: string;
  whatItDoes: string;
  whenToUse: string;
  requiredData: string;
  prerequisites: string;
  destination: string;
  stateChanges: string;
  isReversible: string;
  riskOrConsequence: string;
  disabledReasonResolver?: (ctx: TrainingValidationContext) => string | null;
}

export interface GlossaryTerm {
  term: string;
  category: 'Akuntansi' | 'Procurement' | 'Perpajakan' | 'Sistem';
  shortDef: string;
  practicalExample: string;
}

export interface VideoChapter {
  timeSec: number;
  label: string;
}

export interface VideoEpisode {
  id: string;
  code: string;
  level: TrainingLevelId;
  title: string;
  description: string;
  durationSec: number;
  videoUrl: string;
  subtitleUrl: string;
  posterPose: BhumiPose;
  relatedModuleIds: string[];
  practiceModuleId: string;
  bhumiIntroTip: string;
  bhumiOutroSummary: string;
  chapters: VideoChapter[];
}

export interface TrainingProgressState {
  welcomeStatus: WelcomeChoiceStatus;
  moduleStatus: Record<string, TrainingModuleStatus>;
  moduleRead: Record<string, boolean>;
  completedSteps: Record<string, string[]>;
  lastModuleId: string | null;
  lastStepIndex: number;
  videoResumeSec: Record<string, number>;
  motionPreference?: BhumiMotionPreference;
  voiceEnabled?: boolean;
  updatedAt: string;
}
