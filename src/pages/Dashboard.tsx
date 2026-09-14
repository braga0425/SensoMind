import { useState } from 'react';
import type { FormEvent } from 'react';
import { BarChart3, History, Eye, EyeOff } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Header } from '@/components/layout/Header';
import { VideoPanel } from '@/components/video/VideoPanel';
import { EmotionPanel } from '@/components/panels/EmotionPanel';
import { BehaviorPanel } from '@/components/panels/BehaviorPanel';
import { ObjectsPanel } from '@/components/panels/ObjectsPanel';
import { StatCards } from '@/components/charts/StatCards';
import { EmotionTimelineChart } from '@/components/charts/EmotionTimelineChart';
import { DistributionChart } from '@/components/charts/DistributionChart';
import { EventTimeline } from '@/components/timeline/EventTimeline';
import { useSession } from '@/context/SessionContext';
import { useWebcam } from '@/hooks/useWebcam';
import { useVisionPipeline } from '@/hooks/useVisionPipeline';
import { useVideoRecorder } from '@/hooks/useVideoRecorder';

// apenas oculta a UI por padrão, visível no bundle, não é controle de acesso real
// não tem problema subir no git
const DETAILS_PASSWORD = 'admin';

export default function Dashboard() {
  const webcam = useWebcam();
  const { pipeline, addVideoChunk, recordingGeneration, restartSession } = useSession();
  const vision = useVisionPipeline(webcam.videoRef, pipeline);
  useVideoRecorder(webcam.stream, addVideoChunk, recordingGeneration);
  const [showDetails, setShowDetails] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [confirmStart, setConfirmStart] = useState(false);

  function handleToggleDetails() {
    if (showDetails) {
      setShowDetails(false);
      return;
    }
    setPassword('');
    setPasswordError(false);
    setPasswordDialogOpen(true);
  }

  function handlePasswordDialogChange(open: boolean) {
    setPasswordDialogOpen(open);
    if (!open) {
      setPassword('');
      setPasswordError(false);
    }
  }

  function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    if (password === DETAILS_PASSWORD) {
      setShowDetails(true);
      setPasswordDialogOpen(false);
      setPassword('');
      setPasswordError(false);
    } else {
      setPasswordError(true);
    }
  }

  // iniciar sessão sempre começa do zero: apaga amostras, eventos e vídeo anteriores
  async function handleConfirmStart() {
    setConfirmStart(false);
    await restartSession();
    webcam.retry();
  }

  const requestStartSession = () => setConfirmStart(true);
  const onRetryVideo = webcam.status === 'ended' ? requestStartSession : webcam.retry;

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        resolution={webcam.resolution}
        delegate={vision.delegate}
        hasMultipleCameras={webcam.hasMultipleCameras}
        onSwitchCamera={webcam.switchCamera}
        webcamStatus={webcam.status}
        onEndSession={webcam.end}
        onStartSession={requestStartSession}
      />

      <main className={`grid flex-1 gap-4 p-4 ${showDetails ? 'xl:grid-cols-3' : ''}`}>
        <div className={`space-y-4 ${showDetails ? 'xl:col-span-2' : ''}`}>
          <VideoPanel
            videoRef={webcam.videoRef}
            webcamStatus={webcam.status}
            pipelineStatus={vision.status}
            pipelineError={vision.error}
            errorMessage={webcam.errorMessage}
            onRetry={onRetryVideo}
          />

          <div className="flex justify-end">
            <Button variant="outline" size="sm" className="gap-2" onClick={handleToggleDetails}>
              {showDetails ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {showDetails ? 'Ocultar Detalhes' : 'Mostrar Detalhes'}
            </Button>
          </div>

          {showDetails && (
            <Tabs defaultValue="stats">
              <TabsList>
                <TabsTrigger value="stats" className="gap-1.5">
                  <BarChart3 className="size-4" />
                  Estatísticas
                </TabsTrigger>
                <TabsTrigger value="timeline" className="gap-1.5">
                  <History className="size-4" />
                  Linha do Tempo
                </TabsTrigger>
              </TabsList>
              <TabsContent value="stats" className="space-y-4">
                <StatCards />
                <div className="grid gap-4 lg:grid-cols-2">
                  <EmotionTimelineChart />
                  <DistributionChart />
                </div>
              </TabsContent>
              <TabsContent value="timeline">
                <EventTimeline />
              </TabsContent>
            </Tabs>
          )}
        </div>

        {showDetails && (
          <aside className="space-y-4">
            <EmotionPanel />
            <BehaviorPanel />
            <ObjectsPanel />
          </aside>
        )}
      </main>

      <footer className="sr-only">
        SensoMind — toda a análise ocorre localmente no seu navegador. O vídeo da sessão é gravado
        localmente durante a sessão, mas nunca é enviado a servidores. As emoções exibidas são
        estimativas de expressão facial.
      </footer>

      <Dialog open={passwordDialogOpen} onOpenChange={handlePasswordDialogChange}>
        <DialogContent>
          <form onSubmit={handlePasswordSubmit}>
            <DialogHeader>
              <DialogTitle>Senha necessária.</DialogTitle>
              <DialogDescription>
                Digite a senha para exibir as estatísticas e os painéis de análise.
              </DialogDescription>
            </DialogHeader>
            <Input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError(false);
              }}
              aria-invalid={passwordError}
              className="mt-4"
              placeholder="Senha"
            />
            {passwordError && <p className="mt-2 text-sm text-destructive">Senha incorreta.</p>}
            <DialogFooter className="mt-4">
              <Button type="submit">Confirmar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmStart} onOpenChange={setConfirmStart}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Iniciar nova sessão?</DialogTitle>
            <DialogDescription>
              Todas as amostras, eventos e o vídeo registrados até agora serão apagados
              permanentemente do armazenamento local, e uma nova sessão de gravação começará do
              zero. Essa ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmStart(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={() => void handleConfirmStart()}>
              Iniciar Sessão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
