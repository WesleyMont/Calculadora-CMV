/** Cobranças de um canal de venda. Percentuais em fração: 0.23 = 23%. */
export type Cobrancas = {
  /** Desconto ou entrega por pedido, em reais. */
  descontoEntrega: number;
  /** Taxas do canal (comissão e pagamento), sem impostos. */
  taxas: number;
  /** Impostos sobre a venda. Opcional: sem ele, o cálculo considera só as taxas. */
  impostos?: number;
};

/** Fração da venda que sobra depois das taxas do canal e dos impostos. */
function fracaoLiquida({ taxas, impostos = 0 }: Cobrancas) {
  return 1 - (taxas + impostos);
}

/** Quanto a loja recebe por venda, depois de desconto/entrega, taxas e impostos (se houver). */
export function calcularRecebido(preco: number, cobrancas: Cobrancas) {
  return (preco - cobrancas.descontoEntrega) * fracaoLiquida(cobrancas);
}

/** CMV em fração (0.51 = 51%). `null` quando a venda não deixa nada a receber. */
export function calcularCmv(custo: number, preco: number, cobrancas: Cobrancas) {
  const recebido = calcularRecebido(preco, cobrancas);
  return recebido > 0 ? custo / recebido : null;
}

/** Menor preço terminado em ,90 perto da meta: arredonda para cima e tira R$ 0,10. */
export function calcularPrecoSugerido(custo: number, meta: number, cobrancas: Cobrancas) {
  const liquido = fracaoLiquida(cobrancas);
  if (meta <= 0 || liquido <= 0) {
    throw new RangeError('A meta deve ser maior que 0 e taxas + impostos, menores que 100%.');
  }
  const preco = custo / (meta * liquido) + cobrancas.descontoEntrega;
  // Descarta ruído de ponto flutuante para 56,0000000001 não virar 57.
  const inteiro = Math.ceil(Number(preco.toFixed(6)));
  return Number((inteiro - 0.1).toFixed(2));
}

/** Quanto sobra por venda depois de pagar os ingredientes: valor recebido menos o custo. */
export function calcularSobra(custo: number, preco: number, cobrancas: Cobrancas) {
  return calcularRecebido(preco, cobrancas) - custo;
}
/**
 * Custo de um ingrediente no produto. A quantidade é a pronta (no prato) e o rendimento diz
 * quanto do insumo comprado ela gastou: 150 g de carne com rendimento 0.7 gastam 214 g crus.
 */
export function calcularCustoItem(quantidade: number, preco: number, rendimento: number) {
  return (quantidade * preco) / rendimento;
}
