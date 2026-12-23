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
  /** Quanto do que foi comprado fica pronto para o prato: 0.7 = 70%; 2.5 = 250%. */
  rendimento: number;
  /** Quantos produtos usam o insumo. */
  usos: number;
};

/** Sem `rendimento`, vale 1 (100%): o peso não muda no preparo. */
export type NovoInsumo = Pick<Insumo, 'nome' | 'unidade' | 'preco'> & { rendimento?: number };

export function listarInsumos(db: SQLiteDatabase) {
  return db.getAllAsync<Insumo>(
    `SELECT i.id, i.nome, i.unidade, i.preco, i.rendimento,
            (SELECT COUNT(*) FROM ficha_itens f WHERE f.insumo_id = i.id) AS usos
       FROM insumos i
      ORDER BY i.nome`,
  );
}

/** Devolve o id do insumo criado. Falha se já existir um com o mesmo nome. */
export async function criarInsumo(
  db: SQLiteDatabase,
  { nome, unidade, preco, rendimento = 1 }: NovoInsumo,
) {
  await verificarNomeLivre(db, 'insumos', nome.trim());
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO insumos (nome, unidade, preco, rendimento) VALUES (?, ?, ?, ?)',
    [nome.trim(), unidade, preco, rendimento],
  );
  return lastInsertRowId;
}

/** Muda nome, unidade, preço e rendimento. Falha se outro insumo já tiver esse nome. */
export async function editarInsumo(
  db: SQLiteDatabase,
  id: number,
  { nome, unidade, preco, rendimento = 1 }: NovoInsumo,
) {
  await verificarNomeLivre(db, 'insumos', nome.trim(), id);
  await db.runAsync(
    'UPDATE insumos SET nome = ?, unidade = ?, preco = ?, rendimento = ? WHERE id = ?',
    [nome.trim(), unidade, preco, rendimento, id],
  );
}

/** Falha se algum produto ainda usa o insumo. */
export async function excluirInsumo(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM insumos WHERE id = ?', [id]);
}
