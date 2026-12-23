import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenPadding, Tela } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { type Canal, CANAIS, type PlanoIfood } from '@/data/canais';
import { avisar } from '@/utils/avisos';
import { formatarPorcentagem, formatarReais, lerPorcentagem, lerReais } from '@/utils/formato';

// No web, a cor da bolinha ligada vem de uma propriedade própria do react-native-web.
const switchWebProps = Platform.select({ web: { activeThumbColor: Palette.surface } });

export default function AjustesScreen() {
  const {
    ajustes,
    setIncluirImpostos,
    setImpostos,
    setMargemAtencao,
    setMetaCmv,
    setPlanoIfood,
    setTaxas,
  } = useAjustes();
  const { impostos, incluirImpostos, planoIfood } = ajustes;

  // Taxas + impostos precisam ficar abaixo de 100% em todos os canais.
  function validarTaxas(taxas: number) {
    return taxas + impostos >= 1 ? 'Somada aos impostos, a taxa passa de 100%.' : null;
  }

  function validarImpostos(novo: number) {
    const maiorTaxa = Math.max(...Object.values(ajustes.cobrancas).map((item) => item.taxas));
    return novo + maiorTaxa >= 1 ? 'Somado às taxas do canal, passa de 100%.' : null;
  }

  return (
    <Tela titulo="Ajustes">
      <ScrollView
        contentContainerStyle={styles.conteudo}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <CartaoPorcentagem
          rotulo="Meta de CMV"
          detalhe="Até aqui o produto fica Na meta"
          valor={ajustes.metaCmv}
          validar={(meta) => (meta === 0 ? 'A meta precisa ser maior que 0%.' : null)}
          onSalvar={setMetaCmv}
        />
        <CartaoPorcentagem
          rotulo="Margem de atenção"
          detalhe={`Até ${formatarPorcentagem(ajustes.metaCmv + ajustes.margemAtencao)} fica Atenção; acima, Alto`}
          valor={ajustes.margemAtencao}
          validar={(margem) => {
            if (margem === 0) return 'A margem precisa ser maior que 0.';
            if (ajustes.metaCmv + margem >= 1) return 'Somada à meta, passa de 100%.';
            return null;
          }}
          onSalvar={setMargemAtencao}
        />

        <Text style={styles.secao}>Impostos</Text>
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
          <CartaoPorcentagem
            rotulo="Impostos sobre a venda"
            valor={impostos}
            validar={validarImpostos}
            onSalvar={setImpostos}
          />
        )}

        <Text style={styles.secao}>Taxas dos canais</Text>
        <CartaoPorcentagem
          rotulo="Taxas da Loja"
          detalhe="Maquininha e pagamento online"
          valor={ajustes.cobrancas.Loja.taxas}
          validar={validarTaxas}
          onSalvar={(taxas) => setTaxas('Loja', taxas)}
        />

        <View style={[styles.cartao, styles.cartaoColuna]}>
          <Text style={styles.rotulo}>Quem entrega os pedidos do iFood?</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {PLANOS.map(({ plano, nome }) => {
              const selecionado = plano === planoIfood;
              return (
                <Pressable
                  key={plano}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selecionado }}
                  style={[styles.chip, selecionado && styles.chipSelecionado]}
                  onPress={() => !selecionado && setPlanoIfood(plano)}>
                  <Text style={[styles.chipTexto, selecionado && styles.chipTextoSelecionado]}>
                    {nome}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <CartaoPorcentagem
          // Recria o campo ao trocar de plano, para mostrar a taxa do plano novo.
          key={planoIfood}
          rotulo="Taxas do iFood"
          detalhe={
            planoIfood === 'parceira'
              ? 'Plano Entrega: comissão + pagamento online'
              : 'Plano Básico: comissão + pagamento online'
          }
          valor={ajustes.cobrancas.iFood.taxas}
          validar={validarTaxas}
          onSalvar={(taxas) => setTaxas('iFood', taxas)}
        />

        <CartaoPorcentagem
          rotulo="Taxas da 99Food"
          detalhe="Comissão + pagamento online"
          valor={ajustes.cobrancas['99Food'].taxas}
          validar={validarTaxas}
          onSalvar={(taxas) => setTaxas('99Food', taxas)}
        />

        <Text style={styles.secao}>Frete grátis</Text>
        {CANAIS.map((canal) => (
          <CartaoFrete key={canal} canal={canal} />
        ))}
      </ScrollView>
    </Tela>
  );
}

const PLANOS: { plano: PlanoIfood; nome: string }[] = [
  { plano: 'parceira', nome: 'O iFood' },
  { plano: 'propria', nome: 'A loja' },
];

type CartaoPorcentagemProps = {
  rotulo: string;
  detalhe?: string;
  /** Fração: 0.05 = 5%. */
  valor: number;
  /** Devolve a mensagem de erro, ou null se o valor serve. */
  validar: (valor: number) => string | null;
  onSalvar: (valor: number) => void;
};

/** Campo de porcentagem com botão Salvar, que só aparece depois de mudar o valor. */
function CartaoPorcentagem({ rotulo, detalhe, valor, validar, onSalvar }: CartaoPorcentagemProps) {
  // O que está salvo, sem o "%": 0.065 -> "6,5".
  const salvo = formatarPorcentagem(valor).slice(0, -1);
  const [texto, setTexto] = useState(salvo);

  function salvar() {
    const novo = lerPorcentagem(texto);
    if (novo === null) {
      avisar(`${rotulo}: valor inválido`, 'Digite uma porcentagem como 6,5.');
      return;
    }
    const erro = validar(novo);
    if (erro) {
      avisar(`${rotulo}: valor inválido`, erro);
      return;
    }
    onSalvar(novo);
    Keyboard.dismiss();
  }

  return (
    <View style={styles.cartao}>
      <View style={styles.textos}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {detalhe && <Text style={styles.detalhe}>{detalhe}</Text>}
      </View>
      <TextInput
        style={styles.campo}
        value={texto}
        onChangeText={setTexto}
        keyboardType="decimal-pad"
        accessibilityLabel={`${rotulo}, em porcentagem`}
        selectTextOnFocus
      />
      <Text style={styles.rotulo}>%</Text>
      {texto !== salvo && (
        <Pressable accessibilityRole="button" style={styles.botao} onPress={salvar}>
          <Text style={styles.botaoTexto}>Salvar</Text>
        </Pressable>
      )}
    </View>
  );
}

const NO_CANAL: Record<Canal, string> = {
  Loja: 'na Loja',
  iFood: 'no iFood',
  '99Food': 'na 99Food',
};

/** Liga ou desliga o frete grátis do canal e muda quanto a loja paga por pedido. */
function CartaoFrete({ canal }: { canal: Canal }) {
  const { ajustes, setFrete } = useAjustes();
  const frete = ajustes.fretes[canal];
  const salvo = frete.valor.toFixed(2).replace('.', ',');
  const [texto, setTexto] = useState(salvo);

  function salvarValor() {
    const valor = lerReais(texto);
    if (valor === null) {
      avisar('Valor inválido', 'Digite um valor como 12,99.');
      return;
    }
    setFrete(canal, { ...frete, valor });
    Keyboard.dismiss();
  }

  return (
    <View style={[styles.cartao, styles.cartaoColuna]}>
      <View style={styles.linha}>
        <View style={styles.textos}>
          <Text style={styles.rotulo}>Frete grátis {NO_CANAL[canal]}</Text>
          <Text style={styles.detalhe}>
            {frete.ativo
              ? `A loja paga ${formatarReais(frete.valor)} por pedido`
              : 'O cliente paga o frete'}
          </Text>
        </View>
        <Switch
          accessibilityLabel={`Frete grátis ${NO_CANAL[canal]}`}
          value={frete.ativo}
          onValueChange={(ativo) => setFrete(canal, { ...frete, ativo })}
          trackColor={{ false: Palette.border, true: Palette.primary }}
          thumbColor={Palette.surface}
          ios_backgroundColor={Palette.border}
          {...switchWebProps}
        />
      </View>

      {frete.ativo && (
        <View style={styles.linha}>
          <Text style={[styles.detalhe, styles.textos]}>Valor por pedido</Text>
          <Text style={styles.rotulo}>R$</Text>
          <TextInput
            style={[styles.campo, styles.campoReais]}
            value={texto}
            onChangeText={setTexto}
            keyboardType="decimal-pad"
            accessibilityLabel={`Valor do frete grátis ${NO_CANAL[canal]}, em reais`}
            selectTextOnFocus
          />
          {texto !== salvo && (
            <Pressable accessibilityRole="button" style={styles.botao} onPress={salvarValor}>
              <Text style={styles.botaoTexto}>Salvar</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  conteudo: {
    paddingBottom: 24,
  },
  secao: {
    marginTop: 28,
    marginHorizontal: ScreenPadding,
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: Palette.text,
  },
  cartaoColuna: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  campoReais: {
    width: 90,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  chipSelecionado: { borderColor: Palette.text, backgroundColor: Palette.text },
  chipTexto: { fontFamily: FontFamily.medium, fontSize: 14, color: Palette.text },
  chipTextoSelecionado: { color: Palette.surface },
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
