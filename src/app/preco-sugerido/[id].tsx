import Slider from '@react-native-community/slider';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CmvBadge } from '@/components/cmv-badge';
import { ScreenPadding } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { obterCobrancas } from '@/db/ajustes';
import { carregarProduto, listarPrecos, type Produto, salvarPreco } from '@/db/produtos';
import { calcularCmv, calcularPrecoSugerido, calcularSobra } from '@/utils/cmv';
import { formatarReais } from '@/utils/formato';

export default function PrecoSugeridoScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { ajustes } = useAjustes();
  const { id } = useLocalSearchParams<{ id: string }>();
  const produtoId = Number(id);

  const [produto, setProduto] = useState<Omit<Produto, 'preco'> | null>(null);
  const [precos, setPrecos] = useState<Partial<Record<number, number>>>({});
  // Meta em pontos (35 = 35%). Começa na meta de Ajustes e só vale nesta tela.
  const metaAjustes = Math.round(ajustes.metaCmv * 100);
  const [meta, setMeta] = useState(metaAjustes);
  // De 20% a 60%, alargando se a meta de Ajustes estiver fora disso.
  const minimo = Math.min(20, metaAjustes);
  const maximo = Math.max(60, metaAjustes);
  const [marcados, setMarcados] = useState(() => ajustes.canais.map((canal) => canal.id));

  useEffect(() => {
    Promise.all([carregarProduto(db, produtoId), listarPrecos(db, produtoId)]).then(
      ([novoProduto, novosPrecos]) => {
        setProduto(novoProduto);
        setPrecos(novosPrecos);
      },
    );
  }, [db, produtoId]);

  function alternar(canalId: number) {
    setMarcados((atual) =>
      atual.includes(canalId) ? atual.filter((item) => item !== canalId) : [...atual, canalId],
    );
  }

  if (!produto) return null;

  if (produto.custo === null) {
    return (
      <View style={styles.tela}>
        <Text style={[styles.aviso, styles.semCusto]}>
          Adicione os ingredientes do produto para calcular o preço sugerido.
        </Text>
      </View>
    );
  }

  const custo = produto.custo;
  const sugestoes = ajustes.canais.map((canal) => {
    const cobrancas = obterCobrancas(ajustes, canal);
    const sugerido = calcularPrecoSugerido(custo, meta / 100, cobrancas);
    const atual = precos[canal.id];
    return {
      canal,
      sugerido,
      atual,
      cmvAtual: atual === undefined ? null : calcularCmv(custo, atual, cobrancas),
      sobra: calcularSobra(custo, sugerido, cobrancas),
    };
  });

  async function aplicar() {
    for (const { canal, sugerido } of sugestoes) {
      if (marcados.includes(canal.id)) {
        await salvarPreco(db, produtoId, canal.id, sugerido);
      }
    }
    router.back();
  }

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 32 }]}>
      <View style={styles.cartao}>
        <Text style={styles.rotulo}>Custo de {produto.nome}</Text>
        <Text style={styles.valor}>{formatarReais(custo)}</Text>

        <View style={styles.linha}>
          <Text style={styles.rotulo}>Meta de CMV</Text>
          <Text style={styles.meta}>{meta}%</Text>
        </View>
        <Slider
          accessibilityLabel="Meta de CMV"
          minimumValue={minimo}
          maximumValue={maximo}
          step={1}
          value={meta}
          onValueChange={(valor) => setMeta(Math.round(valor))}
          minimumTrackTintColor={Palette.primary}
          maximumTrackTintColor={Palette.border}
          thumbTintColor={Palette.primary}
        />
        <View style={styles.extremos}>
          <Text style={styles.detalhe}>{minimo}%</Text>
          <Text style={styles.detalhe}>{maximo}%</Text>
        </View>
      </View>

      {sugestoes.map(({ canal, sugerido, atual, cmvAtual, sobra }) => {
        const marcado = marcados.includes(canal.id);
        return (
          <Pressable
            key={canal.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: marcado }}
            accessibilityLabel={`Aplicar em ${canal.nome}`}
            style={[styles.cartao, !marcado && styles.desmarcado]}
            onPress={() => alternar(canal.id)}>
            <View style={styles.linha}>
              <View style={[styles.caixa, marcado && styles.caixaMarcada]}>
                {marcado && <Text style={styles.check}>✓</Text>}
              </View>
              <Text style={styles.canal}>{canal.nome}</Text>
              <Text style={styles.sugerido}>{formatarReais(sugerido)}</Text>
            </View>
            <View style={styles.linha}>
              <Text style={styles.detalheFlex}>
                {atual === undefined ? 'Hoje sem preço' : `Hoje ${formatarReais(atual)}`}
              </Text>
              {atual !== undefined && <CmvBadge cmv={cmvAtual} meta={meta / 100} />}
            </View>
            <Text style={styles.detalhe}>Sobra {formatarReais(sobra)} por venda</Text>
          </Pressable>
        );
      })}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: marcados.length === 0 }}
        disabled={marcados.length === 0}
        style={[styles.botao, marcados.length === 0 && styles.botaoDesligado]}
        onPress={aplicar}>
        <Text style={styles.botaoTexto}>
          {marcados.length === 0 ? 'Marque um canal' : `Aplicar preços (${marcados.length})`}
        </Text>
      </Pressable>
      <Text style={[styles.aviso, styles.centro]}>
        Canais desmarcados continuam com o preço de hoje.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Palette.background },
  conteudo: { gap: 10, paddingHorizontal: ScreenPadding, paddingTop: 8 },
  cartao: {
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    backgroundColor: Palette.surface,
  },
  desmarcado: { opacity: 0.6 },
  linha: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 10 },
  extremos: { flexDirection: 'row', justifyContent: 'space-between' },
  rotulo: { flex: 1, fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  valor: { fontFamily: FontFamily.extraBold, fontSize: 24, color: Palette.text },
  meta: { fontFamily: FontFamily.extraBold, fontSize: 20, color: Palette.primary },
  canal: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 16, color: Palette.text },
  sugerido: { fontFamily: FontFamily.extraBold, fontSize: 20, color: Palette.text },
  detalhe: { fontFamily: FontFamily.regular, fontSize: 13, color: Palette.textSecondary },
  detalheFlex: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  caixa: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.border,
    borderRadius: 6,
  },
  caixaMarcada: { borderColor: Palette.primary, backgroundColor: Palette.primary },
  check: { fontFamily: FontFamily.bold, fontSize: 14, color: Palette.onPrimary },
  botao: {
    height: 50,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: Palette.primary,
  },
  botaoDesligado: { backgroundColor: Palette.border },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 15, color: Palette.onPrimary },
  aviso: { fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  centro: { textAlign: 'center' },
  semCusto: { padding: ScreenPadding, textAlign: 'center' },
});
