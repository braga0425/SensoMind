import { EMOTION_EMOJI, EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import type { BehaviorSnapshot, EmotionResult, TimelineEvent } from '@/models/types';
import type { EventEmitter } from './behaviorEngine';

const EMOTION_GERUND: Record<string, string> = {
  happy: 'sorrindo',
  neutral: 'com expressão neutra',
};

// intervalo mínimo entre eventos de contexto repetidos
const CONTEXT_THROTTLE_MS = 4000;

/**
 * correlaciona a expressão facial estimada com o evento alimentar ativo,
 * produzindo frases como "sorrindo enquanto come pizza"
 * sempre apresentado como estimativa — nunca como estado emocional real
 */
export class CorrelationEngine {
  private lastKey = '';
  private lastEmitTime = 0;

  update(
    emotion: EmotionResult | null,
    behavior: BehaviorSnapshot,
    emit: EventEmitter,
  ): string | null {
    if (!emotion) return null;
    if (behavior.state !== 'eating' && behavior.state !== 'drinking') {
      this.lastKey = '';
      return null;
    }

    const verb = behavior.state === 'eating' ? 'come' : 'bebe';
    const objectPart = behavior.activeObject ? ` ${behavior.activeObject.labelPt}` : '';
    const gerund = EMOTION_GERUND[emotion.dominant];
    const contextText = `Expressão estimada: ${gerund} enquanto ${verb}${objectPart}`;

    const key = `${emotion.dominant}|${behavior.state}|${behavior.activeObject?.labelPt ?? ''}`;
    const now = Date.now();
    if (key !== this.lastKey && now - this.lastEmitTime > CONTEXT_THROTTLE_MS) {
      this.lastKey = key;
      this.lastEmitTime = now;
      const action = behavior.state === 'eating' ? 'comendo' : 'bebendo';
      const event: Omit<TimelineEvent, 'id'> = {
        timestamp: now,
        type: 'context',
        emoji: EMOTION_EMOJI[emotion.dominant],
        label: `${EMOTION_LABELS_PT[emotion.dominant]} ${action}${objectPart}`,
        emotion: emotion.dominant,
        objectLabel: behavior.activeObject?.labelPt,
        confidence: emotion.confidence,
      };
      emit(event);
    }

    return contextText;
  }

  reset() {
    this.lastKey = '';
    this.lastEmitTime = 0;
  }
}
