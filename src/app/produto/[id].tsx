import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CmvBadge } from '@/components/cmv-badge';
import { type DadosFormInsumo, FormInsumo } from '@/components/form-insumo';
import { ScreenPadding } from '@/components/tela';
import { FontFamily, Palette } from '@/constants/theme';
import { useAjustes } from '@/contexts/ajustes';
import { obterCobrancas } from '@/db/ajustes';
import { type ItemFicha, listarFicha, removerItemFicha, salvarItemFicha } from '@/db/ficha';
import { criarInsumo, type Insumo, listarInsumos } from '@/db/insumos';
import { ehNomeRepetido } from '@/db/nomes';
import {
  carregarProduto,
  excluirProduto,
  listarPrecos,
  type Produto,
  removerPreco,
  renomearProduto,
  salvarPreco,
} from '@/db/produtos';
import { avisar, confirmar } from '@/utils/avisos';
import { calcularCmv, calcularCustoItem, calcularRecebido } from '@/utils/cmv';
import {
  formatarPorcentagem,
  formatarQuantidade,
  formatarReais,
  lerQuantidade,
  lerReais,
  medidaDigitada,
  quantidadeParaTexto,
} from '@/utils/formato';

type InsumoEditado = Pick<Insumo, 'id' | 'nome' | 'unidade'>;

/** O que está aberto para edição: um preço, a quantidade de um insumo, um insumo novo ou o nome. */
type Edicao =
  | { tipo: 'preco'; canalId: number }
  | { tipo: 'item'; insumo: InsumoEditado }
  | { tipo: 'novo' }
  | { tipo: 'nome' };

export default function ProdutoScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { ajustes } = useAjustes();
  const { id } = useLocalSearchParams<{ id: string }>();
  const produtoId = Number(id);

  const [produto, setProduto] = useState<Omit<Produto, 'preco'> | null>(null);
  const [precos, setPrecos] = useState<Partial<Record<number, number>>>({});
  const [itens, setItens] = useState<ItemFicha[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [texto, setTexto] = useState('');

  const recarregar = useCallback(async () => {
    const [novoProduto, novosPrecos, novosItens, todosInsumos] = await Promise.all([
      carregarProduto(db, produtoId),
      listarPrecos(db, produtoId),
      listarFicha(db, produtoId),
      listarInsumos(db),
    ]);
    setProduto(novoProduto);
    setPrecos(novosPrecos);
    setItens(novosItens);
    setInsumos(todosInsumos);
  }, [db, produtoId]);

  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  function editarPreco(canalId: number) {
    setEdicao({ tipo: 'preco', canalId });
    const preco = precos[canalId];
    setTexto(preco === undefined ? '' : preco.toFixed(2).replace('.', ','));
  }

  function editarItem(insumo: InsumoEditado, quantidade?: number) {
    setEdicao({ tipo: 'item', insumo });
    setTexto(quantidade === undefined ? '' : quantidadeParaTexto(quantidade, insumo.unidade));
  }

  async function fecharERecarregar() {
    setEdicao(null);
    await recarregar();
  }

  async function salvarPrecoDoCanal(canalId: number) {
    const preco = lerReais(texto);
    if (preco === null || preco === 0) {
      avisar('Preço inválido', 'Digite um valor como 29,90.');
      return;
    }
    await salvarPreco(db, produtoId, canalId, preco);
    await fecharERecarregar();
  }

  async function salvarQuantidade(insumo: InsumoEditado) {
    const quantidade = lerQuantidade(texto, insumo.unidade);
    if (quantidade === null) {
      avisar('Quantidade inválida', 'Digite um número maior que zero, como 150.');
      return;
    }
    await salvarItemFicha(db, produtoId, insumo.id, quantidade);
    await fecharERecarregar();
  }

  async function criarEAdicionar({ quantidade, ...insumo }: DadosFormInsumo) {
    const insumoId = await criarInsumo(db, insumo);
    await salvarItemFicha(db, produtoId, insumoId, quantidade!);
    await fecharERecarregar();
  }

  function editarNome() {
    if (!produto) return;
    setEdicao({ tipo: 'nome' });
    setTexto(produto.nome);
  }

  async function salvarNome() {
    if (!texto.trim()) {
      avisar('Nome vazio', 'Digite o nome do produto.');
      return;
    }
    try {
      await renomearProduto(db, produtoId, texto);
    } catch (erro) {
      if (!ehNomeRepetido(erro)) throw erro;
      avisar('Nome repetido', 'Já existe um produto com esse nome.');
      return;
    }
    await fecharERecarregar();
  }

  async function excluir() {
    if (!produto) return;
    const mensagem = `Excluir ${produto.nome}? Os insumos continuam cadastrados.`;
    if (!(await confirmar('Excluir produto', mensagem, 'Excluir'))) return;
    await excluirProduto(db, produtoId);
    router.back();
  }

  if (!produto) return null;

  const naFicha = new Set(itens.map((item) => item.insumoId));
  const disponiveis = insumos.filter((insumo) => !naFicha.has(insumo.id));
  const itemNovoAberto =
    edicao?.tipo === 'item' && !naFicha.has(edicao.insumo.id) ? edicao.insumo : null;

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={[styles.conteudo, { paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <Stack.Title style={styles.titulo}>{produto.nome}</Stack.Title>

      <View style={[styles.cartao, styles.resumo]}>
        <View style={styles.info}>
          <Text style={styles.rotulo}>Custo dos ingredientes</Text>
          <Text style={styles.custo}>
            {produto.custo === null ? '—' : formatarReais(produto.custo)}
          </Text>
        </View>
        <Text style={styles.detalhe}>Meta de CMV {formatarPorcentagem(ajustes.metaCmv)}</Text>
      </View>

      {produto.custo !== null && (
        <Pressable
          accessibilityRole="button"
          style={styles.botaoSugerido}
          onPress={() =>
            router.push({ pathname: '/preco-sugerido/[id]', params: { id: produtoId } })
          }>
          <Text style={styles.botaoSugeridoTexto}>Ver preço sugerido</Text>
        </Pressable>
      )}

      <Text style={styles.secao}>Preço de venda</Text>
      {ajustes.canais.map((canal) => {
        const preco = precos[canal.id];
        const cobrancas = obterCobrancas(ajustes, canal);
        const aberto = edicao?.tipo === 'preco' && edicao.canalId === canal.id;
        return (
          <View key={canal.id} style={styles.cartao}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint={`Muda o preço em ${canal.nome}`}
              style={styles.linha}
              onPress={() => editarPreco(canal.id)}>
              <Text style={styles.nome}>{canal.nome}</Text>
              {preco === undefined ? (
                <Text style={styles.acao}>Definir preço</Text>
              ) : (
                <Text style={styles.valor}>{formatarReais(preco)}</Text>
              )}
            </Pressable>
            {preco !== undefined && produto.custo !== null && !aberto && (
              <View style={styles.linha}>
                <Text style={styles.detalheFlex}>
                  Recebe {formatarReais(calcularRecebido(preco, cobrancas))} após taxas
                </Text>
                <CmvBadge
                  cmv={calcularCmv(produto.custo, preco, cobrancas)}
                  meta={ajustes.metaCmv}
                />
              </View>
            )}
            {aberto && (
              <EdicaoInline
                valor={texto}
                onChange={setTexto}
                rotulo={`Preço em ${canal.nome}`}
                prefixo="R$"
                onSalvar={() => salvarPrecoDoCanal(canal.id)}
                onRemover={
                  preco === undefined
                    ? undefined
                    : async () => {
                        await removerPreco(db, produtoId, canal.id);
                        await fecharERecarregar();
                      }
                }
              />
            )}
          </View>
        );
      })}

      <Text style={styles.secao}>Ingredientes</Text>
      {itens.length === 0 && (
        <Text style={styles.aviso}>
          Nenhum ingrediente ainda. Adicione abaixo o que vai no produto.
        </Text>
      )}
      {itens.map((item) => {
        const insumo = { id: item.insumoId, nome: item.nome, unidade: item.unidade };
        const aberto = edicao?.tipo === 'item' && edicao.insumo.id === item.insumoId;
        return (
          <View key={item.insumoId} style={styles.cartao}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Muda a quantidade"
              onPress={() => editarItem(insumo, item.quantidade)}>
              <View style={styles.linha}>
                <Text style={styles.nome}>{item.nome}</Text>
                <Text style={styles.valor}>
                  {formatarReais(calcularCustoItem(item.quantidade, item.preco, item.rendimento))}
                </Text>
              </View>
              <Text style={styles.detalhe}>
                {formatarQuantidade(item.quantidade, item.unidade)} · {formatarReais(item.preco)}/
                {item.unidade}
                {item.rendimento !== 1 && ` · rende ${formatarPorcentagem(item.rendimento)}`}
              </Text>
            </Pressable>
            {aberto && (
              <EdicaoInline
                valor={texto}
                onChange={setTexto}
                rotulo={`Quantidade de ${item.nome}`}
                sufixo={medidaDigitada(item.unidade)}
                onSalvar={() => salvarQuantidade(insumo)}
                onRemover={async () => {
                  await removerItemFicha(db, produtoId, item.insumoId);
                  await fecharERecarregar();
                }}
              />
            )}
          </View>
        );
      })}

      <Text style={styles.secao}>Adicionar ingrediente</Text>
      <View style={styles.chips}>
        {disponiveis.map((insumo) => {
          const selecionado = itemNovoAberto?.id === insumo.id;
          return (
            <Pressable
              key={insumo.id}
              accessibilityRole="button"
              accessibilityState={{ selected: selecionado }}
              style={[styles.chip, selecionado && styles.chipSelecionado]}
              onPress={() => editarItem(insumo)}>
              <Text style={[styles.chipTexto, selecionado && styles.chipTextoSelecionado]}>
                {insumo.nome}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          style={[styles.chip, styles.chipNovo]}
          onPress={() => setEdicao({ tipo: 'novo' })}>
          <Text style={[styles.chipTexto, styles.chipNovoTexto]}>+ Novo insumo</Text>
        </Pressable>
      </View>

      {itemNovoAberto && (
        <View style={styles.cartao}>
          <Text style={styles.nome}>{itemNovoAberto.nome}</Text>
          <EdicaoInline
            valor={texto}
            onChange={setTexto}
            rotulo={`Quantidade de ${itemNovoAberto.nome}`}
            sufixo={medidaDigitada(itemNovoAberto.unidade)}
            onSalvar={() => salvarQuantidade(itemNovoAberto)}
          />
        </View>
      )}
      {edicao?.tipo === 'novo' && (
        <View style={styles.cartao}>
          <Text style={styles.nome}>Novo insumo</Text>
          <FormInsumo comQuantidade onSalvar={criarEAdicionar} onCancelar={() => setEdicao(null)} />
        </View>
      )}

      {edicao?.tipo === 'nome' && (
        <View style={styles.cartao}>
          <Text style={styles.nome}>Nome do produto</Text>
          <TextInput
            style={styles.campoNome}
            value={texto}
            onChangeText={setTexto}
            accessibilityLabel="Novo nome do produto"
            autoFocus
            selectTextOnFocus
            onSubmitEditing={salvarNome}
          />
          <View style={styles.edicao}>
            <View style={styles.espaco} />
            <Pressable
              accessibilityRole="button"
              style={styles.botaoSecundario}
              onPress={() => setEdicao(null)}>
              <Text style={styles.botaoCancelarTexto}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.botao} onPress={salvarNome}>
              <Text style={styles.botaoTexto}>Salvar</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.rodape}>
        <Pressable accessibilityRole="button" style={styles.botaoRodape} onPress={editarNome}>
          <Text style={styles.acao}>Renomear produto</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.botaoRodape} onPress={excluir}>
          <Text style={styles.excluirTexto}>Excluir produto</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

type EdicaoInlineProps = {
  valor: string;
  onChange: (texto: string) => void;
  rotulo: string;
  prefixo?: string;
  sufixo?: string;
  onSalvar: () => void;
  /** Sem ele, o botão Remover não aparece. */
  onRemover?: () => void;
};

/** Campo com Salvar (e Remover, se houver) que abre dentro de um cartão. */
function EdicaoInline({
  valor,
  onChange,
  rotulo,
  prefixo,
  sufixo,
  onSalvar,
  onRemover,
}: EdicaoInlineProps) {
  return (
    <View style={styles.edicao}>
      {prefixo && <Text style={styles.medida}>{prefixo}</Text>}
      <TextInput
        style={styles.campo}
        value={valor}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        accessibilityLabel={rotulo}
        autoFocus
        selectTextOnFocus
      />
      {sufixo && <Text style={styles.medida}>{sufixo}</Text>}
      <View style={styles.espaco} />
      <Pressable accessibilityRole="button" style={styles.botao} onPress={onSalvar}>
        <Text style={styles.botaoTexto}>Salvar</Text>
      </Pressable>
      {onRemover && (
        <Pressable accessibilityRole="button" style={styles.botaoSecundario} onPress={onRemover}>
          <Text style={styles.botaoRemoverTexto}>Remover</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Palette.background },
  conteudo: { gap: 10, paddingHorizontal: ScreenPadding, paddingTop: 8 },
  titulo: { fontFamily: FontFamily.bold, color: Palette.text },
  cartao: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    backgroundColor: Palette.surface,
  },
  resumo: { flexDirection: 'row', alignItems: 'flex-end' },
  info: { flex: 1 },
  custo: { fontFamily: FontFamily.extraBold, fontSize: 24, color: Palette.text },
  linha: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rotulo: { fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  nome: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.text },
  valor: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.text },
  acao: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.primary },
  detalhe: { fontFamily: FontFamily.regular, fontSize: 13, color: Palette.textSecondary },
  detalheFlex: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: Palette.textSecondary,
  },
  secao: { marginTop: 14, fontFamily: FontFamily.bold, fontSize: 16, color: Palette.text },
  aviso: { fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  edicao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  campo: {
    width: 90,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.primary,
    borderRadius: 10,
    textAlign: 'right',
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  medida: { fontFamily: FontFamily.regular, fontSize: 14, color: Palette.textSecondary },
  espaco: { flex: 1 },
  botao: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Palette.primary,
  },
  botaoTexto: { fontFamily: FontFamily.bold, fontSize: 14, color: Palette.onPrimary },
  botaoSecundario: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
  },
  botaoRemoverTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.dangerText },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 22,
    backgroundColor: Palette.surface,
  },
  chipSelecionado: { borderColor: Palette.text, backgroundColor: Palette.text },
  chipTexto: { fontFamily: FontFamily.medium, fontSize: 14, color: Palette.text },
  chipTextoSelecionado: { color: Palette.surface },
  chipNovo: { borderColor: Palette.primary },
  chipNovoTexto: { fontFamily: FontFamily.semiBold, color: Palette.primary },
  botaoSugerido: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.primary,
    borderRadius: 12,
  },
  botaoSugeridoTexto: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.primary },
  rodape: { marginTop: 24, flexDirection: 'row', justifyContent: 'center', gap: 32 },
  botaoRodape: { minHeight: 44, justifyContent: 'center' },
  campoNome: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Palette.primary,
    borderRadius: 10,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    color: Palette.text,
  },
  botaoCancelarTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
  excluirTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.dangerText },
});
