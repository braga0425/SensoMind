import { BEHAVIOR_CONFIG } from '@/models/modelConfig';
import { objectEmoji } from '@/models/cocoLabels';
import { boxCenter, distance } from '@/utils/geometry';
import type {
  BehaviorSnapshot,
  BehaviorState,
  DetectedObject,
  TimelineEvent,
  VisionFrameResult,
} from '@/models/types';

export type EventEmitter = (event: Omit<TimelineEvent, 'id'>) => void;

// índices das pontas dos dedos no Hand Landmarker (polegar, indicador, médio)
const FINGERTIPS = [4, 8, 12];

// máquina de estados que reconhece eventos de comer/beber a partir de:
// proximidade mão <-> boca (sustentada) + objeto relevante detectado no quadro

export class BehaviorEngine {
  private state: BehaviorState = 'idle';
  private stateSince = 0;
  private nearSince: number | null = null;
  private lastNearTime = 0;
  private lastRelevantObject: { obj: DetectedObject; seenAt: number } | null = null;
  private activeObject: DetectedObject | null = null;

  update(frame: VisionFrameResult, emit: EventEmitter): BehaviorSnapshot {
    const t = frame.timestamp;
    const face = frame.face;

    // 1. proximidade mão <-> boca (normalizada pela largura do rosto)
    let near = false;
    if (face && frame.hands.length > 0) {
      const threshold = face.faceWidth * BEHAVIOR_CONFIG.nearMouthRatio;
      near = frame.hands.some((hand) =>
        FINGERTIPS.some((i) => {
          const tip = hand.landmarks[i];
          return tip && distance(tip, face.mouthCenter) < threshold;
        }),
      );
    }
    if (near) {
      this.nearSince ??= t;
      this.lastNearTime = t;
    } else if (this.nearSince !== null && t - this.lastNearTime > BEHAVIOR_CONFIG.releaseMs) {
      this.nearSince = null;
    }

    // 2. memoriza o objeto relevante mais próximo da boca (tolerante ao throttle do detector)
    const relevant = frame.objects.filter((o) => o.kind !== 'other');
    if (relevant.length > 0) {
      let target = relevant[0];
      if (face) {
        let best = Infinity;
        for (const obj of relevant) {
          const d = distance(boxCenter(obj.box), face.mouthCenter);
          if (d < best) {
            best = d;
            target = obj;
          }
        }
      }
      this.lastRelevantObject = { obj: target, seenAt: t };
    } else if (
      this.lastRelevantObject &&
      t - this.lastRelevantObject.seenAt > BEHAVIOR_CONFIG.objectMemoryMs
    ) {
      this.lastRelevantObject = null;
    }

    // 3. decide o estado alvo
    let target: BehaviorState = 'idle';
    if (this.nearSince !== null && t - this.nearSince >= BEHAVIOR_CONFIG.sustainMs) {
      const obj = this.lastRelevantObject?.obj ?? null;
      if (obj?.kind === 'drink') target = 'drinking';
      else if (obj && (obj.kind === 'food' || obj.kind === 'utensil')) target = 'eating';
      else target = 'hand-near-mouth';
    }

    // 4. transições geram eventos na linha do tempo
    if (target !== this.state) {
      this.emitTransition(target, emit);
      this.state = target;
      this.stateSince = t;
      this.activeObject =
        target === 'eating' || target === 'drinking'
          ? (this.lastRelevantObject?.obj ?? null)
          : null;
    }

    return {
      state: this.state,
      activeObject: this.activeObject,
      handNearMouth: near,
      stateSinceMs: t - this.stateSince,
    };
  }

  private emitTransition(next: BehaviorState, emit: EventEmitter) {
    const now = Date.now();
    const obj = this.lastRelevantObject?.obj ?? this.activeObject;

    if (this.state === 'eating') {
      emit({ timestamp: now, type: 'eating-end', emoji: '🍽️', label: 'Terminou de comer' });
    } else if (this.state === 'drinking') {
      emit({ timestamp: now, type: 'drinking-end', emoji: '🥤', label: 'Terminou de beber' });
    }

    if (next === 'eating' && obj) {
      emit({
        timestamp: now,
        type: 'eating-start',
        emoji: objectEmoji(obj.label, obj.kind),
        label: `Começou a comer — ${obj.labelPt}`,
        objectLabel: obj.labelPt,
        confidence: obj.score,
      });
    } else if (next === 'drinking' && obj) {
      emit({
        timestamp: now,
        type: 'drinking-start',
        emoji: objectEmoji(obj.label, obj.kind),
        label: `Começou a beber — ${obj.labelPt}`,
        objectLabel: obj.labelPt,
        confidence: obj.score,
      });
    }
  }

  reset() {
    this.state = 'idle';
    this.stateSince = 0;
    this.nearSince = null;
    this.lastRelevantObject = null;
    this.activeObject = null;
  }
}

export const BEHAVIOR_LABELS_PT: Record<BehaviorState, string> = {
  idle: 'Sem atividade',
  'hand-near-mouth': 'Mão próxima à boca',
  eating: 'Comendo',
  drinking: 'Bebendo',
};
