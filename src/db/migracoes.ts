import type { SQLiteDatabase } from 'expo-sqlite';

import { AJUSTES_INICIAIS, COBRANCAS_INICIAIS } from '@/db/dados-iniciais';

export const NOME_DO_BANCO = 'calculadora-cmv.db';

/**
 * Cada item leva o banco de uma versão para a seguinte.
 * Para mudar a estrutura, acrescente um item no fim; nunca edite um já publicado.
 */
const MIGRACOES: ((db: SQLiteDatabase) => Promise<void>)[] = [
  criarBanco,
  criarFretes,
  incluirFreteNaLoja,
  incluirMargemAtencao,
];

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

    -- Preço por kg, por litro ou por unidade.
    CREATE TABLE insumos (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
      unidade TEXT NOT NULL CHECK (unidade IN ('kg', 'L', 'un')),
      preco REAL NOT NULL CHECK (preco >= 0)
    );

    CREATE TABLE produtos (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE
    );

    -- Ficha técnica. Quantidade na unidade do insumo: 0.15 = 150 g quando ele é por kg.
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

    -- Custo sempre calculado: mudar um insumo reflete em todos os produtos que o usam.
    -- Sem ingredientes, o custo é NULL.
    CREATE VIEW produtos_com_custo AS
    SELECT
      p.id,
      p.nome,
      (SELECT SUM(f.quantidade * i.preco)
         FROM ficha_itens f JOIN insumos i ON i.id = f.insumo_id
        WHERE f.produto_id = p.id) AS custo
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
}

/**
 * v2: frete grátis que a loja banca para o cliente no iFood e na 99Food.
 * Os valores que estavam em desconto_entrega desses canais eram esse frete e passam para cá.
 */
async function criarFretes(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE fretes (
      canal TEXT PRIMARY KEY CHECK (canal IN ('iFood', '99Food')),
      ativo INTEGER NOT NULL CHECK (ativo IN (0, 1)),
      valor REAL NOT NULL CHECK (valor >= 0)
    );

    INSERT INTO fretes (canal, ativo, valor)
    SELECT canal, 1, MAX(desconto_entrega) FROM cobrancas
     WHERE canal IN ('iFood', '99Food')
     GROUP BY canal;

    UPDATE cobrancas SET desconto_entrega = 0 WHERE canal IN ('iFood', '99Food');
  `);
}

/**
 * v3: a Loja também dá frete grátis (os R$ 5,00 vão para o entregador da loja).
 * O SQLite não muda o CHECK de uma tabela, então fretes é recriada com a Loja permitida.
 */
async function incluirFreteNaLoja(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE fretes_v3 (
      canal TEXT PRIMARY KEY CHECK (canal IN ('Loja', 'iFood', '99Food')),
      ativo INTEGER NOT NULL CHECK (ativo IN (0, 1)),
      valor REAL NOT NULL CHECK (valor >= 0)
    );

    INSERT INTO fretes_v3 (canal, ativo, valor) SELECT canal, ativo, valor FROM fretes;
    INSERT INTO fretes_v3 (canal, ativo, valor)
    SELECT 'Loja', 1, desconto_entrega FROM cobrancas WHERE canal = 'Loja';

    DROP TABLE fretes;
    ALTER TABLE fretes_v3 RENAME TO fretes;

    UPDATE cobrancas SET desconto_entrega = 0 WHERE canal = 'Loja';
  `);
}

/** Pontos acima da meta que ainda contam como "Atenção": 0.05 = 5 pontos. */
async function incluirMargemAtencao(db: SQLiteDatabase) {
  await db.execAsync(`
    ALTER TABLE ajustes ADD COLUMN margem_atencao REAL NOT NULL DEFAULT 0.05
      CHECK (margem_atencao > 0 AND margem_atencao < 1);
  `);
}
