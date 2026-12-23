import type { SQLiteDatabase } from 'expo-sqlite';

import type { Canal, PlanoIfood } from '@/data/canais';
import type { Cobrancas } from '@/utils/cmv';

export type Ajustes = {
  /** Frações: 0.35 = 35%. */
  metaCmv: number;
  /** Pontos acima da meta que ainda contam como "Atenção". */
  margemAtencao: number;
  impostos: number;
  incluirImpostos: boolean;
  planoIfood: PlanoIfood;
  /** Sem impostos nem frete; a do iFood é a do plano escolhido. */
  cobrancas: Record<Canal, Cobrancas>;
  fretes: Record<Canal, Frete>;
};

/** Frete grátis que a loja banca para o cliente, em reais por pedido. */
export type Frete = { ativo: boolean; valor: number };

type LinhaAjustes = {
  meta_cmv: number;
  margem_atencao: number;
  impostos: number;
  incluir_impostos: number;
  plano_ifood: PlanoIfood;
};

type LinhaCobranca = { canal: Canal; desconto_entrega: number; taxas: number };

type LinhaFrete = { canal: Canal; ativo: number; valor: number };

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
  const fretes = await db.getAllAsync<LinhaFrete>('SELECT canal, ativo, valor FROM fretes');

  return {
    metaCmv: linha.meta_cmv,
    margemAtencao: linha.margem_atencao,
    impostos: linha.impostos,
    incluirImpostos: linha.incluir_impostos === 1,
    planoIfood: linha.plano_ifood,
    cobrancas: Object.fromEntries(
      cobrancas.map((item) => [
        item.canal,
        { descontoEntrega: item.desconto_entrega, taxas: item.taxas },
      ]),
    ) as Record<Canal, Cobrancas>,
    fretes: Object.fromEntries(
      fretes.map((item) => [item.canal, { ativo: item.ativo === 1, valor: item.valor }]),
    ) as Record<Canal, Frete>,
  };
}

export async function salvarMetaCmv(db: SQLiteDatabase, meta: number) {
  await db.runAsync('UPDATE ajustes SET meta_cmv = ? WHERE id = 1', [meta]);
}

export async function salvarMargemAtencao(db: SQLiteDatabase, margem: number) {
  await db.runAsync('UPDATE ajustes SET margem_atencao = ? WHERE id = 1', [margem]);
}

export async function salvarPlanoIfood(db: SQLiteDatabase, plano: PlanoIfood) {
  await db.runAsync('UPDATE ajustes SET plano_ifood = ? WHERE id = 1', [plano]);
}

/** Taxas (%) do canal; no iFood, as do plano escolhido. */
export async function salvarTaxas(db: SQLiteDatabase, canal: Canal, taxas: number) {
  await db.runAsync(
    `UPDATE cobrancas SET taxas = ?
      WHERE canal = ?
        AND modalidade = CASE canal WHEN 'iFood' THEN (SELECT plano_ifood FROM ajustes) ELSE 'padrao' END`,
    [taxas, canal],
  );
}

export async function salvarIncluirImpostos(db: SQLiteDatabase, incluir: boolean) {
  await db.runAsync('UPDATE ajustes SET incluir_impostos = ? WHERE id = 1', [incluir ? 1 : 0]);
}

export async function salvarImpostos(db: SQLiteDatabase, impostos: number) {
  await db.runAsync('UPDATE ajustes SET impostos = ? WHERE id = 1', [impostos]);
}

export async function salvarFrete(db: SQLiteDatabase, canal: Canal, frete: Frete) {
  await db.runAsync('UPDATE fretes SET ativo = ?, valor = ? WHERE canal = ?', [
    frete.ativo ? 1 : 0,
    frete.valor,
    canal,
  ]);
}

/**
 * Cobranças do canal para o cálculo: o frete grátis (se ligado) soma ao valor fixo por pedido,
 * e os impostos entram só quando a opção está ligada.
 */
export function obterCobrancas(ajustes: Ajustes, canal: Canal): Cobrancas {
  const cobrancas = { ...ajustes.cobrancas[canal] };
  const frete = ajustes.fretes[canal];
  if (frete.ativo) {
    cobrancas.descontoEntrega += frete.valor;
  }
  return ajustes.incluirImpostos ? { ...cobrancas, impostos: ajustes.impostos } : cobrancas;
}
