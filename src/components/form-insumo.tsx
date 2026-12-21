import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';
import { type NovoInsumo, type Unidade, UNIDADES } from '@/db/insumos';
import { ehNomeRepetido } from '@/db/nomes';
import { lerQuantidade, lerReais, medidaDigitada } from '@/utils/formato';

const NOMES_DAS_UNIDADES: Record<Unidade, { chip: string; preco: string }> = {
  kg: { chip: 'kg', preco: 'Preço por kg' },
  L: { chip: 'litro', preco: 'Preço por litro' },
  un: { chip: 'unidade', preco: 'Preço por unidade' },
};

export type DadosFormInsumo = NovoInsumo & {
  /** Só quando `comQuantidade`: quanto vai no produto, na unidade do insumo. */
  quantidade?: number;
};

type FormInsumoProps = {
  /** Pede também quanto do insumo vai no produto. */
  comQuantidade?: boolean;
  onSalvar: (dados: DadosFormInsumo) => Promise<void>;
  onCancelar: () => void;
};

/** Cadastro de um insumo novo: nome, unidade, preço e, se pedido, a quantidade no produto. */
export function FormInsumo({ comQuantidade = false, onSalvar, onCancelar }: FormInsumoProps) {
  const [nome, setNome] = useState('');
  const [unidade, setUnidade] = useState<Unidade>('kg');
  const [preco, setPreco] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    const precoLido = lerReais(preco);
    const quantidadeLida = comQuantidade ? lerQuantidade(quantidade, unidade) : undefined;
    if (!nome.trim()) return setErro('Digite o nome do insumo.');
    if (precoLido === null) return setErro('Digite o preço, como 45,90.');
    if (quantidadeLida === null) return setErro('Digite a quantidade, como 150.');

    setSalvando(true);
    try {
      await onSalvar({ nome, unidade, preco: precoLido, quantidade: quantidadeLida });
    } catch (falha) {
      setErro(
        ehNomeRepetido(falha)
          ? 'Já existe um insumo com esse nome.'
          : 'Não foi possível salvar. Tente de novo.',
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <View style={styles.form}>
      <TextInput
        style={styles.campo}
        value={nome}
        onChangeText={(texto) => {
          setNome(texto);
          setErro('');
        }}
        placeholder="Nome, como Pão brioche"
        placeholderTextColor={Palette.placeholder}
        accessibilityLabel="Nome do insumo"
        autoFocus
      />

      <View style={styles.unidades}>
        {UNIDADES.map((item) => {
          const selecionada = item === unidade;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: selecionada }}
              style={[styles.chip, selecionada && styles.chipSelecionado]}
              onPress={() => setUnidade(item)}>
              <Text style={[styles.chipTexto, selecionada && styles.chipTextoSelecionado]}>
                {NOMES_DAS_UNIDADES[item].chip}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.linha}>
        <View style={styles.grupo}>
          <Text style={styles.rotulo}>{NOMES_DAS_UNIDADES[unidade].preco}</Text>
          <TextInput
            style={styles.campo}
            value={preco}
            onChangeText={(texto) => {
              setPreco(texto);
              setErro('');
            }}
            placeholder="R$"
            placeholderTextColor={Palette.placeholder}
            keyboardType="decimal-pad"
            accessibilityLabel={NOMES_DAS_UNIDADES[unidade].preco}
          />
        </View>
        {comQuantidade && (
          <View style={styles.grupo}>
            <Text style={styles.rotulo}>Quantidade ({medidaDigitada(unidade)})</Text>
            <TextInput
              style={styles.campo}
              value={quantidade}
              onChangeText={(texto) => {
                setQuantidade(texto);
                setErro('');
              }}
              placeholder={medidaDigitada(unidade)}
              placeholderTextColor={Palette.placeholder}
              keyboardType="decimal-pad"
              accessibilityLabel={`Quantidade no produto, em ${medidaDigitada(unidade)}`}
            />
          </View>
        )}
      </View>

      {erro ? (
        <Text style={styles.erro} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}

      <View style={styles.botoes}>
        <Pressable accessibilityRole="button" style={styles.botaoSecundario} onPress={onCancelar}>
          <Text style={styles.botaoSecundarioTexto}>Cancelar</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: salvando }}
          disabled={salvando}
          style={styles.botao}
          onPress={salvar}>
          <Text style={styles.botaoTexto}>Salvar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  linha: { flexDirection: 'row', gap: 10 },
  grupo: { flex: 1, gap: 4 },
  rotulo: { fontFamily: FontFamily.medium, fontSize: 13, color: Palette.textSecondary },
  campo: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
    backgroundColor: Palette.surface,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  unidades: { flexDirection: 'row', gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 20,
    backgroundColor: Palette.surface,
  },
  chipSelecionado: { borderColor: Palette.text, backgroundColor: Palette.text },
  chipTexto: { fontFamily: FontFamily.medium, fontSize: 14, color: Palette.text },
  chipTextoSelecionado: { color: Palette.surface },
  erro: { fontFamily: FontFamily.medium, fontSize: 13, color: Palette.dangerText },
  botoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  botao: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Palette.primary,
  },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 14, color: Palette.onPrimary },
  botaoSecundario: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
  },
  botaoSecundarioTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
});
