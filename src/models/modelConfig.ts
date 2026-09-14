/**
 * configuração central dos modelos de IA
 * trocar um modelo (ex.: outro detector de objetos) exige apenas
 * atualizar os caminhos/opções aqui e, se necessário, o adaptador no worker
 */
export const MODEL_CONFIG = {
  faceLandmarker: {
    modelPath: '/models/face_landmarker.task',
    numFaces: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  },
  handLandmarker: {
    modelPath: '/models/hand_landmarker.task',
    numHands: 2,
    // bem mais alto que o padrão (0.5) — objetos perto do rosto (ex.: microfone de
    // headset, barba) estavam sendo confundidos com uma mão mesmo em 0.65
    minDetectionConfidence: 0.78,
    // confiança de que a região detectada realmente contém uma mão (pós-detecção)
    minHandPresenceConfidence: 0.72,
    // segundo filtro independente: descarta mãos cuja classificação esquerda/direita
    // teve baixa confiança, falsos positivos tendem a ser ambíguos nesse critério
    minHandednessConfidence: 0.6,
  },
  objectDetector: {
    /** usa Lite2 em vez de Lite0, bem mais preciso (mAP COCO ~35 vs ~26), ao custo de um
     *  modelo maior (~12 MB vs ~7 MB)
     *  reduz classificações claramente erradas (ex.: fruta redonda identificada como
     *  banana), embora classes fora do vocabulário COCO
     *  (limão/lima não existem nele) continuem sendo aproximadas pela mais parecida */
    modelPath: '/models/efficientdet_lite2.tflite',
    scoreThreshold: 0.35,
    maxResults: 6,
    // intervalo mínimo entre inferências de objetos (throttle no main thread)
    intervalMs: 350,
  },
} as const;

// parâmetros das heurísticas de comportamento
export const BEHAVIOR_CONFIG = {
  // distância mão <-> boca como fração da largura do rosto
  nearMouthRatio: 0.32,
  // tempo mínimo (ms) de mão perto da boca para iniciar um evento
  sustainMs: 600,
  // tempo (ms) sem proximidade para encerrar um evento
  releaseMs: 1500,
  // tempo (ms) mantendo o último objeto visto como contexto do evento
  objectMemoryMs: 2500,
} as const;

// parâmetros do classificador/suavização de emoções
export const EMOTION_CONFIG = {
  // constante de tempo (ms) da média móvel exponencial
  smoothingTauMs: 450,
  // margem de histerese para trocar a emoção dominante
  hysteresis: 0.05,
} as const;
