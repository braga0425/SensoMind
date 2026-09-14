import { useCallback } from 'react';
import { downloadBlob, timestampSlug } from '@/utils/download';

export const VIDEO_ELEMENT_ID = 'sensomind-video';
export const OVERLAY_ELEMENT_ID = 'sensomind-overlay';

// captura o frame atual do vídeo (espelhado, como exibido) com o
// overlay de detecções por cima e baixa como PNG
export function useScreenshot() {
  return useCallback(() => {
    const video = document.getElementById(VIDEO_ELEMENT_ID) as HTMLVideoElement | null;
    const overlay = document.getElementById(OVERLAY_ELEMENT_ID) as HTMLCanvasElement | null;
    if (!video || video.readyState < 2) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (overlay) ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `sensomind_captura_${timestampSlug()}.png`, 'image/png');
    }, 'image/png');
  }, []);
}
