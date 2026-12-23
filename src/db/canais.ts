import type { SQLiteDatabase } from 'expo-sqlite';

import { verificarNomeLivre } from '@/db/nomes';

/** Onde a loja vende: balcão, iFood, WhatsApp… Percentuais em fração: 0.12 = 12%. */
export type Canal = {
  id: number;
  nome: string;
  /** Comissão, pagamento online e maquininha, sem impostos. */
  taxas: number;
  /** Se a loja banca o frete do cliente nesse canal. */
  freteAtivo: boolean;
  /** Quanto a loja paga de frete por pedido, em reais. */
  frete: number;
};

export type NovoCanal = Pick<Canal, 'nome' | 'taxas'>;

type LinhaCanal = { id: number; nome: string; taxas: number; frete_ativo: number; frete: number };

export async function listarCanais(db: SQLiteDatabase): Promise<Canal[]> {
  const linhas = await db.getAllAsync<LinhaCanal>(
    'SELECT id, nome, taxas, frete_ativo, frete FROM canais ORDER BY ordem, id',
  );
  return linhas.map(({ frete_ativo, ...canal }) => ({ ...canal, freteAtivo: frete_ativo === 1 }));
}

/** Devolve o id do canal criado, que vai para o fim da lista. Falha se o nome já existir. */
export async function criarCanal(db: SQLiteDatabase, { nome, taxas }: NovoCanal) {
  await verificarNomeLivre(db, 'canais', nome.trim());
  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO canais (nome, taxas, frete_ativo, frete, ordem)
     VALUES (?, ?, 0, 0, (SELECT COALESCE(MAX(ordem), 0) + 1 FROM canais))`,
    [nome.trim(), taxas],
  );
  return lastInsertRowId;
}

/** Falha se outro canal já tiver esse nome. */
export async function renomearCanal(db: SQLiteDatabase, id: number, nome: string) {
  await verificarNomeLivre(db, 'canais', nome.trim(), id);
  await db.runAsync('UPDATE canais SET nome = ? WHERE id = ?', [nome.trim(), id]);
}

export async function salvarTaxasCanal(db: SQLiteDatabase, id: number, taxas: number) {
  await db.runAsync('UPDATE canais SET taxas = ? WHERE id = ?', [taxas, id]);
}

export async function salvarFreteCanal(
  db: SQLiteDatabase,
  id: number,
  { freteAtivo, frete }: Pick<Canal, 'freteAtivo' | 'frete'>,
) {
  await db.runAsync('UPDATE canais SET frete_ativo = ?, frete = ? WHERE id = ?', [
    freteAtivo ? 1 : 0,
    frete,
    id,
  ]);
}

/** Apaga também os preços dos produtos nesse canal. */
export async function excluirCanal(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM canais WHERE id = ?', [id]);
}

/**
 * Troca a lista inteira pelos canais escolhidos, na ordem dada: os de mesmo nome são mantidos
 * (com a taxa nova), os que faltam são criados e os que sobram, apagados com seus preços.
 */
export async function definirCanais(db: SQLiteDatabase, canais: NovoCanal[]) {
  if (canais.length === 0) {
    throw new Error('A loja precisa de pelo menos um canal de venda.');
  }
  const chave = (nome: string) => nome.trim().toLocaleLowerCase('pt-BR');
  await db.withTransactionAsync(async () => {
    const existentes = await listarCanais(db);
    for (const existente of existentes) {
      if (!canais.some((canal) => chave(canal.nome) === chave(existente.nome))) {
        await excluirCanal(db, existente.id);
      }
    }
    for (const [indice, canal] of canais.entries()) {
      const existente = existentes.find((item) => chave(item.nome) === chave(canal.nome));
      if (existente) {
        await db.runAsync('UPDATE canais SET taxas = ?, ordem = ? WHERE id = ?', [
          canal.taxas,
          indice + 1,
          existente.id,
        ]);
      } else {
        await db.runAsync(
          'INSERT INTO canais (nome, taxas, frete_ativo, frete, ordem) VALUES (?, ?, 0, 0, ?)',
          [canal.nome.trim(), canal.taxas, indice + 1],
        );
      }
    }
  });
}
