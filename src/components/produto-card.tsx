import { StyleSheet, Text, View } from 'react-native';

import { CmvBadge } from '@/components/cmv-badge';
import { FontFamily, Palette } from '@/constants/theme';
import type { Produto } from '@/db/produtos';
import { formatarReais } from '@/utils/formato';

type ProdutoCardProps = {
  produto: Produto;
  cmv: number | null;
  meta: number;
};

export function ProdutoCard({ produto, cmv, meta }: ProdutoCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.info}>
        <Text style={styles.nome}>{produto.nome}</Text>
        <Text style={styles.detalhe}>
          {produto.preco === null ? 'sem preço' : formatarReais(produto.preco)} ·{' '}
          {produto.custo === null ? 'sem ingredientes' : `custo ${formatarReais(produto.custo)}`}
        </Text>
      </View>
      {produto.custo !== null && produto.preco !== null && <CmvBadge cmv={cmv} meta={meta} />}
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
