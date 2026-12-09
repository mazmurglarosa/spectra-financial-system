/**
 * Optional zero-cost Indonesian voice narration via browser Web Speech API (speechSynthesis).
 * Never autoplays without explicit user activation and degrades gracefully if no voice is available.
 */

export interface VoiceAvailabilityInfo {
  supported: boolean;
  hasIndonesianVoice: boolean;
  selectedVoiceName: string | null;
}

function pickBestIndonesianVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const idVoices = voices.filter(v => v.lang.toLowerCase().startsWith('id'));
  if (!idVoices.length) return null;

  // Prefer natural-sounding online/neural Indonesian voices when available
  const preferredPatterns = [
    /google\s+bahasa\s+indonesia/i,
    /gadis.*natural/i,
    /ardi.*natural/i,
    /natural/i,
    /online/i
  ];
  for (const pat of preferredPatterns) {
    const match = idVoices.find(v => pat.test(v.name));
    if (match) return match;
  }
  return idVoices[0];
}

export function getVoiceAvailability(): VoiceAvailabilityInfo {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, hasIndonesianVoice: false, selectedVoiceName: null };
  }
  const voices = window.speechSynthesis.getVoices() || [];
  const best = pickBestIndonesianVoice(voices);
  return {
    supported: true,
    hasIndonesianVoice: Boolean(best),
    selectedVoiceName: best?.name || null
  };
}

export function stopBhumiVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancellation failures
  }
}

export function speakBhumiNarration(
  text: string,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onEnd?.();
    return false;
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    callbacks?.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices() || [];
    const best = pickBestIndonesianVoice(voices);
    if (best) {
      utterance.voice = best;
      utterance.lang = best.lang;
    } else {
      utterance.lang = 'id-ID';
    }
    // Natural, clear professional cadence (not overly robotic or childish)
    utterance.rate = 0.98;
    utterance.pitch = 1.02;
    utterance.volume = 0.95;

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onEnd?.();
    return false;
  }
}
