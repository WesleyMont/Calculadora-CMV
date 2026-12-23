import type { SQLiteDatabase } from 'expo-sqlite';

import {
  carregarAjustes,
  concluirBoasVindas,
  obterCobrancas,
  salvarIncluirImpostos,
  salvarMargemAtencao,
  salvarMetaCmv,
} from '@/db/ajustes';
import {
  criarCanal,
  definirCanais,
  excluirCanal,
  listarCanais,
  renomearCanal,
  salvarFreteCanal,
  salvarTaxasCanal,
} from '@/db/canais';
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

import { criarBancoEmMemoria } from '../test-utils/banco-em-memoria';

let db: SQLiteDatabase;

beforeEach(async () => {
  db = criarBancoEmMemoria();
  await migrar(db);
});

/** O canal com esse nome; falha o teste se não existir. */
async function canal(nome: string) {
  const encontrado = (await listarCanais(db)).find((item) => item.nome === nome);
  if (!encontrado) throw new Error(`Canal ${nome} não existe.`);
  return encontrado;
}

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

test('começa vazio, com Loja e iFood sem frete grátis, e pede a boas-vindas', async () => {
  expect(await listarInsumos(db)).toEqual([]);
  const ajustes = await carregarAjustes(db);
  expect(ajustes).toMatchObject({
    metaCmv: 0.35,
    margemAtencao: 0.05,
    impostos: 0.04,
    incluirImpostos: true,
    configurado: false,
  });
  expect(ajustes.canais.map(({ id, ...resto }) => resto)).toEqual([
    { nome: 'Loja', taxas: 0, freteAtivo: false, frete: 0 },
    { nome: 'iFood', taxas: 0.262, freteAtivo: false, frete: 0 },
  ]);
  expect(await listarProdutos(db, ajustes.canais[0].id)).toEqual([]);
  const versao = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  expect(versao!.user_version).toBe(6);
});

test('abrir o app de novo não recria o banco nem apaga o que foi cadastrado', async () => {
  await criarXBurger();
  await migrar(db);
  expect(await listarProdutos(db, (await canal('Loja')).id)).toHaveLength(1);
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
  expect(await listarProdutos(db, (await canal('iFood')).id)).toEqual([
    { id: produto, nome: 'Combo', custo: null, preco: null },
  ]);
});

test('o preço é por canal', async () => {
  const { produto } = await criarXBurger();
  const loja = (await canal('Loja')).id;
  const ifood = (await canal('iFood')).id;
  await salvarPreco(db, produto, loja, 29.9);
  await salvarPreco(db, produto, ifood, 39.9);
  await salvarPreco(db, produto, loja, 31.9);
  expect(await listarPrecos(db, produto)).toEqual({ [loja]: 31.9, [ifood]: 39.9 });
  expect((await listarProdutos(db, ifood))[0].preco).toBe(39.9);

  await removerPreco(db, produto, ifood);
  expect(await listarPrecos(db, produto)).toEqual({ [loja]: 31.9 });
  expect((await listarProdutos(db, ifood))[0].preco).toBeNull();
});

test('não deixa apagar insumo em uso, e apagar o produto limpa ingredientes e preços', async () => {
  const { produto, pao } = await criarXBurger();
  await salvarPreco(db, produto, (await canal('Loja')).id, 29.9);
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

test('a opção de impostos, a meta e a margem ficam gravadas', async () => {
  await salvarIncluirImpostos(db, false);
  await salvarMetaCmv(db, 0.3);
  await salvarMargemAtencao(db, 0.08);
  await migrar(db);
  expect(await carregarAjustes(db)).toMatchObject({
    incluirImpostos: false,
    metaCmv: 0.3,
    margemAtencao: 0.08,
  });
});

test('canais são criados no fim, renomeados, com taxas e frete próprios', async () => {
  const rappi = await criarCanal(db, { nome: ' Rappi ', taxas: 0.2 });
  await renomearCanal(db, rappi, 'Rappi Turbo');
  await salvarTaxasCanal(db, rappi, 0.18);
  await salvarFreteCanal(db, rappi, { freteAtivo: true, frete: 7.5 });

  const canais = await listarCanais(db);
  expect(canais.map((item) => item.nome)).toEqual(['Loja', 'iFood', 'Rappi Turbo']);
  expect(canais[2]).toEqual({
    id: rappi,
    nome: 'Rappi Turbo',
    taxas: 0.18,
    freteAtivo: true,
    frete: 7.5,
  });

  const repetido = await criarCanal(db, { nome: 'ifood', taxas: 0 }).catch((erro) => erro);
  expect(ehNomeRepetido(repetido)).toBe(true);
  const renomeado = await renomearCanal(db, rappi, 'LOJA').catch((erro) => erro);
  expect(ehNomeRepetido(renomeado)).toBe(true);
});

test('apagar um canal apaga os preços dos produtos nele', async () => {
  const { produto } = await criarXBurger();
  const loja = (await canal('Loja')).id;
  const ifood = (await canal('iFood')).id;
  await salvarPreco(db, produto, loja, 29.9);
  await salvarPreco(db, produto, ifood, 39.9);

  await excluirCanal(db, ifood);
  expect(await listarPrecos(db, produto)).toEqual({ [loja]: 29.9 });
  expect((await listarCanais(db)).map((item) => item.nome)).toEqual(['Loja']);
});

test('as cobranças do canal somam o frete grátis ligado e os impostos, se incluídos', async () => {
  const ifood = (await canal('iFood')).id;
  await salvarFreteCanal(db, ifood, { freteAtivo: true, frete: 12.99 });
  let ajustes = await carregarAjustes(db);
  expect(obterCobrancas(ajustes, await canal('iFood'))).toEqual({
    descontoEntrega: 12.99,
    taxas: 0.262,
    impostos: 0.04,
  });

  await salvarFreteCanal(db, ifood, { freteAtivo: false, frete: 12.99 });
  await salvarIncluirImpostos(db, false);
  ajustes = await carregarAjustes(db);
  expect(obterCobrancas(ajustes, await canal('iFood'))).toEqual({
    descontoEntrega: 0,
    taxas: 0.262,
  });
});

test('a boas-vindas troca os canais pelos escolhidos e mantém os preços dos que ficam', async () => {
  const { produto } = await criarXBurger();
  const loja = await canal('Loja');
  await salvarPreco(db, produto, loja.id, 29.9);
  await salvarPreco(db, produto, (await canal('iFood')).id, 39.9);

  await definirCanais(db, [
    { nome: '99Food', taxas: 0.12 },
    { nome: 'loja', taxas: 0.03 },
    { nome: 'WhatsApp', taxas: 0 },
  ]);
  await concluirBoasVindas(db);

  const ajustes = await carregarAjustes(db);
  expect(ajustes.configurado).toBe(true);
  expect(ajustes.canais.map(({ nome, taxas }) => [nome, taxas])).toEqual([
    ['99Food', 0.12],
    ['Loja', 0.03],
    ['WhatsApp', 0],
  ]);
  // A Loja é a mesma, com o mesmo preço; o iFood saiu e levou o preço junto.
  expect(ajustes.canais[1].id).toBe(loja.id);
  expect(await listarPrecos(db, produto)).toEqual({ [loja.id]: 29.9 });

  await expect(definirCanais(db, [])).rejects.toThrow(/pelo menos um canal/);
});

test('um banco da versão 4 vira canais com as taxas, o frete e os preços que tinha', async () => {
  const antigo = criarBancoEmMemoria();
  await migrar(antigo, 4);
  // Monta o banco como ele era: três canais fixos, frete grátis em tabela própria e
  // o iFood no plano em que a loja entrega.
  await antigo.execAsync(`
    UPDATE cobrancas SET taxas = 0.04 WHERE canal = 'Loja';
    INSERT INTO cobrancas (canal, modalidade, desconto_entrega, taxas)
    VALUES ('99Food', 'padrao', 0, 0.12);
    UPDATE fretes SET valor = 5 WHERE canal = 'Loja';
    UPDATE fretes SET valor = 12.99 WHERE canal = 'iFood';
    INSERT INTO fretes (canal, ativo, valor) VALUES ('99Food', 0, 16);
    UPDATE ajustes SET plano_ifood = 'propria';
    INSERT INTO produtos (id, nome) VALUES (1, 'X-Burger');
    INSERT INTO precos (produto_id, canal, preco)
    VALUES (1, 'Loja', 29.9), (1, 'iFood', 39.9), (1, '99Food', 35.9);
  `);

  await migrar(antigo);

  const ajustes = await carregarAjustes(antigo);
  expect(ajustes.configurado).toBe(true);
  expect(ajustes.canais.map(({ id, ...resto }) => resto)).toEqual([
    { nome: 'Loja', taxas: 0.04, freteAtivo: true, frete: 5 },
    { nome: 'iFood', taxas: 0.152, freteAtivo: true, frete: 12.99 },
    { nome: '99Food', taxas: 0.12, freteAtivo: false, frete: 16 },
  ]);
  const [loja, ifood, noventaENove] = ajustes.canais.map((item) => item.id);
  expect(await listarPrecos(antigo, 1)).toEqual({
    [loja]: 29.9,
    [ifood]: 39.9,
    [noventaENove]: 35.9,
  });
  const versao = await antigo.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  expect(versao!.user_version).toBe(6);
});

test('um banco da versão 1 com frete nas cobranças chega aos canais com o frete ligado', async () => {
  const antigo = criarBancoEmMemoria();
  await migrar(antigo, 1);
  await antigo.execAsync(`
    UPDATE cobrancas SET desconto_entrega = 12.99 WHERE canal = 'iFood';
    UPDATE cobrancas SET desconto_entrega = 5 WHERE canal = 'Loja';
    INSERT INTO insumos (nome, unidade, preco) VALUES ('Queijo', 'kg', 40);
  `);

  await migrar(antigo);

  const ajustes = await carregarAjustes(antigo);
  expect(ajustes.configurado).toBe(true);
  expect(ajustes.canais.map(({ nome, freteAtivo, frete }) => [nome, freteAtivo, frete])).toEqual([
    ['Loja', true, 5],
    ['iFood', true, 12.99],
  ]);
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

test('um banco da versão 5 ganha o rendimento em 100%, e o custo passa a dividir por ele', async () => {
  const antigo = criarBancoEmMemoria();
  await migrar(antigo, 5);
  await antigo.execAsync(`
    INSERT INTO insumos (id, nome, unidade, preco) VALUES (1, 'Blend bovino', 'kg', 42);
    INSERT INTO produtos (id, nome) VALUES (1, 'X-Burger');
    INSERT INTO ficha_itens (produto_id, insumo_id, quantidade) VALUES (1, 1, 0.15);
  `);

  await migrar(antigo);

  const custo = async () => (await carregarProduto(antigo, 1))!.custo;
  expect(await custo()).toBeCloseTo(6.3, 5); // nada muda até informar o rendimento
  // 150 g de carne grelhada, que rende 70%, gastam 214 g crus: R$ 9,00.
  await antigo.runAsync('UPDATE insumos SET rendimento = 0.7 WHERE id = 1');
  expect(await custo()).toBeCloseTo(9, 5);
  await expect(antigo.runAsync('UPDATE insumos SET rendimento = 0 WHERE id = 1')).rejects.toThrow();
});
