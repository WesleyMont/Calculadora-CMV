import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';
import { AjustesProvider } from '@/contexts/ajustes';
import { migrar, NOME_DO_BANCO } from '@/db/migracoes';

SplashScreen.preventAutoHideAsync();

/** Cabeçalho com botão de voltar, usado nas telas de produto. */
const cabecalho = {
  headerShown: true,
  headerBackButtonDisplayMode: 'minimal',
  headerTintColor: Palette.primary,
  headerStyle: { backgroundColor: Palette.background },
  headerShadowVisible: false,
  headerTitleStyle: { fontFamily: FontFamily.bold, color: Palette.text },
} as const;

/**
 * No navegador, ao recarregar a página, a aba anterior às vezes ainda segura o arquivo do banco
 * por alguns instantes (acontece no Edge). Então tentamos abrir de novo, a cada meio segundo.
 */
const TENTATIVAS_NO_NAVEGADOR = 20;

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const ready = loaded || error !== null;

  // Cada nova tentativa troca a `key` do SQLiteProvider, que então abre o banco de novo.
  const [tentativa, setTentativa] = useState(0);
  const [erroDoBanco, setErroDoBanco] = useState<Error | null>(null);
  const tentativaAgendada = useRef(-1);

  function aoFalharBanco(e: Error) {
    if (tentativaAgendada.current === tentativa) return;
    tentativaAgendada.current = tentativa;
    setTimeout(() => {
      if (Platform.OS === 'web' && tentativa < TENTATIVAS_NO_NAVEGADOR) {
        setTentativa(tentativa + 1);
      } else {
        setErroDoBanco(e);
      }
    }, 500);
  }

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) return null;

  if (erroDoBanco) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Palette.background,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          gap: 8,
        }}>
        <Text style={{ fontFamily: FontFamily.bold, fontSize: 18, color: Palette.text }}>
          Não foi possível abrir os dados
        </Text>
        <Text
          style={{
            fontFamily: FontFamily.regular,
            color: Palette.textSecondary,
            textAlign: 'center',
          }}>
          {Platform.OS === 'web'
            ? 'Feche as outras abas com a Calculadora CMV e recarregue a página.'
            : 'Feche o app e abra de novo.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: Palette.background }}>
      <StatusBar style="dark" />
      <SQLiteProvider
        key={tentativa}
        databaseName={NOME_DO_BANCO}
        onInit={migrar}
        onError={aoFalharBanco}>
        <AjustesProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Palette.background },
            }}>
            <Stack.Screen name="boas-vindas" options={{ gestureEnabled: false }} />
            <Stack.Screen name="produto/novo" options={{ ...cabecalho, title: 'Novo produto' }} />
            <Stack.Screen name="produto/[id]" options={{ ...cabecalho, title: 'Produto' }} />
            <Stack.Screen
              name="preco-sugerido/[id]"
              options={{ ...cabecalho, title: 'Preço sugerido' }}
            />
          </Stack>
        </AjustesProvider>
      </SQLiteProvider>
    </View>
  );
}
