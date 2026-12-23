import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import type { Canal, PlanoIfood } from '@/data/canais';
import {
  type Ajustes,
  carregarAjustes,
  type Frete,
  salvarFrete,
  salvarImpostos,
  salvarIncluirImpostos,
  salvarMargemAtencao,
  salvarMetaCmv,
  salvarPlanoIfood,
  salvarTaxas,
} from '@/db/ajustes';

type AjustesContextValue = {
  ajustes: Ajustes;
  setIncluirImpostos: (incluir: boolean) => void;
  setImpostos: (impostos: number) => void;
  setFrete: (canal: Canal, frete: Frete) => void;
  setMetaCmv: (meta: number) => void;
  setMargemAtencao: (margem: number) => void;
  setPlanoIfood: (plano: PlanoIfood) => void;
  setTaxas: (canal: Canal, taxas: number) => void;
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

  function setFrete(canal: Canal, frete: Frete) {
    setAjustes((atual) => atual && { ...atual, fretes: { ...atual.fretes, [canal]: frete } });
    salvarFrete(db, canal, frete).catch(setErro);
  }

  function setMetaCmv(metaCmv: number) {
    setAjustes((atual) => atual && { ...atual, metaCmv });
    salvarMetaCmv(db, metaCmv).catch(setErro);
  }

  function setMargemAtencao(margemAtencao: number) {
    setAjustes((atual) => atual && { ...atual, margemAtencao });
    salvarMargemAtencao(db, margemAtencao).catch(setErro);
  }

  // Cada plano tem suas taxas no banco: depois de trocar, relê tudo.
  function setPlanoIfood(plano: PlanoIfood) {
    salvarPlanoIfood(db, plano)
      .then(() => carregarAjustes(db))
      .then(setAjustes, setErro);
  }

  function setTaxas(canal: Canal, taxas: number) {
    setAjustes(
      (atual) =>
        atual && {
          ...atual,
          cobrancas: { ...atual.cobrancas, [canal]: { ...atual.cobrancas[canal], taxas } },
        },
    );
    salvarTaxas(db, canal, taxas).catch(setErro);
  }

  return (
    <AjustesContext
      value={{
        ajustes,
        setIncluirImpostos,
        setImpostos,
        setFrete,
        setMargemAtencao,
        setMetaCmv,
        setPlanoIfood,
        setTaxas,
      }}>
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
