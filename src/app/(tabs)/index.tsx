import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ProdutoCard } from '@/components/produto-card';
import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { obterCobrancas } from '@/db/ajustes';
import { useProdutos } from '@/hooks/use-produtos';
import { calcularCmv } from '@/utils/cmv';
import { normalizar } from '@/utils/formato';

export default function ProdutosScreen() {
  const { ajustes } = useAjustes();
  const [busca, setBusca] = useState('');
  const [canalId, setCanalId] = useState<number | null>(null);
  // Se o canal escolhido for apagado em Ajustes, volta para o primeiro.
  const canal = ajustes.canais.find((item) => item.id === canalId) ?? ajustes.canais[0];

  const produtos = useProdutos(canal.id);
  const doCanal = produtos ?? [];
  const meta = `meta de CMV ${Math.round(ajustes.metaCmv * 100)}%`;
  const quantidade = `${doCanal.length} ${doCanal.length === 1 ? 'produto' : 'produtos'}`;
  const cobrancas = obterCobrancas(ajustes, canal);
  const termo = normalizar(busca);
  // Maior CMV primeiro: o que mais precisa de ajuste fica no topo.
  const visiveis = doCanal
    .filter((produto) => normalizar(produto.nome).includes(termo))
    .map((produto) => ({
      produto,
      cmv:
        produto.custo === null || produto.preco === null
          ? null
          : calcularCmv(produto.custo, produto.preco, cobrancas),
    }))
    .sort((a, b) => (b.cmv ?? Number.MAX_VALUE) - (a.cmv ?? Number.MAX_VALUE));

  return (
    <Tela titulo="Produtos" subtitulo={produtos ? `${quantidade} · ${meta}` : meta}>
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.canaisRolagem}
          contentContainerStyle={styles.canais}>
          {ajustes.canais.map((item) => {
            const selecionado = item.id === canal.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: selecionado }}
                onPress={() => setCanalId(item.id)}
                style={({ pressed }) => [
                  styles.canal,
                  selecionado && styles.canalSelecionado,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.canalTexto, selecionado && styles.canalTextoSelecionado]}>
                  {item.nome}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={visiveis}
        keyExtractor={(item) => String(item.produto.id)}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Abre os ingredientes e preços do produto"
            onPress={() =>
              router.push({ pathname: '/produto/[id]', params: { id: item.produto.id } })
            }
            style={({ pressed }) => pressed && styles.pressed}>
            <ProdutoCard {...item} meta={ajustes.metaCmv} />
          </Pressable>
        )}
        ListEmptyComponent={
          produtos ? (
            produtos.length === 0 ? (
              <View style={styles.boasVindas}>
                <Text style={styles.boasVindasTitulo}>Nenhum produto ainda</Text>
                <Text style={styles.boasVindasTexto}>
                  Toque em + para criar o primeiro. Depois adicione os ingredientes com o preço de
                  cada um, e o app calcula o custo e o CMV.
                </Text>
              </View>
            ) : (
              <Text style={styles.vazio}>Nenhum produto encontrado.</Text>
            )
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.lista}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Adicionar produto"
        onPress={() => router.push('/produto/novo')}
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
  canaisRolagem: {
    marginTop: 12,
    // Os chips encostam na borda da tela ao rolar.
    marginHorizontal: -ScreenPadding,
  },
  canais: {
    flexGrow: 1,
    gap: 8,
    paddingHorizontal: ScreenPadding,
  },
  canal: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 16,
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
  boasVindas: {
    marginTop: 24,
    gap: 6,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  boasVindasTitulo: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Palette.text,
  },
  boasVindasTexto: {
    textAlign: 'center',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Palette.textSecondary,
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
