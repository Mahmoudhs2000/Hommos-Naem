export type DifficultyId = 'medium';

export interface DifficultyConfig {
  id: DifficultyId;
  inventory: {
    maxHandsPlates: number;
    maxVanPlates: number;
  };
  onFoot: {
    maxSpeed: number;
    acceleration: number;
    deceleration: number;
    stopSpeedThreshold: number;
    turnDamping: number;
    enterVanDistance: number;
    vanBackDoorDistance: number;
    shopCounterDistance: number;
  };
  driving: {
    maxForwardSpeed: number;
    maxReverseSpeed: number;
    acceleration: number;
    brakeDeceleration: number;
    reverseAcceleration: number;
    rollingFriction: number;
    maxTurnRate: number;
    minSpeedForSteer: number;
    fullSteerSpeed: number;
    visualBodyRoll: number;
    visualBodyPitch: number;
    visualTiltDamping: number;
    exitMaxSpeed: number;
    exitWallMargin: number;
    exitClearanceRadius: number;
    mass: number;
    turbo: {
      maxForwardSpeed: number;
      accelerationMultiplier: number;
      steerMultiplier: number;
      durationSec: number;
      rechargeSec: number;
      releaseGraceSec: number;
      fovBoost: number;
      fovDamping: number;
      minForwardSpeed: number;
    };
  };
  orders: {
    maxActive: number;
    firstOrderDelaySec: number;
    nextOrderMinDelaySec: number;
    nextOrderMaxDelaySec: number;
    emptyQueueDelaySec: number;
    farmWeight: number;
    neighborhoodWeight: number;
    quantityBuckets: readonly { min: number; max: number; weight: number }[];
    timeLimit: {
      speedFactor: number;
      secondsPerPairOfPlates: number;
      bufferSeconds: number;
      multiplier: number;
      roundUpStepSec: number;
      warningSeconds: number;
    };
    interactDistance: number;
    defaultMarketPrice: number;
    minMarketPrice: number;
    enableDebugSpawnButton: boolean;
  };
}

/**
 * Driving and gameplay tuning presets.
 * Currently defines only "medium"; structured so "easy" and "hard" can be added later.
 */
export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyConfig> = {
  medium: {
    id: 'medium',
    inventory: {
      maxHandsPlates: 2,
      maxVanPlates: 10,
    },
    onFoot: {
      maxSpeed: 6.4,
      acceleration: 20.0,
      deceleration: 26.0,
      stopSpeedThreshold: 0.08,
      turnDamping: 13.0,
      enterVanDistance: 3.1,
      vanBackDoorDistance: 3.1,
      shopCounterDistance: 3.2,
    },
    driving: {
      maxForwardSpeed: 18.5,
      maxReverseSpeed: 7.5,
      acceleration: 12.5,
      brakeDeceleration: 21.0,
      reverseAcceleration: 8.5,
      rollingFriction: 6.2,
      maxTurnRate: 2.15,
      minSpeedForSteer: 0.35,
      fullSteerSpeed: 6.5,
      visualBodyRoll: 0.055,
      visualBodyPitch: 0.032,
      visualTiltDamping: 8.0,
      exitMaxSpeed: 1.25,
      exitWallMargin: 1.6,
      exitClearanceRadius: 0.65,
      mass: 24,
      turbo: {
        maxForwardSpeed: 28.0,
        accelerationMultiplier: 1.75,
        steerMultiplier: 0.72,
        durationSec: 3.0,
        rechargeSec: 5.0,
        releaseGraceSec: 0.6,
        fovBoost: 8.5,
        fovDamping: 6.0,
        minForwardSpeed: 0.25,
      },
    },
    orders: {
      maxActive: 3,
      firstOrderDelaySec: 10,
      nextOrderMinDelaySec: 60,
      nextOrderMaxDelaySec: 100,
      emptyQueueDelaySec: 10,
      farmWeight: 0.35,
      neighborhoodWeight: 1.0,
      quantityBuckets: [
        { min: 1, max: 2, weight: 40 },
        { min: 3, max: 4, weight: 30 },
        { min: 5, max: 6, weight: 18 },
        { min: 7, max: 8, weight: 9 },
        { min: 9, max: 10, weight: 3 },
      ],
      timeLimit: {
        speedFactor: 0.6,
        secondsPerPairOfPlates: 16,
        bufferSeconds: 60,
        multiplier: 1.25,
        roundUpStepSec: 30,
        warningSeconds: 30,
      },
      interactDistance: 3.8,
      defaultMarketPrice: 150,
      minMarketPrice: 1,
      enableDebugSpawnButton: true,
    },
  },
};

export const ACTIVE_DIFFICULTY: DifficultyId = 'medium';

export function getDifficultyConfig(
  id: DifficultyId = ACTIVE_DIFFICULTY,
): DifficultyConfig {
  return DIFFICULTY_PRESETS[id];
}
