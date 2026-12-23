import type { Canal, PlanoIfood } from '@/data/canais';

/*
 * Ajustes e taxas gravados quando o banco é criado. Insumos e produtos começam vazios.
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
// Os R$ 5,00 da Loja, R$ 12,99 do iFood e R$ 16,00 da 99Food são o frete grátis que a loja dá;
// as migrações v2 e v3 os movem para a tabela fretes.
export const COBRANCAS_INICIAIS: CobrancaInicial[] = [
  // TODO: confirmar Loja e 99Food; o documento traz só os totais com impostos (9% e 17%).
  { canal: 'Loja', modalidade: 'padrao', descontoEntrega: 5, taxas: 0.04 },
  { canal: '99Food', modalidade: 'padrao', descontoEntrega: 16, taxas: 0.12 },
  { canal: 'iFood', modalidade: 'parceira', descontoEntrega: 12.99, taxas: 0.23 + 0.032 },
  { canal: 'iFood', modalidade: 'propria', descontoEntrega: 12.99, taxas: 0.12 + 0.032 },
];
