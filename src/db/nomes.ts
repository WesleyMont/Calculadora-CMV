import type { SQLiteDatabase } from 'expo-sqlite';

const NOME_REPETIDO = 'NomeRepetido';

/**
 * Recusa um nome que já existe na tabela, sem diferenciar maiúsculas (a coluna é NOCASE).
 * Ao editar, `ignorarId` é o próprio registro: trocar "pão" por "Pão" não conta como repetido.
 * Confere antes de gravar porque, no web, o expo-sqlite troca a mensagem do SQLite por uma genérica.
 */
export async function verificarNomeLivre(
  db: SQLiteDatabase,
  tabela: 'insumos' | 'produtos' | 'canais',
  nome: string,
  ignorarId?: number,
) {
  const existente = await db.getFirstAsync(
    `SELECT 1 FROM ${tabela} WHERE nome = ? AND id IS NOT ?`,
    [nome, ignorarId ?? null],
  );
  if (existente) {
    const erro = new Error(`Já existe "${nome}" em ${tabela}.`);
    erro.name = NOME_REPETIDO;
    throw erro;
  }
}

/** A gravação falhou porque já existe um registro com esse nome. */
export function ehNomeRepetido(erro: unknown) {
  return (
    (erro instanceof Error && erro.name === NOME_REPETIDO) ||
    /UNIQUE constraint failed/.test(String(erro))
  );
}
