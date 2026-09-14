import { useState } from 'react';
import { Cpu, HardDriveDownload, ShieldCheck, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

const ACK_KEY = 'sensomind-privacy-ack';

// aviso de privacidade, abre automaticamente no primeiro acesso
export function PrivacyDialog() {
  const [open, setOpen] = useState(() => localStorage.getItem(ACK_KEY) !== '1');

  const close = (value: boolean) => {
    setOpen(value);
    if (!value) localStorage.setItem(ACK_KEY, '1');
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <ShieldCheck className="size-4 text-emotion-happy" />
          <span className="hidden sm:inline">100% Local</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-emotion-happy" />
            Sua privacidade está protegida.
          </DialogTitle>
          <DialogDescription>Como este sistema trata os seus dados:</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3 text-sm">
          <li className="flex gap-3">
            <Cpu className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <strong>Toda a inferência de IA é executada localmente</strong> no seu navegador. As
              imagens da webcam nunca saem do seu computador.
            </span>
          </li>
          <li className="flex gap-3">
            <Video className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <strong>O vídeo da sessão é gravado continuamente</strong>, junto com as estimativas
              numéricas de emoção. Tudo fica salvo apenas no seu próprio navegador, nada é enviado a
              servidores.
            </span>
          </li>
          <li className="flex gap-3">
            <HardDriveDownload className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <strong>Os dados só são exportados quando você solicita</strong>, pelos botões de
              exportação (CSV/JSON/vídeo).
            </span>
          </li>
        </ul>
        <p className="text-xs text-muted-foreground">
          As emoções exibidas são estimativas de expressão facial, o sistema nunca afirma conhecer o
          estado emocional real de uma pessoa.
        </p>
        <DialogFooter>
          <Button onClick={() => close(false)}>Entendi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
