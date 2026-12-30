import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { SHOP_CONFIG } from '@/src/config/streetConfig';
import { PALETTE } from '@/src/config/gameConfig';
import { ArabicSignMesh } from './ArabicSignMesh';
import { HummusPlateMesh } from './HummusPlateMesh';

interface MainHummusShopProps {
  enableShadows: boolean;
}

/**
 * Damascene main hummus shop with open front, striped awning, warm glowing interior,
 * wooden serving counter displaying hummus plates, and large Arabic CanvasTexture sign:
 * "بعمرو الحمص ما اجا ناعم"
 */
export function MainHummusShop({ enableShadows }: MainHummusShopProps) {
  const [sx, , sz] = SHOP_CONFIG.position;
  const { width, depth, height } = SHOP_CONFIG;

  return (
    <group name="main_hummus_shop">
      {/* Shop structure sits flush behind the West sidewalk edge (x = -12.5) */}
      <group position={[sx - depth / 2, 0, sz]}>
        {/* Solid back & upper walls (physics collider so player/van can't pass through shop) */}
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={[depth / 2, height / 2, width / 2]}
            position={[0, height / 2, 0]}
          />
          {/* Back stone wall */}
          <mesh position={[-depth / 2 + 0.35, height / 2, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[0.7, height, width]} />
            <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.86} />
          </mesh>
          {/* Side walls */}
          <mesh position={[0, height / 2, -width / 2 + 0.35]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[depth, height, 0.7]} />
            <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.86} />
          </mesh>
          <mesh position={[0, height / 2, width / 2 - 0.35]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[depth, height, 0.7]} />
            <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.86} />
          </mesh>
        </RigidBody>

        {/* Ablaq stone courses on upper front facade */}
        <mesh position={[depth / 2 - 0.3, 5.2, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[0.65, 4.1, width]} />
          <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.85} />
        </mesh>
        <mesh position={[depth / 2 - 0.24, 4.35, 0]}>
          <boxGeometry args={[0.68, 0.32, width + 0.08]} />
          <meshStandardMaterial color="#8A6C56" roughness={0.88} />
        </mesh>
        <mesh position={[depth / 2 - 0.24, 6.25, 0]}>
          <boxGeometry args={[0.68, 0.32, width + 0.08]} />
          <meshStandardMaterial color="#8A6C56" roughness={0.88} />
        </mesh>

        {/* Rooftop parapet */}
        <mesh position={[0, height + 0.18, 0]} castShadow={enableShadows}>
          <boxGeometry args={[depth + 0.28, 0.36, width + 0.28]} />
          <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.8} />
        </mesh>

        {/* Upper Damascene wooden balcony windows */}
        {[-3.2, 0, 3.2].map((wz, i) => (
          <group key={i} position={[depth / 2 + 0.05, 5.55, wz]}>
            <mesh>
              <boxGeometry args={[0.14, 1.4, 1.1]} />
              <meshStandardMaterial color="#4A3525" roughness={0.78} />
            </mesh>
            <mesh position={[0.04, 0, 0]}>
              <boxGeometry args={[0.08, 1.12, 0.84]} />
              <meshStandardMaterial
                color="#FFD994"
                emissive="#E89B3C"
                emissiveIntensity={0.38}
                roughness={0.32}
              />
            </mesh>
          </group>
        ))}

        {/* Warm glowing open shop interior */}
        <mesh position={[-0.2, 0.08, 0]}>
          <boxGeometry args={[depth - 0.8, 0.16, width - 1.0]} />
          <meshStandardMaterial color="#B99C74" roughness={0.82} />
        </mesh>
        <mesh position={[-depth / 2 + 0.78, 1.7, 0]}>
          <boxGeometry args={[0.12, 3.3, width - 1.2]} />
          <meshStandardMaterial
            color="#F7D292"
            emissive="#E59C3C"
            emissiveIntensity={0.28}
            roughness={0.76}
          />
        </mesh>
        {/* Interior wooden shelves */}
        {[1.55, 2.35].map((sy, idx) => (
          <mesh key={idx} position={[-depth / 2 + 1.15, sy, 0]}>
            <boxGeometry args={[0.6, 0.12, width - 1.8]} />
            <meshStandardMaterial color="#6D472A" roughness={0.78} />
          </mesh>
        ))}
        {/* Hanging brass/amber pendant lamps inside the shop */}
        {[-2.8, 0, 2.8].map((lz, i) => (
          <group key={i} position={[0.9, 2.95, lz]}>
            <mesh position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.7, 6]} />
              <meshStandardMaterial color="#2C241E" roughness={0.6} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.2, 8, 8]} />
              <meshStandardMaterial
                color="#FFF0C4"
                emissive="#FFBA4F"
                emissiveIntensity={1.6}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}

        {/* Large corner shop wooden columns framing the open front */}
        {[-width / 2 + 0.45, width / 2 - 0.45].map((cz, i) => (
          <mesh key={i} position={[depth / 2 - 0.3, 1.85, cz]} castShadow={enableShadows}>
            <boxGeometry args={[0.68, 3.7, 0.68]} />
            <meshStandardMaterial color="#6B4427" roughness={0.78} />
          </mesh>
        ))}

        {/* Striped parsley-green & tahini-cream fabric awning */}
        <group position={[depth / 2 + 1.15, 3.28, 0]}>
          <mesh rotation={[0, 0, -0.32]} castShadow={enableShadows}>
            <boxGeometry args={[2.55, 0.12, width - 0.2]} />
            <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.84} />
          </mesh>
          {[-4.2, -2.1, 0, 2.1, 4.2].map((az, idx) => (
            <mesh key={idx} position={[0, 0.008, az]} rotation={[0, 0, -0.32]}>
              <boxGeometry args={[2.56, 0.126, 0.95]} />
              <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.84} />
            </mesh>
          ))}
        </group>

        {/* Main Arabic Shop Sign: "بعمرو الحمص ما اجا ناعم" */}
        <ArabicSignMesh
          text={SHOP_CONFIG.signText}
          position={[depth / 2 + 0.36, 4.28, 0]}
          rotation={[0, Math.PI / 2, 0]}
          width={9.2}
          height={1.75}
        />
      </group>

      {/* Open front wooden serving counter on the sidewalk edge */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.58, 0.55, 3.9]} position={[-10.45, 0.55, 0]} />
        <mesh position={[-10.45, 0.5, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.05, 1.0, 7.6]} />
          <meshStandardMaterial color="#7C4E2B" roughness={0.78} />
        </mesh>
        {/* Marble/cream countertop */}
        <mesh position={[-10.4, 1.03, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.22, 0.1, 7.85]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.35} metalness={0.08} />
        </mesh>
        {/* Front chickpea-gold decorative panel */}
        <mesh position={[-9.9, 0.5, 0]}>
          <boxGeometry args={[0.06, 0.72, 7.1]} />
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.72} />
        </mesh>
      </RigidBody>

      {/* Fresh 3D hummus plates lined along the counter */}
      {SHOP_CONFIG.counterPlatePositions.map((pos, idx) => (
        <HummusPlateMesh key={idx} position={pos} scale={1.1} castShadow={enableShadows} />
      ))}

      {/* Subtle floor interaction zone marker in front of the counter */}
      <mesh
        position={[SHOP_CONFIG.counterInteractPoint[0], 0.048, SHOP_CONFIG.counterInteractPoint[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[1.2, 1.38, 24]} />
        <meshBasicMaterial color={PALETTE.chickpeaGold} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
