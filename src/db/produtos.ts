import type { SQLiteDatabase } from 'expo-sqlite';

import type { Canal } from '@/data/canais';
import { verificarNomeLivre } from '@/db/nomes';

export type Produto = {
  id: number;
  nome: string;
  /** Em reais, no canal consultado; `null` se o produto não tem preço nele. */
  preco: number | null;
  /** Soma dos ingredientes, em reais; `null` enquanto não há ingredientes. */
  custo: number | null;
};

/** Todos os produtos, com o preço do canal (se houver). */
export function listarProdutos(db: SQLiteDatabase, canal: Canal) {
  return db.getAllAsync<Produto>(
    `SELECT p.id, p.nome, p.custo, precos.preco
       FROM produtos_com_custo p
       LEFT JOIN precos ON precos.produto_id = p.id AND precos.canal = ?
      ORDER BY p.nome`,
    [canal],
  );
}

export function carregarProduto(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Omit<Produto, 'preco'>>(
    'SELECT id, nome, custo FROM produtos_com_custo WHERE id = ?',
    [id],
  );
}

/** Devolve o id do produto criado. Falha se já existir um com o mesmo nome. */
export async function criarProduto(db: SQLiteDatabase, nome: string) {
  await verificarNomeLivre(db, 'produtos', nome.trim());
  const { lastInsertRowId } = await db.runAsync('INSERT INTO produtos (nome) VALUES (?)', [
    nome.trim(),
  ]);
  return lastInsertRowId;
}

/** Muda o nome. Falha se outro produto já tiver esse nome. */
export async function renomearProduto(db: SQLiteDatabase, id: number, nome: string) {
  await verificarNomeLivre(db, 'produtos', nome.trim(), id);
  await db.runAsync('UPDATE produtos SET nome = ? WHERE id = ?', [nome.trim(), id]);
}

/** Apaga também os ingredientes e os preços do produto. */
export async function excluirProduto(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM produtos WHERE id = ?', [id]);
}

/** Preço de venda em cada canal em que o produto tem preço. */
export async function listarPrecos(db: SQLiteDatabase, produtoId: number) {
  const linhas = await db.getAllAsync<{ canal: Canal; preco: number }>(
    'SELECT canal, preco FROM precos WHERE produto_id = ?',
    [produtoId],
  );
  return Object.fromEntries(linhas.map(({ canal, preco }) => [canal, preco])) as Partial<
    Record<Canal, number>
  >;
}

export async function salvarPreco(
  db: SQLiteDatabase,
  produtoId: number,
  canal: Canal,
  preco: number,
) {
  await db.runAsync(
    `INSERT INTO precos (produto_id, canal, preco) VALUES (?, ?, ?)
     ON CONFLICT (produto_id, canal) DO UPDATE SET preco = excluded.preco`,
    [produtoId, canal, preco],
  );
}

export async function removerPreco(db: SQLiteDatabase, produtoId: number, canal: Canal) {
  await db.runAsync('DELETE FROM precos WHERE produto_id = ? AND canal = ?', [produtoId, canal]);
}
