import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { ScreenPadding } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { ehNomeRepetido } from '@/db/nomes';
import { criarProduto } from '@/db/produtos';

export default function NovoProdutoScreen() {
  const db = useSQLiteContext();
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');

  async function criar() {
    if (!nome.trim()) {
      setErro('Digite o nome do produto.');
      return;
    }
    try {
      const id = await criarProduto(db, nome);
      // Troca esta tela pela do produto: voltar leva direto à lista.
      router.replace({ pathname: '/produto/[id]', params: { id } });
    } catch (falha) {
      setErro(
        ehNomeRepetido(falha)
          ? 'Já existe um produto com esse nome.'
          : 'Não foi possível criar. Tente de novo.',
      );
    }
  }

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={styles.conteudo}
      keyboardShouldPersistTaps="handled">
      <Text style={styles.rotulo}>Nome do produto</Text>
      <TextInput
        style={styles.campo}
        value={nome}
        onChangeText={(texto) => {
          setNome(texto);
          setErro('');
        }}
        placeholder="Como X-Burger"
        placeholderTextColor={Palette.placeholder}
        accessibilityLabel="Nome do produto"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={criar}
      />
      {erro ? (
        <Text style={styles.erro} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}
      <Text style={styles.dica}>
        Na próxima tela você adiciona os ingredientes e o preço de venda em cada canal.
      </Text>
      <Pressable accessibilityRole="button" style={styles.botao} onPress={criar}>
        <Text style={styles.botaoTexto}>Criar produto</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Palette.background },
  conteudo: { gap: 10, paddingHorizontal: ScreenPadding, paddingTop: 16 },
  rotulo: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.text },
  campo: {
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    backgroundColor: Palette.surface,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  erro: { fontFamily: FontFamily.medium, fontSize: 13, color: Palette.dangerText },
  dica: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.textSecondary,
  },
  botao: {
    height: 48,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: Palette.primary,
  },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 15, color: Palette.onPrimary },
});
