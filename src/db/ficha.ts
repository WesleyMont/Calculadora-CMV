import type { SQLiteDatabase } from 'expo-sqlite';

import type { Unidade } from '@/db/insumos';

export type ItemFicha = {
  insumoId: number;
  nome: string;
  unidade: Unidade;
  /** Preço do insumo, por kg, por litro ou por unidade. */
  preco: number;
  /** Quanto do insumo comprado fica pronto: 0.7 = 70%. */
  rendimento: number;
  /** Na unidade do insumo: 0.15 = 150 g quando ele é por kg. */
  quantidade: number;
};

export function listarFicha(db: SQLiteDatabase, produtoId: number) {
  return db.getAllAsync<ItemFicha>(
    `SELECT f.insumo_id AS insumoId, i.nome, i.unidade, i.preco, i.rendimento, f.quantidade
       FROM ficha_itens f JOIN insumos i ON i.id = f.insumo_id
      WHERE f.produto_id = ?
      ORDER BY i.nome`,
    [produtoId],
  );
}

/** Acrescenta o insumo ao produto ou, se ele já estiver lá, troca a quantidade. */
export async function salvarItemFicha(
  db: SQLiteDatabase,
  produtoId: number,
  insumoId: number,
  quantidade: number,
) {
  await db.runAsync(
    `INSERT INTO ficha_itens (produto_id, insumo_id, quantidade) VALUES (?, ?, ?)
     ON CONFLICT (produto_id, insumo_id) DO UPDATE SET quantidade = excluded.quantidade`,
    [produtoId, insumoId, quantidade],
  );
}

export async function removerItemFicha(db: SQLiteDatabase, produtoId: number, insumoId: number) {
  await db.runAsync('DELETE FROM ficha_itens WHERE produto_id = ? AND insumo_id = ?', [
    produtoId,
    insumoId,
  ]);
}
