import type { SQLiteDatabase } from 'expo-sqlite';

import type { Canal, PlanoIfood } from '@/data/canais';
import type { Cobrancas } from '@/utils/cmv';

export type Ajustes = {
  /** Frações: 0.35 = 35%. */
  metaCmv: number;
  impostos: number;
  incluirImpostos: boolean;
  planoIfood: PlanoIfood;
  /** Sem impostos; a do iFood é a do plano escolhido. */
  cobrancas: Record<Canal, Cobrancas>;
};

type LinhaAjustes = {
  meta_cmv: number;
  impostos: number;
  incluir_impostos: number;
  plano_ifood: PlanoIfood;
};

type LinhaCobranca = { canal: Canal; desconto_entrega: number; taxas: number };

export async function carregarAjustes(db: SQLiteDatabase): Promise<Ajustes> {
  const linha = await db.getFirstAsync<LinhaAjustes>('SELECT * FROM ajustes WHERE id = 1');
  if (!linha) {
    throw new Error('O banco está sem a linha de ajustes.');
  }
  const cobrancas = await db.getAllAsync<LinhaCobranca>(
    `SELECT canal, desconto_entrega, taxas FROM cobrancas
      WHERE modalidade = CASE canal WHEN 'iFood' THEN ? ELSE 'padrao' END`,
    [linha.plano_ifood],
  );

  return {
    metaCmv: linha.meta_cmv,
    impostos: linha.impostos,
    incluirImpostos: linha.incluir_impostos === 1,
    planoIfood: linha.plano_ifood,
    cobrancas: Object.fromEntries(
      cobrancas.map((item) => [
        item.canal,
        { descontoEntrega: item.desconto_entrega, taxas: item.taxas },
      ]),
    ) as Record<Canal, Cobrancas>,
  };
}

export async function salvarIncluirImpostos(db: SQLiteDatabase, incluir: boolean) {
  await db.runAsync('UPDATE ajustes SET incluir_impostos = ? WHERE id = 1', [incluir ? 1 : 0]);
}

/** Cobranças do canal, com os impostos somados só quando a opção está ligada. */
export function obterCobrancas(ajustes: Ajustes, canal: Canal): Cobrancas {
  const cobrancas = ajustes.cobrancas[canal];
  return ajustes.incluirImpostos ? { ...cobrancas, impostos: ajustes.impostos } : cobrancas;
}
export async function salvarImpostos(db: SQLiteDatabase, impostos: number) {
  await db.runAsync('UPDATE ajustes SET impostos = ? WHERE id = 1', [impostos]);
}
