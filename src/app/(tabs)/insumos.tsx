import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native';

import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { type Insumo, listarInsumos, salvarPrecoInsumo } from '@/db/insumos';
import { formatarReais, lerReais } from '@/utils/formato';

export default function InsumosScreen() {
  const db = useSQLiteContext();
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [texto, setTexto] = useState('');

  const recarregar = useCallback(async () => {
    setInsumos(await listarInsumos(db));
  }, [db]);

  // Roda toda vez que a aba é aberta.
  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  function editar(insumo: Insumo) {
    setEditandoId(insumo.id);
    setTexto(insumo.preco.toFixed(2).replace('.', ','));
  }

  async function salvar(id: number) {
    const preco = lerReais(texto);
    if (preco === null) {
      Alert.alert('Preço inválido', 'Digite um valor como 40,50.');
      return;
    }
    await salvarPrecoInsumo(db, id, preco);
    setEditandoId(null);
    await recarregar();
  }

  return (
    <Tela titulo="Insumos" subtitulo="Toque em um insumo para mudar o preço">
      <FlatList
        data={insumos}
        keyExtractor={(insumo) => String(insumo.id)}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        renderItem={({ item }) => (
          <Pressable style={styles.cartao} onPress={() => editar(item)}>
            <Text style={styles.nome}>{item.nome}</Text>

            {editandoId === item.id ? (
              <>
                <TextInput
                  style={styles.campo}
                  value={texto}
                  onChangeText={setTexto}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Preço de ${item.nome}`}
                  autoFocus
                  selectTextOnFocus
                />
                <Pressable style={styles.botao} onPress={() => salvar(item.id)}>
                  <Text style={styles.botaoTexto}>Salvar</Text>
                </Pressable>
              </>
            ) : (
              <Text style={styles.preco}>
                {formatarReais(item.preco)}/{item.unidade}
              </Text>
            )}
          </Pressable>
        )}
      />
    </Tela>
  );
}

const styles = StyleSheet.create({
  lista: { gap: 10, paddingHorizontal: ScreenPadding, paddingVertical: 16 },
  cartao: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    backgroundColor: Palette.surface,
  },
  nome: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.text },
  preco: { fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  campo: {
    width: 90,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.primary,
    borderRadius: 10,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  botao: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Palette.primary,
  },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 14, color: Palette.onPrimary },
});
