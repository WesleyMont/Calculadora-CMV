import type { SQLiteDatabase } from 'expo-sqlite';

import { verificarNomeLivre } from '@/db/nomes';

export const UNIDADES = ['kg', 'L', 'un'] as const;
export type Unidade = (typeof UNIDADES)[number];

export type Insumo = {
  id: number;
  nome: string;
  unidade: Unidade;
  /** Em reais, por kg, por litro ou por unidade. */
  preco: number;
  /** Quantos produtos usam o insumo. */
  usos: number;
};

export type NovoInsumo = Pick<Insumo, 'nome' | 'unidade' | 'preco'>;

export function listarInsumos(db: SQLiteDatabase) {
  return db.getAllAsync<Insumo>(
    `SELECT i.id, i.nome, i.unidade, i.preco,
            (SELECT COUNT(*) FROM ficha_itens f WHERE f.insumo_id = i.id) AS usos
       FROM insumos i
      ORDER BY i.nome`,
  );
}

/** Devolve o id do insumo criado. Falha se já existir um com o mesmo nome. */
export async function criarInsumo(db: SQLiteDatabase, { nome, unidade, preco }: NovoInsumo) {
  await verificarNomeLivre(db, 'insumos', nome.trim());
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO insumos (nome, unidade, preco) VALUES (?, ?, ?)',
    [nome.trim(), unidade, preco],
  );
  return lastInsertRowId;
}

/** Muda nome, unidade e preço. Falha se outro insumo já tiver esse nome. */
export async function editarInsumo(
  db: SQLiteDatabase,
  id: number,
  { nome, unidade, preco }: NovoInsumo,
) {
  await verificarNomeLivre(db, 'insumos', nome.trim(), id);
  await db.runAsync('UPDATE insumos SET nome = ?, unidade = ?, preco = ? WHERE id = ?', [
    nome.trim(),
    unidade,
    preco,
    id,
  ]);
}

/** Falha se algum produto ainda usa o insumo. */
export async function excluirInsumo(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM insumos WHERE id = ?', [id]);
}
