import { formatarQuantidade, lerQuantidade, lerReais, quantidadeParaTexto } from '@/utils/formato';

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
