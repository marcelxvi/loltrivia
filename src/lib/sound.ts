let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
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
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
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
