import { StyleSheet, Text, View } from 'react-native';

import { CmvBadge } from '@/components/cmv-badge';
import { FontFamily, Palette } from '@/constants/theme';
import type { Produto } from '@/data/produtos';
import { formatarReais } from '@/utils/formato';

export function ProdutoCard({ produto, meta }: { produto: Produto; meta: number }) {
  return (
    <View style={styles.card}>
      <View style={styles.info}>
        <Text style={styles.nome}>{produto.nome}</Text>
        <Text style={styles.detalhe}>
          {formatarReais(produto.preco)} · custo {formatarReais(produto.custo)}
        </Text>
      </View>
      <CmvBadge cmv={produto.cmv} meta={meta} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    backgroundColor: Palette.surface,
  },
  info: {
    flex: 1,
  },
  nome: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: Palette.text,
  },
  detalhe: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
    color: Palette.textSecondary,
  },
});
