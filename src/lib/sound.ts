import { loadSfxVolume, saveSfxVolume } from './storage';

let audioCtx: AudioContext | null = null;
let sfxVolume = loadSfxVolume();

export function getSfxVolume(): number {
  return sfxVolume;
}

export function setSfxVolume(vol: number): void {
  const clamped = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.8;
  sfxVolume = clamped;
  saveSfxVolume(clamped);
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
): void {
  try {
    const scaledPeak = gainPeak * sfxVolume;
    if (scaledPeak <= 0.0002) return;

    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Never let Web Audio failures block UI interactions on mobile browsers
  }
}

export function playCorrectSound(streak: number, enabled: boolean): void {
  if (!enabled) return;
  const semitoneBoost = Math.min(streak, 8) * 18;
  playTone(523.25 + semitoneBoost, 0.22, 'triangle', 0.075, 0);
  playTone(783.99 + semitoneBoost, 0.34, 'sine', 0.085, 0.07);
}

export function playWrongSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(220, 0.24, 'sawtooth', 0.05, 0);
  playTone(155.56, 0.42, 'triangle', 0.08, 0.11);
}

export function playClickSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(640, 0.07, 'sine', 0.04, 0);
}

export function playCountdownTickSound(secondsLeft: number, enabled: boolean): void {
  if (!enabled || secondsLeft < 1 || secondsLeft > 5) return;
  const freqBySecond: Record<number, number> = {
    5: 587.33,
    4: 622.25,
    3: 740.0,
    2: 830.61,
    1: 987.77,
  };
  const freq = freqBySecond[secondsLeft] ?? 640;
  const peak = secondsLeft <= 3 ? 0.075 : 0.05;
  playTone(freq, 0.08, 'triangle', peak, 0);
}

export function playTimeUpSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.18, 'triangle', 0.075, 0);
  playTone(293.66, 0.24, 'sawtooth', 0.045, 0.12);
  playTone(220, 0.38, 'triangle', 0.075, 0.24);
}

export function playLockInSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.1, 'triangle', 0.06, 0);
  playTone(783.99, 0.16, 'sine', 0.065, 0.06);
}

export function playPhaseStartSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.14, 'triangle', 0.06, 0);
  playTone(659.25, 0.22, 'sine', 0.07, 0.08);
}

export function playRevealSound(
  tier: 'high' | 'mid' | 'low',
  enabled: boolean
): void {
  if (!enabled) return;
  if (tier === 'high') {
    playTone(523.25, 0.18, 'triangle', 0.065, 0);
    playTone(659.25, 0.2, 'sine', 0.07, 0.08);
    playTone(783.99, 0.34, 'sine', 0.08, 0.16);
    return;
  }
  if (tier === 'mid') {
    playTone(440, 0.18, 'triangle', 0.06, 0);
    playTone(554.37, 0.28, 'sine', 0.065, 0.09);
    return;
  }
  playTone(311.13, 0.2, 'triangle', 0.055, 0);
  playTone(246.94, 0.3, 'sine', 0.06, 0.1);
}

export function playCloseGuessSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(659.25, 0.09, 'sine', 0.055, 0);
  playTone(880, 0.14, 'sine', 0.055, 0.07);
}

export function playVictoryFanfareSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.16, 'triangle', 0.07, 0);
  playTone(659.25, 0.16, 'triangle', 0.07, 0.11);
  playTone(783.99, 0.18, 'triangle', 0.075, 0.22);
  playTone(1046.5, 0.42, 'sine', 0.085, 0.33);
}
