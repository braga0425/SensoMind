import type { BoundingBox, GazeLabel, HeadPose, Point } from '@/models/types';

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function boundingBoxFromPoints(points: Point[]): BoundingBox {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

const toDegrees = (rad: number) => (rad * 180) / Math.PI;

// extrai yaw/pitch/roll (graus) da matriz de transformação facial 4x4
// (column-major) retornada pelo MediaPipe Face Landmarker

export function matrixToHeadPose(data: ArrayLike<number>): HeadPose {
  // element(row, col) = data[col * 4 + row]
  const r02 = data[8];
  const r12 = data[9];
  const r22 = data[10];
  const r10 = data[1];
  const r11 = data[5];
  return {
    yaw: toDegrees(Math.atan2(r02, r22)),
    pitch: toDegrees(Math.asin(Math.max(-1, Math.min(1, -r12)))),
    roll: toDegrees(Math.atan2(r10, r11)),
  };
}

// índices de landmarks do Face Landmarker usados nas heurísticas
export const FACE_IDX = {
  upperLip: 13,
  lowerLip: 14,
  faceLeft: 234,
  faceRight: 454,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  leftEyeTop: 159,
  leftEyeBottom: 145,
  rightEyeInner: 362,
  rightEyeOuter: 263,
  rightEyeTop: 386,
  rightEyeBottom: 374,
  leftIris: 468,
  rightIris: 473,
} as const;

/**
 * estima a direção do olhar a partir da posição das íris em relação
 * aos cantos e pálpebras dos olhos
 * os rótulos assumem exibição espelhada (como o usuário se vê na tela)
 */
export function estimateGaze(lm: Point[]): GazeLabel {
  if (lm.length <= FACE_IDX.rightIris) return 'centro';

  const hRatio = (iris: Point, inner: Point, outer: Point) =>
    (iris.x - Math.min(inner.x, outer.x)) / Math.max(Math.abs(outer.x - inner.x), 1e-6);
  const vRatio = (iris: Point, top: Point, bottom: Point) =>
    (iris.y - top.y) / Math.max(bottom.y - top.y, 1e-6);

  const h =
    (hRatio(lm[FACE_IDX.leftIris], lm[FACE_IDX.leftEyeOuter], lm[FACE_IDX.leftEyeInner]) +
      hRatio(lm[FACE_IDX.rightIris], lm[FACE_IDX.rightEyeInner], lm[FACE_IDX.rightEyeOuter])) /
    2;
  const v =
    (vRatio(lm[FACE_IDX.leftIris], lm[FACE_IDX.leftEyeTop], lm[FACE_IDX.leftEyeBottom]) +
      vRatio(lm[FACE_IDX.rightIris], lm[FACE_IDX.rightEyeTop], lm[FACE_IDX.rightEyeBottom])) /
    2;

  if (v < 0.32) return 'cima';
  if (v > 0.72) return 'baixo';
  // exibição espelhada: íris deslocada para a esquerda da imagem = usuário olhando à direita dele
  if (h < 0.42) return 'direita';
  if (h > 0.58) return 'esquerda';
  return 'centro';
}

export function boxCenter(box: BoundingBox): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
