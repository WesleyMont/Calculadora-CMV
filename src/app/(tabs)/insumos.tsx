import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { type DadosFormInsumo, FormInsumo } from '@/components/form-insumo';
import { Icon } from '@/components/icon';
import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import {
  criarInsumo,
  excluirInsumo,
  type Insumo,
  listarInsumos,
  salvarPrecoInsumo,
} from '@/db/insumos';
import { avisar, confirmar } from '@/utils/avisos';
import { formatarReais, lerReais } from '@/utils/formato';

export default function InsumosScreen() {
  const db = useSQLiteContext();
  const [insumos, setInsumos] = useState<Insumo[] | null>(null);
  const [criando, setCriando] = useState(false);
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
    setCriando(false);
    setEditandoId(insumo.id);
    setTexto(insumo.preco.toFixed(2).replace('.', ','));
  }

  async function criar(dados: DadosFormInsumo) {
    await criarInsumo(db, dados);
    setCriando(false);
    await recarregar();
  }

  async function salvar(id: number) {
    const preco = lerReais(texto);
    if (preco === null) {
      avisar('Preço inválido', 'Digite um valor como 40,50.');
      return;
    }
    await salvarPrecoInsumo(db, id, preco);
    setEditandoId(null);
    await recarregar();
  }

  async function excluir(insumo: Insumo) {
    if (!(await confirmar('Excluir insumo', `Excluir ${insumo.nome}?`, 'Excluir'))) return;
    await excluirInsumo(db, insumo.id);
    setEditandoId(null);
    await recarregar();
  }

  return (
    <Tela titulo="Insumos" subtitulo="Ingredientes e embalagens, com o preço de compra">
      <FlatList
        data={insumos ?? []}
        keyExtractor={(insumo) => String(insumo.id)}
        contentContainerStyle={styles.lista}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        ListHeaderComponent={
          criando ? (
            <View style={styles.cartao}>
              <Text style={styles.nome}>Novo insumo</Text>
              <FormInsumo onSalvar={criar} onCancelar={() => setCriando(false)} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          insumos && !criando ? (
            <View style={styles.vazio}>
              <Text style={styles.vazioTitulo}>Nenhum insumo ainda</Text>
              <Text style={styles.vazioTexto}>
                Toque em + para cadastrar o que você compra: pão, carne, queijo, embalagem…
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={styles.cartao}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Muda o preço do insumo"
              style={styles.linha}
              onPress={() => editar(item)}>
              <View style={styles.info}>
                <Text style={styles.nome}>{item.nome}</Text>
                <Text style={styles.detalhe}>
                  {item.usos === 0
                    ? 'Não usado em produtos'
                    : `Usado em ${item.usos} ${item.usos === 1 ? 'produto' : 'produtos'}`}
                </Text>
              </View>
              <Text style={styles.preco}>
                {formatarReais(item.preco)}/{item.unidade}
              </Text>
            </Pressable>

            {editandoId === item.id && (
              <View style={styles.edicao}>
                <TextInput
                  style={styles.campo}
                  value={texto}
                  onChangeText={setTexto}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Preço de ${item.nome}`}
                  autoFocus
                  selectTextOnFocus
                />
                <Pressable
                  accessibilityRole="button"
                  style={styles.botao}
                  onPress={() => salvar(item.id)}>
                  <Text style={styles.botaoTexto}>Salvar</Text>
                </Pressable>
                {item.usos === 0 && (
                  <Pressable
                    accessibilityRole="button"
                    style={styles.botaoSecundario}
                    onPress={() => excluir(item)}>
                    <Text style={styles.botaoExcluirTexto}>Excluir</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}
      />

      {!criando && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar insumo"
          style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
          onPress={() => {
            setEditandoId(null);
            setCriando(true);
          }}>
          <Icon name="plus" color={Palette.onPrimary} size={24} />
        </Pressable>
      )}
    </Tela>
  );
}

const styles = StyleSheet.create({
  lista: {
    gap: 10,
    paddingHorizontal: ScreenPadding,
    paddingTop: 16,
    // Espaço para o último item não ficar atrás do botão flutuante.
    paddingBottom: 88,
  },
  cartao: {
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    backgroundColor: Palette.surface,
  },
  linha: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  info: { flex: 1 },
  nome: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.text },
  detalhe: { fontFamily: FontFamily.regular, fontSize: 13, color: Palette.textSecondary },
  preco: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
  edicao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campo: {
    flex: 1,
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
  botaoSecundario: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
  },
  botaoExcluirTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.dangerText },
  vazio: { marginTop: 24, gap: 6, alignItems: 'center', paddingHorizontal: 12 },
  vazioTitulo: { fontFamily: FontFamily.bold, fontSize: 16, color: Palette.text },
  vazioTexto: {
    textAlign: 'center',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.textSecondary,
  },
  fab: {
    position: 'absolute',
    right: ScreenPadding,
    bottom: 16,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: Palette.primary,
  },
  pressed: { opacity: 0.7 },
});
