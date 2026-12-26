import type { SQLiteDatabase } from 'expo-sqlite';

import { carregarAjustes, salvarMetaCmv } from '@/db/ajustes';
import { BackupInvalido, gerarBackup, lerBackup, restaurarBackup } from '@/db/backup';
import { criarCanal, listarCanais } from '@/db/canais';
import { listarFicha, salvarItemFicha } from '@/db/ficha';
import { criarInsumo, listarInsumos } from '@/db/insumos';
import { migrar } from '@/db/migracoes';
import { carregarProduto, criarProduto, listarPrecos, salvarPreco } from '@/db/produtos';

import { criarBancoEmMemoria } from '../test-utils/banco-em-memoria';

async function bancoNovo() {
  const db = criarBancoEmMemoria();
  await migrar(db);
  return db;
}

/** Um banco com um canal a mais, meta 30%, um X-Burger com carne de rendimento 70% e preço. */
async function bancoComDados() {
  const db = await bancoNovo();
  await salvarMetaCmv(db, 0.3);
  await criarCanal(db, { nome: 'Balcão', taxas: 0.02 });
  const balcao = (await listarCanais(db)).find((canal) => canal.nome === 'Balcão')!;
  const pao = await criarInsumo(db, { nome: 'Pão', unidade: 'un', preco: 2.5 });
  const carne = await criarInsumo(db, { nome: 'Carne', unidade: 'kg', preco: 42, rendimento: 0.7 });
  const produto = await criarProduto(db, 'X-Burger');
  await salvarItemFicha(db, produto, pao, 1);
  await salvarItemFicha(db, produto, carne, 0.15);
  await salvarPreco(db, produto, balcao.id, 29.9);
  return { db, produto };
}

async function resumo(db: SQLiteDatabase, produto: number) {
  return {
    // Quem restaura um backup não vê a boas-vindas; por isso `configurado` fica de fora.
    ajustes: { ...(await carregarAjustes(db)), configurado: undefined },
    insumos: await listarInsumos(db),
    produto: await carregarProduto(db, produto),
    ficha: await listarFicha(db, produto),
    precos: await listarPrecos(db, produto),
  };
}

test('backup salvo e restaurado em outro aparelho traz tudo igual', async () => {
  const { db, produto } = await bancoComDados();
  const texto = JSON.stringify(await gerarBackup(db));

  const outro = await bancoNovo();
  await restaurarBackup(outro, lerBackup(texto));

  expect(await resumo(outro, produto)).toEqual(await resumo(db, produto));
  expect((await carregarProduto(outro, produto))?.custo).toBeCloseTo(11.5);
  expect((await carregarAjustes(outro)).configurado).toBe(true);
});

test('restaurar substitui os dados que já existiam', async () => {
  const { db } = await bancoComDados();
  const backup = await gerarBackup(db);

  const outro = await bancoNovo();
  await criarInsumo(outro, { nome: 'Queijo', unidade: 'kg', preco: 40 });
  await restaurarBackup(outro, backup);

  expect((await listarInsumos(outro)).map((insumo) => insumo.nome).sort()).toEqual([
    'Carne',
    'Pão',
  ]);
});

test('arquivo que não é backup é recusado', () => {
  expect(() => lerBackup('não é json')).toThrow(BackupInvalido);
  expect(() => lerBackup('{"app":"outro"}')).toThrow(BackupInvalido);
  expect(() => lerBackup('{"app":"calculadora-cmv","versao":99}')).toThrow(
    'Este backup é de outra versão do app. Atualize o app e tente de novo.',
  );
  expect(() => lerBackup('{"app":"calculadora-cmv","versao":1}')).toThrow(
    'O backup está incompleto ou foi alterado.',
  );
});

test('backup com dado inválido não muda nada', async () => {
  const { db } = await bancoComDados();
  const backup = await gerarBackup(db);
  backup.insumos[0].preco = -5;

  const outro = await bancoNovo();
  await criarInsumo(outro, { nome: 'Queijo', unidade: 'kg', preco: 40 });
  await expect(restaurarBackup(outro, lerBackup(JSON.stringify(backup)))).rejects.toThrow(
    BackupInvalido,
  );
  expect((await listarInsumos(outro)).map((insumo) => insumo.nome)).toEqual(['Queijo']);
});
