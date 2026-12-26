import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// No celular: o arquivo é criado no cache e vai para a tela de compartilhar
// (salvar no Drive, mandar no WhatsApp, etc.). A versão do navegador fica em arquivo-backup.web.ts.

export async function salvarArquivoBackup(nome: string, conteudo: string) {
  const arquivo = new File(Paths.cache, nome);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  await arquivo.write(conteudo);
  await Sharing.shareAsync(arquivo.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Salvar backup',
  });
}

/** Abre o seletor de arquivos e devolve o texto do escolhido, ou `null` se cancelar. */
export async function escolherArquivoBackup(): Promise<string | null> {
  // Qualquer tipo: arquivos que passam pelo WhatsApp ou Drive às vezes perdem o tipo JSON.
  const resultado = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (resultado.canceled) return null;
  return new File(resultado.assets[0].uri).text();
}
