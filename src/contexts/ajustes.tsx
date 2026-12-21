import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import { type Ajustes, carregarAjustes, salvarImpostos, salvarIncluirImpostos } from '@/db/ajustes';

type AjustesContextValue = {
  ajustes: Ajustes;
  setIncluirImpostos: (incluir: boolean) => void;
  setImpostos: (impostos: number) => void;
};

const AjustesContext = createContext<AjustesContextValue | null>(null);

/** Lê os ajustes do banco e só mostra o app depois que eles chegam. */
export function AjustesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [ajustes, setAjustes] = useState<Ajustes | null>(null);
  const [erro, setErro] = useState<unknown>(null);

  useEffect(() => {
    carregarAjustes(db).then(setAjustes, setErro);
  }, [db]);

  // Entrega a falha à tela de erro do Expo Router.
  if (erro) throw erro;
  if (!ajustes) return null;

  function setIncluirImpostos(incluirImpostos: boolean) {
    setAjustes((atual) => atual && { ...atual, incluirImpostos });
    salvarIncluirImpostos(db, incluirImpostos).catch(setErro);
  }

  function setImpostos(impostos: number) {
    setAjustes((atual) => atual && { ...atual, impostos });
    salvarImpostos(db, impostos).catch(setErro);
  }

  return (
    <AjustesContext value={{ ajustes, setIncluirImpostos, setImpostos }}>
      {children}
    </AjustesContext>
  );
}

export function useAjustes() {
  const contexto = use(AjustesContext);
  if (!contexto) {
    throw new Error('useAjustes precisa estar dentro de AjustesProvider.');
  }
  return contexto;
}
