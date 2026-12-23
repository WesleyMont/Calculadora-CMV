import { StyleSheet, Text, View } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';

type CmvBadgeProps = {
  /** Fração (0.51 = 51%); `null` quando a venda não deixa nada a receber. */
  cmv: number | null;
  /** Fração. */
  meta: number;
};

/** Tudo em pontos percentuais: 42 = 42%. */
function getStatus(cmv: number, meta: number, margem: number) {
  if (cmv <= meta) {
    return { label: 'Na meta', color: Palette.successText, background: Palette.successBackground };
  }
  if (cmv <= meta + margem) {
    return { label: 'Atenção', color: Palette.warningText, background: Palette.warningBackground };
  }
  return { label: 'Alto', color: Palette.dangerText, background: Palette.dangerBackground };
}

export function CmvBadge({ cmv, meta }: CmvBadgeProps) {
  // A margem vem de Ajustes; a meta vem de quem usa o selo (no Preço sugerido, é a do slider).
  const { ajustes } = useAjustes();
  // Compara os valores arredondados para o selo concordar com o número exibido.
  const percentual = cmv === null ? Infinity : Math.round(cmv * 100);
  const status = getStatus(
    percentual,
    Math.round(meta * 100),
    Math.round(ajustes.margemAtencao * 100),
  );

  return (
    <View style={[styles.badge, { backgroundColor: status.background }]}>
      <Text style={[styles.label, { color: status.color }]}>
        {cmv === null ? 'Sem margem' : `${percentual}% · ${status.label}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 15,
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
  },
});
