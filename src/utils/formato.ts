import type { Unidade } from '@/db/insumos';

/** 34.9 -> "R$ 34,90" */
export function formatarReais(valor: number) {
  // Arredonda meio centavo para cima: 7,875 vira 7,88 (só toFixed daria 7,87 por causa do float).
  const arredondado = Math.sign(valor) * (Math.round(Math.abs(valor) * 100 + 1e-6) / 100);
  const [inteiro, centavos] = arredondado.toFixed(2).split('.');
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+$)/g, '.')},${centavos}`;
}

/** Minúsculas e sem acentos, para comparar textos na busca. */
export function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** "40,50" -> 40.5. Devolve `null` se o texto não for um preço válido. */
export function lerReais(texto: string) {
  const limpo = texto.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(limpo) ? Number(limpo) : null;
}

/** "6,5" -> 0.065. Devolve `null` se o texto não for uma porcentagem válida. */
export function lerPorcentagem(texto: string) {
  const limpo = texto.trim().replace(',', '.');
  return /^\d{1,2}(\.\d{1,2})?$/.test(limpo) ? Number(limpo) / 100 : null;
}

/** 0.065 -> "6,5%" */
export function formatarPorcentagem(fracao: number) {
  return `${String(Math.round(fracao * 10000) / 100).replace('.', ',')}%`;
}
/** Como a quantidade é digitada: gramas para kg, ml para litro, unidades para un. */
const MEDIDAS = {
  kg: { digitada: 'g', fator: 1000 },
  L: { digitada: 'ml', fator: 1000 },
  un: { digitada: 'un', fator: 1 },
} as const;

/** kg -> "g"; L -> "ml"; un -> "un". */
export function medidaDigitada(unidade: Unidade) {
  return MEDIDAS[unidade].digitada;
}

/** "150" g -> 0.15 kg; "1" un -> 1. Devolve `null` se não for uma quantidade maior que zero. */
export function lerQuantidade(texto: string, unidade: Unidade) {
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(limpo) || Number(limpo) === 0) return null;
  return Number(limpo) / MEDIDAS[unidade].fator;
}

/** 0.15 kg -> "150"; 0.5 un -> "0,5". Para preencher o campo de edição. */
export function quantidadeParaTexto(quantidade: number, unidade: Unidade) {
  const valor = Math.round(quantidade * MEDIDAS[unidade].fator * 1000) / 1000;
  return String(valor).replace('.', ',');
}

/** 0.15 kg -> "150 g"; 0.2 L -> "200 ml"; 1 un -> "1 un". */
export function formatarQuantidade(quantidade: number, unidade: Unidade) {
  return `${quantidadeParaTexto(quantidade, unidade)} ${medidaDigitada(unidade)}`;
}

/**
 * Preço por kg, litro ou unidade a partir da embalagem: R$ 18 por 500 g -> R$ 36/kg.
 * Devolve `null` enquanto o valor pago ou o tamanho da embalagem não forem válidos.
 */
export function precoPelaEmbalagem(pago: string, conteudo: string, unidade: Unidade) {
  const valor = lerReais(pago);
  const quantidade = lerQuantidade(conteudo, unidade);
  if (valor === null || quantidade === null) return null;
  return valor / quantidade;
}
/**
 * Rendimento digitado em %: "70" -> 0.7; "250" -> 2.5 (o arroz cresce ao cozinhar).
 * Devolve `null` se não estiver entre 1% e 999%.
 */
export function lerRendimento(texto: string) {
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d)?$/.test(limpo) || Number(limpo) < 1) return null;
  return Number(limpo) / 100;
}

/**
 * Rendimento pela pesagem: 1000 g cru e 700 g pronto -> 0.7.
 * Devolve `null` enquanto os dois pesos não forem válidos.
 */
export function rendimentoPelaPesagem(antes: string, depois: string, unidade: Unidade) {
  const cru = lerQuantidade(antes, unidade);
  const pronto = lerQuantidade(depois, unidade);
  if (cru === null || pronto === null) return null;
  return pronto / cru;
}
