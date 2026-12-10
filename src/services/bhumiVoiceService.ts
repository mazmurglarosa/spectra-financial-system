import { resolveBhumiAudioClipUrl } from '../data/bhumiAudioManifest';

export interface VoiceAvailabilityInfo {
  supported: boolean;
  indonesianVoiceFound: boolean;
  voiceName: string | null;
  prerecordedSupported: boolean;
}

export interface BhumiSpeakCallbacks {
  clipId?: string | null;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

let activeAudioEl: HTMLAudioElement | null = null;
let speechSessionToken = 0;
let isCurrentlyPlaying = false;
const prefetchedUrls = new Set<string>();

function hasSpeechSynthesis(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function selectPreferredIndonesianVoice(): SpeechSynthesisVoice | null {
  if (!hasSpeechSynthesis()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const idVoices = voices.filter(v => v.lang.toLowerCase().startsWith('id'));
  if (idVoices.length === 0) return null;

  const priority = [
    (v: SpeechSynthesisVoice) => /google/i.test(v.name) && /bahasa indonesia|id/i.test(v.name + v.lang),
    (v: SpeechSynthesisVoice) => /natural|online/i.test(v.name) && /gadis|ardi/i.test(v.name),
    (v: SpeechSynthesisVoice) => /female|gadis|damayanti|laksmi|sari|ayu/i.test(v.name),
    (v: SpeechSynthesisVoice) => v.lang.toLowerCase() === 'id-id',
    () => true
  ];

  for (const matcher of priority) {
    const match = idVoices.find(matcher);
    if (match) return match;
  }
  return idVoices[0];
}

export function getVoiceAvailability(): VoiceAvailabilityInfo {
  const hasAudio = typeof window !== 'undefined' && typeof window.Audio !== 'undefined';
  const ttsSupported = hasSpeechSynthesis();
  const preferred = selectPreferredIndonesianVoice();

  return {
    supported: hasAudio || ttsSupported,
    indonesianVoiceFound: hasAudio || Boolean(preferred),
    voiceName: hasAudio ? 'BHUMI Natural Voice (Indonesian Neural Pack)' : preferred?.name || null,
    prerecordedSupported: hasAudio
  };
}

export function isBhumiVoicePlaying(): boolean {
  return isCurrentlyPlaying;
}

export function prefetchBhumiAudioClip(clipId?: string | null): void {
  if (typeof window === 'undefined' || !clipId) return;
  const url = resolveBhumiAudioClipUrl(clipId);
  if (!url || prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);
  try {
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'audio';
    link.href = url;
    document.head?.appendChild(link);
  } catch {
    // Best-effort prefetch
  }
}

function cleanupAudioElement(audio: HTMLAudioElement | null): void {
  if (!audio) return;
  audio.onplay = null;
  audio.onended = null;
  audio.onerror = null;
  audio.onpause = null;
  try {
    audio.volume = 0;
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
  } catch {
    // Ignore pause errors during teardown
  }
}

export function stopBhumiVoice(): void {
  speechSessionToken += 1;
  isCurrentlyPlaying = false;
  if (activeAudioEl) {
    cleanupAudioElement(activeAudioEl);
    activeAudioEl = null;
  }
  if (hasSpeechSynthesis()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }
  }
}

function normalizeTextForFallbackTts(rawText: string): string {
  return rawText
    .replace(/[“”"]/g, '')
    .replace(/—/g, ', ')
    .replace(/->/g, ' menuju ')
    .replace(/SPECTRA/g, 'Spektra')
    .replace(/BHUMI/g, 'Bumi')
    .replace(/\bRp\s?/g, 'rupiah ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoNaturalChunks(text: string): string[] {
  const cleaned = normalizeTextForFallbackTts(text);
  if (!cleaned) return [];
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (rawSentences.length === 0) return [cleaned];

  // Merge ultra-short fragments so speech flows naturally without robotic chops
  const chunks: string[] = [];
  for (const s of rawSentences) {
    if (chunks.length > 0 && chunks[chunks.length - 1].length + s.length < 150) {
      chunks[chunks.length - 1] += ' ' + s;
    } else {
      chunks.push(s);
    }
  }
  return chunks;
}

function speakWithBrowserFallback(rawText: string, token: number, callbacks?: BhumiSpeakCallbacks): boolean {
  if (!hasSpeechSynthesis()) {
    isCurrentlyPlaying = false;
    callbacks?.onError?.();
    return false;
  }

  const chunks = splitIntoNaturalChunks(rawText);
  if (chunks.length === 0) {
    isCurrentlyPlaying = false;
    callbacks?.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const preferredVoice = selectPreferredIndonesianVoice();
    let startedNotified = false;

    const speakNext = (idx: number) => {
      if (token !== speechSessionToken) return;
      if (idx >= chunks.length) {
        isCurrentlyPlaying = false;
        callbacks?.onEnd?.();
        return;
      }

      const utterance = new window.SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = 'id-ID';
      utterance.rate = 0.99;
      utterance.pitch = 1.08;
      utterance.volume = 0.96;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => {
        if (token !== speechSessionToken) return;
        isCurrentlyPlaying = true;
        if (!startedNotified) {
          startedNotified = true;
          callbacks?.onStart?.();
        }
      };

      utterance.onend = () => {
        if (token !== speechSessionToken) return;
        speakNext(idx + 1);
      };

      utterance.onerror = () => {
        if (token !== speechSessionToken) return;
        isCurrentlyPlaying = false;
        callbacks?.onError?.();
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNext(0);
    return true;
  } catch {
    isCurrentlyPlaying = false;
    callbacks?.onError?.();
    return false;
  }
}

export function speakBhumiNarration(
  text: string,
  callbacks?: BhumiSpeakCallbacks
): boolean {
  const cleanText = String(text || '').trim();
  if (!cleanText) return false;

  stopBhumiVoice();
  const token = ++speechSessionToken;
  const clipUrl = resolveBhumiAudioClipUrl(callbacks?.clipId);

  if (clipUrl && typeof window !== 'undefined' && typeof window.Audio !== 'undefined') {
    try {
      const audio = new window.Audio(clipUrl);
      audio.preload = 'auto';
      audio.volume = 0.96;
      activeAudioEl = audio;

      let fallbackTriggered = false;
      const triggerFallback = () => {
        if (fallbackTriggered || token !== speechSessionToken) return;
        fallbackTriggered = true;
        cleanupAudioElement(audio);
        if (activeAudioEl === audio) activeAudioEl = null;
        speakWithBrowserFallback(cleanText, token, callbacks);
      };

      audio.onplay = () => {
        if (token !== speechSessionToken) {
          cleanupAudioElement(audio);
          return;
        }
        isCurrentlyPlaying = true;
        callbacks?.onStart?.();
      };

      audio.onended = () => {
        if (token !== speechSessionToken) return;
        isCurrentlyPlaying = false;
        if (activeAudioEl === audio) activeAudioEl = null;
        callbacks?.onEnd?.();
      };

      audio.onerror = triggerFallback;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(triggerFallback);
      }
      return true;
    } catch {
      return speakWithBrowserFallback(cleanText, token, callbacks);
    }
  }

  return speakWithBrowserFallback(cleanText, token, callbacks);
}
