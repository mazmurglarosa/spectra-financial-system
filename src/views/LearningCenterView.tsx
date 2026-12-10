import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Video
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { useTraining } from '../context/TrainingContext';
import { TRAINING_MODULES } from '../data/trainingModules';
import { OFFICIAL_INTRO_VIDEO, VIDEO_EPISODES } from '../data/videoEpisodes';
import { BUTTON_GUIDE_CATALOG, GLOSSARY_TERMS } from '../data/buttonGuideCatalog';
import { exportUserGuideAsHtml } from '../services/trainingService';
import { BhumiAvatar } from '../components/training/BhumiAvatar';
import { TrainingLevelId } from '../types/training';

type LearningSubTab = 'curriculum' | 'videos' | 'guide' | 'buttons-glossary';

const GUIDE_SCREENSHOTS: Record<string, { src: string; caption: string }> = {
  dashboard: { src: './assets/guide-dashboard.png', caption: 'Tampilan aktual Dashboard Keuangan SPECTRA Mode Demo' },
  'auto-record': { src: './assets/guide-autorecord-stage2.png', caption: 'Tampilan aktual Tahap 2 Koreksi & Spreadsheet Auto Record' },
  journals: { src: './assets/guide-journals.png', caption: 'Tampilan aktual Jurnal Umum & AJP' },
  'auto-journal': { src: './assets/guide-autojournal.png', caption: 'Tampilan aktual Jurnal Otomatis & Review D/K' },
  coa: { src: './assets/guide-coa.png', caption: 'Tampilan aktual Daftar Akun (COA)' },
  'simple-reports': { src: './assets/guide-reports.png', caption: 'Tampilan aktual Laporan Sederhana' },
  'procurement-overview': { src: './assets/guide-proc-overview.png', caption: 'Tampilan aktual Overview Procurement & Inventory' },
  'procurement-inventory': { src: './assets/guide-proc-inventory.png', caption: 'Tampilan aktual Pengadaan Barang (Single Project ID & SOP A.1–B.7)' },
  'procurement-tracking': { src: './assets/guide-proc-tracking.png', caption: 'Tampilan aktual Tracking & Gudang (Dispatch -> In Transit -> Receive)' },
  'procurement-billing': { src: './assets/guide-proc-billing.png', caption: 'Tampilan aktual Penagihan (FORM 004) & Serah Terima (FORM 005)' },
  'tax-intelligence': { src: './assets/guide-tax.png', caption: 'Tampilan aktual Automated Tax Intelligence & Regulator Check' },
  'landed-cost': { src: './assets/guide-landed-cost.png', caption: 'Tampilan aktual Kalkulator Harga & Pajak (Smart Landed Cost)' }
};

export const LearningCenterView: React.FC<{ setActiveTab: (tab: any) => void }> = ({ setActiveTab }) => {
  const { isDemoMode, resetDemoData } = useAccounting();
  const {
    progress,
    startModule,
    resumeLastModule,
    markModuleRead,
    reopenWelcomeTutorial,
    resetTrainingProgress,
    getStatusOfModule,
    completedModulesCount,
    totalModulesCount,
    isContextualGuideMode,
    setIsContextualGuideMode,
    openVideoPlayer,
    bhumiAnimationState,
    motionPreference,
    setMotionPreference,
    voiceEnabled,
    voiceAvailability,
    toggleVoiceEnabled
  } = useTraining();

  const [subTab, setSubTab] = useState<LearningSubTab>('curriculum');
  const [levelFilter, setLevelFilter] = useState<TrainingLevelId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TRAINING_MODULES.filter(m => {
      if (levelFilter !== 'all' && m.level !== levelFilter) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.userGuideSections.steps.some(s => s.toLowerCase().includes(q)) ||
        m.userGuideSections.overview.toLowerCase().includes(q)
      );
    });
  }, [levelFilter, searchQuery]);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      g =>
        g.term.toLowerCase().includes(q) ||
        g.shortDef.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const filteredButtonGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BUTTON_GUIDE_CATALOG;
    return BUTTON_GUIDE_CATALOG.filter(
      b =>
        b.name.toLowerCase().includes(q) ||
        b.whatItDoes.toLowerCase().includes(q) ||
        String(b.tab).toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (!isDemoMode) {
    return (
      <div className="p-4 sm:p-8 max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-start gap-4">
            <BhumiAvatar pose="thinking" size="md" />
            <div className="space-y-2">
              <h1 className="text-lg font-bold text-[#122342]">SPECTRA Learning Center — Khusus Mode Demo Terisolasi</h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                Demi melindungi pembukuan resmi PT Nirwana Bhumi Energi dan meminimalkan distraksi pada sistem Production, seluruh simulasi interaktif &amp; latihan BHUMI hanya dijalankan di Mode Demo terisolasi.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="px-4 py-2 rounded-lg bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
              >
                Kembali ke Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round((completedModulesCount / Math.max(1, totalModulesCount)) * 100);

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-[#122342] text-white rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 min-w-0">
            <BhumiAvatar
              animationState={bhumiAnimationState}
              pose="welcoming"
              size="lg"
              variant="free"
              motionPreference={motionPreference}
            />
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white uppercase tracking-wider">
                  Mode Demo Terisolasi
                </span>
                <span className="text-sky-300">Explain • Demonstrate • Practice • Validate</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                SPECTRA Learning Center — Belajar bersama BHUMI
              </h1>
              <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                Pelatihan terstruktur 21 modul (Level 1 s.d. Level 5) untuk menguasai Auto Record, Akuntansi SAK, Procurement SOP A.1–B.7, Multi-Gudang, Kalkulator Harga &amp; Pajak, dan Simulasi Terpadu.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openVideoPlayer(OFFICIAL_INTRO_VIDEO.id)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Tonton Video Pengenalan</span>
            </button>
            <button
              type="button"
              onClick={resumeLastModule}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{progress.lastModuleId ? 'Lanjutkan Materi Terakhir' : 'Mulai dari Dasar'}</span>
            </button>
            <button
              type="button"
              onClick={reopenWelcomeTutorial}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mulai Ulang Tutorial</span>
            </button>
          </div>
        </div>

        {/* Progress Bar & Controls */}
        <div className="mt-4 pt-4 border-t border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex-1 max-w-xl space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Progress Pelatihan Praktik</span>
              <span className="font-mono font-bold text-sky-300">
                {completedModulesCount} / {totalModulesCount} Modul ({pct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-[#0F766E] transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsContextualGuideMode(!isContextualGuideMode)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer border ${
                isContextualGuideMode
                  ? 'bg-[#0F766E] border-teal-400 text-white'
                  : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{isContextualGuideMode ? 'Mode Panduan: AKTIF' : 'Aktifkan Mode Panduan Tombol'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetTrainingProgress();
                setStatusNotice('Progress pelatihan BHUMI berhasil direset ke 0%. Transaksi & data demo Anda tetap aman.');
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold cursor-pointer"
            >
              Reset Progress Pelatihan
            </button>

            <button
              type="button"
              onClick={async () => {
                if (confirm('Reset seluruh transaksi & workspace latihan Mode Demo menjadi 0?')) {
                  await resetDemoData();
                  setStatusNotice('Data simulasi Demo berhasil dibersihkan menjadi 0 melalui mekanisme Reset Demo resmi.');
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Data Demo</span>
            </button>
          </div>
        </div>

        {/* Motion & Voice Preference Controls */}
        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-300 font-semibold mr-1">Gerakan BHUMI:</span>
            {[
              { id: 'active', label: 'Animasi Aktif' },
              { id: 'reduced', label: 'Kurangi Animasi' },
              { id: 'hidden', label: 'Sembunyikan BHUMI' }
            ].map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMotionPreference(opt.id as any)}
                className={`min-h-[30px] px-2.5 py-1 rounded-md font-semibold cursor-pointer border transition-colors ${
                  motionPreference === opt.id
                    ? 'bg-sky-500 border-sky-300 text-white'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {voiceAvailability.supported ? (
              <button
                type="button"
                onClick={toggleVoiceEnabled}
                className={`min-h-[30px] px-2.5 py-1 rounded-md font-semibold cursor-pointer border transition-colors ${
                  voiceEnabled
                    ? 'bg-[#0F766E] border-teal-400 text-white'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                }`}
              >
                {voiceEnabled ? 'Suara BHUMI: Aktif (Bisukan)' : 'Aktifkan Suara BHUMI'}
              </button>
            ) : (
              <span className="text-slate-400">Narasi teks &amp; subtitle aktif</span>
            )}
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center justify-between gap-2">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="text-emerald-700 font-bold cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      {/* Navigation Tabs + Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'curriculum', label: 'Kurikulum & Praktik (21 Modul)', icon: GraduationCap },
            { id: 'videos', label: 'Video Pengenalan & Tutorial (6)', icon: Video },
            { id: 'guide', label: 'Panduan Pengguna & Screenshot', icon: FileText },
            { id: 'buttons-glossary', label: 'Panduan Tombol & Glosarium', icon: HelpCircle }
          ].map(t => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as LearningSubTab)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? 'bg-[#0369A1] text-white' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari modul, menu, tombol, istilah..."
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 bg-white focus:border-[#0369A1] focus:outline-hidden"
          />
        </div>
      </div>

      {/* TAB 1: CURRICULUM */}
      {subTab === 'curriculum' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: 'all', label: 'Semua Level (21)' },
              { id: 1, label: 'Level 1: Fundamentals' },
              { id: 2, label: 'Level 2: Accounting' },
              { id: 3, label: 'Level 3: Procurement' },
              { id: 4, label: 'Level 4: Tax & Calculator' },
              { id: 5, label: 'Level 5: Simulasi E2E' }
            ].map(lv => (
              <button
                key={String(lv.id)}
                type="button"
                onClick={() => setLevelFilter(lv.id as any)}
                className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold cursor-pointer border ${
                  levelFilter === lv.id
                    ? 'bg-[#122342] text-white border-[#122342]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredModules.map(mod => {
              const st = getStatusOfModule(mod.id);
              const doneSteps = progress.completedSteps[mod.id]?.length || 0;
              const isRead = Boolean(progress.moduleRead[mod.id]);

              const statusBadge =
                st === 'completed'
                  ? { label: 'Selesai', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                  : st === 'practicing' || st === 'reading'
                  ? { label: 'Sedang Dipelajari', cls: 'bg-sky-50 text-[#0369A1] border-sky-200' }
                  : { label: 'Belum Dimulai', cls: 'bg-slate-100 text-slate-600 border-slate-200' };

              return (
                <div
                  key={mod.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#0369A1]">
                        {mod.code} • Level {mod.level}
                      </span>
                      <span className={`px-2 py-0.5 rounded border font-semibold ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[#122342] leading-snug">{mod.title}</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{mod.summary}</p>
                    <div className="flex flex-wrap gap-2 text-[10.5px] text-slate-500 pt-1">
                      <span>Langkah: {doneSteps}/{mod.steps.length}</span>
                      <span>•</span>
                      <span>{isRead ? 'Materi Sudah Dibaca' : 'Belum Dibaca'}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startModule(mod.id, 0)}
                      className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{st === 'completed' ? 'Ulangi Materi' : 'Mulai Praktik'}</span>
                    </button>
                    {mod.relatedVideoId && (
                      <button
                        type="button"
                        onClick={() => openVideoPlayer(mod.relatedVideoId!)}
                        title="Tonton Video Terkait"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Video</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: VIDEO TRAINING */}
      {subTab === 'videos' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-3 text-xs text-slate-700">
            <BhumiAvatar pose="guiding" size="xs" />
            <div>
              <strong>Video Watch &amp; Practice (Mode Demo + Subtitle Bahasa Indonesia):</strong> Video pengenalan resmi dilengkapi suara narasi BHUMI &amp; musik latar corporate, sedangkan Episode 01–05 menampilkan rekaman Mode Demo interaktif bersubtitle bahasa Indonesia. Klik <strong>Buka Halaman Praktik</strong> pada pemutar video untuk membuka halaman SPECTRA sambil mempertahankan video sebagai Floating Player.
            </div>
          </div>

          {/* Featured Official Intro Video Card */}
          <div className="bg-linear-to-r from-[#122342] to-[#0369A1] text-white rounded-2xl border border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <BhumiAvatar pose="welcoming" size="md" variant="free" />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white uppercase">{OFFICIAL_INTRO_VIDEO.code}</span>
                  <span className="text-sky-200">2 Menit 32 Detik • Audio Narasi BHUMI + Subtitle ID</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold">{OFFICIAL_INTRO_VIDEO.title}</h3>
                <p className="text-xs text-slate-200 leading-relaxed max-w-2xl">
                  {OFFICIAL_INTRO_VIDEO.description}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openVideoPlayer(OFFICIAL_INTRO_VIDEO.id)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-[#122342] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Play className="w-4 h-4 text-[#0369A1]" />
                <span>Tonton Video Pengenalan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VIDEO_EPISODES.map(ep => {
              const resume = progress.videoResumeSec[ep.id] || 0;
              return (
                <div
                  key={ep.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <BhumiAvatar pose={ep.posterPose} size="md" />
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-[#0F766E]">
                        <span>{ep.code}</span>
                        <span>•</span>
                        <span>Level {ep.level}</span>
                        <span>•</span>
                        <span>{ep.durationSec} detik</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#122342]">{ep.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{ep.description}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openVideoPlayer(ep.id)}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{resume > 0 ? `Lanjutkan (0:${String(resume).padStart(2, '0')})` : 'Putar Video'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startModule(ep.practiceModuleId, 0)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Buka Halaman Praktik</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: READABLE USER GUIDE WITH ACTUAL SCREENSHOTS */}
      {subTab === 'guide' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#122342]">Panduan Pengguna Tertulis &amp; Tangkapan Layar Aktual (21 Modul)</h2>
              <p className="text-xs text-slate-500">
                Menampilkan langkah penggunaan sesuai UI aktual, contoh pengisian, hasil yang diharapkan, kesalahan umum, serta peringatan keamanan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportUserGuideAsHtml(TRAINING_MODULES)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#122342] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Panduan (.html)</span>
            </button>
          </div>

          <div className="space-y-4">
            {filteredModules.map(mod => {
              const shot = GUIDE_SCREENSHOTS[String(mod.targetTab)];
              return (
                <article
                  key={mod.id}
                  onMouseEnter={() => markModuleRead(mod.id)}
                  className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <span className="text-[11px] font-bold text-[#0369A1] uppercase">
                        {mod.code} — Level {mod.level}: {mod.levelTitle}
                      </span>
                      <h3 className="text-base font-bold text-[#122342]">{mod.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => startModule(mod.id, 0)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0369A1] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Praktikkan Modul</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                    <div className="lg:col-span-7 space-y-2.5">
                      <p className="text-slate-700 leading-relaxed">{mod.userGuideSections.overview}</p>
                      <div className="text-slate-700">
                        <strong>Kapan digunakan:</strong> {mod.userGuideSections.whenToUse}
                      </div>
                      <div>
                        <strong className="text-[#122342]">Langkah Penggunaan:</strong>
                        <ol className="list-decimal list-inside space-y-1 mt-1 text-slate-700">
                          {mod.userGuideSections.steps.map((st, idx) => (
                            <li key={idx}>{st}</li>
                          ))}
                        </ol>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div><strong>Contoh Pengisian:</strong> {mod.userGuideSections.exampleInput}</div>
                        <div className="text-[#0F766E]"><strong>Hasil Diharapkan:</strong> {mod.userGuideSections.expectedResult}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                        <strong className="text-amber-900">Kesalahan Umum yang Harus Dihindari:</strong>
                        <ul className="list-disc list-inside text-amber-900">
                          {mod.userGuideSections.commonMistakes.map((cm, idx) => (
                            <li key={idx}>{cm}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span><strong>Peringatan Keamanan:</strong> {mod.userGuideSections.securityWarning}</span>
                      </div>
                    </div>

                    {shot && (
                      <div className="lg:col-span-5 space-y-1.5">
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                          <img
                            src={shot.src}
                            alt={shot.caption}
                            loading="lazy"
                            className="w-full h-auto object-cover"
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 text-center">{shot.caption}</div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: CONTEXTUAL BUTTON GUIDE + GLOSSARY */}
      {subTab === 'buttons-glossary' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <BhumiAvatar
                animationState="GUIDING"
                pose="guiding"
                size="sm"
                motionPreference={motionPreference}
              />
              <div className="text-xs space-y-1">
                <h2 className="text-sm font-bold text-[#122342]">Panduan Kontekstual Tombol (Desktop &amp; Mobile Tap-to-Help)</h2>
                <p className="text-slate-600">
                  Aktifkan Mode Panduan Tombol agar setiap ketukan/klik pada tombol utama (termasuk tombol nonaktif) langsung menampilkan 9 penjelasan rinci tanpa mengubah fungsi asli.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsContextualGuideMode(!isContextualGuideMode);
                if (!isContextualGuideMode) {
                  setActiveTab('auto-record');
                }
              }}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                isContextualGuideMode
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#0369A1] hover:bg-[#075985] text-white'
              }`}
            >
              {isContextualGuideMode ? 'Nonaktifkan Mode Panduan' : 'Aktifkan & Uji di Auto Record'}
            </button>
          </div>

          {/* Searchable Button Guide Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredButtonGuides.map(b => (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#122342] text-sm">{b.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px]">{b.tab}</span>
                </div>
                <p className="text-slate-700">{b.whatItDoes}</p>
                <div className="text-[11px] text-slate-600 space-y-0.5 pt-1 border-t border-slate-100">
                  <div><strong>Kapan dipakai:</strong> {b.whenToUse}</div>
                  <div><strong>Prasyarat:</strong> {b.prerequisites}</div>
                  <div><strong>Perubahan sistem:</strong> {b.stateChanges}</div>
                  <div className="text-rose-700"><strong>Risiko / Pembatalan:</strong> {b.isReversible} — {b.riskOrConsequence}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Glossary */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#122342] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
              <span>Glosarium Istilah Akuntansi, Procurement &amp; Perpajakan</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {filteredGlossary.map(g => (
                <div key={g.term} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#122342]">{g.term}</span>
                    <span className="px-2 py-0.5 rounded bg-sky-100 text-[#0369A1] text-[10px] font-bold">{g.category}</span>
                  </div>
                  <p className="text-slate-700">{g.shortDef}</p>
                  <p className="text-[11px] text-[#0F766E] font-medium">Contoh: {g.practicalExample}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
