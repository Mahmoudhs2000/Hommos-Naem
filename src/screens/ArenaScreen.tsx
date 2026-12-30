import { ArenaCanvas } from '@/src/components/three/arena/ArenaCanvas';
import { ArenaHud } from '@/src/components/ui/ArenaHud';

/**
 * Playable test arena screen opened from "يلا نوصّل".
 * Mounting/unmounting this screen automatically initializes and resets the physics world.
 */
export function ArenaScreen() {
  return (
    <div className="relative h-full w-full overflow-hidden">
      <ArenaCanvas />
      <ArenaHud />
    </div>
  );
}
