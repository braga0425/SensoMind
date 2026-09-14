import { Loader2 } from 'lucide-react';
import type { RefObject } from 'react';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { OverlayCanvas } from './OverlayCanvas';
import { WebcamPermission } from './WebcamPermission';
import { useAnalysisUpdate } from '@/hooks/useAnalysisUpdate';
import { useSettings } from '@/context/SettingsContext';
import { VIDEO_ELEMENT_ID } from '@/hooks/useScreenshot';
import { formatDuration } from '@/utils/time';
import { objectEmoji } from '@/models/cocoLabels';
import type { WebcamStatus } from '@/hooks/useWebcam';
import type { PipelineStatus } from '@/hooks/useVisionPipeline';

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  webcamStatus: WebcamStatus;
  pipelineStatus: PipelineStatus;
  pipelineError: string;
  errorMessage: string;
  onRetry: () => void;
}

// painel principal com o vídeo da webcam, overlay de detecções e controles
export function VideoPanel({
  videoRef,
  webcamStatus,
  pipelineStatus,
  pipelineError,
  errorMessage,
  onRetry,
}: Props) {
  const { overlay, setOverlayOption } = useSettings();
  const update = useAnalysisUpdate(200);
  const behavior = update?.behavior;
  const showPermission =
    webcamStatus === 'denied' || webcamStatus === 'error' || webcamStatus === 'ended';
  const isEatingOrDrinking = behavior?.state === 'eating' || behavior?.state === 'drinking';

  return (
    <Card className="overflow-hidden py-0 gap-0">
      <div className="relative aspect-video bg-black">
        <video
          id={VIDEO_ELEMENT_ID}
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full -scale-x-100 object-cover ${showPermission ? 'hidden' : ''}`}
        />
        {!showPermission && <OverlayCanvas videoRef={videoRef} />}

        {showPermission && (
          <div className="absolute inset-0 bg-card">
            <WebcamPermission status={webcamStatus} errorMessage={errorMessage} onRetry={onRetry} />
          </div>
        )}

        {!showPermission && pipelineStatus === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <div className="flex items-center gap-3 rounded-lg bg-card px-4 py-3 text-sm shadow-lg">
              <Loader2 className="size-4 animate-spin" />
              Carregando modelos de IA…
            </div>
          </div>
        )}

        {!showPermission && pipelineStatus === 'error' && (
          <div className="absolute inset-x-0 bottom-0 bg-destructive/90 px-4 py-2 text-sm text-white">
            Falha nos modelos de IA: {pipelineError}
          </div>
        )}

        {isEatingOrDrinking && behavior && (
          <div className="absolute left-1/2 top-4 -translate-x-1/2 animate-in fade-in slide-in-from-top-2">
            <Badge className="gap-2 bg-black/70 px-3 py-1.5 text-sm text-white backdrop-blur">
              <span className="text-base">
                {behavior.activeObject
                  ? objectEmoji(behavior.activeObject.label, behavior.activeObject.kind)
                  : '🍽️'}
              </span>
              {behavior.state === 'eating' ? 'Comendo' : 'Bebendo'}
              {behavior.activeObject ? ` — ${behavior.activeObject.labelPt}` : ''}
              <span className="text-white/70">{formatDuration(behavior.stateSinceMs)}</span>
            </Badge>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-4 py-2.5 text-sm">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Sobreposições
        </span>
        <label className="flex items-center gap-2">
          <Switch checked={overlay.face} onCheckedChange={(v) => setOverlayOption('face', v)} />
          Rosto
        </label>
        <label className="flex items-center gap-2">
          <Switch checked={overlay.hands} onCheckedChange={(v) => setOverlayOption('hands', v)} />
          Mãos
        </label>
        <label className="flex items-center gap-2">
          <Switch
            checked={overlay.objects}
            onCheckedChange={(v) => setOverlayOption('objects', v)}
          />
          Objetos
        </label>
      </div>
    </Card>
  );
}
