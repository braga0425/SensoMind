import { useCallback, useEffect, useRef, useState } from 'react';

export type WebcamStatus = 'requesting' | 'active' | 'denied' | 'error' | 'ended';

export interface WebcamResolution {
  width: number;
  height: number;
}

// gerencia o acesso à webcam: permissão, stream, resolução,
// enumeração de câmeras e troca de dispositivo
export function useWebcam() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // identifica a chamada mais recente de `start`, para descartar respostas de chamadas antigas
  // (ex.: o double-invoke do StrictMode em desenvolvimento, que chama `start` duas vezes seguidas)
  const requestIdRef = useRef(0);
  // não pede a câmera automaticamente: começa na tela de "iniciar sessão", que mostra
  // o aviso de privacidade e só solicita a permissão quando o usuário decide começar
  const [status, setStatus] = useState<WebcamStatus>('ended');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [resolution, setResolution] = useState<WebcamResolution | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState('');

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStream(null);
  }, []);

  // encerra a sessão: libera a câmera e para a gravação/análise até o usuário iniciar de novo
  const end = useCallback(() => {
    stopStream();
    setStatus('ended');
  }, [stopStream]);

  const start = useCallback(
    async (deviceId?: string) => {
      stopStream();
      setStatus('requesting');
      const requestId = ++requestIdRef.current;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            deviceId: deviceId ? { exact: deviceId } : undefined,
            facingMode: deviceId ? undefined : 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        // descarta se uma chamada mais nova a start() já assumiu (ou o componente desmontou)
        if (requestIdRef.current !== requestId || !videoRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setStream(stream);
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});

        const settings = stream.getVideoTracks()[0]?.getSettings() ?? {};
        setResolution({
          width: settings.width ?? videoRef.current.videoWidth,
          height: settings.height ?? videoRef.current.videoHeight,
        });
        setActiveDeviceId(settings.deviceId ?? deviceId);
        setStatus('active');

        // após a permissão, os rótulos das câmeras ficam disponíveis
        const all = await navigator.mediaDevices.enumerateDevices();
        setDevices(all.filter((d) => d.kind === 'videoinput'));
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('denied');
        } else {
          setStatus('error');
          setErrorMessage(
            name === 'NotFoundError'
              ? 'Nenhuma câmera foi encontrada neste dispositivo.'
              : 'Não foi possível iniciar a câmera. Verifique se outro aplicativo não a está usando.',
          );
        }
      }
    },
    [stopStream],
  );

  const switchCamera = useCallback(() => {
    if (devices.length < 2) return;
    const index = devices.findIndex((d) => d.deviceId === activeDeviceId);
    const next = devices[(index + 1) % devices.length];
    void start(next.deviceId);
  }, [devices, activeDeviceId, start]);

  // libera a câmera se o componente desmontar enquanto uma sessão está ativa
  useEffect(() => stopStream, [stopStream]);

  return {
    videoRef,
    status,
    stream,
    resolution,
    devices,
    hasMultipleCameras: devices.length > 1,
    switchCamera,
    retry: () => void start(),
    end,
    errorMessage,
  };
}
