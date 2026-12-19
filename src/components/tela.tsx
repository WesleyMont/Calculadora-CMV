import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, MaxContentWidth, Palette } from '@/constants/theme';

type TelaProps = {
  titulo: string;
  subtitulo?: string;
  children?: ReactNode;
};

/**
 * Base de todas as telas: fundo, área segura, título e subtítulo.
 * O conteúdo ocupa a largura toda; use `paddingHorizontal: ScreenPadding` nele.
 */
export function Tela({ titulo, subtitulo, children }: TelaProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.content, { paddingTop: insets.top + 16 }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.titulo}>
            {titulo}
          </Text>
          {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

/** Margem lateral padrão do conteúdo das telas. */
export const ScreenPadding = 20;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Palette.background,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  header: {
    paddingHorizontal: ScreenPadding,
  },
  titulo: {
    fontFamily: FontFamily.extraBold,
    fontSize: 28,
    lineHeight: 38,
    color: Palette.text,
  },
  subtitulo: {
    marginTop: 2,
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 21,
    color: Palette.textSecondary,
  },
});
