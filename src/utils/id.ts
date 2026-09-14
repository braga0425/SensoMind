// gera um identificador curto e único (suficiente para eventos locais)
export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
