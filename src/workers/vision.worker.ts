import { FaceLandmarker, HandLandmarker, ObjectDetector } from '@mediapipe/tasks-vision';
// runtime WASM do MediaPipe embutido no bundle (nenhuma requisição externa)
// o loader UMD é importado como módulo e registrado em self.ModuleFactory;
// com wasmLoaderPath vazio o MediaPipe pula o import() dinâmico (incompatível
// com o pipeline de módulos do Vite) e usa a factory global diretamente
import ModuleFactory from '@mediapipe-wasm/vision_wasm_internal.js';
import wasmBinaryPath from '@mediapipe-wasm/vision_wasm_internal.wasm?url';

// o runtime do MediaPipe consome e APAGA self.ModuleFactory ao instanciar
// cada task, por isso a factory é reatribuída antes de cada criação

function armModuleFactory() {
  (globalThis as { ModuleFactory?: unknown }).ModuleFactory = ModuleFactory;
}

// o loader Emscripten declara custom_dbg dentro de um bloco `if` contando com o
// hoisting de scripts clássicos (Annex B); como módulo ES (strict mode) a função
// não escapa do bloco — fornecemos o global que o código do WASM chama
(globalThis as Record<string, unknown>).custom_dbg = (text: unknown) => console.debug(text);
import { MODEL_CONFIG } from '@/models/modelConfig';
import { classifyObjectKind, translateLabel } from '@/models/cocoLabels';
import { boundingBoxFromPoints, estimateGaze, FACE_IDX, matrixToHeadPose } from '@/utils/geometry';
import type {
  DetectedObject,
  FaceResult,
  HandResult,
  Point,
  VisionFrameResult,
  WorkerRequest,
  WorkerResponse,
} from '@/models/types';

// escopo do worker com a tipagem mínima necessária (evita conflito de libs DOM/WebWorker)
const ctx = self as unknown as {
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

let faceLandmarker: FaceLandmarker | null = null;
let handLandmarker: HandLandmarker | null = null;
let objectDetector: ObjectDetector | null = null;

// últimas detecções de objetos — reaproveitadas entre execuções (throttle ~3 Hz)
let lastObjects: DetectedObject[] = [];

type WasmFileset = Parameters<typeof FaceLandmarker.createFromOptions>[0];

async function createTasks(delegate: 'GPU' | 'CPU') {
  const fileset: WasmFileset = { wasmLoaderPath: '', wasmBinaryPath };
  armModuleFactory();
  faceLandmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_CONFIG.faceLandmarker.modelPath, delegate },
    runningMode: 'VIDEO',
    numFaces: MODEL_CONFIG.faceLandmarker.numFaces,
    minFaceDetectionConfidence: MODEL_CONFIG.faceLandmarker.minDetectionConfidence,
    minTrackingConfidence: MODEL_CONFIG.faceLandmarker.minTrackingConfidence,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
  armModuleFactory();
  handLandmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_CONFIG.handLandmarker.modelPath, delegate },
    runningMode: 'VIDEO',
    numHands: MODEL_CONFIG.handLandmarker.numHands,
    minHandDetectionConfidence: MODEL_CONFIG.handLandmarker.minDetectionConfidence,
    minHandPresenceConfidence: MODEL_CONFIG.handLandmarker.minHandPresenceConfidence,
  });
  armModuleFactory();
  objectDetector = await ObjectDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_CONFIG.objectDetector.modelPath, delegate },
    runningMode: 'VIDEO',
    scoreThreshold: MODEL_CONFIG.objectDetector.scoreThreshold,
    maxResults: MODEL_CONFIG.objectDetector.maxResults,
  });
}

async function init() {
  try {
    let delegate: 'GPU' | 'CPU' = 'GPU';
    try {
      await createTasks('GPU');
    } catch {
      delegate = 'CPU';
      await createTasks('CPU');
    }
    ctx.postMessage({ type: 'ready', delegate });
  } catch (err) {
    ctx.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Falha ao carregar os modelos de IA.',
    });
  }
}

function extractFace(bitmap: ImageBitmap, timestamp: number): FaceResult | null {
  if (!faceLandmarker) return null;
  const res = faceLandmarker.detectForVideo(bitmap, timestamp);
  const lm = res.faceLandmarks[0];
  if (!lm) return null;

  const landmarks: Point[] = lm.map((p) => ({ x: p.x, y: p.y }));
  const blendshapes: Record<string, number> = {};
  for (const cat of res.faceBlendshapes[0]?.categories ?? []) {
    blendshapes[cat.categoryName] = cat.score;
  }
  const matrix = res.facialTransformationMatrixes?.[0];
  const upper = landmarks[FACE_IDX.upperLip];
  const lower = landmarks[FACE_IDX.lowerLip];

  return {
    landmarks,
    blendshapes,
    headPose: matrix ? matrixToHeadPose(matrix.data) : null,
    gaze: estimateGaze(landmarks),
    boundingBox: boundingBoxFromPoints(landmarks),
    mouthCenter: { x: (upper.x + lower.x) / 2, y: (upper.y + lower.y) / 2 },
    faceWidth: Math.hypot(
      landmarks[FACE_IDX.faceRight].x - landmarks[FACE_IDX.faceLeft].x,
      landmarks[FACE_IDX.faceRight].y - landmarks[FACE_IDX.faceLeft].y,
    ),
  };
}

function extractHands(bitmap: ImageBitmap, timestamp: number): HandResult[] {
  if (!handLandmarker) return [];
  const res = handLandmarker.detectForVideo(bitmap, timestamp);
  const hands: HandResult[] = [];
  for (let i = 0; i < res.landmarks.length; i++) {
    const top = res.handedness[i]?.[0];
    // filtro extra, independente do gate interno do modelo: descarta detecções
    // ambíguas (barba, microfone de headset etc. costumam ficar abaixo desse limiar)
    if (!top || top.score < MODEL_CONFIG.handLandmarker.minHandednessConfidence) continue;
    hands.push({
      landmarks: res.landmarks[i].map((p) => ({ x: p.x, y: p.y })),
      handedness: (top.categoryName as 'Left' | 'Right') ?? 'Right',
    });
  }
  return hands;
}

function extractObjects(bitmap: ImageBitmap, timestamp: number): DetectedObject[] {
  if (!objectDetector) return [];
  const res = objectDetector.detectForVideo(bitmap, timestamp);
  const objects: DetectedObject[] = [];
  for (const det of res.detections) {
    const cat = det.categories[0];
    const box = det.boundingBox;
    if (!cat || !box) continue;
    // ignora "person" — a pessoa em frente à câmera sempre está no quadro
    if (cat.categoryName === 'person') continue;
    objects.push({
      label: cat.categoryName,
      labelPt: translateLabel(cat.categoryName),
      score: cat.score,
      box: {
        x: box.originX / bitmap.width,
        y: box.originY / bitmap.height,
        width: box.width / bitmap.width,
        height: box.height / bitmap.height,
      },
      kind: classifyObjectKind(cat.categoryName),
    });
  }
  return objects;
}

function handleFrame(msg: Extract<WorkerRequest, { type: 'frame' }>) {
  const { bitmap, timestamp, detectObjects } = msg;
  const start = performance.now();
  try {
    const face = extractFace(bitmap, timestamp);
    const hands = extractHands(bitmap, timestamp);
    if (detectObjects) {
      lastObjects = extractObjects(bitmap, timestamp);
    }
    const result: VisionFrameResult = {
      timestamp,
      face,
      hands,
      objects: lastObjects,
      inferenceMs: performance.now() - start,
    };
    ctx.postMessage({ type: 'result', result });
  } catch (err) {
    ctx.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Falha ao processar o frame.',
    });
  } finally {
    bitmap.close();
  }
}

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    void init();
  } else if (msg.type === 'frame') {
    handleFrame(msg);
  }
};
