import { useSQLiteContext } from 'expo-sqlite';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';

import {
  type Ajustes,
  carregarAjustes,
  concluirBoasVindas,
  salvarImpostos,
  salvarIncluirImpostos,
  salvarMargemAtencao,
  salvarMetaCmv,
} from '@/db/ajustes';
import { type Backup, restaurarBackup } from '@/db/backup';
import {
  type Canal,
  criarCanal,
  definirCanais,
  excluirCanal,
  type NovoCanal,
  renomearCanal,
  salvarFreteCanal,
  salvarTaxasCanal,
} from '@/db/canais';

type AjustesContextValue = {
  ajustes: Ajustes;
  /** Quantas vezes um backup foi restaurado; usado como `key` para as telas recriarem os campos. */
  restauracoes: number;
  setIncluirImpostos: (incluir: boolean) => void;
  setImpostos: (impostos: number) => void;
  setMetaCmv: (meta: number) => void;
  setMargemAtencao: (margem: number) => void;
  // As mudanças de canal devolvem a promessa para a tela tratar, por exemplo, nome repetido.
  criarCanal: (canal: NovoCanal) => Promise<void>;
  renomearCanal: (id: number, nome: string) => Promise<void>;
  setTaxasCanal: (id: number, taxas: number) => Promise<void>;
  setFreteCanal: (id: number, frete: Pick<Canal, 'freteAtivo' | 'frete'>) => Promise<void>;
  excluirCanal: (id: number) => Promise<void>;
  /** Grava os canais e os impostos escolhidos na boas-vindas e não a mostra de novo. */
  concluirBoasVindas: (canais: NovoCanal[], impostos: number) => Promise<void>;
  pularBoasVindas: () => Promise<void>;
  /** Troca todos os dados pelos do backup e relê os ajustes. */
  restaurarBackup: (backup: Backup) => Promise<void>;
};

const AjustesContext = createContext<AjustesContextValue | null>(null);

/** Lê os ajustes do banco e só mostra o app depois que eles chegam. */
export function AjustesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [ajustes, setAjustes] = useState<Ajustes | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [restauracoes, setRestauracoes] = useState(0);

  useEffect(() => {
    carregarAjustes(db).then(setAjustes, setErro);
  }, [db]);

  // Entrega a falha à tela de erro do Expo Router.
  if (erro) throw erro;
  if (!ajustes) return null;

  /** Grava e relê os ajustes, para todas as telas verem a mudança. */
  async function gravar(acao: Promise<unknown>) {
    await acao;
    setAjustes(await carregarAjustes(db));
  }

  function setIncluirImpostos(incluirImpostos: boolean) {
    setAjustes((atual) => atual && { ...atual, incluirImpostos });
    salvarIncluirImpostos(db, incluirImpostos).catch(setErro);
  }

  function setImpostos(impostos: number) {
    setAjustes((atual) => atual && { ...atual, impostos });
    salvarImpostos(db, impostos).catch(setErro);
  }

  function setMetaCmv(metaCmv: number) {
    setAjustes((atual) => atual && { ...atual, metaCmv });
    salvarMetaCmv(db, metaCmv).catch(setErro);
  }

  function setMargemAtencao(margemAtencao: number) {
    setAjustes((atual) => atual && { ...atual, margemAtencao });
    salvarMargemAtencao(db, margemAtencao).catch(setErro);
  }

  return (
    <AjustesContext
      value={{
        ajustes,
        restauracoes,
        setIncluirImpostos,
        setImpostos,
        setMetaCmv,
        setMargemAtencao,
        criarCanal: (canal) => gravar(criarCanal(db, canal)),
        renomearCanal: (id, nome) => gravar(renomearCanal(db, id, nome)),
        setTaxasCanal: (id, taxas) => gravar(salvarTaxasCanal(db, id, taxas)),
        setFreteCanal: (id, frete) => gravar(salvarFreteCanal(db, id, frete)),
        excluirCanal: (id) => gravar(excluirCanal(db, id)),
        concluirBoasVindas: (canais, impostos) =>
          gravar(
            (async () => {
              await definirCanais(db, canais);
              await salvarImpostos(db, impostos);
              await salvarIncluirImpostos(db, impostos > 0);
              await concluirBoasVindas(db);
            })(),
          ),
        pularBoasVindas: () => gravar(concluirBoasVindas(db)),
        restaurarBackup: async (backup) => {
          await gravar(restaurarBackup(db, backup));
          setRestauracoes((n) => n + 1);
        },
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
