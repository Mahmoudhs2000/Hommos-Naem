import { create } from 'zustand';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { type GraphicsQuality, STORAGE_KEYS } from '@/src/config/gameConfig';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { audioManager } from '@/src/services/audio';
import {
  buildRoadRoute,
  type NavDestination,
  type NavLocationId,
  type NavRoute,
  resolveDestination,
} from '@/src/services/navigation';
import {
  type DeliveryOrder,
  generateRandomOrder,
  getRandomNextOrderDelaySec,
} from '@/src/services/orders';
import { platform } from '@/src/services/platform';
import { navRuntime } from '@/src/store/navRuntime';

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
  marketPrice: number;
  showPerfOverlay: boolean;
}

const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: true,
  vibrationEnabled: true,
  graphicsQuality: 'high',
  marketPrice: getDifficultyConfig().orders.defaultMarketPrice,
  showPerfOverlay: false,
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
    const minPrice = getDifficultyConfig().orders.minMarketPrice;
    const rawPrice =
      typeof parsed.marketPrice === 'number' && Number.isFinite(parsed.marketPrice)
        ? Math.floor(parsed.marketPrice)
        : DEFAULT_SETTINGS.marketPrice;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
      vibrationEnabled: typeof parsed.vibrationEnabled === 'boolean' ? parsed.vibrationEnabled : DEFAULT_SETTINGS.vibrationEnabled,
      graphicsQuality: parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'high' ? parsed.graphicsQuality : DEFAULT_SETTINGS.graphicsQuality,
      marketPrice: Math.max(minPrice, rawPrice),
      showPerfOverlay: typeof parsed.showPerfOverlay === 'boolean' ? parsed.showPerfOverlay : DEFAULT_SETTINGS.showPerfOverlay,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadPersistedWallet(): number {
  if (typeof window === 'undefined') {
    return 0;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.wallet);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function savePersistedWallet(wallet: number): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEYS.wallet, String(Math.max(0, Math.floor(wallet))));
  } catch {
    // Ignore storage quota or private-mode errors.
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
  mapOpen: boolean;
  ordersPanelOpen: boolean;
  worldSessionId: number;
  vehicleToggleTick: number;
  vanStuck: boolean;
  resetVanTick: number;

  // Map & road navigation state
  navDestination: NavDestination | null;
  navRoute: NavRoute | null;
  navRouteTick: number;

  // Order & wallet state
  orders: DeliveryOrder[];
  nextOrderInSec: number;
  nearOrderCustomerId: string | null;
  pendingPaymentOrderId: string | null;
  wallet: number;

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
  setMapOpen: (open: boolean) => void;
  setOrdersPanelOpen: (open: boolean) => void;
  setNearOrderCustomerId: (orderId: string | null) => void;
  setDestination: (locationId: NavLocationId, doorId?: string) => boolean;
  clearDestination: () => void;
  updateNavRoute: (route: NavRoute) => void;
  resetWorld: () => void;
  triggerVehicleToggle: () => void;
  setVanStuck: (stuck: boolean) => void;
  triggerResetVan: () => void;

  // Order system actions
  spawnOrderNow: (options?: { silentIfFull?: boolean }) => boolean;
  tickOrders: (dtSec: number) => void;
  deliverPlateToOrder: (orderId: string) => boolean;
  confirmOrderPayment: (orderId: string, amount: number) => boolean;
  quickTakePlatesFromVan: () => number;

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
    man: 'loaded',
  },
  loadingComplete: false,

  playerMode: 'onFoot',
  canEnterVan: false,
  canExitVan: true,
  nearShopCounter: false,
  nearVanBackDoor: false,
  worldPaused: false,
  unloadPanelOpen: false,
  mapOpen: false,
  ordersPanelOpen: false,
  worldSessionId: 0,
  vehicleToggleTick: 0,
  vanStuck: false,
  resetVanTick: 0,

  navDestination: null,
  navRoute: null,
  navRouteTick: 0,

  orders: [],
  nextOrderInSec: getDifficultyConfig().orders.firstOrderDelaySec,
  nearOrderCustomerId: null,
  pendingPaymentOrderId: null,
  wallet: loadPersistedWallet(),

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
      mapOpen: false,
      ordersPanelOpen: false,
      navDestination: null,
      navRoute: null,
      navRouteTick: state.navRouteTick + 1,
      orders: [],
      nextOrderInSec: getDifficultyConfig().orders.firstOrderDelaySec,
      nearOrderCustomerId: null,
      pendingPaymentOrderId: null,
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
      mapOpen: false,
      ordersPanelOpen: false,
      navDestination: null,
      navRoute: null,
      navRouteTick: state.navRouteTick + 1,
      orders: [],
      nextOrderInSec: getDifficultyConfig().orders.firstOrderDelaySec,
      nearOrderCustomerId: null,
      pendingPaymentOrderId: null,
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
    const minPrice = getDifficultyConfig().orders.minMarketPrice;
    const rawMarketPrice =
      typeof partial.marketPrice === 'number' && Number.isFinite(partial.marketPrice)
        ? Math.max(minPrice, Math.floor(partial.marketPrice))
        : get().settings.marketPrice;
    const nextSettings: GameSettings = {
      ...get().settings,
      ...partial,
      marketPrice: rawMarketPrice,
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
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setOrdersPanelOpen: (ordersPanelOpen) => set({ ordersPanelOpen }),
  setNearOrderCustomerId: (nearOrderCustomerId) =>
    set((state) =>
      state.nearOrderCustomerId === nearOrderCustomerId ? state : { nearOrderCustomerId },
    ),

  setDestination: (locationId, doorId) => {
    const dest = resolveDestination(locationId, doorId);
    if (!dest) {
      return false;
    }
    const route = buildRoadRoute(navRuntime.playerX, navRuntime.playerZ, dest.position);
    set((state) => ({
      navDestination: dest,
      navRoute: route,
      navRouteTick: state.navRouteTick + 1,
    }));
    return true;
  },

  clearDestination: () =>
    set((state) => ({
      navDestination: null,
      navRoute: null,
      navRouteTick: state.navRouteTick + 1,
    })),

  updateNavRoute: (navRoute) =>
    set((state) => ({
      navRoute,
      navRouteTick: state.navRouteTick + 1,
    })),

  resetWorld: () =>
    set((state) => ({
      playerMode: 'onFoot',
      canEnterVan: false,
      canExitVan: true,
      nearShopCounter: false,
      nearVanBackDoor: false,
      worldPaused: false,
      unloadPanelOpen: false,
      mapOpen: false,
      ordersPanelOpen: false,
      navDestination: null,
      navRoute: null,
      navRouteTick: state.navRouteTick + 1,
      orders: [],
      nextOrderInSec: getDifficultyConfig().orders.firstOrderDelaySec,
      nearOrderCustomerId: null,
      pendingPaymentOrderId: null,
      handsPlates: [],
      vanPlates: [],
      toastMessage: null,
      vanStuck: false,
      worldSessionId: state.worldSessionId + 1,
    })),

  spawnOrderNow: (options) => {
    const { maxActive } = getDifficultyConfig().orders;
    const { orders } = get();
    if (orders.length >= maxActive) {
      if (!options?.silentIfFull) {
        get().showToast(STREET_TEXT.maxOrdersToast);
      }
      return false;
    }

    const activeDoors = new Set(orders.map((o) => o.doorId));
    const nextOrder = generateRandomOrder(activeDoors);
    if (!nextOrder) {
      return false;
    }

    audioManager.unlock();
    audioManager.playChime('newOrder');
    platform.haptic('medium');

    set((state) => ({
      orders: [...state.orders, nextOrder],
      nextOrderInSec: getRandomNextOrderDelaySec(),
      toastMessage: `${STREET_TEXT.newOrderToast}: ${nextOrder.customerName} (${nextOrder.requiredPlates})`,
      toastTick: state.toastTick + 1,
    }));
    return true;
  },

  tickOrders: (dtSec) => {
    const state = get();
    if (state.screen !== 'game') return;

    const { maxActive, emptyQueueDelaySec } = getDifficultyConfig().orders;
    let changed = false;
    let expiredToast: string | null = null;
    let clearNavForExpired = false;
    const activeDest = state.navDestination;

    const updatedOrders: DeliveryOrder[] = [];
    for (const order of state.orders) {
      if (order.timerFrozen || order.deliveredPlates >= order.requiredPlates) {
        updatedOrders.push(order);
        continue;
      }

      const prevWhole = Math.ceil(order.remainingSec);
      const nextRem = Math.max(0, order.remainingSec - dtSec);
      if (nextRem <= 0) {
        changed = true;
        expiredToast = `${STREET_TEXT.orderExpiredToast}: ${order.customerName}`;
        if (activeDest?.doorId === order.doorId) {
          clearNavForExpired = true;
        }
        continue;
      }

      const nextWhole = Math.ceil(nextRem);
      if (nextWhole !== prevWhole) {
        changed = true;
      }
      updatedOrders.push({ ...order, remainingSec: nextRem });
    }

    let nextSpawn = state.nextOrderInSec;
    if (updatedOrders.length === 0) {
      nextSpawn = Math.min(nextSpawn, emptyQueueDelaySec);
    }

    if (updatedOrders.length < maxActive) {
      nextSpawn -= dtSec;
      if (nextSpawn <= 0) {
        if (changed) {
          set((prev) => ({
            orders: updatedOrders,
            nextOrderInSec: 0,
            nearOrderCustomerId: updatedOrders.some((o) => o.id === prev.nearOrderCustomerId)
              ? prev.nearOrderCustomerId
              : null,
            ...(clearNavForExpired
              ? { navDestination: null, navRoute: null, navRouteTick: prev.navRouteTick + 1 }
              : {}),
            ...(expiredToast ? { toastMessage: expiredToast, toastTick: prev.toastTick + 1 } : {}),
          }));
        } else {
          set({ nextOrderInSec: 0 });
        }
        get().spawnOrderNow({ silentIfFull: true });
        return;
      }
    }

    const prevQueueWhole = Math.ceil(state.nextOrderInSec);
    const nextQueueWhole = Math.ceil(nextSpawn);
    if (changed) {
      set((prev) => ({
        orders: updatedOrders,
        nextOrderInSec: nextSpawn,
        nearOrderCustomerId: updatedOrders.some((o) => o.id === prev.nearOrderCustomerId)
          ? prev.nearOrderCustomerId
          : null,
        ...(clearNavForExpired
          ? { navDestination: null, navRoute: null, navRouteTick: prev.navRouteTick + 1 }
          : {}),
        ...(expiredToast ? { toastMessage: expiredToast, toastTick: prev.toastTick + 1 } : {}),
      }));
    } else if (nextQueueWhole !== prevQueueWhole) {
      set({ nextOrderInSec: nextSpawn });
    }
  },

  deliverPlateToOrder: (orderId) => {
    const { handsPlates, orders } = get();
    if (handsPlates.length === 0) {
      get().showToast(STREET_TEXT.noPlatesInHands);
      return false;
    }

    const target = orders.find((o) => o.id === orderId);
    if (!target || target.deliveredPlates >= target.requiredPlates) {
      return false;
    }

    const nextDelivered = target.deliveredPlates + 1;
    const isNowComplete = nextDelivered >= target.requiredPlates;

    const updatedOrders = orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            deliveredPlates: nextDelivered,
            timerFrozen: true,
          }
        : o,
    );

    audioManager.unlock();
    audioManager.playChime('deliver');
    platform.haptic('light');

    set({
      handsPlates: handsPlates.slice(0, -1),
      orders: updatedOrders,
      pendingPaymentOrderId: isNowComplete ? orderId : null,
    });
    return true;
  },

  confirmOrderPayment: (orderId, amount) => {
    const { orders, wallet, navDestination } = get();
    const order = orders.find((o) => o.id === orderId);
    if (!order) {
      set({ pendingPaymentOrderId: null });
      return false;
    }
    if (!Number.isInteger(amount) || amount < 0) {
      return false;
    }

    const nextWallet = wallet + amount;
    savePersistedWallet(nextWallet);

    const remainingOrders = orders.filter((o) => o.id !== orderId);
    const { emptyQueueDelaySec } = getDifficultyConfig().orders;
    const clearNav = navDestination?.doorId === order.doorId;

    audioManager.unlock();
    audioManager.playChime('paid');
    platform.haptic('medium');

    set((state) => ({
      wallet: nextWallet,
      orders: remainingOrders,
      pendingPaymentOrderId: null,
      nearOrderCustomerId:
        state.nearOrderCustomerId === orderId ? null : state.nearOrderCustomerId,
      nextOrderInSec:
        remainingOrders.length === 0
          ? Math.min(state.nextOrderInSec, emptyQueueDelaySec)
          : state.nextOrderInSec,
      ...(clearNav
        ? { navDestination: null, navRoute: null, navRouteTick: state.navRouteTick + 1 }
        : {}),
      toastMessage: `${STREET_TEXT.paidToast} ${amount} ${STREET_TEXT.currency}!`,
      toastTick: state.toastTick + 1,
    }));
    return true;
  },

  quickTakePlatesFromVan: () => {
    const { handsPlates, vanPlates, orders, navDestination } = get();
    const { maxHandsPlates } = getDifficultyConfig().inventory;
    const freeSlots = maxHandsPlates - handsPlates.length;
    if (freeSlots <= 0 || vanPlates.length === 0 || orders.length === 0) {
      return 0;
    }

    // Prioritize the navigated order if it matches an active order; otherwise total active need
    const targetedOrder = navDestination?.doorId
      ? orders.find(
          (o) =>
            o.doorId === navDestination.doorId && o.deliveredPlates < o.requiredPlates,
        )
      : undefined;

    const needed = targetedOrder
      ? targetedOrder.requiredPlates - targetedOrder.deliveredPlates
      : orders.reduce(
          (sum, o) => sum + Math.max(0, o.requiredPlates - o.deliveredPlates),
          0,
        );

    const takeCount = Math.min(freeSlots, vanPlates.length, needed);
    if (takeCount <= 0) {
      return 0;
    }

    const moving = vanPlates.slice(vanPlates.length - takeCount);
    const remaining = vanPlates.slice(0, vanPlates.length - takeCount);

    set({
      handsPlates: [...handsPlates, ...moving],
      vanPlates: remaining,
    });
    return takeCount;
  },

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

/**
 * Public helper for orders/next-phase modules to start navigation immediately,
 * optionally targeting a specific house door from `src/config/locations.ts`.
 */
export function setDestination(locationId: NavLocationId, doorId?: string): boolean {
  return useGameStore.getState().setDestination(locationId, doorId);
}
