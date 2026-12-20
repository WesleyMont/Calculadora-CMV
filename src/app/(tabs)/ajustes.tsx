import { Platform, StyleSheet, Switch, Text, View } from 'react-native';

import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';

// No web, a cor da bolinha ligada vem de uma propriedade própria do react-native-web.
const switchWebProps = Platform.select({ web: { activeThumbColor: Palette.surface } });

export default function AjustesScreen() {
  const { ajustes, setIncluirImpostos } = useAjustes();
  const { impostos, incluirImpostos } = ajustes;

  return (
    <Tela titulo="Ajustes">
      <View style={styles.cartao}>
        <View style={styles.textos}>
          <Text style={styles.rotulo}>Incluir impostos nos cálculos</Text>
          <Text style={styles.detalhe}>
            {incluirImpostos
              ? `${Math.round(impostos * 100)}% descontados de cada venda`
              : 'CMV calculado só com as taxas do canal'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Incluir impostos nos cálculos"
          value={incluirImpostos}
          onValueChange={setIncluirImpostos}
          trackColor={{ false: Palette.border, true: Palette.primary }}
          thumbColor={Palette.surface}
          ios_backgroundColor={Palette.border}
          {...switchWebProps}
        />
      </View>
    </Tela>
  );
}

const styles = StyleSheet.create({
  cartao: {
    marginTop: 16,
    marginHorizontal: ScreenPadding,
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
  textos: {
    flex: 1,
  },
  rotulo: {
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
