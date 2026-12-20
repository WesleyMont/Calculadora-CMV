import type { SQLiteDatabase } from 'expo-sqlite';

import type { Canal } from '@/data/canais';

export type Produto = {
  id: number;
  nome: string;
  /** Em reais, no canal consultado. */
  preco: number;
  /** Em reais; `null` enquanto não há ficha técnica nem custo informado. */
  custo: number | null;
};

/** Produtos com preço cadastrado no canal. */
export function listarProdutos(db: SQLiteDatabase, canal: Canal) {
  return db.getAllAsync<Produto>(
    `SELECT p.id, p.nome, p.custo, precos.preco
       FROM produtos_com_custo p JOIN precos ON precos.produto_id = p.id
      WHERE precos.canal = ?
      ORDER BY p.nome`,
    [canal],
  );
}
