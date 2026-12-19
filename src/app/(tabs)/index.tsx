import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ProdutoCard } from '@/components/produto-card';
import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { CANAIS, type Canal, META_CMV, PRODUTOS } from '@/data/produtos';
import { normalizar } from '@/utils/formato';

export default function ProdutosScreen() {
  const [busca, setBusca] = useState('');
  const [canal, setCanal] = useState<Canal>('Loja');

  const doCanal = PRODUTOS.filter((produto) => produto.canal === canal);
  const termo = normalizar(busca);
  // Maior CMV primeiro: o que mais precisa de ajuste fica no topo.
  const visiveis = doCanal
    .filter((produto) => normalizar(produto.nome).includes(termo))
    .sort((a, b) => b.cmv - a.cmv);

  return (
    <Tela
      titulo="Produtos"
      subtitulo={`${doCanal.length} ${doCanal.length === 1 ? 'pizza' : 'pizzas'} · meta de CMV ${META_CMV}%`}>
      <View style={styles.filtros}>
        <View style={styles.busca}>
          <Icon name="search" color={Palette.textSecondary} size={18} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar produto"
            placeholderTextColor={Palette.placeholder}
            accessibilityLabel="Buscar produto"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.buscaInput}
          />
        </View>

        <View style={styles.canais}>
          {CANAIS.map((item) => {
            const selecionado = item === canal;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: selecionado }}
                onPress={() => setCanal(item)}
                style={({ pressed }) => [
                  styles.canal,
                  selecionado && styles.canalSelecionado,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.canalTexto, selecionado && styles.canalTextoSelecionado]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={visiveis}
        keyExtractor={(produto) => produto.id}
        renderItem={({ item }) => <ProdutoCard produto={item} meta={META_CMV} />}
        ListEmptyComponent={
          <Text style={styles.vazio}>
            {doCanal.length === 0
              ? `Nenhum produto cadastrado em ${canal}.`
              : 'Nenhum produto encontrado.'}
          </Text>
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.lista}
      />

      {/* TODO: abrir o cadastro de produto quando a tela existir. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Adicionar produto"
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
        <Icon name="plus" color={Palette.onPrimary} size={24} />
      </Pressable>
    </Tela>
  );
}

const styles = StyleSheet.create({
  filtros: {
    paddingHorizontal: ScreenPadding,
    paddingBottom: 16,
  },
  busca: {
    height: 48,
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    backgroundColor: Palette.surface,
  },
  buscaInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    paddingRight: 16,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  canais: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
  },
  canal: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    backgroundColor: Palette.surface,
  },
  canalSelecionado: {
    borderColor: Palette.text,
    backgroundColor: Palette.text,
  },
  canalTexto: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Palette.text,
  },
  canalTextoSelecionado: {
    fontFamily: FontFamily.bold,
    color: Palette.surface,
  },
  lista: {
    gap: 10,
    paddingHorizontal: ScreenPadding,
    // Espaço para o último item não ficar atrás do botão flutuante.
    paddingBottom: 88,
  },
  vazio: {
    marginTop: 24,
    textAlign: 'center',
    fontFamily: FontFamily.regular,
    fontSize: 14,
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
  pressed: {
    opacity: 0.7,
  },
});
