import { StyleSheet, Text, View } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';

/** Pontos percentuais acima da meta que ainda contam como "Atenção". */
const MARGEM_ATENCAO = 5;

function getStatus(cmv: number, meta: number) {
  if (cmv <= meta) {
    return { label: 'Bom', color: Palette.successText, background: Palette.successBackground };
  }
  if (cmv <= meta + MARGEM_ATENCAO) {
    return { label: 'Atenção', color: Palette.warningText, background: Palette.warningBackground };
  }
  return { label: 'Alto', color: Palette.dangerText, background: Palette.dangerBackground };
}

export function CmvBadge({ cmv, meta }: { cmv: number; meta: number }) {
  const status = getStatus(cmv, meta);

  return (
    <View style={[styles.badge, { backgroundColor: status.background }]}>
      <Text style={[styles.label, { color: status.color }]}>
        {Math.round(cmv)}% · {status.label}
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
