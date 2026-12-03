import { useEffect } from 'react';
import { getAudioContext } from './sound';
import { loadMusicVolume, saveMusicVolume } from './storage';

const CUSTOM_BGM_CANDIDATES = ['/audio/bgm.mp3', '/audio/bgm.ogg', '/audio/bgm.wav'];

// Soft D-minor pentatonic frequencies for unobtrusive Web Audio ambient fallback
const AMBIENT_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 440.0, 392.0, 349.23];

let musicVolume = loadMusicVolume();

export function getMusicVolume(): number {
  return musicVolume;
}

export function setMusicVolume(vol: number): void {
  const clamped = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.35;
  musicVolume = clamped;
  saveMusicVolume(clamped);
  if (audioEl) {
    try {
      audioEl.volume = clamped;
    } catch {
      // Ignore
    }
  }
}

let probeInFlight: Promise<string | null> | null = null;
let cachedCustomUrl: string | null = null;
let audioEl: HTMLAudioElement | null = null;
let fallbackTimer: number | null = null;
let fallbackStep = 0;
let gestureCleanup: (() => void) | null = null;
let desiredPlaying = false;
let activeListeners = 0;
let syncVersion = 0;

function getOrCreateAudioEl(url: string): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!audioEl) {
    const el = new Audio(url);
    el.loop = true;
    el.preload = 'auto';
    el.volume = musicVolume;
    el.addEventListener('error', () => {
      // Fall back to Web Audio if the custom file fails to decode/play
      if (audioEl === el) {
        audioEl = null;
        cachedCustomUrl = null;
        if (desiredPlaying) {
          startFallbackLoop();
        }
      }
    });
    audioEl = el;
  }
  return audioEl;
}

async function probeCustomBgmUrl(): Promise<string | null> {
  if (cachedCustomUrl) return cachedCustomUrl;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }

  for (const url of CUSTOM_BGM_CANDIDATES) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && contentType.startsWith('audio/')) {
        cachedCustomUrl = url;
        getOrCreateAudioEl(url);
        return url;
      }
    } catch {
      // Ignore network/probe errors and fall through to next candidate
    }
  }

  return null;
}

function prewarmCustomBgm(): Promise<string | null> {
  if (cachedCustomUrl) {
    getOrCreateAudioEl(cachedCustomUrl);
    return Promise.resolve(cachedCustomUrl);
  }
  if (!probeInFlight) {
    probeInFlight = probeCustomBgmUrl().finally(() => {
      probeInFlight = null;
    });
  }
  return probeInFlight;
}

function clearGestureUnlock(): void {
  if (gestureCleanup) {
    gestureCleanup();
    gestureCleanup = null;
  }
}

function registerGestureUnlock(onUnlock: () => void): void {
  if (typeof window === 'undefined' || gestureCleanup) return;
  const handler = () => {
    clearGestureUnlock();
    if (desiredPlaying) onUnlock();
  };
  window.addEventListener('pointerdown', handler, { once: true, passive: true });
  window.addEventListener('keydown', handler, { once: true });
  gestureCleanup = () => {
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
}

function playFallbackNote(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const freq = AMBIENT_NOTES[fallbackStep % AMBIENT_NOTES.length];
    fallbackStep += 1;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = fallbackStep % 4 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    const peak = 0.08 * musicVolume;
    if (peak <= 0.0002) return;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.9);
  } catch {
    // Ignore audio errors
  }
}

function stopFallbackLoop(): void {
  if (fallbackTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
}

function startFallbackLoop(): void {
  if (typeof window === 'undefined' || fallbackTimer !== null) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
    registerGestureUnlock(() => {
      const c = getAudioContext();
      if (c && c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      if (desiredPlaying) playFallbackNote();
    });
  } else {
    playFallbackNote();
  }

  fallbackTimer = window.setInterval(() => {
    if (!desiredPlaying) return;
    playFallbackNote();
  }, 760);
}

function stopCustomAudio(resetTime: boolean): void {
  if (!audioEl) return;
  try {
    audioEl.pause();
    if (resetTime) {
      audioEl.currentTime = 0;
    }
  } catch {
    // Ignore
  }
}

function startCustomAudio(url: string): void {
  try {
    const el = getOrCreateAudioEl(url);
    if (!el) return;
    const playRes = el.play();
    if (playRes && typeof playRes.catch === 'function') {
      playRes.catch(() => {
        registerGestureUnlock(() => {
          if (desiredPlaying && audioEl) {
            audioEl.play().catch(() => {});
          }
        });
      });
    }
  } catch {
    // Ignore
  }
}

function syncPlayback(active: boolean, enabled: boolean): void {
  syncVersion += 1;
  const version = syncVersion;
  const shouldPlay = active && enabled && activeListeners > 0;
  desiredPlaying = shouldPlay;

  if (!shouldPlay) {
    clearGestureUnlock();
    stopFallbackLoop();
    stopCustomAudio(!active || activeListeners === 0);
    return;
  }

  // Synchronous path when already probed — preserves user-gesture activation
  if (cachedCustomUrl) {
    stopFallbackLoop();
    startCustomAudio(cachedCustomUrl);
    return;
  }

  void prewarmCustomBgm().then((customUrl) => {
    if (version !== syncVersion || !desiredPlaying) return;
    if (customUrl) {
      stopFallbackLoop();
      startCustomAudio(customUrl);
    } else {
      stopCustomAudio(false);
      startFallbackLoop();
    }
  });
}

export function useBackgroundMusic(active: boolean, enabled: boolean): void {
  useEffect(() => {
    activeListeners += 1;
    void prewarmCustomBgm();

    return () => {
      activeListeners = Math.max(0, activeListeners - 1);
      if (activeListeners === 0) {
        syncPlayback(false, false);
      }
    };
  }, []);

  useEffect(() => {
    syncPlayback(active, enabled);
  }, [active, enabled]);
}
