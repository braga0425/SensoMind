import { MODEL_CONFIG } from '@/models/modelConfig';
import type { VisionFrameResult, WorkerRequest, WorkerResponse } from '@/models/types';

export type VisionDelegate = 'GPU' | 'CPU';

/**
 * ponte entre o main thread e o worker de visão
 * aplica backpressure: enquanto o worker processa um frame,
 * os frames seguintes são simplesmente descartados
 */
export class VisionClient {
  private worker: Worker | null = null;
  private ready = false;
  private busy = false;
  private lastObjectTime = 0;
  private resultHandler: (result: VisionFrameResult) => void = () => {};
  private errorHandler: (message: string) => void = () => {};

  onResult(handler: (result: VisionFrameResult) => void) {
    this.resultHandler = handler;
  }

  onError(handler: (message: string) => void) {
    this.errorHandler = handler;
  }

  init(): Promise<VisionDelegate> {
    return new Promise((resolve, reject) => {
      this.worker = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        if (msg.type === 'ready') {
          this.ready = true;
          resolve(msg.delegate);
        } else if (msg.type === 'result') {
          this.busy = false;
          this.resultHandler(msg.result);
        } else if (msg.type === 'error') {
          this.busy = false;
          if (!this.ready) reject(new Error(msg.message));
          this.errorHandler(msg.message);
        }
      };
      this.worker.onerror = (event) => {
        const message = event.message || 'Erro no worker de visão.';
        if (!this.ready) reject(new Error(message));
        this.errorHandler(message);
      };
      this.post({ type: 'init' });
    });
  }

  // envia o frame atual do vídeo para inferência, se o worker estiver livre
  async process(video: HTMLVideoElement, timestamp: number): Promise<void> {
    if (!this.worker || !this.ready || this.busy || video.readyState < 2) return;
    this.busy = true;
    const detectObjects = timestamp - this.lastObjectTime >= MODEL_CONFIG.objectDetector.intervalMs;
    if (detectObjects) this.lastObjectTime = timestamp;
    try {
      const bitmap = await createImageBitmap(video);
      if (!this.worker) {
        bitmap.close();
        return;
      }
      this.post({ type: 'frame', bitmap, timestamp, detectObjects }, [bitmap]);
    } catch {
      this.busy = false;
    }
  }

  private post(msg: WorkerRequest, transfer?: Transferable[]) {
    this.worker?.postMessage(msg, transfer ?? []);
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = false;
    this.busy = false;
  }
}
