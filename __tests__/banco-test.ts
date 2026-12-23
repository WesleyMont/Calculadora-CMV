import type { SQLiteDatabase } from 'expo-sqlite';

import {
  carregarAjustes,
  obterCobrancas,
  salvarFrete,
  salvarIncluirImpostos,
  salvarMargemAtencao,
  salvarMetaCmv,
  salvarPlanoIfood,
  salvarTaxas,
} from '@/db/ajustes';
import { listarFicha, removerItemFicha, salvarItemFicha } from '@/db/ficha';
import { criarInsumo, editarInsumo, excluirInsumo, listarInsumos } from '@/db/insumos';
import { migrar } from '@/db/migracoes';
import { ehNomeRepetido } from '@/db/nomes';
import {
  carregarProduto,
  criarProduto,
  excluirProduto,
  listarPrecos,
  listarProdutos,
  removerPreco,
  renomearProduto,
  salvarPreco,
} from '@/db/produtos';
import { calcularPrecoSugerido } from '@/utils/cmv';

import { criarBancoEmMemoria } from '../test-utils/banco-em-memoria';

let db: SQLiteDatabase;

beforeEach(async () => {
  db = criarBancoEmMemoria();
  await migrar(db);
});

/** X-Burger: 1 pão (R$ 2,50/un) + 150 g de carne (R$ 45/kg) + 30 ml de molho (R$ 20/L). */
async function criarXBurger() {
  const pao = await criarInsumo(db, { nome: 'Pão brioche', unidade: 'un', preco: 2.5 });
  const carne = await criarInsumo(db, { nome: 'Acém moído', unidade: 'kg', preco: 45 });
  const molho = await criarInsumo(db, { nome: 'Molho da casa', unidade: 'L', preco: 20 });
  const produto = await criarProduto(db, 'X-Burger');
  await salvarItemFicha(db, produto, pao, 1);
  await salvarItemFicha(db, produto, carne, 0.15);
  await salvarItemFicha(db, produto, molho, 0.03);
  return { produto, pao, carne, molho };
}

test('começa sem insumos nem produtos, mas com ajustes e taxas', async () => {
  expect(await listarInsumos(db)).toEqual([]);
  expect(await listarProdutos(db, 'Loja')).toEqual([]);
  const ajustes = await carregarAjustes(db);
  expect(ajustes.metaCmv).toBe(0.35);
  expect(ajustes.margemAtencao).toBe(0.05);
  expect(Object.keys(ajustes.cobrancas).sort()).toEqual(['99Food', 'Loja', 'iFood']);
});

test('abrir o app de novo não recria o banco nem apaga o que foi cadastrado', async () => {
  await criarXBurger();
  await migrar(db);
  expect(await listarProdutos(db, 'Loja')).toHaveLength(1);
  expect(await listarInsumos(db)).toHaveLength(3);
});

test('o custo é a soma dos ingredientes e acompanha o preço dos insumos', async () => {
  const { produto, carne, molho } = await criarXBurger();
  const custo = async () => (await carregarProduto(db, produto))!.custo;

  expect(await custo()).toBeCloseTo(2.5 + 0.15 * 45 + 0.03 * 20, 5); // 9,85
  await editarInsumo(db, carne, { nome: 'Acém moído', unidade: 'kg', preco: 50 });
  expect(await custo()).toBeCloseTo(2.5 + 0.15 * 50 + 0.6, 5);
  await salvarItemFicha(db, produto, carne, 0.2); // trocar a quantidade não duplica
  expect(await listarFicha(db, produto)).toHaveLength(3);
  expect(await custo()).toBeCloseTo(2.5 + 0.2 * 50 + 0.6, 5);
  await removerItemFicha(db, produto, molho);
  expect(await custo()).toBeCloseTo(2.5 + 10, 5);
});

test('produto sem ingredientes não tem custo, e sem preço aparece em todos os canais', async () => {
  const produto = await criarProduto(db, 'Combo');
  expect((await carregarProduto(db, produto))!.custo).toBeNull();
  expect(await listarProdutos(db, 'iFood')).toEqual([
    { id: produto, nome: 'Combo', custo: null, preco: null },
  ]);
});

test('o preço é por canal', async () => {
  const { produto } = await criarXBurger();
  await salvarPreco(db, produto, 'Loja', 29.9);
  await salvarPreco(db, produto, 'iFood', 39.9);
  await salvarPreco(db, produto, 'Loja', 31.9);
  expect(await listarPrecos(db, produto)).toEqual({ Loja: 31.9, iFood: 39.9 });
  expect((await listarProdutos(db, '99Food'))[0].preco).toBeNull();

  await removerPreco(db, produto, 'iFood');
  expect(await listarPrecos(db, produto)).toEqual({ Loja: 31.9 });
});

test('não deixa apagar insumo em uso, e apagar o produto limpa ingredientes e preços', async () => {
  const { produto, pao } = await criarXBurger();
  await salvarPreco(db, produto, 'Loja', 29.9);
  expect((await listarInsumos(db)).find(({ id }) => id === pao)!.usos).toBe(1);

  await expect(excluirInsumo(db, pao)).rejects.toThrow(/FOREIGN KEY/);
  await excluirProduto(db, produto);
  expect(await db.getAllAsync('SELECT * FROM ficha_itens')).toHaveLength(0);
  expect(await db.getAllAsync('SELECT * FROM precos')).toHaveLength(0);
  await excluirInsumo(db, pao);
  expect(await listarInsumos(db)).toHaveLength(2);
});

test('nome repetido é recusado, sem diferenciar maiúsculas', async () => {
  await criarInsumo(db, { nome: 'Alface', unidade: 'kg', preco: 12 });
  const repetido = await criarInsumo(db, { nome: 'alface', unidade: 'kg', preco: 10 }).catch(
    (erro: unknown) => erro,
  );
  expect(ehNomeRepetido(repetido)).toBe(true);

  await criarProduto(db, 'X-Salada');
  expect(ehNomeRepetido(await criarProduto(db, ' X-SALADA ').catch((erro) => erro))).toBe(true);
});

test('a opção de impostos fica gravada', async () => {
  await salvarIncluirImpostos(db, false);
  await migrar(db);
  expect((await carregarAjustes(db)).incluirImpostos).toBe(false);
});

test('o plano do iFood define as taxas do canal', async () => {
  expect((await carregarAjustes(db)).cobrancas.iFood.taxas).toBeCloseTo(0.262, 5);
  await db.runAsync("UPDATE ajustes SET plano_ifood = 'propria'");
  expect((await carregarAjustes(db)).cobrancas.iFood.taxas).toBeCloseTo(0.152, 5);
});

test('as taxas iniciais reproduzem os preços sugeridos do documento', async () => {
  const ajustes = await carregarAjustes(db);
  const sugerido = (canal: 'Loja' | 'iFood' | '99Food') =>
    calcularPrecoSugerido(16.16, ajustes.metaCmv, obterCobrancas(ajustes, canal));
  expect([sugerido('Loja'), sugerido('iFood'), sugerido('99Food')]).toEqual([55.9, 80.9, 71.9]);
});

test('o frete grátis começa ligado nos três canais e soma ao valor por pedido', async () => {
  const ajustes = await carregarAjustes(db);
  expect(ajustes.fretes).toEqual({
    Loja: { ativo: true, valor: 5 },
    iFood: { ativo: true, valor: 12.99 },
    '99Food': { ativo: true, valor: 16 },
  });
  // Sem o frete, nenhum canal tem valor fixo por pedido.
  expect(ajustes.cobrancas.iFood.descontoEntrega).toBe(0);
  expect(ajustes.cobrancas.Loja.descontoEntrega).toBe(0);
  expect(obterCobrancas(ajustes, 'iFood').descontoEntrega).toBe(12.99);
  expect(obterCobrancas(ajustes, 'Loja').descontoEntrega).toBe(5);

  await salvarFrete(db, 'iFood', { ativo: false, valor: 12.99 });
  await salvarFrete(db, '99Food', { ativo: true, valor: 9.9 });
  await salvarFrete(db, 'Loja', { ativo: false, valor: 5 });
  const depois = await carregarAjustes(db);
  expect(obterCobrancas(depois, 'Loja').descontoEntrega).toBe(0);
  expect(obterCobrancas(depois, 'iFood').descontoEntrega).toBe(0);
  expect(obterCobrancas(depois, '99Food').descontoEntrega).toBe(9.9);
});

test('um banco da versão 1 ganha o frete dos três canais sem perder o que foi cadastrado', async () => {
  const { produto } = await criarXBurger();
  // Volta o banco ao jeito da versão 1: sem a tabela fretes, com o frete dentro das cobranças.
  await db.execAsync(`
    DROP TABLE fretes;
    ALTER TABLE ajustes DROP COLUMN margem_atencao;
    UPDATE cobrancas SET desconto_entrega = 12.99 WHERE canal = 'iFood';
    UPDATE cobrancas SET desconto_entrega = 16 WHERE canal = '99Food';
    UPDATE cobrancas SET desconto_entrega = 5 WHERE canal = 'Loja';
    PRAGMA user_version = 1;
  `);

  await migrar(db);

  const ajustes = await carregarAjustes(db);
  expect(ajustes.fretes.iFood).toEqual({ ativo: true, valor: 12.99 });
  expect(obterCobrancas(ajustes, '99Food').descontoEntrega).toBe(16);
  expect(ajustes.fretes.Loja).toEqual({ ativo: true, valor: 5 });
  expect(obterCobrancas(ajustes, 'Loja').descontoEntrega).toBe(5);
  expect(ajustes.margemAtencao).toBe(0.05);
  expect((await carregarProduto(db, produto))!.custo).toBeCloseTo(9.85, 5);
  const versao = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  expect(versao!.user_version).toBe(4);
});

test('um banco da versão 2 ganha o frete da Loja e mantém os fretes já ajustados', async () => {
  await salvarFrete(db, 'iFood', { ativo: false, valor: 10 });
  // Volta o banco ao jeito da versão 2: fretes só do iFood e da 99Food, Loja nas cobranças.
  await db.execAsync(`
    DELETE FROM fretes WHERE canal = 'Loja';
    ALTER TABLE ajustes DROP COLUMN margem_atencao;
    UPDATE cobrancas SET desconto_entrega = 5 WHERE canal = 'Loja';
    PRAGMA user_version = 2;
  `);

  await migrar(db);

  const { fretes } = await carregarAjustes(db);
  expect(fretes).toEqual({
    Loja: { ativo: true, valor: 5 },
    iFood: { ativo: false, valor: 10 },
    '99Food': { ativo: true, valor: 16 },
  });
});

test('a meta, o plano do iFood e as taxas ficam gravados', async () => {
  await salvarMetaCmv(db, 0.3);
  await salvarMargemAtencao(db, 0.08);
  await salvarTaxas(db, 'Loja', 0.02);
  await salvarTaxas(db, '99Food', 0.15);
  // No iFood, a taxa vai para o plano escolhido no momento.
  await salvarTaxas(db, 'iFood', 0.25);
  await salvarPlanoIfood(db, 'propria');
  await salvarTaxas(db, 'iFood', 0.14);

  const propria = await carregarAjustes(db);
  expect(propria.metaCmv).toBe(0.3);
  expect(propria.margemAtencao).toBe(0.08);
  expect(propria.planoIfood).toBe('propria');
  expect(propria.cobrancas.Loja.taxas).toBe(0.02);
  expect(propria.cobrancas['99Food'].taxas).toBe(0.15);
  expect(propria.cobrancas.iFood.taxas).toBe(0.14);

  await salvarPlanoIfood(db, 'parceira');
  const parceira = await carregarAjustes(db);
  expect(parceira.cobrancas.iFood.taxas).toBe(0.25);
});

test('editar um insumo aceita mudar só as maiúsculas e recusa o nome de outro', async () => {
  const { carne } = await criarXBurger();
  await editarInsumo(db, carne, { nome: 'ACÉM MOÍDO', unidade: 'kg', preco: 48 });
  const editado = (await listarInsumos(db)).find((insumo) => insumo.id === carne);
  expect(editado).toMatchObject({ nome: 'ACÉM MOÍDO', preco: 48 });

  const falha = await editarInsumo(db, carne, {
    nome: 'pão brioche',
    unidade: 'kg',
    preco: 48,
  }).catch((erro: unknown) => erro);
  expect(ehNomeRepetido(falha)).toBe(true);
});

test('renomear um produto aceita o novo nome e recusa o de outro produto', async () => {
  const { produto } = await criarXBurger();
  const outro = await criarProduto(db, 'X-Salada');

  await renomearProduto(db, produto, 'X-Burger da casa');
  expect((await carregarProduto(db, produto))!.nome).toBe('X-Burger da casa');

  const falha = await renomearProduto(db, outro, 'x-burger da casa').catch((erro: unknown) => erro);
  expect(ehNomeRepetido(falha)).toBe(true);
});
