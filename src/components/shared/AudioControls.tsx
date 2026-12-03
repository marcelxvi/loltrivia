import { useEffect, useRef, useState } from 'react';
import { Music, Volume1, Volume2, VolumeX } from 'lucide-react';
import { getMusicVolume, setMusicVolume } from '../../lib/bgm';
import { getSfxVolume, playClickSound, setSfxVolume } from '../../lib/sound';

interface AudioControlsProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  size?: 'sm' | 'md';
}

export function AudioControls({
  soundEnabled,
  onToggleSound,
  musicEnabled = true,
  onToggleMusic,
  size = 'sm',
}: AudioControlsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [sfxVol, setSfxVol] = useState(() => Math.round(getSfxVolume() * 100));
  const [musicVol, setMusicVol] = useState(() => Math.round(getMusicVolume() * 100));

  useEffect(() => {
    if (!open) return;
    setSfxVol(Math.round(getSfxVolume() * 100));
    setMusicVol(Math.round(getMusicVolume() * 100));

    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const btnSize = size === 'md' ? 'h-10 w-10 touch-manipulation' : 'h-9 w-9';
  const effectiveSfx = soundEnabled ? sfxVol : 0;
  const effectiveMusic = musicEnabled ? musicVol : 0;

  const handleSfxSlider = (val: number) => {
    setSfxVol(val);
    setSfxVolume(val / 100);
    if (val > 0 && !soundEnabled) onToggleSound();
    else if (val === 0 && soundEnabled) onToggleSound();
  };

  const handleMusicSlider = (val: number) => {
    setMusicVol(val);
    setMusicVolume(val / 100);
    if (!onToggleMusic) return;
    if (val > 0 && !musicEnabled) onToggleMusic();
    else if (val === 0 && musicEnabled) onToggleMusic();
  };

  const handleSfxMuteToggle = () => {
    if (!soundEnabled && sfxVol === 0) {
      setSfxVol(50);
      setSfxVolume(0.5);
    }
    onToggleSound();
  };

  const handleMusicMuteToggle = () => {
    if (!onToggleMusic) return;
    if (!musicEnabled && musicVol === 0) {
      setMusicVol(35);
      setMusicVolume(0.35);
    }
    onToggleMusic();
  };

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      {onToggleMusic && (
        <button
          type="button"
          onClick={handleMusicMuteToggle}
          title={musicEnabled ? 'Mute background music' : 'Enable background music'}
          aria-label={musicEnabled ? 'Mute background music' : 'Enable background music'}
          className={`relative flex ${btnSize} items-center justify-center rounded-full border bg-[#091428]/90 transition ${
            musicEnabled && effectiveMusic > 0
              ? 'border-[#0AC8B9]/40 text-[#0AC8B9] hover:border-[#0AC8B9] hover:text-[#F0E6D2]'
              : 'border-white/15 text-[#A09B8C] hover:border-[#C89B3C]/60 hover:text-[#F0E6D2]'
          }`}
        >
          <Music className="h-4 w-4" />
          {(!musicEnabled || effectiveMusic === 0) && (
            <span className="pointer-events-none absolute h-5 w-0.5 rotate-45 rounded-full bg-[#A09B8C]" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Volume & audio settings"
        aria-label="Volume & audio settings"
        aria-expanded={open}
        className={`flex ${btnSize} items-center justify-center rounded-full border bg-[#091428]/90 transition ${
          open
            ? 'border-[#C89B3C] text-[#F0E6D2]'
            : 'border-[#C89B3C]/30 text-[#C89B3C] hover:border-[#C89B3C]/70 hover:text-[#F0E6D2]'
        }`}
      >
        {!soundEnabled || effectiveSfx === 0 ? (
          <VolumeX className="h-4 w-4 text-[#A09B8C]" />
        ) : effectiveSfx < 50 ? (
          <Volume1 className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </button>

      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-64 rounded-2xl border border-[#C89B3C]/40 bg-[#091428]/98 p-3.5 text-left shadow-[0_18px_50px_rgba(0,0,0,0.85)] backdrop-blur-md">
          <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#C89B3C]">
            Audio Settings
          </p>

          {/* Sound Effects Volume */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleSfxMuteToggle}
                className="inline-flex items-center gap-1.5 font-semibold text-[#F0E6D2] hover:text-[#C89B3C]"
              >
                {soundEnabled && effectiveSfx > 0 ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#C89B3C]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#A09B8C]" />
                )}
                Sound Effects
              </button>
              <span className="font-[var(--font-mono)] text-[11px] font-bold text-[#C89B3C]">
                {effectiveSfx}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={effectiveSfx}
              aria-label="Sound effects volume"
              onChange={(e) => handleSfxSlider(Number(e.target.value))}
              onPointerUp={() => {
                if (effectiveSfx > 0) playClickSound(true);
              }}
              onKeyUp={() => {
                if (effectiveSfx > 0) playClickSound(true);
              }}
              className="h-1.5 w-full cursor-pointer accent-[#C89B3C]"
            />
          </div>

          {/* Background Music Volume */}
          {onToggleMusic && (
            <div className="mt-3.5 space-y-1.5 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleMusicMuteToggle}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#F0E6D2] hover:text-[#0AC8B9]"
                >
                  <Music
                    className={`h-3.5 w-3.5 ${
                      musicEnabled && effectiveMusic > 0
                        ? 'text-[#0AC8B9]'
                        : 'text-[#A09B8C]'
                    }`}
                  />
                  Music
                </button>
                <span className="font-[var(--font-mono)] text-[11px] font-bold text-[#0AC8B9]">
                  {effectiveMusic}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={effectiveMusic}
                aria-label="Background music volume"
                onChange={(e) => handleMusicSlider(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[#0AC8B9]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
