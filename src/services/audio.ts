import { Howl, Howler } from 'howler';
import { AUDIO_PATHS, type AudioTrackKey } from '@/src/config/assets';

/**
 * Centralized Howler audio manager.
 * Ready for local audio assets placed in `public/audio/` and enabled in `src/config/assets.ts`.
 * No audio files are requested until paths are provided, preventing 404 errors.
 */
class AudioManager {
  private soundEnabled = true;
  private musicEnabled = true;
  private isPausedByBackground = false;
  private unlocked = false;
  private sfxCache = new Map<AudioTrackKey, Howl>();
  private musicTrack: Howl | null = null;
  private currentMusicKey: AudioTrackKey | null = null;

  configure(options: { soundEnabled: boolean; musicEnabled: boolean }): void {
    this.soundEnabled = options.soundEnabled;
    this.musicEnabled = options.musicEnabled;

    if (this.musicTrack) {
      if (this.musicEnabled && !this.isPausedByBackground) {
        this.musicTrack.mute(false);
        if (!this.musicTrack.playing()) {
          this.musicTrack.play();
        }
      } else {
        this.musicTrack.mute(true);
      }
    }
  }

  /**
   * Unlocks Web Audio on the first user touch/click (required by Android & iOS WebViews).
   */
  unlock(): void {
    if (this.unlocked) {
      return;
    }
    this.unlocked = true;
    try {
      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        void Howler.ctx.resume();
      }
    } catch {
      // Safe no-op if audio context is unavailable.
    }
  }

  playSfx(key: Exclude<AudioTrackKey, 'menuMusic'>, volume = 0.7): void {
    if (!this.soundEnabled || this.isPausedByBackground) {
      return;
    }
    const src = AUDIO_PATHS[key];
    if (!src) {
      return;
    }
    let howl = this.sfxCache.get(key);
    if (!howl) {
      howl = new Howl({
        src: [src],
        volume,
        preload: true,
        onloaderror: () => {
          // Silently ignore missing files during development.
        },
      });
      this.sfxCache.set(key, howl);
    }
    howl.volume(volume);
    howl.play();
  }

  playMusic(key: Extract<AudioTrackKey, 'menuMusic'>, volume = 0.45): void {
    const src = AUDIO_PATHS[key];
    if (!src) {
      return;
    }
    if (this.currentMusicKey === key && this.musicTrack) {
      this.musicTrack.mute(!this.musicEnabled || this.isPausedByBackground);
      if (this.musicEnabled && !this.isPausedByBackground && !this.musicTrack.playing()) {
        this.musicTrack.play();
      }
      return;
    }

    this.stopMusic();
    this.currentMusicKey = key;
    this.musicTrack = new Howl({
      src: [src],
      loop: true,
      volume,
      mute: !this.musicEnabled || this.isPausedByBackground,
      onloaderror: () => {
        this.musicTrack = null;
        this.currentMusicKey = null;
      },
    });
    if (this.musicEnabled && !this.isPausedByBackground) {
      this.musicTrack.play();
    }
  }

  stopMusic(): void {
    if (this.musicTrack) {
      this.musicTrack.stop();
      this.musicTrack.unload();
      this.musicTrack = null;
      this.currentMusicKey = null;
    }
  }

  setBackgroundPaused(paused: boolean): void {
    this.isPausedByBackground = paused;
    Howler.mute(paused);
    if (this.musicTrack) {
      if (paused) {
        this.musicTrack.pause();
      } else if (this.musicEnabled) {
        this.musicTrack.play();
      }
    }
  }

  /**
   * Plays a brief synthesized chime via Web Audio (used for order alerts,
   * delivery handover, and payment confirmation without requiring MP3 files).
   */
  playChime(kind: 'newOrder' | 'deliver' | 'paid'): void {
    if (!this.soundEnabled || this.isPausedByBackground) {
      return;
    }
    try {
      const ctx =
        Howler.ctx ??
        (typeof window !== 'undefined' && 'AudioContext' in window
          ? new AudioContext()
          : null);
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const now = ctx.currentTime;
      const notes =
        kind === 'newOrder'
          ? [660, 880, 1100]
          : kind === 'deliver'
            ? [523.25, 659.25]
            : [523.25, 659.25, 783.99, 1046.5];

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === 'newOrder' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.085);
        gain.gain.setValueAtTime(0.001, now + i * 0.085);
        gain.gain.linearRampToValueAtTime(0.14, now + i * 0.085 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.3);
      });
    } catch {
      // Safe no-op if audio playback is blocked.
    }
  }

  dispose(): void {
    this.stopMusic();
    this.sfxCache.forEach((howl) => howl.unload());
    this.sfxCache.clear();
  }
}

export const audioManager = new AudioManager();
