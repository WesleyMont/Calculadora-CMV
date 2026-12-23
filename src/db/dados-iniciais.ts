/*
 * Ajustes e taxas gravados quando o banco é criado, pela migração v1; a v5 transforma as
 * cobranças em canais. Insumos e produtos começam vazios.
 * Mudar este arquivo não altera bancos que já existem.
 */

type Modalidade = 'padrao' | 'propria' | 'parceira';

export const AJUSTES_INICIAIS = {
  metaCmv: 0.35,
  // Primeira faixa do Simples Nacional para comércio (Anexo I). Cada loja ajusta o seu.
  impostos: 0.04,
  incluirImpostos: true,
  planoIfood: 'parceira' as Exclude<Modalidade, 'padrao'>,
};

type CobrancaInicial = {
  canal: string;
  modalidade: Modalidade;
  descontoEntrega: number;
  taxas: number;
};

/**
 * Taxas sem impostos e sem frete grátis. As do iFood somam comissão e 3,2% de pagamento online,
 * conforme https://parceiros.ifood.com.br/restaurante (consulta em 19/12/2026). Outros canais,
 * como 99Food e Rappi, não têm taxa pública fixa: quem usa os cria na tela de boas-vindas.
 */
export const COBRANCAS_INICIAIS: CobrancaInicial[] = [
  { canal: 'Loja', modalidade: 'padrao', descontoEntrega: 0, taxas: 0 },
  { canal: 'iFood', modalidade: 'parceira', descontoEntrega: 0, taxas: 0.23 + 0.032 },
  { canal: 'iFood', modalidade: 'propria', descontoEntrega: 0, taxas: 0.12 + 0.032 },
];
