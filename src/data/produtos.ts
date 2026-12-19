export const CANAIS = ['Loja', 'iFood', '99Food'] as const;
export type Canal = (typeof CANAIS)[number];

export type Produto = {
  id: string;
  nome: string;
  canal: Canal;
  /** Em reais. */
  preco: number;
  /** Em reais. */
  custo: number;
  /** Percentual já calculado. */
  cmv: number;
};

export const META_CMV = 35;

// TODO: dados de exemplo copiados do layout. O `cmv` não é igual a custo / preço;
// trocar por cálculo quando a fórmula estiver definida.
export const PRODUTOS: Produto[] = [
  { id: 'tres-queijos', nome: 'Três Queijos', canal: 'Loja', preco: 34.9, custo: 17.01, cmv: 63 },
  { id: 'nordestina', nome: 'Nordestina', canal: 'Loja', preco: 39.9, custo: 18.48, cmv: 58 },
  {
    id: 'frango-catupiry',
    nome: 'Frango com Catupiry',
    canal: 'Loja',
    preco: 39.9,
    custo: 16.16,
    cmv: 51,
  },
  { id: 'margherita', nome: 'Margherita', canal: 'Loja', preco: 34.9, custo: 12.55, cmv: 46 },
  { id: 'mussarela', nome: 'Mussarela', canal: 'Loja', preco: 39.9, custo: 11.95, cmv: 38 },
];
