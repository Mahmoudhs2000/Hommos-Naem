import { create } from 'zustand';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { type GraphicsQuality, STORAGE_KEYS } from '@/src/config/gameConfig';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { audioManager } from '@/src/services/audio';
import { platform } from '@/src/services/platform';

export type GameScreen = 'loading' | 'menu' | 'game';
export type ActiveModal = 'none' | 'settings' | 'howto';
export type AssetLoadStatus = 'pending' | 'loaded' | 'fallback';
export type PlayerMode = 'onFoot' | 'driving';

export type HummusPlateType = 'classic';

export interface HummusPlate {
  id: string;
  type: HummusPlateType;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  vibrationEnabled: boolean;
  graphicsQuality: GraphicsQuality;
}

const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  vibrationEnabled: true,
  graphicsQuality: 'high',
};

let plateIdCounter = 1;
function createClassicPlate(): HummusPlate {
  const id = `plate-${plateIdCounter++}`;
  return { id, type: 'classic' };
}

function loadPersistedSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
      vibrationEnabled: typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : DEFAULT_SETTINGS.vibrationEnabled,
      graphicsQuality: parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'high' ? parsed.graphicsQuality : DEFAULT_SETTINGS.graphicsQuality,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePersistedSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

interface GameStoreState {
  screen: GameScreen;
  activeModal: ActiveModal;
  settings: GameSettings;
  isAppHidden: boolean;
  modelStatuses: {
    van: AssetLoadStatus;
    man: AssetLoadStatus;
  };
  loadingComplete: boolean;

  // World gameplay state (discrete transitions only, never per-frame)
  playerMode: PlayerMode;
  canEnterVan: boolean;
  canExitVan: boolean;
  nearShopCounter: boolean;
  nearVanBackDoor: boolean;
  worldPaused: boolean;
  unloadPanelOpen: boolean;
  worldSessionId: number;
  vehicleToggleTick: number;
  vanStuck: boolean;
  resetVanTick: number;

  // Single source of truth for hummus plates (shop is unlimited)
  handsPlates: HummusPlate[];
  vanPlates: HummusPlate[];

  // Short toast notification
  toastMessage: string | null;
  toastTick: number;

  setScreen: (screen: GameScreen) => void;
  startGame: () => void;
  returnToMenu: () => void;
  openModal: (modal: Exclude<ActiveModal, 'none'>) => void;
  closeModal: () => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  setAppHidden: (hidden: boolean) => void;
  setModelStatus: (model: 'van' | 'man', status: AssetLoadStatus) => void;
  finishLoading: () => void;

  setPlayerMode: (mode: PlayerMode) => void;
  setCanEnterVan: (canEnter: boolean) => void;
  setCanExitVan: (canExit: boolean) => void;
  setNearShopCounter: (near: boolean) => void;
  setNearVanBackDoor: (near: boolean) => void;
  setWorldPaused: (paused: boolean) => void;
  setUnloadPanelOpen: (open: boolean) => void;
  resetWorld: () => void;
  triggerVehicleToggle: () => void;
  setVanStuck: (stuck: boolean) => void;
  triggerResetVan: () => void;

  // Atomic plate transfers (never duplicate or lose a plate)
  takePlateFromShop: () => boolean;
  returnPlateToShop: () => boolean;
  loadPlateToVan: () => boolean;
  unloadPlatesFromVan: (plateIds: string[]) => boolean;

  showToast: (message: string) => void;
  clearToast: () => void;
}

const initialSettings = loadPersistedSettings();
platform.setHapticsEnabled(initialSettings.vibrationEnabled);
audioManager.configure({
  soundEnabled: initialSettings.soundEnabled,
  musicEnabled: initialSettings.musicEnabled,
});

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'loading',
  activeModal: 'none',
  settings: initialSettings,
  isAppHidden: false,
  modelStatuses: {
    van: 'pending',
    man: 'pending',
  },
  loadingComplete: false,

  playerMode: 'onFoot',
  canEnterVan: false,
  canExitVan: true,
  nearShopCounter: false,
  nearVanBackDoor: false,
  worldPaused: false,
  unloadPanelOpen: false,
  worldSessionId: 0,
  vehicleToggleTick: 0,
  vanStuck: false,
  resetVanTick: 0,

  handsPlates: [],
  vanPlates: [],

  toastMessage: null,
  toastTick: 0,

  setScreen: (screen) => set({ screen }),

  startGame: () => {
    platform.pushNavigationState('game');
    set((state) => ({
      screen: 'game',
      activeModal: 'none',
      playerMode: 'onFoot',
      canEnterVan: false,
      canExitVan: true,
      nearShopCounter: false,
      nearVanBackDoor: false,
      worldPaused: false,
      unloadPanelOpen: false,
      handsPlates: [],
      vanPlates: [],
      toastMessage: null,
      vanStuck: false,
      worldSessionId: state.worldSessionId + 1,
    }));
  },

  returnToMenu: () =>
    set((state) => ({
      screen: 'menu',
      activeModal: 'none',
      playerMode: 'onFoot',
      canEnterVan: false,
      canExitVan: true,
      nearShopCounter: false,
      nearVanBackDoor: false,
      worldPaused: false,
      unloadPanelOpen: false,
      handsPlates: [],
      vanPlates: [],
      toastMessage: null,
      vanStuck: false,
      worldSessionId: state.worldSessionId + 1,
    })),

  openModal: (modal) => {
    platform.pushNavigationState(modal);
    set({ activeModal: modal });
  },

  closeModal: () => set({ activeModal: 'none' }),

  updateSettings: (partial) => {
    const nextSettings: GameSettings = {
      ...get().settings,
      ...partial,
    };
    savePersistedSettings(nextSettings);
    platform.setHapticsEnabled(nextSettings.vibrationEnabled);
    audioManager.configure({
      soundEnabled: nextSettings.soundEnabled,
      musicEnabled: nextSettings.musicEnabled,
    });
    set({ settings: nextSettings });
  },

  setAppHidden: (hidden) => {
    audioManager.setBackgroundPaused(hidden);
    set({ isAppHidden: hidden });
  },

  setModelStatus: (model, status) =>
    set((state) => {
      if (state.modelStatuses[model] === status) {
        return state;
      }
      return {
        modelStatuses: {
          ...state.modelStatuses,
          [model]: status,
        },
      };
    }),

  finishLoading: () =>
    set((state) => {
      if (state.loadingComplete) {
        return state;
      }
      return {
        loadingComplete: true,
        screen: state.screen === 'loading' ? 'menu' : state.screen,
      };
    }),

  setPlayerMode: (playerMode) => set({ playerMode }),
  setCanEnterVan: (canEnterVan) =>
    set((state) => (state.canEnterVan === canEnterVan ? state : { canEnterVan })),
  setCanExitVan: (canExitVan) =>
    set((state) => (state.canExitVan === canExitVan ? state : { canExitVan })),
  setNearShopCounter: (nearShopCounter) =>
    set((state) =>
      state.nearShopCounter === nearShopCounter ? state : { nearShopCounter },
    ),
  setNearVanBackDoor: (nearVanBackDoor) =>
    set((state) =>
      state.nearVanBackDoor === nearVanBackDoor ? state : { nearVanBackDoor },
    ),
  setWorldPaused: (worldPaused) => set({ worldPaused }),
  setUnloadPanelOpen: (unloadPanelOpen) => set({ unloadPanelOpen }),

  resetWorld: () =>
    set((state) => ({
      playerMode: 'onFoot',
      canEnterVan: false,
      canExitVan: true,
      nearShopCounter: false,
      nearVanBackDoor: false,
      worldPaused: false,
      unloadPanelOpen: false,
      handsPlates: [],
      vanPlates: [],
      toastMessage: null,
      vanStuck: false,
      worldSessionId: state.worldSessionId + 1,
    })),

  triggerVehicleToggle: () =>
    set((state) => ({ vehicleToggleTick: state.vehicleToggleTick + 1 })),

  setVanStuck: (vanStuck) =>
    set((state) => (state.vanStuck === vanStuck ? state : { vanStuck })),

  triggerResetVan: () =>
    set((state) => ({
      vanStuck: false,
      resetVanTick: state.resetVanTick + 1,
    })),

  takePlateFromShop: () => {
    const { handsPlates } = get();
    const { maxHandsPlates } = getDifficultyConfig().inventory;
    if (handsPlates.length >= maxHandsPlates) {
      return false;
    }
    set({ handsPlates: [...handsPlates, createClassicPlate()] });
    return true;
  },

  returnPlateToShop: () => {
    const { handsPlates } = get();
    if (handsPlates.length === 0) {
      return false;
    }
    set({ handsPlates: handsPlates.slice(0, -1) });
    return true;
  },

  loadPlateToVan: () => {
    const { handsPlates, vanPlates } = get();
    const { maxVanPlates } = getDifficultyConfig().inventory;
    if (handsPlates.length === 0) {
      return false;
    }
    if (vanPlates.length >= maxVanPlates) {
      get().showToast(STREET_TEXT.vanFullToast);
      return false;
    }
    const movedPlate = handsPlates[handsPlates.length - 1];
    set({
      handsPlates: handsPlates.slice(0, -1),
      vanPlates: [...vanPlates, movedPlate],
    });
    return true;
  },

  unloadPlatesFromVan: (plateIds) => {
    const { handsPlates, vanPlates } = get();
    const { maxHandsPlates } = getDifficultyConfig().inventory;
    const freeSlots = maxHandsPlates - handsPlates.length;
    if (freeSlots <= 0 || plateIds.length === 0) {
      return false;
    }

    const selectedSet = new Set(plateIds);
    const moving: HummusPlate[] = [];
    const remaining: HummusPlate[] = [];

    for (const plate of vanPlates) {
      if (selectedSet.has(plate.id) && moving.length < freeSlots) {
        moving.push(plate);
      } else {
        remaining.push(plate);
      }
    }

    if (moving.length === 0) {
      return false;
    }

    set({
      handsPlates: [...handsPlates, ...moving],
      vanPlates: remaining,
    });
    return true;
  },

  showToast: (toastMessage) =>
    set((state) => ({ toastMessage, toastTick: state.toastTick + 1 })),

  clearToast: () => set({ toastMessage: null }),
}));
