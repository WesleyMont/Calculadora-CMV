import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FontFamily, Palette } from '@/constants/theme';
import { type NovoInsumo, type Unidade, UNIDADES } from '@/db/insumos';
import { ehNomeRepetido } from '@/db/nomes';
import {
  formatarReais,
  lerQuantidade,
  lerReais,
  medidaDigitada,
  precoPelaEmbalagem,
} from '@/utils/formato';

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
  /** Valores iniciais, ao editar um insumo que já existe. */
  inicial?: NovoInsumo;
  /** Não deixa trocar a unidade (o insumo já está em algum produto). */
  unidadeTravada?: boolean;
  onSalvar: (dados: DadosFormInsumo) => Promise<void>;
  onCancelar: () => void;
};

/** Cadastro ou edição de um insumo: nome, unidade, preço e, se pedido, a quantidade no produto. */
export function FormInsumo({
  comQuantidade = false,
  inicial,
  unidadeTravada = false,
  onSalvar,
  onCancelar,
}: FormInsumoProps) {
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [unidade, setUnidade] = useState<Unidade>(inicial?.unidade ?? 'kg');
  const [preco, setPreco] = useState(inicial ? inicial.preco.toFixed(2).replace('.', ',') : '');
  const [quantidade, setQuantidade] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  // Compra em embalagem: quanto pagou e quanto vem nela (em g, ml ou unidades).
  const [porEmbalagem, setPorEmbalagem] = useState(false);
  const [pago, setPago] = useState('');
  const [conteudo, setConteudo] = useState('');
  const precoCalculado = precoPelaEmbalagem(pago, conteudo, unidade);

  function alternarEmbalagem() {
    // Ao voltar para o preço digitado, ele já vem preenchido com o que a embalagem deu.
    if (porEmbalagem && precoCalculado !== null) {
      setPreco(precoCalculado.toFixed(2).replace('.', ','));
    }
    setPorEmbalagem(!porEmbalagem);
    setErro('');
  }

  async function salvar() {
    const precoLido = porEmbalagem ? precoCalculado : lerReais(preco);
    const quantidadeLida = comQuantidade ? lerQuantidade(quantidade, unidade) : undefined;
    if (!nome.trim()) return setErro('Digite o nome do insumo.');
    if (precoLido === null) {
      return setErro(
        porEmbalagem
          ? 'Digite quanto pagou e quanto vem na embalagem.'
          : 'Digite o preço, como 45,90.',
      );
    }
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

      {unidadeTravada ? (
        <Text style={styles.rotulo}>
          Por {NOMES_DAS_UNIDADES[unidade].chip}. Para trocar a unidade, tire o insumo dos produtos.
        </Text>
      ) : (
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
      )}

      <View style={styles.linha}>
        {porEmbalagem ? (
          <>
            <View style={styles.grupo}>
              <Text style={styles.rotulo}>Paguei (R$)</Text>
              <TextInput
                style={styles.campo}
                value={pago}
                onChangeText={(texto) => {
                  setPago(texto);
                  setErro('');
                }}
                placeholder="R$"
                placeholderTextColor={Palette.placeholder}
                keyboardType="decimal-pad"
                accessibilityLabel="Quanto pagou pela embalagem"
              />
            </View>
            <View style={styles.grupo}>
              <Text style={styles.rotulo}>Embalagem ({medidaDigitada(unidade)})</Text>
              <TextInput
                style={styles.campo}
                value={conteudo}
                onChangeText={(texto) => {
                  setConteudo(texto);
                  setErro('');
                }}
                placeholder={medidaDigitada(unidade)}
                placeholderTextColor={Palette.placeholder}
                keyboardType="decimal-pad"
                accessibilityLabel={`Quanto vem na embalagem, em ${medidaDigitada(unidade)}`}
              />
            </View>
          </>
        ) : (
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
        )}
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

      {porEmbalagem && precoCalculado !== null && (
        <Text style={styles.resultado}>
          Sai a {formatarReais(precoCalculado)} por {NOMES_DAS_UNIDADES[unidade].chip}
        </Text>
      )}

      <Pressable accessibilityRole="button" style={styles.link} onPress={alternarEmbalagem}>
        <Text style={styles.linkTexto}>
          {porEmbalagem ? 'Digitar o preço direto' : 'Calcular pela embalagem'}
        </Text>
      </Pressable>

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
  resultado: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
  link: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  linkTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.primary },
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
