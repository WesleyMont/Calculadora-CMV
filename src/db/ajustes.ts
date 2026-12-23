import type { SQLiteDatabase } from 'expo-sqlite';

import { type Canal, listarCanais } from '@/db/canais';
import type { Cobrancas } from '@/utils/cmv';

export type Ajustes = {
  /** Frações: 0.35 = 35%. */
  metaCmv: number;
  /** Pontos acima da meta que ainda contam como "Atenção". */
  margemAtencao: number;
  impostos: number;
  incluirImpostos: boolean;
  /** Se a tela de boas-vindas já foi concluída ou pulada. */
  configurado: boolean;
  /** Na ordem em que aparecem; sempre pelo menos um. */
  canais: Canal[];
};

type LinhaAjustes = {
  meta_cmv: number;
  margem_atencao: number;
  impostos: number;
  incluir_impostos: number;
  configurado: number;
};

export async function carregarAjustes(db: SQLiteDatabase): Promise<Ajustes> {
  const linha = await db.getFirstAsync<LinhaAjustes>('SELECT * FROM ajustes WHERE id = 1');
  if (!linha) {
    throw new Error('O banco está sem a linha de ajustes.');
  }
  return {
    metaCmv: linha.meta_cmv,
    margemAtencao: linha.margem_atencao,
    impostos: linha.impostos,
    incluirImpostos: linha.incluir_impostos === 1,
    configurado: linha.configurado === 1,
    canais: await listarCanais(db),
  };
}

export async function salvarMetaCmv(db: SQLiteDatabase, meta: number) {
  await db.runAsync('UPDATE ajustes SET meta_cmv = ? WHERE id = 1', [meta]);
}

export async function salvarMargemAtencao(db: SQLiteDatabase, margem: number) {
  await db.runAsync('UPDATE ajustes SET margem_atencao = ? WHERE id = 1', [margem]);
}

export async function salvarIncluirImpostos(db: SQLiteDatabase, incluir: boolean) {
  await db.runAsync('UPDATE ajustes SET incluir_impostos = ? WHERE id = 1', [incluir ? 1 : 0]);
}

export async function salvarImpostos(db: SQLiteDatabase, impostos: number) {
  await db.runAsync('UPDATE ajustes SET impostos = ? WHERE id = 1', [impostos]);
}

export async function concluirBoasVindas(db: SQLiteDatabase) {
  await db.runAsync('UPDATE ajustes SET configurado = 1 WHERE id = 1');
}

/**
 * Cobranças do canal para o cálculo: o frete grátis (se ligado) é o valor fixo por pedido,
 * e os impostos entram só quando a opção está ligada.
 */
export function obterCobrancas(ajustes: Ajustes, canal: Canal): Cobrancas {
  const cobrancas = { descontoEntrega: canal.freteAtivo ? canal.frete : 0, taxas: canal.taxas };
  return ajustes.incluirImpostos ? { ...cobrancas, impostos: ajustes.impostos } : cobrancas;
}
