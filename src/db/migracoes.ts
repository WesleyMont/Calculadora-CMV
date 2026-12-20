import type { SQLiteDatabase } from 'expo-sqlite';

import {
  AJUSTES_INICIAIS,
  COBRANCAS_INICIAIS,
  INSUMOS_INICIAIS,
  PRODUTOS_INICIAIS,
} from '@/db/dados-iniciais';

export const NOME_DO_BANCO = 'custopizza.db';

/**
 * Cada item leva o banco de uma versão para a seguinte.
 * Para mudar a estrutura, acrescente um item no fim; nunca edite um já publicado.
 */
const MIGRACOES: ((db: SQLiteDatabase) => Promise<void>)[] = [criarBanco];

export async function migrar(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL');
  // Vale por conexão e não tem efeito dentro de transação.
  await db.execAsync('PRAGMA foreign_keys = ON');

  const linha = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const versaoAtual = linha?.user_version ?? 0;

  for (let versao = versaoAtual; versao < MIGRACOES.length; versao++) {
    await db.withTransactionAsync(async () => {
      await MIGRACOES[versao](db);
      await db.execAsync(`PRAGMA user_version = ${versao + 1}`);
    });
  }
}

/** Dinheiro em reais e percentuais em fração (0.05 = 5%). */
async function criarBanco(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE ajustes (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      meta_cmv REAL NOT NULL CHECK (meta_cmv > 0 AND meta_cmv < 1),
      impostos REAL NOT NULL CHECK (impostos >= 0 AND impostos < 1),
      incluir_impostos INTEGER NOT NULL CHECK (incluir_impostos IN (0, 1)),
      plano_ifood TEXT NOT NULL CHECK (plano_ifood IN ('propria', 'parceira'))
    );

    -- O iFood tem uma linha por modalidade de entrega; os outros canais usam 'padrao'.
    CREATE TABLE cobrancas (
      canal TEXT NOT NULL CHECK (canal IN ('Loja', 'iFood', '99Food')),
      modalidade TEXT NOT NULL CHECK (modalidade IN ('padrao', 'propria', 'parceira')),
      desconto_entrega REAL NOT NULL CHECK (desconto_entrega >= 0),
      taxas REAL NOT NULL CHECK (taxas >= 0 AND taxas < 1),
      PRIMARY KEY (canal, modalidade),
      CHECK ((canal = 'iFood') = (modalidade <> 'padrao'))
    );

    -- Preço por kg ou por unidade.
    CREATE TABLE insumos (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
      unidade TEXT NOT NULL CHECK (unidade IN ('kg', 'un')),
      preco REAL NOT NULL CHECK (preco >= 0)
    );

    -- custo_informado só vale enquanto o produto não tem ficha técnica.
    CREATE TABLE produtos (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
      custo_informado REAL CHECK (custo_informado >= 0)
    );

    -- Ficha técnica. Quantidade na unidade do insumo: 0.3 = 300 g quando ele é por kg.
    CREATE TABLE ficha_itens (
      produto_id INTEGER NOT NULL REFERENCES produtos (id) ON DELETE CASCADE,
      insumo_id INTEGER NOT NULL REFERENCES insumos (id) ON DELETE RESTRICT,
      quantidade REAL NOT NULL CHECK (quantidade > 0),
      PRIMARY KEY (produto_id, insumo_id)
    );
    CREATE INDEX ficha_itens_insumo ON ficha_itens (insumo_id);

    CREATE TABLE precos (
      produto_id INTEGER NOT NULL REFERENCES produtos (id) ON DELETE CASCADE,
      canal TEXT NOT NULL CHECK (canal IN ('Loja', 'iFood', '99Food')),
      preco REAL NOT NULL CHECK (preco > 0),
      PRIMARY KEY (produto_id, canal)
    );

    -- Custo sempre calculado: mudar um insumo reflete em todas as pizzas que o usam.
    CREATE VIEW produtos_com_custo AS
    SELECT
      p.id,
      p.nome,
      COALESCE(
        (SELECT SUM(f.quantidade * i.preco)
           FROM ficha_itens f JOIN insumos i ON i.id = f.insumo_id
          WHERE f.produto_id = p.id),
        p.custo_informado
      ) AS custo
    FROM produtos p;
  `);

  const { metaCmv, impostos, incluirImpostos, planoIfood } = AJUSTES_INICIAIS;
  await db.runAsync(
    `INSERT INTO ajustes (id, meta_cmv, impostos, incluir_impostos, plano_ifood)
     VALUES (1, ?, ?, ?, ?)`,
    [metaCmv, impostos, incluirImpostos ? 1 : 0, planoIfood],
  );
  for (const item of COBRANCAS_INICIAIS) {
    await db.runAsync(
      'INSERT INTO cobrancas (canal, modalidade, desconto_entrega, taxas) VALUES (?, ?, ?, ?)',
      [item.canal, item.modalidade, item.descontoEntrega, item.taxas],
    );
  }
  for (const item of INSUMOS_INICIAIS) {
    await db.runAsync('INSERT INTO insumos (nome, unidade, preco) VALUES (?, ?, ?)', [
      item.nome,
      item.unidade,
      item.preco,
    ]);
  }
  for (const item of PRODUTOS_INICIAIS) {
    const { lastInsertRowId } = await db.runAsync(
      'INSERT INTO produtos (nome, custo_informado) VALUES (?, ?)',
      [item.nome, item.custo],
    );
    await db.runAsync("INSERT INTO precos (produto_id, canal, preco) VALUES (?, 'Loja', ?)", [
      lastInsertRowId,
      item.precoLoja,
    ]);
  }
}
