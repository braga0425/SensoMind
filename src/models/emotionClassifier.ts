import { EMOTION_CONFIG } from './modelConfig';
import type { EmotionLabel, EmotionResult, EmotionScores } from './types';

/**
 * contrato de um backend de classificação de expressões faciais
 * permite substituir a heurística por um modelo dedicado (ex.: ONNX)
 * sem alterar o restante da aplicação
 */
export interface EmotionBackend {
  readonly name: string;
  classify(blendshapes: Record<string, number>): EmotionScores;
}

const avg = (...values: number[]) =>
  values.reduce((acc, v) => acc + v, 0) / Math.max(values.length, 1);

/**
 * classificador baseado nos 52 blendshapes do MediaPipe Face Landmarker
 * combina unidades de ação faciais de boca e olhos associadas a sorriso;
 * o restante da ativação é atribuído à neutra
 */
export class BlendshapeEmotionClassifier implements EmotionBackend {
  readonly name = 'blendshapes-heuristic';

  classify(bs: Record<string, number>): EmotionScores {
    const get = (key: string) => bs[key] ?? 0;

    const smile = avg(get('mouthSmileLeft'), get('mouthSmileRight'));
    const cheek = avg(get('cheekSquintLeft'), get('cheekSquintRight'));
    // eyeSquint: o "sorriso Duchenne" (genuíno) contrai os olhos, não só a boca, um
    // sorriso apenas de boca pontua mais baixo
    const eyeSquint = avg(get('eyeSquintLeft'), get('eyeSquintRight'));

    const happyRaw = Math.min(1, smile * 1.25 + cheek * 0.2 + eyeSquint * 0.25);
    const neutralRaw = Math.max(0.05, 1 - happyRaw);

    const sum = happyRaw + neutralRaw;
    return { happy: happyRaw / sum, neutral: neutralRaw / sum };
  }
}

export class EmotionSmoother {
  private smoothed: EmotionScores | null = null;
  private dominant: EmotionLabel = 'neutral';
  private lastTime = 0;

  update(scores: EmotionScores, timestamp: number): EmotionResult {
    if (!this.smoothed) {
      this.smoothed = { ...scores };
      this.lastTime = timestamp;
    } else {
      const dt = Math.max(1, timestamp - this.lastTime);
      this.lastTime = timestamp;
      const alpha = 1 - Math.exp(-dt / EMOTION_CONFIG.smoothingTauMs);
      this.smoothed = {
        happy: this.smoothed.happy + alpha * (scores.happy - this.smoothed.happy),
        neutral: this.smoothed.neutral + alpha * (scores.neutral - this.smoothed.neutral),
      };
    }

    const s = this.smoothed;
    const entries: Array<[EmotionLabel, number]> = [
      ['happy', s.happy],
      ['neutral', s.neutral],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    const [topLabel, topScore] = entries[0];
    if (topLabel !== this.dominant && topScore > s[this.dominant] + EMOTION_CONFIG.hysteresis) {
      this.dominant = topLabel;
    }

    return {
      scores: { ...s },
      dominant: this.dominant,
      confidence: s[this.dominant],
    };
  }

  reset() {
    this.smoothed = null;
    this.dominant = 'neutral';
  }
}

export const EMOTION_LABELS_PT: Record<EmotionLabel, string> = {
  happy: 'Feliz',
  neutral: 'Neutro/Triste',
};

export const EMOTION_EMOJI: Record<EmotionLabel, string> = {
  happy: '😊',
  neutral: '😐',
};
