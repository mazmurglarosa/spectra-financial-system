import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  EyeOff,
  HelpCircle,
  Minimize2,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useTraining } from '../../context/TrainingContext';
import { BhumiAvatar } from './BhumiAvatar';
import { ANIMATION_STATE_LABELS, ANIMATION_STATE_TO_POSE } from '../../data/bhumiRigMeta';

export const BhumiFloatingGuide: React.FC = () => {
  const {
    isTrainingAvailable,
    isPracticeActive,
    activeModule,
    activeStep,
    activeStepIndex,
    isGuideMinimized,
    setIsGuideMinimized,
    stepValidation,
    stepFeedbackError,
    activeErrorDiagnosis,
    clearErrorDiagnosis,
    stopPractice,
    goToNextStep,
    goToPrevStep,
    isContextualGuideMode,
    setIsContextualGuideMode,
    selectedButtonGuide,
    setSelectedButtonGuide,
    activeTabButtonGuides,
    resolveDisabledReason,
    bhumiAnimationState,
    motionPreference,
    setMotionPreference,
    voiceEnabled,
    isVoiceSpeaking,
    voiceAvailability,
    toggleVoiceEnabled,
    replayStepNarration
  } = useTraining();

  const [targetMissing, setTargetMissing] = useState(false);
  const [targetDirectionDeg, setTargetDirectionDeg] = useState<number | null>(null);
  const avatarHolderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isPracticeActive || !activeStep?.targetSelector) {
      setTargetMissing(false);
      setTargetDirectionDeg(null);
      return;
    }
    const sel = activeStep.targetSelector;
    setTargetMissing(false);

    const updateAngle = () => {
      try {
        const targetEl = document.querySelector(sel);
        const mascotEl = avatarHolderRef.current;
        if (targetEl && mascotEl) {
          const tr = targetEl.getBoundingClientRect();
          const mr = mascotEl.getBoundingClientRect();
          if (tr.width > 0 && mr.width > 0) {
            const dx = tr.left + tr.width / 2 - (mr.left + mr.width / 2);
            const dy = tr.top + tr.height / 2 - (mr.top + mr.height / 2);
            setTargetDirectionDeg(Math.round((Math.atan2(dy, dx) * 180) / Math.PI));
            return;
          }
        }
        setTargetDirectionDeg(null);
      } catch {
        setTargetDirectionDeg(null);
      }
    };

    const tAngle = setTimeout(updateAngle, 250);
    const t = setTimeout(() => {
      try {
        const el = document.querySelector(sel);
        setTargetMissing(!el);
        updateAngle();
      } catch {
        setTargetMissing(true);
      }
    }, 1800);
    window.addEventListener('resize', updateAngle);
    return () => {
      clearTimeout(tAngle);
      clearTimeout(t);
      window.removeEventListener('resize', updateAngle);
    };
  }, [isPracticeActive, activeStep?.id, activeStep?.targetSelector]);

  if (!isTrainingAvailable) return null;

  // Contextual Button Guide Panel (Tap-to-Help Mode without cluttering page buttons)
  if (isContextualGuideMode && !isPracticeActive) {
    const activeEntry = selectedButtonGuide;
    const disabledReason = activeEntry ? resolveDisabledReason(activeEntry) : null;

    return (
      <div
        data-bhumi-ui="true"
        className="fixed z-[56] left-2 right-2 bottom-[66px] md:left-auto md:right-5 md:bottom-5 md:w-[400px] bg-white rounded-2xl border-2 border-[#0F766E] shadow-2xl overflow-hidden animate-fadeIn"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="bg-[#0F766E] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 shrink-0" />
            <span className="font-bold text-xs truncate">Mode Panduan Tombol — BHUMI</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsContextualGuideMode(false);
              setSelectedButtonGuide(null);
            }}
            aria-label="Tutup Mode Panduan Tombol"
            className="w-7 h-7 rounded-md hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 max-h-[55vh] overflow-y-auto space-y-3 text-xs">
          {!activeEntry ? (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <BhumiAvatar
                  animationState={isContextualGuideMode ? 'GUIDING' : bhumiAnimationState}
                  pose="guiding"
                  size="sm"
                  motionPreference={motionPreference}
                />
                <div>
                  <p className="font-semibold text-slate-900">Sentuh atau klik tombol mana pun di halaman ini untuk membaca penjelasannya (termasuk tombol nonaktif), atau pilih langsung dari daftar kontrol halaman ini:</p>
                </div>
              </div>
              {activeTabButtonGuides.length > 0 && (
                <div className="space-y-1">
                  {activeTabButtonGuides.map(entry => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedButtonGuide(entry)}
                      className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-[#0369A1] hover:bg-sky-50/50 font-semibold text-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{entry.name}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedButtonGuide(null)}
                  className="text-[11px] font-semibold text-[#0369A1] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Semua Tombol Halaman Ini</span>
                </button>
              </div>
              <div className="flex items-start gap-2.5">
                <BhumiAvatar
                  animationState={disabledReason ? 'THINKING' : 'EXPLAINING'}
                  pose={disabledReason ? 'thinking' : 'guiding'}
                  size="xs"
                  motionPreference={motionPreference}
                />
                <div>
                  <div className="font-bold text-sm text-[#122342]">{activeEntry.name}</div>
                  <p className="text-slate-600 mt-0.5">{activeEntry.whatItDoes}</p>
                </div>
              </div>

              {disabledReason && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-medium">
                  <strong>Status Saat Ini (Diblokir / Nonaktif):</strong> {disabledReason}
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                <div><strong>Kapan dipakai:</strong> {activeEntry.whenToUse}</div>
                <div><strong>Data diisi:</strong> {activeEntry.requiredData}</div>
                <div><strong>Prasyarat:</strong> {activeEntry.prerequisites}</div>
                <div><strong>Tujuan proses:</strong> {activeEntry.destination}</div>
                <div><strong>Perubahan sistem:</strong> {activeEntry.stateChanges}</div>
                <div><strong>Dapat dibatalkan?:</strong> {activeEntry.isReversible}</div>
                <div className="text-rose-700"><strong>Konsekuensi/Risiko:</strong> {activeEntry.riskOrConsequence}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!isPracticeActive || !activeModule || !activeStep) {
    // Error diagnosis toast/card if triggered outside active guided step
    if (activeErrorDiagnosis) {
      return (
        <div
          data-bhumi-ui="true"
          className="fixed z-[56] left-2 right-2 bottom-[66px] md:left-auto md:right-5 md:bottom-5 md:w-[390px] bg-white rounded-2xl border-2 border-amber-400 shadow-2xl p-3.5 animate-fadeIn"
        >
          <div className="flex items-start gap-2.5">
            <BhumiAvatar animationState="THINKING" pose="thinking" size="sm" motionPreference={motionPreference} />
            <div className="flex-1 min-w-0 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-900">{activeErrorDiagnosis.title}</span>
                <button type="button" onClick={clearErrorDiagnosis} aria-label="Tutup saran kesalahan" className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-slate-800 font-medium">{activeErrorDiagnosis.bhumiMessage}</p>
              <p className="text-[11px] text-slate-600">{activeErrorDiagnosis.fixAction}</p>
            </div>
          </div>
        </div>
      );
    }

    // Transient CELEBRATION / GOODBYE animated badge upon module completion or tutorial exit
    if ((bhumiAnimationState === 'CELEBRATION' || bhumiAnimationState === 'GOODBYE') && motionPreference !== 'hidden') {
      const isCeleb = bhumiAnimationState === 'CELEBRATION';
      return (
        <div
          data-bhumi-ui="true"
          className={`fixed z-[56] left-2 right-2 bottom-[66px] md:left-auto md:right-5 md:bottom-5 md:w-[360px] bg-white rounded-2xl border-2 shadow-2xl p-3 animate-fadeIn ${
            isCeleb ? 'border-emerald-500' : 'border-sky-400'
          }`}
        >
          <div className="flex items-center gap-3">
            <BhumiAvatar
              animationState={bhumiAnimationState}
              size="sm"
              motionPreference={motionPreference}
            />
            <div className="text-xs min-w-0">
              <div className={`font-bold ${isCeleb ? 'text-emerald-800' : 'text-[#122342]'}`}>
                {isCeleb ? 'Luar Biasa! Modul Selesai' : 'Sampai Jumpa di Sesi Berikutnya!'}
              </div>
              <p className="text-slate-600 text-[11px] mt-0.5 leading-snug">
                {isCeleb
                  ? 'Progress pelatihan Anda telah tersimpan secara aman di Mode Demo.'
                  : 'Anda dapat membuka kembali BHUMI kapan saja lewat Learning Center.'}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return null;
  }

  const totalSteps = activeModule.steps.length;
  const isLastStep = activeStepIndex >= totalSteps - 1;
  const effectivePose = ANIMATION_STATE_TO_POSE[bhumiAnimationState];

  // Minimized bar so mobile/desktop tables and keyboards remain 100% clear
  if (isGuideMinimized) {
    return (
      <div
        data-bhumi-ui="true"
        className="fixed z-[56] left-2 right-2 bottom-[64px] md:left-auto md:right-5 md:bottom-5 md:w-auto bg-[#122342] text-white rounded-xl border border-sky-700 shadow-xl px-3 py-2 flex items-center justify-between gap-3"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BhumiAvatar
            animationState="MINIMIZED"
            pose={effectivePose}
            size="xs"
            motionPreference={motionPreference}
          />
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-sky-300 uppercase">
              {activeModule.code} • Langkah {activeStep.stepNumber}/{totalSteps}
            </div>
            <div className="text-xs font-semibold truncate">{activeStep.title}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsGuideMinimized(false)}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Buka Panduan</span>
          </button>
          <button
            type="button"
            onClick={stopPractice}
            aria-label="Keluar dari tutorial"
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside
      data-bhumi-ui="true"
      aria-label="Panel Panduan Interaktif BHUMI"
      className="fixed z-[56] left-2 right-2 bottom-[64px] md:left-auto md:right-5 md:bottom-5 md:w-[420px] bg-white rounded-2xl border-2 border-[#0369A1] shadow-2xl overflow-hidden flex flex-col max-h-[54vh] md:max-h-[78vh] animate-fadeIn"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* Header */}
      <div className="bg-[#122342] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[10px] font-bold text-sky-300 tracking-wide uppercase truncate">
            {activeModule.code} — {activeModule.title}
          </div>
          <div className="text-xs font-bold truncate">
            Langkah {activeStep.stepNumber} / {totalSteps}: {activeStep.title}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsGuideMinimized(true)}
            title="Perkecil panduan BHUMI"
            aria-label="Perkecil panduan BHUMI"
            className="w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5 md:hidden" />
            <ChevronDown className="w-4 h-4 hidden md:block" />
          </button>
          <button
            type="button"
            onClick={stopPractice}
            title="Keluar Tutorial"
            aria-label="Keluar dari tutorial"
            className="w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Instructional Body */}
      <div className="p-3.5 space-y-2.5 overflow-y-auto text-xs flex-1">
        {/* BHUMI Avatar & Narration */}
        <div className="flex items-start gap-2.5">
          {motionPreference !== 'hidden' && (
            <div ref={avatarHolderRef} className="shrink-0">
              <BhumiAvatar
                animationState={bhumiAnimationState}
                pose={effectivePose}
                size="sm"
                motionPreference={motionPreference}
                targetDirectionDeg={targetDirectionDeg}
              />
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-[#0369A1] border border-sky-200 text-[10px] font-bold">
                <span>
                  BHUMI ({ANIMATION_STATE_LABELS[bhumiAnimationState]})
                </span>
              </div>
              {motionPreference === 'hidden' && (
                <button
                  type="button"
                  onClick={() => setMotionPreference('active')}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                >
                  Tampilkan BHUMI
                </button>
              )}
            </div>
            <p className="text-slate-700 leading-relaxed">{activeStep.bhumiNarration}</p>

            {/* Voice Narration & Motion Quick Controls */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10.5px]">
              {voiceAvailability.supported ? (
                <>
                  <button
                    type="button"
                    onClick={toggleVoiceEnabled}
                    className={`min-h-[28px] px-2 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      voiceEnabled
                        ? 'bg-[#0F766E] border-teal-600 text-white'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {voiceEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                    <span>{voiceEnabled ? 'Bisukan' : 'Aktifkan Suara'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={replayStepNarration}
                    className="min-h-[28px] px-2 py-0.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    title="Ulangi Penjelasan Suara"
                  >
                    <RotateCw className={`w-3 h-3 ${isVoiceSpeaking ? 'animate-spin text-[#0369A1]' : ''}`} />
                    <span>Ulangi</span>
                  </button>
                </>
              ) : (
                <span className="text-slate-400">Suara browser tidak tersedia (narasi teks aktif)</span>
              )}

              <button
                type="button"
                onClick={() =>
                  setMotionPreference(
                    motionPreference === 'active'
                      ? 'reduced'
                      : motionPreference === 'reduced'
                      ? 'hidden'
                      : 'active'
                  )
                }
                title="Ubah Pengaturan Animasi BHUMI (Aktif / Kurangi / Sembunyikan)"
                className="min-h-[28px] px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold inline-flex items-center gap-1 cursor-pointer ml-auto"
              >
                {motionPreference === 'hidden' ? (
                  <EyeOff className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3 text-[#0369A1]" />
                )}
                <span>
                  {motionPreference === 'active'
                    ? 'Animasi Aktif'
                    : motionPreference === 'reduced'
                    ? 'Kurangi Animasi'
                    : 'BHUMI Disembunyikan'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Practice Instruction Card */}
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div className="font-bold text-[#122342] text-[11px] uppercase tracking-wider flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-[#0369A1]" />
            <span>Tugas Praktik Anda:</span>
          </div>
          <p className="text-slate-800 font-medium leading-snug">{activeStep.instruction}</p>
          {activeStep.exampleData && activeStep.exampleData.length > 0 && (
            <ul className="pt-1 border-t border-slate-200 space-y-0.5 text-[11px] font-mono text-slate-700">
              {activeStep.exampleData.map((ex, i) => (
                <li key={i}>• {ex}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Live Validation State Badge */}
        {stepValidation.passed ? (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Berhasil Divalidasi!</span>
            </div>
            <p className="text-[11px] leading-relaxed">{activeStep.resultExplanation}</p>
          </div>
        ) : (
          <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Syarat Lanjut:</strong> {activeStep.successConditionText}
            </span>
          </div>
        )}

        {/* Thinking Pose Error Feedback */}
        {(stepFeedbackError || activeErrorDiagnosis) && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] space-y-1">
            <div className="font-bold">BHUMI Menemukan Hal yang Perlu Diperbaiki:</div>
            <p>{activeErrorDiagnosis ? `${activeErrorDiagnosis.bhumiMessage} (${activeErrorDiagnosis.fixAction})` : stepFeedbackError}</p>
          </div>
        )}

        {/* Fallback if selector target isn't found in DOM */}
        {targetMissing && !stepValidation.passed && (
          <div className="p-2 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
            Elemen sorotan belum tampak di layar (mungkin berada di tab lain atau masih dimuat). Gunakan navigasi menu menuju halaman <strong>{activeStep.targetTab}</strong> atau klik Keluar bila ingin kembali ke Learning Center.
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          disabled={activeStepIndex <= 0}
          onClick={goToPrevStep}
          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Kembali</span>
        </button>

        <button
          type="button"
          onClick={() => goToNextStep()}
          className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
            !activeStep.requiresAction || stepValidation.passed
              ? 'bg-[#0369A1] hover:bg-[#075985] text-white'
              : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
          }`}
        >
          <span>{isLastStep ? 'Selesaikan Modul' : 'Selanjutnya'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
