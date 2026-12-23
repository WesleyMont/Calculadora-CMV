import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenPadding } from '@/components/tela';
import { FontFamily, MaxContentWidth, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { formatarPorcentagem, lerPorcentagem } from '@/utils/formato';

type Sugestao = { nome: string; taxa: string; dica: string };

/**
 * Canais comuns. A taxa do iFood é a pública do plano Entrega; as outras plataformas não têm
 * uma taxa fixa publicada, então ficam em branco para a pessoa preencher com a do contrato.
 */
const SUGESTOES: Sugestao[] = [
  { nome: 'Loja', taxa: '0', dica: 'Maquininha e pagamento online' },
  { nome: 'Delivery próprio', taxa: '0', dica: 'Maquininha e pagamento online' },
  { nome: 'iFood', taxa: '26,2', dica: '26,2% no plano Entrega; 15,2% se a loja entrega' },
  { nome: '99Food', taxa: '', dica: 'Veja no contrato ou no extrato' },
  { nome: 'Rappi', taxa: '', dica: 'Veja no contrato ou no extrato' },
];

type Escolhido = { nome: string; taxa: string; dica: string };

/** Primeiro uso: onde a loja vende, as taxas de cada canal e os impostos. */
export default function BoasVindasScreen() {
  const insets = useSafeAreaInsets();
  const { ajustes, concluirBoasVindas, pularBoasVindas } = useAjustes();
  // Começa com os canais que o banco já tem (Loja e iFood num banco novo).
  const [escolhidos, setEscolhidos] = useState<Escolhido[]>(() =>
    ajustes.canais.map((canal) => ({
      nome: canal.nome,
      taxa: formatarPorcentagem(canal.taxas).slice(0, -1),
      dica: SUGESTOES.find((item) => item.nome === canal.nome)?.dica ?? '',
    })),
  );
  const [outro, setOutro] = useState('');
  const [impostos, setImpostos] = useState(formatarPorcentagem(ajustes.impostos).slice(0, -1));
  const [erro, setErro] = useState('');

  const chave = (nome: string) => nome.trim().toLocaleLowerCase('pt-BR');
  const escolhido = (nome: string) => escolhidos.some((item) => chave(item.nome) === chave(nome));

  function alternar(sugestao: Sugestao) {
    setErro('');
    setEscolhidos((atual) =>
      escolhido(sugestao.nome)
        ? atual.filter((item) => chave(item.nome) !== chave(sugestao.nome))
        : [...atual, sugestao],
    );
  }

  function adicionarOutro() {
    if (!outro.trim()) return;
    if (escolhido(outro)) {
      setErro(`${outro.trim()} já está na lista.`);
      return;
    }
    setEscolhidos((atual) => [...atual, { nome: outro.trim(), taxa: '', dica: '' }]);
    setOutro('');
    setErro('');
  }

  function mudarTaxa(nome: string, taxa: string) {
    setErro('');
    setEscolhidos((atual) => atual.map((item) => (item.nome === nome ? { ...item, taxa } : item)));
  }

  async function comecar() {
    if (escolhidos.length === 0) {
      setErro('Escolha pelo menos um canal de venda.');
      return;
    }
    const imposto = lerPorcentagem(impostos);
    if (imposto === null) {
      setErro('Digite os impostos como uma porcentagem, como 4 ou 6,5.');
      return;
    }
    const canais = [];
    for (const item of escolhidos) {
      const taxas = lerPorcentagem(item.taxa);
      if (taxas === null) {
        setErro(`Digite a taxa de ${item.nome}, como 12 ou 26,2. Se não cobra nada, digite 0.`);
        return;
      }
      if (taxas + imposto >= 1) {
        setErro(`A taxa de ${item.nome} somada aos impostos passa de 100%.`);
        return;
      }
      canais.push({ nome: item.nome, taxas });
    }
    await concluirBoasVindas(canais, imposto);
    router.replace('/');
  }

  async function pular() {
    await pularBoasVindas();
    router.replace('/');
  }

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={[
        styles.conteudo,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 },
      ]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <Text accessibilityRole="header" style={styles.titulo}>
        Boas-vindas!
      </Text>
      <Text style={styles.texto}>
        Para calcular quanto sobra de cada venda, o app precisa saber onde você vende e quanto cada
        canal cobra. Dá para mudar tudo depois, em Ajustes.
      </Text>

      <Text style={styles.secao}>Onde você vende?</Text>
      <View style={styles.chips}>
        {SUGESTOES.map((sugestao) => {
          const marcado = escolhido(sugestao.nome);
          return (
            <Pressable
              key={sugestao.nome}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: marcado }}
              style={[styles.chip, marcado && styles.chipMarcado]}
              onPress={() => alternar(sugestao)}>
              <Text style={[styles.chipTexto, marcado && styles.chipTextoMarcado]}>
                {marcado ? '✓ ' : ''}
                {sugestao.nome}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.linha}>
        <TextInput
          style={[styles.campo, styles.campoOutro]}
          value={outro}
          onChangeText={setOutro}
          placeholder="Outro, como WhatsApp"
          placeholderTextColor={Palette.placeholder}
          accessibilityLabel="Nome de outro canal"
          onSubmitEditing={adicionarOutro}
        />
        <Pressable
          accessibilityRole="button"
          style={styles.botaoSecundario}
          onPress={adicionarOutro}>
          <Text style={styles.botaoSecundarioTexto}>Adicionar</Text>
        </Pressable>
      </View>

      {escolhidos.length > 0 && <Text style={styles.secao}>Quanto cada canal cobra?</Text>}
      {escolhidos.map((item) => (
        <View key={item.nome} style={styles.cartao}>
          <View style={styles.textos}>
            <Text style={styles.nome}>{item.nome}</Text>
            <Text style={styles.detalhe}>{item.dica || 'Comissão, pagamento e maquininha'}</Text>
          </View>
          <TextInput
            style={styles.campo}
            value={item.taxa}
            onChangeText={(taxa) => mudarTaxa(item.nome, taxa)}
            placeholder="?"
            placeholderTextColor={Palette.placeholder}
            keyboardType="decimal-pad"
            accessibilityLabel={`Taxas de ${item.nome}, em porcentagem`}
            selectTextOnFocus
          />
          <Text style={styles.nome}>%</Text>
        </View>
      ))}

      <Text style={styles.secao}>Impostos</Text>
      <View style={styles.cartao}>
        <View style={styles.textos}>
          <Text style={styles.nome}>Impostos sobre a venda</Text>
          <Text style={styles.detalhe}>No Simples Nacional, começa em 4%. Sem impostos, 0.</Text>
        </View>
        <TextInput
          style={styles.campo}
          value={impostos}
          onChangeText={(texto) => {
            setImpostos(texto);
            setErro('');
          }}
          keyboardType="decimal-pad"
          accessibilityLabel="Impostos sobre a venda, em porcentagem"
          selectTextOnFocus
        />
        <Text style={styles.nome}>%</Text>
      </View>

      {erro ? (
        <Text style={styles.erro} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}

      <Pressable accessibilityRole="button" style={styles.botao} onPress={comecar}>
        <Text style={styles.botaoTexto}>Começar</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.pular} onPress={pular}>
        <Text style={styles.pularTexto}>Pular por enquanto</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Palette.background },
  conteudo: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: 12,
    paddingHorizontal: ScreenPadding,
  },
  titulo: { fontFamily: FontFamily.extraBold, fontSize: 28, lineHeight: 38, color: Palette.text },
  texto: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
    color: Palette.textSecondary,
  },
  secao: {
    marginTop: 16,
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Palette.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 22,
    backgroundColor: Palette.surface,
  },
  chipMarcado: { borderColor: Palette.text, backgroundColor: Palette.text },
  chipTexto: { fontFamily: FontFamily.medium, fontSize: 14, color: Palette.text },
  chipTextoMarcado: { color: Palette.surface },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cartao: {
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
  textos: { flex: 1 },
  nome: { fontFamily: FontFamily.semiBold, fontSize: 15, lineHeight: 22, color: Palette.text },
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
    backgroundColor: Palette.surface,
    textAlign: 'right',
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  campoOutro: { flex: 1, width: undefined, textAlign: 'left' },
  erro: { fontFamily: FontFamily.medium, fontSize: 14, color: Palette.dangerText },
  botao: {
    marginTop: 12,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: Palette.primary,
  },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 16, color: Palette.onPrimary },
  botaoSecundario: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    backgroundColor: Palette.surface,
  },
  botaoSecundarioTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
  pular: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pularTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.textSecondary },
});
