import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { listarProdutos, type Produto } from '@/db/produtos';

/** Produtos do canal, relidos sempre que a tela volta ao foco. `null` enquanto carrega. */
export function useProdutos(canalId: number) {
  const db = useSQLiteContext();
  const [resultado, setResultado] = useState<{ canalId: number; produtos: Produto[] } | null>(null);
  const [erro, setErro] = useState<unknown>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      listarProdutos(db, canalId).then(
        (produtos) => ativo && setResultado({ canalId, produtos }),
        (falha) => ativo && setErro(falha),
      );
      return () => {
        ativo = false;
      };
    }, [db, canalId]),
  );

  // Entrega a falha à tela de erro do Expo Router.
  if (erro) throw erro;
  return resultado?.canalId === canalId ? resultado.produtos : null;
}
