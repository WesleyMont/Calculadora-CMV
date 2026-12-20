import type { SQLiteDatabase } from 'expo-sqlite';

import { carregarAjustes, obterCobrancas, salvarIncluirImpostos } from '@/db/ajustes';
import { migrar } from '@/db/migracoes';
import { listarProdutos } from '@/db/produtos';
import { calcularCmv, calcularPrecoSugerido } from '@/utils/cmv';

import { criarBancoEmMemoria } from '../test-utils/banco-em-memoria';

let db: SQLiteDatabase;

beforeEach(async () => {
  db = criarBancoEmMemoria();
  await migrar(db);
});

async function cmvsDaLoja() {
  const ajustes = await carregarAjustes(db);
  const produtos = await listarProdutos(db, 'Loja');
  return Object.fromEntries(
    produtos.map(({ nome, custo, preco }) => [
      nome,
      Math.round(calcularCmv(custo!, preco, obterCobrancas(ajustes, 'Loja'))! * 100),
    ]),
  );
}

async function idDe(tabela: 'produtos' | 'insumos', nome: string) {
  const linha = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM ${tabela} WHERE nome = ?`,
    [nome],
  );
  return linha!.id;
}

test('dados iniciais reproduzem os CMVs do layout', async () => {
  expect(await cmvsDaLoja()).toEqual({
    'Três Queijos': 63,
    Nordestina: 58,
    'Frango com Catupiry': 51,
    Margherita: 46,
    Mussarela: 38,
  });
});

test('dados iniciais reproduzem os preços sugeridos do documento', async () => {
  const ajustes = await carregarAjustes(db);
  const sugerido = (canal: 'Loja' | 'iFood' | '99Food') =>
    calcularPrecoSugerido(16.16, ajustes.metaCmv, obterCobrancas(ajustes, canal));
  expect([sugerido('Loja'), sugerido('iFood'), sugerido('99Food')]).toEqual([55.9, 80.9, 71.9]);
});

test('a opção de impostos fica gravada e muda o CMV', async () => {
  await salvarIncluirImpostos(db, false);
  await migrar(db);
  expect((await carregarAjustes(db)).incluirImpostos).toBe(false);
  expect((await cmvsDaLoja())['Três Queijos']).toBe(59);
});

test('abrir o app de novo não repete a criação nem os dados', async () => {
  await migrar(db);
  expect(await listarProdutos(db, 'Loja')).toHaveLength(5);
});

test('o plano do iFood define as taxas do canal', async () => {
  expect((await carregarAjustes(db)).cobrancas.iFood.taxas).toBeCloseTo(0.262, 5);
  await db.runAsync("UPDATE ajustes SET plano_ifood = 'propria'");
  expect((await carregarAjustes(db)).cobrancas.iFood.taxas).toBeCloseTo(0.152, 5);
});

test('com ficha técnica, mudar um insumo muda o custo da pizza', async () => {
  const produto = await idDe('produtos', 'Mussarela');
  const item = 'INSERT INTO ficha_itens (produto_id, insumo_id, quantidade) VALUES (?, ?, ?)';
  await db.runAsync(item, [produto, await idDe('insumos', 'Mussarela'), 0.3]);
  await db.runAsync(item, [produto, await idDe('insumos', 'Massa'), 1]);
  const custo = async () =>
    (await listarProdutos(db, 'Loja')).find(({ id }) => id === produto)!.custo;

  expect(await custo()).toBeCloseTo(0.3 * 40 + 4.2, 5);
  await db.runAsync("UPDATE insumos SET preco = 50 WHERE nome = 'Mussarela'");
  expect(await custo()).toBeCloseTo(0.3 * 50 + 4.2, 5);
});

test('não deixa apagar insumo em uso, e apagar o produto limpa ficha e preços', async () => {
  const produto = await idDe('produtos', 'Mussarela');
  const insumo = await idDe('insumos', 'Mussarela');
  await db.runAsync('INSERT INTO ficha_itens VALUES (?, ?, ?)', [produto, insumo, 0.3]);

  await expect(db.runAsync('DELETE FROM insumos WHERE id = ?', [insumo])).rejects.toThrow(
    /FOREIGN KEY/,
  );
  await db.runAsync('DELETE FROM produtos WHERE id = ?', [produto]);
  expect(await db.getAllAsync('SELECT * FROM ficha_itens')).toHaveLength(0);
  expect(await listarProdutos(db, 'Loja')).toHaveLength(4);
});
