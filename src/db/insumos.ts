import type { SQLiteDatabase } from 'expo-sqlite';

export type Insumo = {
  id: number;
  nome: string;
  unidade: 'kg' | 'un';
  /** Em reais, por kg ou por unidade. */
  preco: number;
};

export function listarInsumos(db: SQLiteDatabase) {
  return db.getAllAsync<Insumo>('SELECT id, nome, unidade, preco FROM insumos ORDER BY nome');
}

export async function salvarPrecoInsumo(db: SQLiteDatabase, id: number, preco: number) {
  await db.runAsync('UPDATE insumos SET preco = ? WHERE id = ?', [preco, id]);
}
