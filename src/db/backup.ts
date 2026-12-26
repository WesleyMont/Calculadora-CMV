import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Backup: todos os dados do app num JSON, com os nomes das colunas do banco.
 * Restaurar substitui tudo o que existe pelo conteúdo do arquivo.
 */
const APP = 'calculadora-cmv';
const VERSAO = 1;

// Ordem de inserção: quem é referenciado vem antes de quem referencia.
const TABELAS = {
  canais: ['id', 'nome', 'taxas', 'frete_ativo', 'frete', 'ordem'],
  insumos: ['id', 'nome', 'unidade', 'preco', 'rendimento'],
  produtos: ['id', 'nome'],
  ficha_itens: ['produto_id', 'insumo_id', 'quantidade'],
  precos: ['produto_id', 'canal_id', 'preco'],
} as const;
const AJUSTES = ['meta_cmv', 'impostos', 'incluir_impostos', 'margem_atencao'] as const;

type Tabela = keyof typeof TABELAS;
type Valor = string | number | null;
type Linha = Record<string, Valor>;

export type Backup = {
  app: typeof APP;
  versao: number;
  criadoEm: string;
  ajustes: Linha;
} & Record<Tabela, Linha[]>;

/** Erro com mensagem para mostrar a quem usa o app. */
export class BackupInvalido extends Error {}

export async function gerarBackup(db: SQLiteDatabase): Promise<Backup> {
  const ajustes = await db.getFirstAsync<Linha>(
    `SELECT ${AJUSTES.join(', ')} FROM ajustes WHERE id = 1`,
  );
  const tabelas = {} as Record<Tabela, Linha[]>;
  for (const [tabela, colunas] of Object.entries(TABELAS) as [Tabela, readonly string[]][]) {
    tabelas[tabela] = await db.getAllAsync<Linha>(
      `SELECT ${colunas.join(', ')} FROM ${tabela} ORDER BY rowid`,
    );
  }
  return {
    app: APP,
    versao: VERSAO,
    criadoEm: new Date().toISOString(),
    ajustes: ajustes!,
    ...tabelas,
  };
}

/** Lê o texto do arquivo e confere se é um backup deste app, sem gravar nada. */
export function lerBackup(texto: string): Backup {
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new BackupInvalido('O arquivo escolhido não é um backup da Calculadora CMV.');
  }
  if (!ehObjeto(dados) || dados.app !== APP) {
    throw new BackupInvalido('O arquivo escolhido não é um backup da Calculadora CMV.');
  }
  if (dados.versao !== VERSAO) {
    throw new BackupInvalido(
      'Este backup é de outra versão do app. Atualize o app e tente de novo.',
    );
  }
  const linhasValidas = (linhas: unknown) =>
    Array.isArray(linhas) && linhas.every((linha) => ehObjeto(linha) && valoresSimples(linha));
  const tabelasValidas = (Object.keys(TABELAS) as Tabela[]).every((t) => linhasValidas(dados[t]));
  if (!ehObjeto(dados.ajustes) || !valoresSimples(dados.ajustes) || !tabelasValidas) {
    throw new BackupInvalido('O backup está incompleto ou foi alterado.');
  }
  if ((dados.canais as Linha[]).length === 0) {
    throw new BackupInvalido('O backup não tem nenhum canal de venda.');
  }
  return dados as Backup;
}

/** Apaga os dados atuais e grava os do backup. Se algo falhar, nada muda. */
export async function restaurarBackup(db: SQLiteDatabase, backup: Backup) {
  const tabelas = Object.entries(TABELAS) as [Tabela, readonly string[]][];
  try {
    await db.withTransactionAsync(async () => {
      for (const [tabela] of [...tabelas].reverse()) {
        await db.runAsync(`DELETE FROM ${tabela}`);
      }
      for (const [tabela, colunas] of tabelas) {
        const sql = `INSERT INTO ${tabela} (${colunas.join(', ')})
                     VALUES (${colunas.map(() => '?').join(', ')})`;
        for (const linha of backup[tabela]) {
          await db.runAsync(
            sql,
            colunas.map((coluna) => linha[coluna] ?? null),
          );
        }
      }
      await db.runAsync(
        `UPDATE ajustes SET ${AJUSTES.map((c) => `${c} = ?`).join(', ')}, configurado = 1
          WHERE id = 1`,
        AJUSTES.map((coluna) => backup.ajustes[coluna] ?? null),
      );
    });
  } catch {
    throw new BackupInvalido(
      'O backup tem dados inválidos. Seus dados atuais não foram alterados.',
    );
  }
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function valoresSimples(linha: Record<string, unknown>) {
  return Object.values(linha).every(
    (valor) => valor === null || typeof valor === 'string' || typeof valor === 'number',
  );
}
