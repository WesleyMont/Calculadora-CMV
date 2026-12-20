export const CANAIS = ['Loja', 'iFood', '99Food'] as const;
export type Canal = (typeof CANAIS)[number];

/** `propria`: a loja entrega (Plano Básico). `parceira`: o iFood entrega (Plano Entrega). */
export type PlanoIfood = 'propria' | 'parceira';
