import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import type { Canal } from '@/data/canais';
import { listarProdutos, type Produto } from '@/db/produtos';

/** Produtos do canal, relidos sempre que a tela volta ao foco. `null` enquanto carrega. */
export function useProdutos(canal: Canal) {
  const db = useSQLiteContext();
  const [resultado, setResultado] = useState<{ canal: Canal; produtos: Produto[] } | null>(null);
  const [erro, setErro] = useState<unknown>(null);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      listarProdutos(db, canal).then(
        (produtos) => ativo && setResultado({ canal, produtos }),
        (falha) => ativo && setErro(falha),
      );
      return () => {
        ativo = false;
      };
    }, [db, canal]),
  );

  // Entrega a falha à tela de erro do Expo Router.
  if (erro) throw erro;
  return resultado?.canal === canal ? resultado.produtos : null;
}
