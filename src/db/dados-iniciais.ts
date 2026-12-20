import type { Canal, PlanoIfood } from '@/data/canais';

/*
 * Valores de exemplo gravados quando o banco é criado.
 * Mudar este arquivo não altera bancos que já existem.
 */

export const AJUSTES_INICIAIS = {
  metaCmv: 0.35,
  impostos: 0.05,
  incluirImpostos: true,
  planoIfood: 'parceira' as PlanoIfood,
};

type CobrancaInicial = {
  canal: Canal;
  modalidade: PlanoIfood | 'padrao';
  descontoEntrega: number;
  taxas: number;
};

/**
 * Taxas sem impostos. As do iFood somam comissão e 3,2% de pagamento online, conforme
 * https://parceiros.ifood.com.br/restaurante (consulta em 19/12/2026).
 */
export const COBRANCAS_INICIAIS: CobrancaInicial[] = [
  // TODO: confirmar Loja e 99Food; o documento traz só os totais com impostos (9% e 17%).
  { canal: 'Loja', modalidade: 'padrao', descontoEntrega: 5, taxas: 0.04 },
  { canal: '99Food', modalidade: 'padrao', descontoEntrega: 16, taxas: 0.12 },
  { canal: 'iFood', modalidade: 'parceira', descontoEntrega: 12.99, taxas: 0.23 + 0.032 },
  // TODO: R$ 12,99 é da entrega parceira; informar o custo da entrega própria.
  { canal: 'iFood', modalidade: 'propria', descontoEntrega: 12.99, taxas: 0.12 + 0.032 },
];

export const INSUMOS_INICIAIS = [
  { nome: 'Mussarela', unidade: 'kg', preco: 40 },
  { nome: 'Frango desfiado', unidade: 'kg', preco: 27.14 },
  { nome: 'Requeijão', unidade: 'kg', preco: 33.33 },
  { nome: 'Charque', unidade: 'kg', preco: 75 },
  { nome: 'Massa', unidade: 'un', preco: 4.2 },
  { nome: 'Caixa grande', unidade: 'un', preco: 2.3 },
];

/** Sem ficha técnica ainda: o custo é o informado no layout. Preços da Loja. */
export const PRODUTOS_INICIAIS = [
  { nome: 'Três Queijos', custo: 17.01, precoLoja: 34.9 },
  { nome: 'Nordestina', custo: 18.48, precoLoja: 39.9 },
  { nome: 'Frango com Catupiry', custo: 16.16, precoLoja: 39.9 },
  { nome: 'Margherita', custo: 12.55, precoLoja: 34.9 },
  { nome: 'Mussarela', custo: 11.95, precoLoja: 39.9 },
];
