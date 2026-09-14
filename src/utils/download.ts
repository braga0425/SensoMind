// dispara o download de um arquivo gerado localmente no navegador
export function downloadBlob(content: BlobPart, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function timestampSlug(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace(/[T:]/g, '-');
}
