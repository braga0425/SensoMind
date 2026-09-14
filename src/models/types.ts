// tipos compartilhados entre o worker de visão, os serviços de análise e a UI

export type EmotionLabel = 'happy' | 'neutral';

export interface EmotionScores {
  happy: number;
  neutral: number;
}

export interface EmotionResult {
  scores: EmotionScores;
  dominant: EmotionLabel;
  // confiança (0–1) da emoção dominante
  confidence: number;
}

// ponto normalizado no espaço da imagem ([0,1] em x e y)
export interface Point {
  x: number;
  y: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ângulos da cabeça em graus
export interface HeadPose {
  yaw: number;
  pitch: number;
  roll: number;
}

export type GazeLabel = 'centro' | 'esquerda' | 'direita' | 'cima' | 'baixo';

export interface FaceResult {
  landmarks: Point[];
  blendshapes: Record<string, number>;
  headPose: HeadPose | null;
  gaze: GazeLabel;
  boundingBox: BoundingBox;
  mouthCenter: Point;
  // largura do rosto normalizada, usada como escala nas heurísticas
  faceWidth: number;
}

export interface HandResult {
  landmarks: Point[];
  handedness: 'Left' | 'Right';
}

export type ObjectKind = 'food' | 'drink' | 'utensil' | 'other';

export interface DetectedObject {
  // rótulo original COCO (en)
  label: string;
  // rótulo traduzido para exibição
  labelPt: string;
  score: number;
  box: BoundingBox;
  kind: ObjectKind;
}

// resultado consolidado de um frame processado pelo worker
export interface VisionFrameResult {
  timestamp: number;
  face: FaceResult | null;
  hands: HandResult[];
  objects: DetectedObject[];
  inferenceMs: number;
}

export type BehaviorState = 'idle' | 'hand-near-mouth' | 'eating' | 'drinking';

export interface BehaviorSnapshot {
  state: BehaviorState;
  // objeto associado ao evento ativo (alimento ou bebida)
  activeObject: DetectedObject | null;
  handNearMouth: boolean;
  // há quanto tempo (ms) o estado atual está ativo
  stateSinceMs: number;
}

export type TimelineEventType =
  | 'emotion-change'
  | 'eating-start'
  | 'eating-end'
  | 'drinking-start'
  | 'drinking-end'
  | 'context'
  | 'session-start';

export interface TimelineEvent {
  id: string;
  timestamp: number;
  type: TimelineEventType;
  emoji: string;
  label: string;
  emotion?: EmotionLabel;
  objectLabel?: string;
  confidence?: number;
}

// amostra periódica de emoção usada para estatísticas e exportação
export interface EmotionSample {
  timestamp: number;
  // duração real coberta pela amostra (ms), limitada para tolerar pausas
  dtMs: number;
  scores: EmotionScores;
  dominant: EmotionLabel;
  behavior: BehaviorState;
}

export interface SessionStats {
  totalMs: number;
  emotionMs: Record<EmotionLabel, number>;
  dominant: EmotionLabel | null;
  // tempo (ms) que cada emoção esteve ativa durante a sessão
  // série temporal (reamostrada) para o gráfico de linhas/área
  series: Array<{ t: number } & EmotionScores>;
}

// pacote emitido pelo pipeline a cada frame analisado (consumido pela UI)
export interface AnalysisUpdate {
  frame: VisionFrameResult;
  // null quando nenhum rosto foi detectado
  emotion: EmotionResult | null;
  behavior: BehaviorSnapshot;
  // frase de contexto ("Expressão estimada: ...") quando há evento ativo
  contextText: string | null;
  fps: number;
}

// protocolo do worker

export interface WorkerInitMessage {
  type: 'init';
}

export interface WorkerFrameMessage {
  type: 'frame';
  bitmap: ImageBitmap;
  timestamp: number;
  // o throttle da detecção de objetos é decidido no main thread
  detectObjects: boolean;
}

export type WorkerRequest = WorkerInitMessage | WorkerFrameMessage;

export type WorkerResponse =
  | { type: 'ready'; delegate: 'GPU' | 'CPU' }
  | { type: 'result'; result: VisionFrameResult }
  | { type: 'error'; message: string };
