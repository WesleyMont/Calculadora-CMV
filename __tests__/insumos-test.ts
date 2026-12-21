import { listarInsumos, salvarPrecoInsumo } from '@/db/insumos';
import { migrar } from '@/db/migracoes';
import { lerReais } from '@/utils/formato';

import { criarBancoEmMemoria } from '../test-utils/banco-em-memoria';

test('salva o novo preço do insumo', async () => {
  const db = criarBancoEmMemoria();
  await migrar(db);
  const [primeiro] = await listarInsumos(db);

  await salvarPrecoInsumo(db, primeiro.id, 99.5);

  expect((await listarInsumos(db))[0].preco).toBe(99.5);
});

test('lê preço com vírgula e recusa texto inválido', () => {
  expect(lerReais('40,50')).toBe(40.5);
  expect(lerReais('abc')).toBeNull();
  expect(lerReais('')).toBeNull();
});
