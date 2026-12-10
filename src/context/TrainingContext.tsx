import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAccounting } from './AccountingContext';
import { loadProcurementWorkspace } from '../services/procurementService';
import { loadLandedCostScenario } from '../services/landedCostService';
import { loadTaxEngineState } from '../services/taxEngineService';
import {
  BhumiAnimationState,
  BhumiMotionPreference,
  ButtonGuideEntry,
  StepValidationResult,
  TrainingModule,
  TrainingModuleStatus,
  TrainingProgressState,
  TrainingStep,
  TrainingValidationContext,
  WelcomeChoiceStatus
} from '../types/training';
import {
  BhumiSpeakCallbacks,
  getVoiceAvailability,
  prefetchBhumiAudioClip,
  speakBhumiNarration,
  stopBhumiVoice,
  VoiceAvailabilityInfo
} from '../services/bhumiVoiceService';
import {
  ContextualErrorDiagnosis,
  createBaselineSnapshot,
  createInitialTrainingProgress,
  diagnoseTrainingErrorText,
  loadTrainingProgress,
  saveTrainingProgress
} from '../services/trainingService';
import { TRAINING_MODULES } from '../data/trainingModules';
import { BUTTON_GUIDE_CATALOG } from '../data/buttonGuideCatalog';

interface TrainingContextValue {
  isTrainingAvailable: boolean;
  progress: TrainingProgressState;
  isWelcomeOpen: boolean;
  setIsWelcomeOpen: (open: boolean) => void;
  chooseWelcomeOption: (choice: 'basics' | 'catalog' | 'skip') => void;
  reopenWelcomeTutorial: () => void;

  activeModule: TrainingModule | null;
  activeStep: TrainingStep | null;
  activeStepIndex: number;
  isPracticeActive: boolean;
  isGuideMinimized: boolean;
  setIsGuideMinimized: (min: boolean) => void;

  stepValidation: StepValidationResult;
  stepFeedbackError: string | null;
  activeErrorDiagnosis: ContextualErrorDiagnosis | null;
  clearErrorDiagnosis: () => void;

  startModule: (moduleId: string, stepIdx?: number) => void;
  resumeLastModule: () => void;
  stopPractice: () => void;
  goToNextStep: () => boolean;
  goToPrevStep: () => void;
  markModuleRead: (moduleId: string) => void;
  resetTrainingProgress: () => void;

  isContextualGuideMode: boolean;
  setIsContextualGuideMode: (active: boolean) => void;
  selectedButtonGuide: ButtonGuideEntry | null;
  setSelectedButtonGuide: (entry: ButtonGuideEntry | null) => void;
  activeTabButtonGuides: ButtonGuideEntry[];
  resolveDisabledReason: (entry: ButtonGuideEntry) => string | null;

  activeVideoId: string | null;
  isVideoMinimized: boolean;
  setIsVideoMinimized: (min: boolean) => void;
  openVideoPlayer: (videoId: string) => void;
  closeVideoPlayer: () => void;
  saveVideoPosition: (videoId: string, sec: number) => void;

  getStatusOfModule: (moduleId: string) => TrainingModuleStatus;
  completedModulesCount: number;
  totalModulesCount: number;
  validationCtx: TrainingValidationContext;

  bhumiAnimationState: BhumiAnimationState;
  motionPreference: BhumiMotionPreference;
  setMotionPreference: (pref: BhumiMotionPreference) => void;
  voiceEnabled: boolean;
  isVoiceSpeaking: boolean;
  voiceAvailability: VoiceAvailabilityInfo;
  toggleVoiceEnabled: () => void;
  replayStepNarration: () => void;
}

const TrainingContext = createContext<TrainingContextValue | null>(null);

export function emitTrainingEvent(eventName: string, payload?: any): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('spectra:training-event', { detail: { eventName, payload } }));
}

export function emitTrainingError(message: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('spectra:training-error', { detail: { message } }));
}

interface TrainingProviderProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  children: React.ReactNode;
}

export const TrainingProvider: React.FC<TrainingProviderProps> = ({
  activeTab,
  setActiveTab,
  children
}) => {
  const { accounts, transactions, isDemoMode } = useAccounting();

  const [progress, setProgress] = useState<TrainingProgressState>(() => loadTrainingProgress());
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isGuideMinimized, setIsGuideMinimized] = useState(false);
  const [stepFeedbackError, setStepFeedbackError] = useState<string | null>(null);
  const [activeErrorDiagnosis, setActiveErrorDiagnosis] = useState<ContextualErrorDiagnosis | null>(null);
  const [isContextualGuideMode, setIsContextualGuideMode] = useState(false);
  const [selectedButtonGuide, setSelectedButtonGuide] = useState<ButtonGuideEntry | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isVideoMinimized, setIsVideoMinimized] = useState(false);
  const [tick, setTick] = useState(0);
  const [stepEnteredAt, setStepEnteredAt] = useState<number>(() => Date.now());
  const domEventsRef = useRef<Record<string, any>>({});

  // BHUMI ALIVE animation state machine & voice controls
  const [transientState, setTransientState] = useState<'CELEBRATION' | 'GOODBYE' | 'SUCCESS' | null>(null);
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [voiceAvailability, setVoiceAvailability] = useState<VoiceAvailabilityInfo>(() => getVoiceAvailability());
  const transientTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevValidationPassedRef = useRef(false);

  const procurementWorkspace = useMemo(
    () => loadProcurementWorkspace(isDemoMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDemoMode, tick, activeTab, transactions.length]
  );

  const landedCostScenario = useMemo(
    () => loadLandedCostScenario(isDemoMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDemoMode, tick, activeTab]
  );

  const taxIntelligenceState = useMemo(
    () => loadTaxEngineState(isDemoMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDemoMode, tick, activeTab]
  );

  const [baselineSnapshot, setBaselineSnapshot] = useState(() =>
    createBaselineSnapshot({ accounts, transactions, procurementWorkspace })
  );

  // Persist isolated training progress
  const updateProgress = useCallback((updater: (prev: TrainingProgressState) => TrainingProgressState) => {
    setProgress(prev => {
      const next = updater(prev);
      saveTrainingProgress(next);
      return next;
    });
  }, []);

  // Auto-open First-Time Welcome Modal ONLY in Demo Mode when status === 'unseen'
  useEffect(() => {
    if (isDemoMode && progress.welcomeStatus === 'unseen') {
      const t = setTimeout(() => setIsWelcomeOpen(true), 450);
      return () => clearTimeout(t);
    }
    if (!isDemoMode) {
      setIsWelcomeOpen(false);
      setActiveModuleId(null);
      setIsContextualGuideMode(false);
      setActiveVideoId(null);
      setTransientState(null);
      stopBhumiVoice();
    }
  }, [isDemoMode, progress.welcomeStatus]);

  // Listen for speech synthesis voices list asynchronously (Chrome/Edge load voices asynchronously)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refreshVoices = () => setVoiceAvailability(getVoiceAvailability());
    refreshVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      stopBhumiVoice();
    };
  }, []);

  // Track active user form typing/focus inside Demo Mode to enter calm WAITING animation
  useEffect(() => {
    if (!isDemoMode || !activeModuleId) {
      setIsUserTyping(false);
      return;
    }

    const markTyping = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (!target || target.closest('[data-bhumi-ui="true"]')) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        setIsUserTyping(true);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => setIsUserTyping(false), 3800);
      }
    };

    document.addEventListener('input', markTyping, true);
    return () => {
      document.removeEventListener('input', markTyping, true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [isDemoMode, activeModuleId]);

  // Listen to global app events for real-state validation & error-based learning
  useEffect(() => {
    if (!isDemoMode) return;

    const refresh = () => setTick(v => v + 1);

    const onCustomEvent = (e: Event) => {
      const ce = e as CustomEvent<{ eventName: string; payload?: any }>;
      if (ce.detail?.eventName) {
        domEventsRef.current = {
          ...domEventsRef.current,
          [ce.detail.eventName]: { at: Date.now(), payload: ce.detail.payload }
        };
      }
      refresh();
    };

    const onErrorEvent = (e: Event) => {
      const ce = e as CustomEvent<{ message: string }>;
      const diag = diagnoseTrainingErrorText(ce.detail?.message || '');
      if (diag) {
        setActiveErrorDiagnosis(diag);
      }
    };

    window.addEventListener('spectra:training-event', onCustomEvent);
    window.addEventListener('spectra:training-error', onErrorEvent);
    window.addEventListener('spectra:recorded-receipt-updated', refresh);
    window.addEventListener('storage', refresh);

    // Periodic poll while a guided practice or guide mode is open so state changes (e.g. demo role switch, local storage mutations) reflect immediately
    const interval = activeModuleId || isContextualGuideMode ? setInterval(refresh, 750) : null;

    return () => {
      window.removeEventListener('spectra:training-event', onCustomEvent);
      window.removeEventListener('spectra:training-error', onErrorEvent);
      window.removeEventListener('spectra:recorded-receipt-updated', refresh);
      window.removeEventListener('storage', refresh);
      if (interval) clearInterval(interval);
    };
  }, [isDemoMode, activeModuleId, isContextualGuideMode]);

  // Contextual tap-to-help click interceptor when Guide Mode is ON
  useEffect(() => {
    if (!isDemoMode || !isContextualGuideMode) return;

    const handleClickCapture = (e: MouseEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (!targetEl) return;
      // Do not intercept clicks inside BHUMI Learning Center / Floating Guide controls themselves
      if (targetEl.closest('[data-bhumi-ui="true"]')) return;

      const candidate = BUTTON_GUIDE_CATALOG.find(entry => {
        if (entry.tab !== '*' && entry.tab !== activeTab) return false;
        try {
          return Boolean(targetEl.closest(entry.selector));
        } catch {
          return false;
        }
      });

      if (candidate) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedButtonGuide(candidate);
      }
    };

    document.addEventListener('click', handleClickCapture, true);
    return () => document.removeEventListener('click', handleClickCapture, true);
  }, [isDemoMode, isContextualGuideMode, activeTab]);

  const activeModule = useMemo(
    () => (activeModuleId ? TRAINING_MODULES.find(m => m.id === activeModuleId) || null : null),
    [activeModuleId]
  );

  const activeStep = useMemo(() => {
    if (!activeModule) return null;
    return activeModule.steps[activeStepIndex] || null;
  }, [activeModule, activeStepIndex]);

  const demoRoleOverride = useMemo(() => {
    return domEventsRef.current['demo_role_changed']?.payload?.role || '';
  }, [tick]);

  const validationCtx: TrainingValidationContext = useMemo(
    () => ({
      isDemoMode,
      activeTab,
      accounts,
      transactions,
      procurementWorkspace,
      landedCostScenario,
      taxIntelligenceState,
      demoRoleOverride,
      stepEnteredAt,
      baselineSnapshot,
      domEvents: domEventsRef.current
    }),
    [
      isDemoMode,
      activeTab,
      accounts,
      transactions,
      procurementWorkspace,
      landedCostScenario,
      taxIntelligenceState,
      demoRoleOverride,
      stepEnteredAt,
      baselineSnapshot
    ]
  );

  const stepValidation: StepValidationResult = useMemo(() => {
    if (!activeStep) return { passed: false };
    try {
      return activeStep.validate(validationCtx);
    } catch {
      return { passed: false, reason: 'Menunggu kondisi langkah terpenuhi.' };
    }
  }, [activeStep, validationCtx]);

  // Reset step error whenever validation flips to passed
  useEffect(() => {
    if (stepValidation.passed) {
      setStepFeedbackError(null);
    }
  }, [stepValidation.passed]);

  // Persist completed step automatically when action validation turns true
  useEffect(() => {
    if (!activeModule || !activeStep || !stepValidation.passed) return;
    updateProgress(prev => {
      const existing = prev.completedSteps[activeModule.id] || [];
      if (existing.includes(activeStep.id)) return prev;
      const nextCompleted = [...existing, activeStep.id];
      const allDone = activeModule.steps.every(s => nextCompleted.includes(s.id));
      return {
        ...prev,
        moduleStatus: {
          ...prev.moduleStatus,
          [activeModule.id]: allDone ? 'completed' : 'practicing'
        },
        completedSteps: {
          ...prev.completedSteps,
          [activeModule.id]: nextCompleted
        }
      };
    });
  }, [activeModule, activeStep, stepValidation.passed, updateProgress]);

  const startModule = useCallback(
    (moduleId: string, stepIdx = 0) => {
      const mod = TRAINING_MODULES.find(m => m.id === moduleId);
      if (!mod || !isDemoMode) return;
      const clampedIdx = Math.max(0, Math.min(stepIdx, mod.steps.length - 1));
      const step = mod.steps[clampedIdx];
      setBaselineSnapshot(createBaselineSnapshot({ accounts, transactions, procurementWorkspace }));
      clearTransient();
      setIsUserTyping(false);
      setStepEnteredAt(Date.now());
      setStepFeedbackError(null);
      setActiveErrorDiagnosis(null);
      setActiveModuleId(mod.id);
      setActiveStepIndex(clampedIdx);
      setIsGuideMinimized(false);
      setIsWelcomeOpen(false);

      if (step?.targetTab && step.targetTab !== activeTab) {
        setActiveTab(step.targetTab);
      }

      updateProgress(prev => ({
        ...prev,
        welcomeStatus: 'started',
        lastModuleId: mod.id,
        lastStepIndex: clampedIdx,
        moduleRead: { ...prev.moduleRead, [mod.id]: true },
        moduleStatus: {
          ...prev.moduleStatus,
          [mod.id]: prev.moduleStatus[mod.id] === 'completed' ? 'completed' : 'practicing'
        }
      }));
    },
    [accounts, activeTab, isDemoMode, procurementWorkspace, setActiveTab, transactions, updateProgress]
  );

  const resumeLastModule = useCallback(() => {
    const targetId = progress.lastModuleId || 'mod-01';
    const targetStep = progress.lastStepIndex || 0;
    startModule(targetId, targetStep);
  }, [progress.lastModuleId, progress.lastStepIndex, startModule]);

  const stopPractice = useCallback(() => {
    stopBhumiVoice();
    setIsVoiceSpeaking(false);
    setActiveModuleId(null);
    setStepFeedbackError(null);
    setActiveErrorDiagnosis(null);
    if (transientTimerRef.current) clearTimeout(transientTimerRef.current);
    setTransientState('GOODBYE');
    transientTimerRef.current = setTimeout(() => setTransientState(null), 1800);
  }, []);

  const clearTransient = useCallback(() => {
    if (transientTimerRef.current) clearTimeout(transientTimerRef.current);
    setTransientState(null);
  }, []);

  const triggerTransient = useCallback((state: 'CELEBRATION' | 'GOODBYE' | 'SUCCESS', durationMs: number) => {
    if (transientTimerRef.current) clearTimeout(transientTimerRef.current);
    setTransientState(state);
    transientTimerRef.current = setTimeout(() => setTransientState(null), durationMs);
  }, []);

  const goToNextStep = useCallback((): boolean => {
    if (!activeModule || !activeStep) return false;
    const result = activeStep.validate(validationCtx);
    if (activeStep.requiresAction && !result.passed) {
      setStepFeedbackError(result.errorHint || result.reason || activeStep.errorExplanation);
      return false;
    }

    // Mark current step done & advance
    const isLast = activeStepIndex >= activeModule.steps.length - 1;
    setStepFeedbackError(null);
    setActiveErrorDiagnosis(null);

    if (isLast) {
      updateProgress(prev => ({
        ...prev,
        moduleStatus: { ...prev.moduleStatus, [activeModule.id]: 'completed' },
        completedSteps: {
          ...prev.completedSteps,
          [activeModule.id]: activeModule.steps.map(s => s.id)
        }
      }));
      stopBhumiVoice();
      triggerTransient('CELEBRATION', 3200);
      setActiveModuleId(null);
      setActiveTab('learning-center');
      return true;
    }

    const nextIdx = activeStepIndex + 1;
    const nextStep = activeModule.steps[nextIdx];
    clearTransient();
    setIsUserTyping(false);
    setBaselineSnapshot(createBaselineSnapshot({ accounts, transactions, procurementWorkspace }));
    setStepEnteredAt(Date.now());
    setActiveStepIndex(nextIdx);
    if (nextStep?.targetTab && nextStep.targetTab !== activeTab) {
      setActiveTab(nextStep.targetTab);
    }
    updateProgress(prev => ({
      ...prev,
      lastModuleId: activeModule.id,
      lastStepIndex: nextIdx
    }));
    return true;
  }, [
    accounts,
    activeModule,
    activeStep,
    activeStepIndex,
    activeTab,
    procurementWorkspace,
    setActiveTab,
    transactions,
    triggerTransient,
    updateProgress,
    validationCtx
  ]);

  const goToPrevStep = useCallback(() => {
    if (!activeModule || activeStepIndex <= 0) return;
    const prevIdx = activeStepIndex - 1;
    const prevStep = activeModule.steps[prevIdx];
    clearTransient();
    setIsUserTyping(false);
    setStepFeedbackError(null);
    setActiveErrorDiagnosis(null);
    setStepEnteredAt(Date.now());
    setActiveStepIndex(prevIdx);
    if (prevStep?.targetTab && prevStep.targetTab !== activeTab) {
      setActiveTab(prevStep.targetTab);
    }
    updateProgress(prev => ({
      ...prev,
      lastModuleId: activeModule.id,
      lastStepIndex: prevIdx
    }));
  }, [activeModule, activeStepIndex, activeTab, setActiveTab, updateProgress]);

  const markModuleRead = useCallback(
    (moduleId: string) => {
      updateProgress(prev => {
        const curStatus = prev.moduleStatus[moduleId];
        return {
          ...prev,
          moduleRead: { ...prev.moduleRead, [moduleId]: true },
          moduleStatus: {
            ...prev.moduleStatus,
            [moduleId]: curStatus && curStatus !== 'not_started' ? curStatus : 'reading'
          }
        };
      });
    },
    [updateProgress]
  );

  const chooseWelcomeOption = useCallback(
    (choice: 'basics' | 'catalog' | 'skip') => {
      setIsWelcomeOpen(false);
      if (choice === 'basics') {
        startModule('mod-01', 0);
      } else if (choice === 'catalog') {
        stopBhumiVoice();
        setIsVoiceSpeaking(false);
        updateProgress(prev => ({ ...prev, welcomeStatus: 'started' }));
        setActiveTab('learning-center');
      } else {
        stopBhumiVoice();
        setIsVoiceSpeaking(false);
        updateProgress(prev => ({
          ...prev,
          welcomeStatus: prev.welcomeStatus === 'unseen' ? ('dismissed' as WelcomeChoiceStatus) : prev.welcomeStatus
        }));
      }
    },
    [setActiveTab, startModule, updateProgress]
  );

  const reopenWelcomeTutorial = useCallback(() => {
    if (!isDemoMode) return;
    setActiveModuleId(null);
    setIsWelcomeOpen(true);
  }, [isDemoMode]);

  const resetTrainingProgress = useCallback(() => {
    const fresh: TrainingProgressState = {
      ...createInitialTrainingProgress(),
      welcomeStatus: 'started'
    };
    setProgress(fresh);
    saveTrainingProgress(fresh);
    setActiveModuleId(null);
    setStepFeedbackError(null);
    setActiveErrorDiagnosis(null);
  }, []);

  const openVideoPlayer = useCallback(
    (videoId: string) => {
      if (!isDemoMode) return;
      setActiveVideoId(videoId);
      setIsVideoMinimized(false);
    },
    [isDemoMode]
  );

  const closeVideoPlayer = useCallback(() => {
    setActiveVideoId(null);
  }, []);

  const saveVideoPosition = useCallback(
    (videoId: string, sec: number) => {
      updateProgress(prev => ({
        ...prev,
        videoResumeSec: {
          ...prev.videoResumeSec,
          [videoId]: Math.max(0, Math.floor(sec))
        }
      }));
    },
    [updateProgress]
  );

  const activeTabButtonGuides = useMemo(
    () => BUTTON_GUIDE_CATALOG.filter(b => b.tab === activeTab || b.tab === '*'),
    [activeTab]
  );

  const resolveDisabledReason = useCallback(
    (entry: ButtonGuideEntry) => {
      if (!entry.disabledReasonResolver) return null;
      try {
        return entry.disabledReasonResolver(validationCtx);
      } catch {
        return null;
      }
    },
    [validationCtx]
  );

  const getStatusOfModule = useCallback(
    (moduleId: string): TrainingModuleStatus => progress.moduleStatus[moduleId] || 'not_started',
    [progress.moduleStatus]
  );

  const completedModulesCount = useMemo(
    () => TRAINING_MODULES.filter(m => progress.moduleStatus[m.id] === 'completed').length,
    [progress.moduleStatus]
  );

  const motionPreference: BhumiMotionPreference = progress.motionPreference || 'active';
  const voiceEnabled = Boolean(progress.voiceEnabled);
  const skipAutoSpeakStepRef = useRef<string | null>(null);

  const mapErrorCodeToClipId = useCallback((code?: string | null): string | null => {
    switch (code) {
      case 'ERR_EMPTY_AMOUNT': return 'err-empty-amount';
      case 'ERR_MISSING_ACCOUNT': return 'err-missing-account';
      case 'ERR_UNBALANCED_JOURNAL': return 'err-unbalanced-journal';
      case 'ERR_INSUFFICIENT_STOCK': return 'err-insufficient-stock';
      case 'ERR_APPROVAL_OR_ROLE': return 'err-approval-or-role';
      case 'ERR_UNVERIFIED_HS_CODE': return 'err-unverified-hs-code';
      default: return null;
    }
  }, []);

  const triggerSpeak = useCallback((text: string, clipId?: string | null) => {
    const cb: BhumiSpeakCallbacks = {
      clipId,
      onStart: () => setIsVoiceSpeaking(true),
      onEnd: () => setIsVoiceSpeaking(false),
      onError: () => setIsVoiceSpeaking(false)
    };
    speakBhumiNarration(text, cb);
  }, []);

  const setMotionPreference = useCallback(
    (pref: BhumiMotionPreference) => {
      updateProgress(prev => ({ ...prev, motionPreference: pref }));
    },
    [updateProgress]
  );

  const toggleVoiceEnabled = useCallback(() => {
    const next = !voiceEnabled;
    updateProgress(prev => ({ ...prev, voiceEnabled: next }));
    if (!next) {
      skipAutoSpeakStepRef.current = null;
      stopBhumiVoice();
      setIsVoiceSpeaking(false);
    } else if (isWelcomeOpen && !activeStep) {
      triggerSpeak(
        'Halo semuanya! Kenalin, aku BHUMI, teman belajar kamu di SPECTRA. Aku bakal bantu kamu memahami cara mencatat transaksi, mengelola pengadaan, menghitung pajak, memantau persediaan, sampai membaca laporan keuangan. Tenang aja, nggak perlu takut salah—semua latihan berjalan aman di Mode Demo dan nggak memengaruhi data perusahaan asli. Yuk, kita mulai!',
        'welcome'
      );
    }
  }, [activeStep, isWelcomeOpen, triggerSpeak, updateProgress, voiceEnabled]);

  const replayStepNarration = useCallback(() => {
    const clipId = activeErrorDiagnosis
      ? mapErrorCodeToClipId(activeErrorDiagnosis.code)
      : activeStep
      ? activeStep.id
      : isWelcomeOpen
      ? 'welcome'
      : null;
    const narration =
      activeErrorDiagnosis?.bhumiMessage ||
      stepFeedbackError ||
      activeStep?.bhumiNarration ||
      (isWelcomeOpen
        ? 'Halo semuanya! Kenalin, aku BHUMI, teman belajar kamu di SPECTRA. Yuk, kita mulai!'
        : '');
    if (!narration) return;
    if (!voiceEnabled && activeStep?.id) {
      skipAutoSpeakStepRef.current = activeStep.id;
      updateProgress(prev => ({ ...prev, voiceEnabled: true }));
    } else if (!voiceEnabled) {
      updateProgress(prev => ({ ...prev, voiceEnabled: true }));
    }
    triggerSpeak(narration, clipId);
  }, [activeErrorDiagnosis, activeStep, isWelcomeOpen, mapErrorCodeToClipId, stepFeedbackError, triggerSpeak, updateProgress, voiceEnabled]);

  // Speak step narration when user explicitly enabled voice & step advances cleanly (never restarts on unrelated UI re-renders)
  useEffect(() => {
    if (!isDemoMode || !voiceEnabled || !activeStep?.bhumiNarration) {
      return;
    }
    if (skipAutoSpeakStepRef.current === activeStep.id) {
      skipAutoSpeakStepRef.current = null;
    } else {
      triggerSpeak(activeStep.bhumiNarration, activeStep.id);
    }
    // Prefetch next step MP3 cleanly while user practices current step
    const nextStep = activeModule?.steps[activeStepIndex + 1];
    if (nextStep) {
      prefetchBhumiAudioClip(nextStep.id);
    }
    return () => {
      stopBhumiVoice();
      setIsVoiceSpeaking(false);
    };
  }, [activeStep?.id, isDemoMode, voiceEnabled]);

  // Trigger brief SUCCESS accent when validation transitions false -> true on an action step
  useEffect(() => {
    if (!activeModule || !activeStep) {
      prevValidationPassedRef.current = false;
      return;
    }
    const wasPassed = prevValidationPassedRef.current;
    prevValidationPassedRef.current = stepValidation.passed;
    if (!wasPassed && stepValidation.passed && activeStep.requiresAction) {
      const isLast = activeStepIndex >= activeModule.steps.length - 1;
      triggerTransient(isLast ? 'CELEBRATION' : 'SUCCESS', isLast ? 2600 : 2000);
    }
  }, [activeModule, activeStep, activeStepIndex, stepValidation.passed, triggerTransient]);

  // Trigger THINKING or interrupt running SUCCESS/CELEBRATION cleanly if error arrives,
  // and speak contextual error guidance if user enabled BHUMI voice.
  const activeErrorCode = activeErrorDiagnosis?.code || null;
  useEffect(() => {
    if (stepFeedbackError || activeErrorDiagnosis) {
      setTransientState(null);
      setIsUserTyping(false);
    }
    if (isDemoMode && voiceEnabled && activeErrorDiagnosis?.bhumiMessage) {
      triggerSpeak(activeErrorDiagnosis.bhumiMessage, mapErrorCodeToClipId(activeErrorDiagnosis.code));
    }
  }, [activeErrorCode, activeErrorDiagnosis?.bhumiMessage, isDemoMode, mapErrorCodeToClipId, stepFeedbackError, triggerSpeak, voiceEnabled]);

  // Deterministic BHUMI ALIVE State Machine
  const bhumiAnimationState: BhumiAnimationState = useMemo(() => {
    if (!isDemoMode) return 'IDLE';
    if (activeModule && activeStep && isGuideMinimized) return 'MINIMIZED';
    if (transientState) return transientState;
    if (isWelcomeOpen) return 'WELCOME';
    if (stepFeedbackError || activeErrorDiagnosis) return 'THINKING';
    if (isVoiceSpeaking) return 'EXPLAINING';

    if (activeModule && activeStep) {
      if (stepValidation.passed) {
        return activeStepIndex >= activeModule.steps.length - 1 ? 'CELEBRATION' : 'SUCCESS';
      }
      if (isUserTyping) return 'WAITING';
      if (activeStep.bhumiPose === 'thinking') return 'THINKING';
      if (activeStep.targetSelector) return 'GUIDING';
      return 'EXPLAINING';
    }

    if (isContextualGuideMode) {
      if (selectedButtonGuide) {
        return resolveDisabledReason(selectedButtonGuide) ? 'THINKING' : 'EXPLAINING';
      }
      return 'GUIDING';
    }

    return 'IDLE';
  }, [
    activeErrorDiagnosis,
    activeModule,
    activeStep,
    activeStepIndex,
    isContextualGuideMode,
    isDemoMode,
    isGuideMinimized,
    isUserTyping,
    isVoiceSpeaking,
    isWelcomeOpen,
    resolveDisabledReason,
    selectedButtonGuide,
    stepFeedbackError,
    stepValidation.passed,
    transientState
  ]);

  const value: TrainingContextValue = {
    isTrainingAvailable: isDemoMode,
    progress,
    isWelcomeOpen,
    setIsWelcomeOpen,
    chooseWelcomeOption,
    reopenWelcomeTutorial,
    activeModule,
    activeStep,
    activeStepIndex,
    isPracticeActive: Boolean(activeModule && activeStep),
    isGuideMinimized,
    setIsGuideMinimized,
    stepValidation,
    stepFeedbackError,
    activeErrorDiagnosis,
    clearErrorDiagnosis: () => setActiveErrorDiagnosis(null),
    startModule,
    resumeLastModule,
    stopPractice,
    goToNextStep,
    goToPrevStep,
    markModuleRead,
    resetTrainingProgress,
    isContextualGuideMode,
    setIsContextualGuideMode,
    selectedButtonGuide,
    setSelectedButtonGuide,
    activeTabButtonGuides,
    resolveDisabledReason,
    activeVideoId,
    isVideoMinimized,
    setIsVideoMinimized,
    openVideoPlayer,
    closeVideoPlayer,
    saveVideoPosition,
    getStatusOfModule,
    completedModulesCount,
    totalModulesCount: TRAINING_MODULES.length,
    validationCtx,
    bhumiAnimationState,
    motionPreference,
    setMotionPreference,
    voiceEnabled,
    isVoiceSpeaking,
    voiceAvailability,
    toggleVoiceEnabled,
    replayStepNarration
  };

  return <TrainingContext.Provider value={value}>{children}</TrainingContext.Provider>;
};

export function useTraining(): TrainingContextValue {
  const ctx = useContext(TrainingContext);
  if (!ctx) {
    throw new Error('useTraining must be used within a TrainingProvider');
  }
  return ctx;
}
