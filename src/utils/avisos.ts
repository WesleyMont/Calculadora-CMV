import { Alert, Platform } from 'react-native';

// O Alert do React Native não aparece no web; lá usamos as caixas do navegador.

export function avisar(titulo: string, mensagem: string) {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}\n\n${mensagem}`);
  } else {
    Alert.alert(titulo, mensagem);
  }
}

/** Pergunta antes de uma ação que não dá para desfazer. Resolve `true` se a pessoa confirmar. */
export function confirmar(titulo: string, mensagem: string, acao: string) {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${titulo}\n\n${mensagem}`));
  }
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      titulo,
      mensagem,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: acao, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
