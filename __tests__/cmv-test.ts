import { calcularCmv, calcularPrecoSugerido, calcularRecebido } from '@/utils/cmv';

const LOJA = { descontoEntrega: 5, taxas: 0.04, impostos: 0.05 };

test('valor recebido na Loja desconta entrega e taxas', () => {
  expect(calcularRecebido(39.9, LOJA)).toBeCloseTo(31.76, 2);
});

test('CMV é null quando o desconto consome o preço', () => {
  expect(calcularCmv(10, 5, LOJA)).toBeNull();
  expect(calcularCmv(10, 4, LOJA)).toBeNull();
});

test('preço sugerido não sobe R$ 1 por ruído de ponto flutuante', () => {
  // 0.07 / 0.01 = 7.000000000000001 em ponto flutuante.
  expect(calcularPrecoSugerido(0.07, 0.01, { descontoEntrega: 0, taxas: 0 })).toBe(6.9);
});

test('preço sugerido recusa meta zero e taxas + impostos de 100%', () => {
  expect(() => calcularPrecoSugerido(10, 0, LOJA)).toThrow(RangeError);
  expect(() =>
    calcularPrecoSugerido(10, 0.35, { descontoEntrega: 0, taxas: 0.95, impostos: 0.05 }),
  ).toThrow(RangeError);
});

test('impostos são opcionais e somam às taxas do canal', () => {
  const taxas = 0.262;
  expect(calcularRecebido(100, { descontoEntrega: 0, taxas })).toBeCloseTo(73.8, 5);
  expect(calcularRecebido(100, { descontoEntrega: 0, taxas, impostos: 0.05 })).toBeCloseTo(68.8, 5);
});

test('sem impostos, o CMV da Loja considera só as taxas do canal', () => {
  // (34,90 - 5,00) * 0,96 = 28,704
  expect(calcularCmv(17.01, 34.9, { ...LOJA, impostos: undefined })).toBeCloseTo(17.01 / 28.704, 5);
});
