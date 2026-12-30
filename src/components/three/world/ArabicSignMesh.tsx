import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';

interface ArabicSignMeshProps {
  text: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
}

/**
 * Renders connected right-to-left Arabic typography onto a sharp CanvasTexture
 * AFTER ensuring the bundled Lalezar webfont has finished loading.
 */
export function ArabicSignMesh({
  text,
  position,
  rotation = [0, 0, 0],
  width = 8.4,
  height = 1.65,
}: ArabicSignMeshProps) {
  const { gl } = useThree();
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    let disposed = false;
    let createdTex: THREE.CanvasTexture | null = null;

    async function buildSignTexture() {
      // Wait for Lalezar font to load so Arabic letters shape cleanly
      if (typeof document !== 'undefined' && document.fonts) {
        try {
          await document.fonts.load('400 84px "Lalezar"');
          await document.fonts.ready;
        } catch {
          // Proceed with fallback font if font API rejects
        }
      }
      if (disposed) {
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 224;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      // Warm cream hand-painted enamel sign background
      ctx.fillStyle = PALETTE.tahiniCream;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle painted border bands
      ctx.strokeStyle = PALETTE.paprikaRed;
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, canvas.width - 22, canvas.height - 22);

      ctx.strokeStyle = PALETTE.chickpeaGold;
      ctx.lineWidth = 8;
      ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

      // Decorative green corner dots
      ctx.fillStyle = PALETTE.parsleyGreen;
      const dots = [
        [52, 52],
        [canvas.width - 52, 52],
        [52, canvas.height - 52],
        [canvas.width - 52, canvas.height - 52],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw connected Arabic RTL text
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 84px "Lalezar", "Tajawal", sans-serif';

      // Crisp painted drop shadow
      ctx.fillStyle = PALETTE.paprikaRed;
      ctx.fillText(text, canvas.width / 2 + 4, canvas.height / 2 + 8);

      ctx.fillStyle = PALETTE.nightBlue;
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = gl.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;
      createdTex = tex;

      if (!disposed) {
        setTexture(tex);
      } else {
        tex.dispose();
      }
    }

    void buildSignTexture();

    return () => {
      disposed = true;
      if (createdTex) {
        createdTex.dispose();
      }
    };
  }, [text, gl]);

  return (
    <group position={position} rotation={rotation}>
      {/* Backing wooden signboard */}
      <mesh position={[0, 0, -0.09]} castShadow>
        <boxGeometry args={[width + 0.24, height + 0.24, 0.16]} />
        <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.68} />
      </mesh>
      {/* Front Arabic painted face */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={texture ?? undefined}
          color={texture ? '#FFFFFF' : PALETTE.tahiniCream}
          roughness={0.55}
          metalness={0.02}
        />
      </mesh>
    </group>
  );
}
