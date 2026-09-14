import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { eventBus } from '@/services/eventBus';
import { useSettings, type OverlaySettings } from '@/context/SettingsContext';
import { OVERLAY_ELEMENT_ID } from '@/hooks/useScreenshot';
import { distance } from '@/utils/geometry';
import type { AnalysisUpdate, DetectedObject, Point } from '@/models/types';

// conexões entre landmarks da mão (esqueleto do Hand Landmarker)
const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

const FINGERTIPS = [4, 8, 12];

const COLORS = {
  face: 'rgba(45, 212, 191, 0.55)',
  mouth: 'rgba(251, 191, 36, 0.95)',
  hand: 'rgba(96, 165, 250, 0.9)',
  handJoint: 'rgba(255, 255, 255, 0.9)',
  proximity: 'rgba(251, 191, 36, 0.9)',
  boxFood: '#eda100',
  boxDrink: '#3987e5',
  boxOther: 'rgba(148, 163, 184, 0.8)',
};

/**
 * canvas sobreposto ao vídeo que desenha as detecções em tempo real
 * ele le o último resultado via ref (fora do estado React) e renderiza
 * em requestAnimationFrame, espelhando as coordenadas manualmente
 * para acompanhar o vídeo espelhado sem inverter os textos
 */
export function OverlayCanvas({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latestRef = useRef<AnalysisUpdate | null>(null);
  const { overlay } = useSettings();
  const overlayRef = useRef<OverlaySettings>(overlay);
  overlayRef.current = overlay;

  useEffect(() => eventBus.on('analysis:update', (u) => (latestRef.current = u)), []);

  useEffect(() => {
    let rafId = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
      }
      ctx.clearRect(0, 0, vw, vh);

      const update = latestRef.current;
      if (!update) return;
      const { frame, behavior } = update;
      const settings = overlayRef.current;

      // espelha apenas coordenadas (textos permanecem legíveis)
      const mx = (x: number) => vw - x * vw;
      const my = (y: number) => y * vh;

      if (settings.face && frame.face) {
        ctx.fillStyle = COLORS.face;
        for (const p of frame.face.landmarks) {
          ctx.fillRect(mx(p.x) - 1, my(p.y) - 1, 2, 2);
        }
        const mouth = frame.face.mouthCenter;
        ctx.fillStyle = COLORS.mouth;
        ctx.beginPath();
        ctx.arc(mx(mouth.x), my(mouth.y), 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (settings.hands) {
        for (const hand of frame.hands) {
          ctx.strokeStyle = COLORS.hand;
          ctx.lineWidth = 2;
          for (const [a, b] of HAND_CONNECTIONS) {
            const pa = hand.landmarks[a];
            const pb = hand.landmarks[b];
            if (!pa || !pb) continue;
            ctx.beginPath();
            ctx.moveTo(mx(pa.x), my(pa.y));
            ctx.lineTo(mx(pb.x), my(pb.y));
            ctx.stroke();
          }
          ctx.fillStyle = COLORS.handJoint;
          for (const p of hand.landmarks) {
            ctx.beginPath();
            ctx.arc(mx(p.x), my(p.y), 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // linha mão <-> boca quando há proximidade
      if (behavior.handNearMouth && frame.face && frame.hands.length > 0) {
        const mouth = frame.face.mouthCenter;
        let nearest: Point | null = null;
        let best = Infinity;
        for (const hand of frame.hands) {
          for (const i of FINGERTIPS) {
            const tip = hand.landmarks[i];
            if (!tip) continue;
            const d = distance(tip, mouth);
            if (d < best) {
              best = d;
              nearest = tip;
            }
          }
        }
        if (nearest) {
          ctx.strokeStyle = COLORS.proximity;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(mx(nearest.x), my(nearest.y));
          ctx.lineTo(mx(mouth.x), my(mouth.y));
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (settings.objects) {
        for (const obj of frame.objects) {
          drawObjectBox(ctx, obj, vw, vh);
        }
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [videoRef]);

  return (
    <canvas
      id={OVERLAY_ELEMENT_ID}
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
    />
  );
}

function drawObjectBox(ctx: CanvasRenderingContext2D, obj: DetectedObject, vw: number, vh: number) {
  const color =
    obj.kind === 'drink'
      ? COLORS.boxDrink
      : obj.kind === 'other'
        ? COLORS.boxOther
        : COLORS.boxFood;
  // caixa espelhada: x' = vw - (x + largura)
  const x = vw - (obj.box.x + obj.box.width) * vw;
  const y = obj.box.y * vh;
  const w = obj.box.width * vw;
  const h = obj.box.height * vh;

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);

  const label = `${obj.labelPt} ${(obj.score * 100).toFixed(0)}%`;
  ctx.font = '600 15px system-ui, sans-serif';
  const metrics = ctx.measureText(label);
  const pad = 6;
  const ly = Math.max(y - 24, 0);
  ctx.fillStyle = color;
  ctx.fillRect(x - 1, ly, metrics.width + pad * 2, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x - 1 + pad, ly + 17);
}
