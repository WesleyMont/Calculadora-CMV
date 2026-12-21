import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { avisar } from '@/utils/avisos';
import { formatarPorcentagem, lerPorcentagem } from '@/utils/formato';

// No web, a cor da bolinha ligada vem de uma propriedade própria do react-native-web.
const switchWebProps = Platform.select({ web: { activeThumbColor: Palette.surface } });

export default function AjustesScreen() {
  const { ajustes, setIncluirImpostos, setImpostos } = useAjustes();
  const { impostos, incluirImpostos } = ajustes;

  // O que está salvo, sem o "%": 0.065 -> "6,5".
  const salvo = formatarPorcentagem(impostos).slice(0, -1);
  const [texto, setTexto] = useState(salvo);

  function salvarImpostos() {
    const novo = lerPorcentagem(texto);
    if (novo === null) {
      avisar('Imposto inválido', 'Digite uma porcentagem como 6,5.');
      return;
    }
    // Taxas + impostos precisam ficar abaixo de 100% em todos os canais.
    const maiorTaxa = Math.max(...Object.values(ajustes.cobrancas).map((item) => item.taxas));
    if (novo + maiorTaxa >= 1) {
      avisar('Imposto alto demais', 'Somado às taxas do canal, passa de 100%.');
      return;
    }
    setImpostos(novo);
    Keyboard.dismiss();
  }

  return (
    <Tela titulo="Ajustes">
      <View style={styles.cartao}>
        <View style={styles.textos}>
          <Text style={styles.rotulo}>Incluir impostos nos cálculos</Text>
          <Text style={styles.detalhe}>
            {incluirImpostos
              ? `${formatarPorcentagem(impostos)} descontados de cada venda`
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

      {incluirImpostos && (
        <View style={styles.cartao}>
          <Text style={[styles.rotulo, styles.textos]}>Impostos sobre a venda</Text>
          <TextInput
            style={styles.campo}
            value={texto}
            onChangeText={setTexto}
            keyboardType="decimal-pad"
            accessibilityLabel="Impostos sobre a venda, em porcentagem"
            selectTextOnFocus
          />
          <Text style={styles.rotulo}>%</Text>
          {texto !== salvo && (
            <Pressable style={styles.botao} onPress={salvarImpostos}>
              <Text style={styles.botaoTexto}>Salvar</Text>
            </Pressable>
          )}
        </View>
      )}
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
  campo: {
    width: 70,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    textAlign: 'right',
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
  botaoTexto: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: Palette.onPrimary,
  },
});
