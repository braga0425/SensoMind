import { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  Maximize,
  Minimize,
  Moon,
  Sun,
  SwitchCamera,
  Timer,
  UtensilsCrossed,
  Video,
  VideoOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PrivacyDialog } from './PrivacyDialog';
import { useSettings } from '@/context/SettingsContext';
import { useSession } from '@/context/SessionContext';
import { useAnalysisUpdate } from '@/hooks/useAnalysisUpdate';
import { useFullscreen } from '@/hooks/useFullscreen';
import { useScreenshot } from '@/hooks/useScreenshot';
import { formatDuration } from '@/utils/time';
import type { WebcamResolution, WebcamStatus } from '@/hooks/useWebcam';
import type { VisionDelegate } from '@/services/visionClient';

interface Props {
  resolution: WebcamResolution | null;
  delegate: VisionDelegate | null;
  hasMultipleCameras: boolean;
  onSwitchCamera: () => void;
  webcamStatus: WebcamStatus;
  onEndSession: () => void;
  onStartSession: () => void;
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" onClick={onClick} aria-label={label}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

// barra superior: identidade, indicadores da sessão e ações globais
export function Header({
  resolution,
  delegate,
  hasMultipleCameras,
  onSwitchCamera,
  webcamStatus,
  onEndSession,
  onStartSession,
}: Props) {
  const { theme, toggleTheme } = useSettings();
  const { sessionStartedAt, downloadCsv, downloadJson, downloadVideo } = useSession();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const takeScreenshot = useScreenshot();
  const update = useAnalysisUpdate(500);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setElapsed(Date.now() - sessionStartedAt), 1000);
    return () => clearInterval(interval);
  }, [sessionStartedAt]);

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2.5">
      <div className="flex items-center gap-2.5">
        <div className="rounded-lg bg-primary/10 p-2">
          <UtensilsCrossed className="size-5 text-primary" />
        </div>
        <div>
          <h1 className="text-base font-semibold leading-tight">SensoMind</h1>
          <p className="hidden text-xs text-muted-foreground md:block">
            Análise de expressões e comportamento alimentar.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="secondary" className="tabular-nums">
          {update ? `${update.fps.toFixed(0)} FPS` : '— FPS'}
        </Badge>
        {resolution && (
          <Badge variant="secondary" className="tabular-nums">
            {resolution.width}×{resolution.height}
          </Badge>
        )}
        {delegate && <Badge variant="secondary">IA: {delegate}</Badge>}
        <Badge variant="secondary" className="gap-1 tabular-nums">
          <Timer className="size-3" />
          {formatDuration(elapsed)}
        </Badge>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <PrivacyDialog />

        {hasMultipleCameras && (
          <IconAction label="Trocar Câmera" onClick={onSwitchCamera}>
            <SwitchCamera className="size-4" />
          </IconAction>
        )}
        {webcamStatus === 'ended' ? (
          <IconAction label="Iniciar Sessão" onClick={onStartSession}>
            <Video className="size-4" />
          </IconAction>
        ) : (
          <IconAction label="Encerrar Sessão" onClick={onEndSession}>
            <VideoOff className="size-4" />
          </IconAction>
        )}
        <IconAction label="Capturar Screenshot" onClick={takeScreenshot}>
          <Camera className="size-4" />
        </IconAction>
        <IconAction
          label={isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
        </IconAction>
        <IconAction label={theme === 'dark' ? 'Tema Claro' : 'Tema Escuro'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </IconAction>

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Exportar Dados">
                  <Download className="size-4" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>Exportar Dados</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => void downloadCsv()}>Exportar CSV</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void downloadJson()}>Exportar JSON</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void downloadVideo()}>
              Exportar vídeo (WebM)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
