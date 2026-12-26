// No navegador: o backup é baixado como arquivo, e restaurar abre o seletor de arquivos.

export async function salvarArquivoBackup(nome: string, conteudo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Abre o seletor de arquivos e devolve o texto do escolhido, ou `null` se cancelar. */
export function escolherArquivoBackup(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const arquivo = input.files?.[0];
      resolve(arquivo ? arquivo.text() : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
