/** 34.9 -> "R$ 34,90" */
export function formatarReais(valor: number) {
  const [inteiro, centavos] = valor.toFixed(2).split('.');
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