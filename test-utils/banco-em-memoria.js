import { DatabaseSync } from 'node:sqlite';

/** Imita a parte da API do expo-sqlite usada no app, com o SQLite do Node. */
export function criarBancoEmMemoria() {
  const sqlite = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  const db = {
    execAsync: async (sql) => sqlite.exec(sql),
    getFirstAsync: async (sql, params = []) => sqlite.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql, params = []) => sqlite.prepare(sql).all(...params),
    runAsync: async (sql, params = []) => {
      const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    withTransactionAsync: async (tarefa) => {
      sqlite.exec('BEGIN');
      try {
        await tarefa();
        sqlite.exec('COMMIT');
      } catch (erro) {
        sqlite.exec('ROLLBACK');
        throw erro;
      }
    },
  };
  return /** @type {import('expo-sqlite').SQLiteDatabase} */ (/** @type {unknown} */ (db));
}
