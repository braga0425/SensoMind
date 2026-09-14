import { Camera, Play, RefreshCw, ShieldCheck, VideoOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { WebcamStatus } from '@/hooks/useWebcam';

interface Props {
  status: WebcamStatus;
  errorMessage: string;
  onRetry: () => void;
}

// tela amigável exibida antes da sessão começar, quando a webcam foi negada/falhou ou após encerrar
export function WebcamPermission({ status, errorMessage, onRetry }: Props) {
  const denied = status === 'denied';
  const ended = status === 'ended';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="rounded-full bg-muted p-5">
        {ended ? (
          <VideoOff className="size-10 text-muted-foreground" />
        ) : (
          <Camera className="size-10 text-muted-foreground" />
        )}
      </div>
      <h2 className="text-xl font-semibold">
        {ended
          ? 'Iniciar Sessão'
          : denied
            ? 'Acesso à câmera necessário'
            : 'Não foi possível acessar a câmera'}
      </h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {ended ? (
          'Ao iniciar, o navegador vai pedir permissão para usar a câmera. Dados de uma sessão anterior, se houver, serão apagados e a gravação começará do zero.'
        ) : denied ? (
          <>
            Este sistema analisa suas expressões faciais em tempo real e por isso precisa da webcam.
            Para permitir, clique no ícone de câmera na barra de endereço do navegador e escolha{' '}
            <strong>&quot;Permitir&quot;</strong>, depois tente novamente.
          </>
        ) : (
          errorMessage
        )}
      </p>
      <p className="flex max-w-md items-center gap-2 rounded-lg border bg-card px-4 py-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-emotion-happy" />
        Toda a análise acontece localmente no seu navegador, nenhuma imagem é enviada a servidores.
      </p>
      <Button onClick={onRetry} className="gap-2">
        {ended ? <Play className="size-4" /> : <RefreshCw className="size-4" />}
        {ended ? 'Iniciar Sessão' : 'Tentar novamente'}
      </Button>
    </div>
  );
}
