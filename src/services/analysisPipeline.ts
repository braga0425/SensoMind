import {
  BlendshapeEmotionClassifier,
  EmotionSmoother,
  EMOTION_EMOJI,
  EMOTION_LABELS_PT,
  type EmotionBackend,
} from '@/models/emotionClassifier';
import { uid } from '@/utils/id';
import { BehaviorEngine } from './behaviorEngine';
import { CorrelationEngine } from './correlationEngine';
import { eventBus } from './eventBus';
import { computeStats } from './statsService';
import type { StorageService, StoredSample } from './storageService';
import type {
  EmotionLabel,
  EmotionResult,
  SessionStats,
  TimelineEvent,
  VisionFrameResult,
} from '@/models/types';

// frequência de amostragem para estatísticas/exportação (2 Hz)
const SAMPLE_INTERVAL_MS = 500;
// intervalo mínimo entre eventos de mudança de emoção na linha do tempo
const EMOTION_EVENT_MIN_MS = 2500;
// limite superior do dt de uma amostra (tolera pausas/aba em segundo plano)
const MAX_SAMPLE_DT_MS = 1500;

/**
 * orquestra a análise de cada frame vindo do worker de visão:
 * emoção -> comportamento -> correlação -> amostragem/persistência -> eventos
 * o backend de emoções é injetável (arquitetura plugável)
 */
export class AnalysisPipeline {
  private smoother = new EmotionSmoother();
  private behaviorEngine = new BehaviorEngine();
  private correlationEngine = new CorrelationEngine();
  private samples: StoredSample[] = [];
  private lastSampleTime = 0;
  private lastDominant: EmotionLabel | null = null;
  private lastEmotionEventTime = 0;
  private fps = 0;
  private lastFrameTs = 0;

  constructor(
    private storage: StorageService,
    private classifier: EmotionBackend = new BlendshapeEmotionClassifier(),
  ) {}

  // restaura amostras persistidas de sessões anteriores
  seedHistory(samples: StoredSample[]): void {
    this.samples = [...samples, ...this.samples];
  }

  private emitEvent = (partial: Omit<TimelineEvent, 'id'>): void => {
    const event: TimelineEvent = { ...partial, id: uid() };
    this.storage.addEvent(event);
    eventBus.emit('timeline:event', event);
  };

  handleFrame(frame: VisionFrameResult): void {
    if (this.lastFrameTs > 0) {
      const instant = 1000 / Math.max(frame.timestamp - this.lastFrameTs, 1);
      this.fps = this.fps > 0 ? this.fps * 0.9 + instant * 0.1 : instant;
    }
    this.lastFrameTs = frame.timestamp;

    let emotion: EmotionResult | null = null;
    if (frame.face) {
      emotion = this.smoother.update(
        this.classifier.classify(frame.face.blendshapes),
        frame.timestamp,
      );
    }

    const behavior = this.behaviorEngine.update(frame, this.emitEvent);
    const contextText = this.correlationEngine.update(emotion, behavior, this.emitEvent);

    if (emotion) {
      this.maybeEmitEmotionChange(emotion, behavior.state);
      this.maybeSample(frame.timestamp, emotion, behavior.state);
    }

    eventBus.emit('analysis:update', { frame, emotion, behavior, contextText, fps: this.fps });
  }

  private maybeEmitEmotionChange(emotion: EmotionResult, state: string): void {
    if (emotion.dominant === this.lastDominant) return;
    const now = Date.now();
    if (now - this.lastEmotionEventTime < EMOTION_EVENT_MIN_MS) return;
    // durante comer/beber o evento de contexto já registra a emoção
    if (state !== 'eating' && state !== 'drinking') {
      this.emitEvent({
        timestamp: now,
        type: 'emotion-change',
        emoji: EMOTION_EMOJI[emotion.dominant],
        label: EMOTION_LABELS_PT[emotion.dominant],
        emotion: emotion.dominant,
        confidence: emotion.confidence,
      });
    }
    this.lastDominant = emotion.dominant;
    this.lastEmotionEventTime = now;
  }

  private maybeSample(
    frameTs: number,
    emotion: EmotionResult,
    behavior: StoredSample['behavior'],
  ): void {
    if (frameTs - this.lastSampleTime < SAMPLE_INTERVAL_MS) return;
    const dtMs =
      this.lastSampleTime > 0
        ? Math.min(frameTs - this.lastSampleTime, MAX_SAMPLE_DT_MS)
        : SAMPLE_INTERVAL_MS;
    this.lastSampleTime = frameTs;
    const sample: StoredSample = {
      sessionId: this.storage.sessionId,
      t: Date.now(),
      dtMs,
      happy: emotion.scores.happy,
      neutral: emotion.scores.neutral,
      dominant: emotion.dominant,
      behavior,
    };
    this.samples.push(sample);
    this.storage.addSample(sample);
  }

  getStats(): SessionStats {
    return computeStats(this.samples);
  }

  getSamples(): StoredSample[] {
    return this.samples;
  }

  clearHistory(): void {
    this.samples = [];
    this.lastSampleTime = 0;
    this.lastDominant = null;
    this.behaviorEngine.reset();
    this.correlationEngine.reset();
  }
}
