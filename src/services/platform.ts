export type HapticStyle = 'light' | 'medium' | 'heavy';

type Unsubscribe = () => void;

/**
 * Single abstraction layer for native mobile capabilities (orientation lock,
 * haptics, hardware back button, app visibility lifecycle).
 * Swap implementations inside this module when adding Capacitor Android plugins.
 */
class PlatformService {
  private backListeners = new Set<() => boolean | void>();
  private visibilityListeners = new Set<(isHidden: boolean) => void>();
  private hapticsEnabled = true;
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === 'undefined') {
      return;
    }
    this.initialized = true;

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('popstate', this.handlePopState);
  }

  destroy(): void {
    if (!this.initialized || typeof window === 'undefined') {
      return;
    }
    this.initialized = false;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('popstate', this.handlePopState);
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  /**
   * Attempts to lock orientation to landscape via Screen Orientation API.
   * Silently falls back on browsers/iOS where orientation lock is unsupported.
   */
  async lockLandscape(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      const orientation = window.screen?.orientation;
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock commonly rejects outside fullscreen or native WebView.
    }
  }

  /**
   * Triggers light tactile feedback when supported and enabled by user settings.
   */
  haptic(style: HapticStyle = 'light'): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined') {
      return;
    }
    try {
      if (typeof navigator.vibrate === 'function') {
        const duration = style === 'heavy' ? 28 : style === 'medium' ? 18 : 10;
        navigator.vibrate(duration);
      }
    } catch {
      // Ignore vibration errors in restricted browsers.
    }
  }

  /**
   * Registers a handler for hardware/browser back actions.
   * Return `true` to indicate the event was handled.
   */
  onBackButton(listener: () => boolean | void): Unsubscribe {
    this.backListeners.add(listener);
    return () => {
      this.backListeners.delete(listener);
    };
  }

  /**
   * Subscribes to app background/foreground changes (used to pause rendering & audio).
   */
  onVisibilityChange(listener: (isHidden: boolean) => void): Unsubscribe {
    this.visibilityListeners.add(listener);
    return () => {
      this.visibilityListeners.delete(listener);
    };
  }

  isDocumentHidden(): boolean {
    if (typeof document === 'undefined') {
      return false;
    }
    return document.hidden;
  }

  isPortrait(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.innerHeight > window.innerWidth;
  }

  /**
   * Helper to push a safe virtual history state when entering a sub-screen
   * so web/Android back button returns smoothly instead of exiting immediately.
   */
  pushNavigationState(stateName: string): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.history.pushState({ screen: stateName }, '');
    } catch {
      // Ignore history API errors inside restricted sandboxed frames.
    }
  }

  private handleVisibilityChange = (): void => {
    const hidden = document.hidden;
    this.visibilityListeners.forEach((listener) => listener(hidden));
  };

  private handlePopState = (): void => {
    for (const listener of this.backListeners) {
      const handled = listener();
      if (handled) {
        break;
      }
    }
  };
}

export const platform = new PlatformService();
