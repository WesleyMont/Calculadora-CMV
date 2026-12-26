import {
  formatarQuantidade,
  formatarReais,
  lerQuantidade,
  lerReais,
  lerRendimento,
  precoPelaEmbalagem,
  quantidadeParaTexto,
  rendimentoPelaPesagem,
} from '@/utils/formato';

test('lê preço com vírgula e recusa texto inválido', () => {
  expect(lerReais('40,50')).toBe(40.5);
  expect(lerReais('abc')).toBeNull();
  expect(lerReais('')).toBeNull();
});

test('quantidade é digitada em g, ml ou unidades e guardada na unidade do insumo', () => {
  expect(lerQuantidade('150', 'kg')).toBe(0.15);
  expect(lerQuantidade('30', 'L')).toBe(0.03);
  expect(lerQuantidade('0,5', 'un')).toBe(0.5);
  expect(lerQuantidade('0', 'kg')).toBeNull();
  expect(lerQuantidade('abc', 'un')).toBeNull();
});

test('quantidade aparece em g, ml ou unidades', () => {
  expect(formatarQuantidade(0.15, 'kg')).toBe('150 g');
  expect(formatarQuantidade(0.03, 'L')).toBe('30 ml');
  expect(formatarQuantidade(1, 'un')).toBe('1 un');
  expect(quantidadeParaTexto(0.5, 'un')).toBe('0,5');
  expect(quantidadeParaTexto(0.0125, 'kg')).toBe('12,5');
});

test('o preço sai da embalagem: valor pago dividido pelo que vem nela', () => {
  expect(precoPelaEmbalagem('18', '500', 'kg')).toBe(36);
  expect(precoPelaEmbalagem('7,50', '900', 'L')).toBeCloseTo(8.333, 3);
  expect(precoPelaEmbalagem('10', '12', 'un')).toBeCloseTo(0.833, 3);
  expect(precoPelaEmbalagem('18', '0', 'kg')).toBeNull();
  expect(precoPelaEmbalagem('', '500', 'kg')).toBeNull();
});

test('rendimento é digitado em % e pode passar de 100%', () => {
  expect(lerRendimento('70')).toBe(0.7);
  expect(lerRendimento('72,5')).toBe(0.725);
  expect(lerRendimento('250')).toBe(2.5);
  expect(lerRendimento('0')).toBeNull();
  expect(lerRendimento('1000')).toBeNull();
  expect(lerRendimento('abc')).toBeNull();
});

test('o rendimento sai da pesagem: peso pronto dividido pelo peso cru', () => {
  expect(rendimentoPelaPesagem('1000', '700', 'kg')).toBeCloseTo(0.7, 5);
  expect(rendimentoPelaPesagem('500', '1250', 'kg')).toBeCloseTo(2.5, 5);
  expect(rendimentoPelaPesagem('1000', '', 'kg')).toBeNull();
});

test('formata reais arredondando meio centavo para cima', () => {
  expect(formatarReais((0.15 * 42) / 0.8)).toBe('R$ 7,88');
  expect(formatarReais(1.005)).toBe('R$ 1,01');
  expect(formatarReais(1234.5)).toBe('R$ 1.234,50');
  expect(formatarReais(0)).toBe('R$ 0,00');
  expect(formatarReais(-3.5)).toBe('R$ -3,50');
});
