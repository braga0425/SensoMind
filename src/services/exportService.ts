import { EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import { BEHAVIOR_LABELS_PT } from './behaviorEngine';
import { toCsv } from '@/utils/csv';
import { downloadBlob, timestampSlug } from '@/utils/download';
import { formatClock } from '@/utils/time';
import { createZip } from '@/utils/zip';
import type { SessionStats } from '@/models/types';
import type { StoredEvent, StoredSample, VideoSegment } from './storageService';

const pct = (v: number) => (v * 100).toFixed(1);

// exporta amostras + eventos mesclados e ordenados por tempo em CSV (UTF-8 com BOM)
export function exportCsv(samples: StoredSample[], events: StoredEvent[]): void {
  const rows: Array<Array<string | number>> = [
    [
      'data_hora',
      'horario',
      'tipo',
      'emocao',
      'confianca_pct',
      'feliz_pct',
      'neutro_triste_pct',
      'comportamento',
      'evento',
      'objeto',
    ],
  ];

  const merged: Array<{ t: number; row: Array<string | number> }> = [];

  for (const s of samples) {
    merged.push({
      t: s.t,
      row: [
        new Date(s.t).toISOString(),
        formatClock(s.t),
        'amostra',
        EMOTION_LABELS_PT[s.dominant],
        pct(Math.max(s.happy, s.neutral)),
        pct(s.happy),
        pct(s.neutral),
        BEHAVIOR_LABELS_PT[s.behavior],
        '',
        '',
      ],
    });
  }

  for (const e of events) {
    merged.push({
      t: e.timestamp,
      row: [
        new Date(e.timestamp).toISOString(),
        formatClock(e.timestamp),
        'evento',
        e.emotion ? EMOTION_LABELS_PT[e.emotion] : '',
        e.confidence !== undefined ? pct(e.confidence) : '',
        '',
        '',
        '',
        `${e.emoji} ${e.label}`,
        e.objectLabel ?? '',
      ],
    });
  }

  merged.sort((a, b) => a.t - b.t);
  rows.push(...merged.map((m) => m.row));

  downloadBlob(
    '﻿' + toCsv(rows),
    `sensomind_relatorio_${timestampSlug()}.csv`,
    'text/csv;charset=utf-8',
  );
}

export function exportJson(
  samples: StoredSample[],
  events: StoredEvent[],
  stats: SessionStats,
): void {
  const report = {
    aplicacao: 'SensoMind — Análise de Expressões e Comportamento Alimentar',
    geradoEm: new Date().toISOString(),
    privacidade:
      'Todos os dados foram processados localmente no navegador. O vídeo gravado durante a sessão nunca é enviado a servidores — só sai do navegador se você exportá-lo. As emoções são estimativas de expressão facial, não estados emocionais reais.',
    estatisticas: {
      tempoTotalMs: stats.totalMs,
      tempoPorEmocaoMs: stats.emotionMs,
      emocaoPredominante: stats.dominant ? EMOTION_LABELS_PT[stats.dominant] : null,
    },
    amostras: samples.map((s) => ({
      dataHora: new Date(s.t).toISOString(),
      duracaoMs: s.dtMs,
      emocaoDominante: EMOTION_LABELS_PT[s.dominant],
      probabilidades: { feliz: s.happy, neutroTriste: s.neutral },
      comportamento: BEHAVIOR_LABELS_PT[s.behavior],
    })),
    eventos: events.map((e) => ({
      dataHora: new Date(e.timestamp).toISOString(),
      tipo: e.type,
      descricao: `${e.emoji} ${e.label}`,
      emocao: e.emotion ? EMOTION_LABELS_PT[e.emotion] : undefined,
      objeto: e.objectLabel,
      confianca: e.confidence,
    })),
  };

  downloadBlob(
    JSON.stringify(report, null, 2),
    `sensomind_relatorio_${timestampSlug()}.json`,
    'application/json',
  );
}

/**
 * junta os pedaços de vídeo gravados em arquivo(s) WebM para download
 * cada segmento (uma gravação contínua, do início ao fim) só é válido como um WebM
 * próprio, encerrar e depois iniciar a sessão de novo cria um segmento separado
 * com um único segmento, baixa um .webm; com mais de um, baixa um .zip com um arquivo
 * por segmento
 */
export async function exportVideo(segments: VideoSegment[]): Promise<void> {
  const nonEmpty = segments.filter((s) => s.chunks.length > 0);
  if (nonEmpty.length === 0) return;

  if (nonEmpty.length === 1) {
    const video = new Blob(nonEmpty[0].chunks, { type: 'video/webm' });
    downloadBlob(video, `sensomind_video_${timestampSlug()}.webm`, 'video/webm');
    return;
  }

  const entries = await Promise.all(
    nonEmpty.map(async ({ segment, chunks }, i) => {
      const buffer = await new Blob(chunks, { type: 'video/webm' }).arrayBuffer();
      const date = Number.isFinite(segment) ? new Date(segment) : new Date();
      return {
        name: `video_${String(i + 1).padStart(2, '0')}_${timestampSlug(date)}.webm`,
        data: new Uint8Array(buffer),
      };
    }),
  );
  downloadBlob(createZip(entries), `sensomind_videos_${timestampSlug()}.zip`, 'application/zip');
}
