import type { ObjectKind } from './types';

// classes COCO que caracterizam alimentos
const FOOD_LABELS = new Set([
  'banana',
  'apple',
  'sandwich',
  'orange',
  'broccoli',
  'carrot',
  'hot dog',
  'pizza',
  'donut',
  'cake',
  'bowl',
]);

// classes COCO que caracterizam bebidas/recipientes de bebida
const DRINK_LABELS = new Set(['bottle', 'wine glass', 'cup']);

// talheres —> tratados como indício de refeição
const UTENSIL_LABELS = new Set(['fork', 'knife', 'spoon']);

const LABELS_PT: Record<string, string> = {
  person: 'pessoa',
  banana: 'banana',
  apple: 'maçã',
  sandwich: 'sanduíche',
  orange: 'laranja',
  broccoli: 'brócolis',
  carrot: 'cenoura',
  'hot dog': 'cachorro-quente',
  pizza: 'pizza',
  donut: 'rosquinha',
  cake: 'bolo',
  bowl: 'tigela',
  bottle: 'garrafa',
  'wine glass': 'taça',
  cup: 'copo',
  fork: 'garfo',
  knife: 'faca',
  spoon: 'colher',
  'cell phone': 'celular',
  book: 'livro',
  laptop: 'notebook',
  tv: 'TV',
  remote: 'controle remoto',
  chair: 'cadeira',
  'dining table': 'mesa',
  keyboard: 'teclado',
  mouse: 'mouse',
  scissors: 'tesoura',
  toothbrush: 'escova de dentes',
  clock: 'relógio',
  vase: 'vaso',
  'potted plant': 'planta',
  backpack: 'mochila',
  handbag: 'bolsa',
  tie: 'gravata',
  umbrella: 'guarda-chuva',
};

const OBJECT_EMOJI: Record<string, string> = {
  banana: '🍌',
  apple: '🍎',
  sandwich: '🥪',
  orange: '🍊',
  broccoli: '🥦',
  carrot: '🥕',
  'hot dog': '🌭',
  pizza: '🍕',
  donut: '🍩',
  cake: '🍰',
  bowl: '🥣',
  bottle: '🥤',
  'wine glass': '🍷',
  cup: '☕',
  fork: '🍴',
  knife: '🍴',
  spoon: '🥄',
};

export function objectEmoji(label: string, kind: ObjectKind): string {
  if (OBJECT_EMOJI[label]) return OBJECT_EMOJI[label];
  if (kind === 'drink') return '🥤';
  if (kind === 'food' || kind === 'utensil') return '🍽️';
  return '📦';
}

export function classifyObjectKind(label: string): ObjectKind {
  if (FOOD_LABELS.has(label)) return 'food';
  if (DRINK_LABELS.has(label)) return 'drink';
  if (UTENSIL_LABELS.has(label)) return 'utensil';
  return 'other';
}

export function translateLabel(label: string): string {
  return LABELS_PT[label] ?? label;
}

// rótulos que interessam à análise (exibidos no painel de objetos)
export function isRelevantObject(kind: ObjectKind): boolean {
  return kind !== 'other';
}
