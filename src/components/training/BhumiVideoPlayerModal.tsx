import React, { useEffect, useRef, useState } from 'react';
import {
  Captions,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useTraining } from '../../context/TrainingContext';
import { OFFICIAL_INTRO_VIDEO, VIDEO_EPISODES } from '../../data/videoEpisodes';
import { BhumiAvatar } from './BhumiAvatar';

function formatTimestampSec(secRaw: number): string {
  const s = Math.max(0, Math.floor(secRaw));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const BhumiVideoPlayerModal: React.FC = () => {
  const {
    isTrainingAvailable,
    activeVideoId,
    isVideoMinimized,
    setIsVideoMinimized,
    closeVideoPlayer,
    progress,
    saveVideoPosition,
    startModule,
    motionPreference
  } = useTraining();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [activeCueText, setActiveCueText] = useState<string>('');
  const [vttCues, setVttCues] = useState<{ start: number; end: number; text: string }[]>([]);

  const episode = [OFFICIAL_INTRO_VIDEO, ...VIDEO_EPISODES].find(e => e.id === activeVideoId) || null;

  // Fetch & parse WebVTT cleanly so synchronized Indonesian subtitles always render visibly
  useEffect(() => {
    if (!episode) {
      setVttCues([]);
      setActiveCueText('');
      return;
    }
    let cancelled = false;
    fetch(episode.subtitleUrl)
      .then(r => (r.ok ? r.text() : ''))
      .then(txt => {
        if (cancelled || !txt) return;
        const lines = txt.replace(/\r/g, '').split('\n');
        const parsed: { start: number; end: number; text: string }[] = [];
        const toSec = (ts: string) => {
          const parts = ts.trim().split(':');
          if (parts.length === 3) {
            return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
          }
          if (parts.length === 2) {
            return Number(parts[0]) * 60 + Number(parts[1]);
          }
          return 0;
        };
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes('-->')) {
            const [s, e] = lines[i].split('-->');
            const textLines: string[] = [];
            let j = i + 1;
            while (j < lines.length && lines[j].trim() !== '') {
              textLines.push(lines[j].trim());
              j++;
            }
            parsed.push({ start: toSec(s), end: toSec(e), text: textLines.join(' ') });
          }
        }
        setVttCues(parsed);
      })
      .catch(() => setVttCues([]));
    return () => {
      cancelled = true;
    };
  }, [episode]);

  // Restore saved timestamp
  useEffect(() => {
    if (!episode || !videoRef.current) return;
    const saved = progress.videoResumeSec[episode.id] || 0;
    if (saved > 0 && saved < episode.durationSec - 1) {
      videoRef.current.currentTime = saved;
      setCurrentTime(saved);
    } else {
      setCurrentTime(0);
    }
  }, [episode?.id]);

  // Update active subtitle & playback speed
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = speed;
    v.muted = isMuted;
    if (v.textTracks && v.textTracks.length > 0) {
      v.textTracks[0].mode = 'hidden';
    }
  }, [isMuted, showSubtitles, speed, episode?.id]);

  useEffect(() => {
    if (!showSubtitles) {
      setActiveCueText('');
      return;
    }
    const cue = vttCues.find(c => currentTime >= c.start && currentTime <= c.end);
    setActiveCueText(cue ? cue.text : '');
  }, [currentTime, showSubtitles, vttCues]);

  if (!isTrainingAvailable || !episode) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
        });
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const jumpTo = (sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = sec;
    setCurrentTime(sec);
    saveVideoPosition(episode.id, sec);
  };

  const replayVideo = () => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    setCurrentTime(0);
    saveVideoPosition(episode.id, 0);
    v.play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  const requestFullscreen = () => {
    const v = videoRef.current;
    if (v && v.requestFullscreen) {
      v.requestFullscreen().catch(() => {});
    }
  };

  const handleOpenPractice = () => {
    setIsVideoMinimized(true);
    startModule(episode.practiceModuleId, 0);
  };

  if (isVideoMinimized) {
    return (
      <div
        data-bhumi-ui="true"
        className="fixed z-[57] left-2 right-2 top-[98px] md:left-auto md:right-5 md:top-20 md:w-80 bg-white rounded-xl border-2 border-[#122342] shadow-xl p-2.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <BhumiAvatar pose={episode.posterPose} size="xs" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-[#0369A1]">{episode.code}</div>
            <div className="text-xs font-semibold text-slate-900 truncate">{episode.title}</div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsVideoMinimized(false)}
            aria-label="Perbesar pemutar video"
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={closeVideoPlayer}
            aria-label="Tutup pemutar video"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-bhumi-ui="true"
      className="fixed z-[65] inset-0 modal-backdrop flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Video Training ${episode.title}`}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto flex flex-col animate-fadeIn">
        {/* Top bar */}
        <div className="bg-[#122342] text-white px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-[#0369A1] text-[10px] font-bold uppercase shrink-0">
              {episode.code}
            </span>
            <h3 className="font-bold text-xs sm:text-sm truncate">{episode.title}</h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsVideoMinimized(true)}
              title="Perkecil sebagai Floating Player"
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Minimize</span>
            </button>
            <button
              type="button"
              onClick={closeVideoPlayer}
              aria-label="Tutup pemutar video"
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Video Container */}
        <div className="p-3 sm:p-5 space-y-3">
          <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800 relative">
            <video
              ref={videoRef}
              src={episode.videoUrl}
              playsInline
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onLoadedMetadata={() => {
                if (videoRef.current) {
                  setDuration(videoRef.current.duration || episode.durationSec);
                  if (videoRef.current.textTracks && videoRef.current.textTracks.length > 0) {
                    videoRef.current.textTracks[0].mode = 'hidden';
                  }
                }
              }}
              onTimeUpdate={() => {
                if (videoRef.current) {
                  const t = videoRef.current.currentTime;
                  setCurrentTime(t);
                  if (Math.floor(t) % 3 === 0) {
                    saveVideoPosition(episode.id, t);
                  }
                }
              }}
              className="w-full max-h-[52vh] aspect-video object-contain bg-slate-900"
            >
              <track
                kind="subtitles"
                src={episode.subtitleUrl}
                srcLang="id"
                label="Bahasa Indonesia"
                default
              />
            </video>

            {/* Visible Indonesian Subtitle Bar */}
            {showSubtitles && activeCueText && (
              <div className="bg-slate-900/95 text-white px-4 py-2 text-center text-xs sm:text-sm font-medium border-t border-slate-800">
                {activeCueText}
              </div>
            )}
          </div>

          {/* Interactive Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
              </button>

              <button
                type="button"
                onClick={replayVideo}
                title="Putar Ulang dari Awal"
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ulang</span>
              </button>

              <span className="font-mono text-slate-600 tabular-nums">
                {formatTimestampSec(currentTime)} / {formatTimestampSec(duration || episode.durationSec)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsMuted(m => !m)}
                aria-label={isMuted ? 'Aktifkan audio video' : 'Bisukan audio video'}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  isMuted
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isMuted ? 'Bisukan' : 'Suara'}</span>
              </button>
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1">
                <Sliders className="w-3.5 h-3.5 text-slate-500" />
                <select
                  aria-label="Kecepatan pemutaran video"
                  value={speed}
                  onChange={e => setSpeed(Number(e.target.value))}
                  className="bg-transparent font-semibold text-xs text-slate-800 focus:outline-hidden"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1.0x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowSubtitles(s => !s)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  showSubtitles
                    ? 'bg-sky-50 border-sky-300 text-[#0369A1]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Captions className="w-3.5 h-3.5" />
                <span>Subtitle ID</span>
              </button>

              <button
                type="button"
                onClick={requestFullscreen}
                className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fullscreen</span>
              </button>

              <button
                type="button"
                onClick={handleOpenPractice}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-teal-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Buka Halaman Praktik</span>
              </button>
            </div>
          </div>

          {/* Chapters + BHUMI Tip */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
            <div className="md:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <div className="font-bold text-[#122342]">Daftar Bab (Chapters) — Klik untuk Lompat</div>
              <div className="space-y-1">
                {episode.chapters.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpTo(ch.timeSec)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-medium text-slate-800">{ch.label}</span>
                    <span className="font-mono text-[11px] text-[#0369A1] font-bold shrink-0">{formatTimestampSec(ch.timeSec)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-6 bg-sky-50/60 border border-sky-200 rounded-xl p-3 flex items-start gap-2.5">
              <BhumiAvatar
                animationState={isPlaying ? 'EXPLAINING' : 'IDLE'}
                pose={episode.posterPose}
                size="sm"
                motionPreference={motionPreference}
              />
              <div className="space-y-1">
                <div className="font-bold text-[#122342]">Catatan BHUMI — Watch &amp; Practice</div>
                <p className="text-slate-700 leading-relaxed">{episode.bhumiIntroTip}</p>
                <p className="text-[11px] text-[#0F766E] font-medium pt-1">{episode.bhumiOutroSummary}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
