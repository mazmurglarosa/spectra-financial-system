import React, { useEffect } from 'react';
import { BookOpen, Play, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react';
import { useTraining } from '../../context/TrainingContext';
import { BhumiAnimatedMascot } from './BhumiAnimatedMascot';

export const BhumiWelcomeModal: React.FC = () => {
  const {
    isTrainingAvailable,
    isWelcomeOpen,
    chooseWelcomeOption,
    motionPreference,
    voiceEnabled,
    voiceAvailability,
    toggleVoiceEnabled,
    replayStepNarration
  } = useTraining();

  useEffect(() => {
    if (!isWelcomeOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        chooseWelcomeOption('skip');
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isWelcomeOpen, chooseWelcomeOption]);

  if (!isTrainingAvailable || !isWelcomeOpen) return null;

  return (
    <div
      data-bhumi-ui="true"
      className="fixed inset-0 z-[70] modal-backdrop flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Selamat datang di SPECTRA Learning Center bersama BHUMI"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden animate-fadeIn">
        {/* Top Navy Header */}
        <div className="bg-[#122342] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold tracking-wider uppercase shrink-0">
              Mode Demo
            </span>
            <h2 className="font-bold text-sm truncate">SPECTRA Learning Center — BHUMI</h2>
          </div>
          <button
            type="button"
            onClick={() => chooseWelcomeOption('skip')}
            aria-label="Tutup sambutan BHUMI"
            className="w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <BhumiAnimatedMascot
              animationState="WELCOME"
              pose="welcoming"
              size="lg"
              variant="free"
              motionPreference={motionPreference}
            />
            <div className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
              <p className="font-semibold text-slate-900">
                “Halo! Perkenalkan, saya <span className="text-[#0369A1] font-bold">BHUMI</span>, teman belajar Anda di SPECTRA.”
              </p>
              <p>
                Saya akan membantu Anda memahami cara mencatat transaksi, mengelola pengadaan, menghitung pajak, mengelola persediaan, serta membaca laporan keuangan.
              </p>
              <p>
                Anda tidak perlu khawatir melakukan kesalahan karena seluruh latihan dilakukan melalui Mode Demo dan tidak memengaruhi data perusahaan. Mari kita mulai.
              </p>
              {voiceAvailability.supported && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!voiceEnabled) {
                        toggleVoiceEnabled();
                        setTimeout(replayStepNarration, 120);
                      } else {
                        toggleVoiceEnabled();
                      }
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#0369A1]" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{voiceEnabled ? 'Bisukan Suara' : 'Aktifkan Suara BHUMI'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-teal-50/80 border border-teal-200 text-[11px] text-[#0F766E]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Isolasi 100% Aktif:</strong> Anda dapat melewati sambutan ini atau mengulang tutorial kapan saja dari menu <strong>Learning Center (BHUMI)</strong>.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              onClick={() => chooseWelcomeOption('basics')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>1. Mulai dari Dasar (Modul 01)</span>
            </button>
            <button
              type="button"
              onClick={() => chooseWelcomeOption('catalog')}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#122342] hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>2. Pilih Materi Pelatihan (21 Modul)</span>
            </button>
            <button
              type="button"
              onClick={() => chooseWelcomeOption('skip')}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center cursor-pointer transition-colors"
            >
              <span>3. Lewati untuk Sekarang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
