import { useSQLiteContext } from 'expo-sqlite';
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
import { BackupInvalido, gerarBackup, lerBackup } from '@/db/backup';
import type { Canal } from '@/db/canais';
import { ehNomeRepetido } from '@/db/nomes';
import { escolherArquivoBackup, salvarArquivoBackup } from '@/utils/arquivo-backup';
import { avisar, confirmar } from '@/utils/avisos';
import { formatarPorcentagem, formatarReais, lerPorcentagem, lerReais } from '@/utils/formato';

// No web, a cor da bolinha ligada vem de uma propriedade própria do react-native-web.
const switchWebProps = Platform.select({ web: { activeThumbColor: Palette.surface } });

const DETALHE_TAXAS = 'Comissão, pagamento online e maquininha';

export default function AjustesScreen() {
  const { ajustes, restauracoes, setIncluirImpostos, setImpostos, setMargemAtencao, setMetaCmv } =
    useAjustes();
  const { impostos, incluirImpostos, canais } = ajustes;
  const [criando, setCriando] = useState(false);

  // Taxas + impostos precisam ficar abaixo de 100% em todos os canais.
  function validarImpostos(novo: number) {
    const maiorTaxa = Math.max(...canais.map((canal) => canal.taxas));
    return novo + maiorTaxa >= 1 ? 'Somado às taxas de um canal, passa de 100%.' : null;
  }

  return (
    <Tela titulo="Ajustes">
      {/* Depois de restaurar um backup, a key nova recria os campos com os valores restaurados. */}
      <ScrollView
        key={restauracoes}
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

        <Text style={styles.secao}>Canais de venda</Text>
        <Text style={[styles.detalhe, styles.explicacao]}>
          Onde você vende. As taxas e o frete grátis de cada canal entram no CMV.
        </Text>
        {canais.map((canal) => (
          <CartaoCanal key={canal.id} canal={canal} podeExcluir={canais.length > 1} />
        ))}
        {criando ? (
          <NovoCanal onFechar={() => setCriando(false)} />
        ) : (
          <Pressable
            accessibilityRole="button"
            style={styles.adicionar}
            onPress={() => setCriando(true)}>
            <Text style={styles.adicionarTexto}>+ Adicionar canal</Text>
          </Pressable>
        )}

        <SecaoBackup />
      </ScrollView>
    </Tela>
  );
}

/** "1 produto", "3 produtos". */
function contar(quantidade: number, palavra: string) {
  return `${quantidade} ${palavra}${quantidade === 1 ? '' : 's'}`;
}

/** Salvar uma cópia de tudo num arquivo e restaurar depois, em outro aparelho por exemplo. */
function SecaoBackup() {
  const db = useSQLiteContext();
  const { restaurarBackup } = useAjustes();
  const [ocupado, setOcupado] = useState(false);

  async function executar(acao: () => Promise<void>) {
    setOcupado(true);
    try {
      await acao();
    } catch (erro) {
      const mensagem =
        erro instanceof BackupInvalido ? erro.message : 'Algo deu errado. Tente de novo.';
      avisar('Backup', mensagem);
    } finally {
      setOcupado(false);
    }
  }

  const salvar = () =>
    executar(async () => {
      const backup = await gerarBackup(db);
      const dia = backup.criadoEm.slice(0, 10);
      await salvarArquivoBackup(`calculadora-cmv-backup-${dia}.json`, JSON.stringify(backup));
    });

  const restaurar = () =>
    executar(async () => {
      const texto = await escolherArquivoBackup();
      if (texto === null) return;
      const backup = lerBackup(texto);
      const data = new Date(backup.criadoEm).toLocaleDateString('pt-BR');
      const resumo = `${contar(backup.produtos.length, 'produto')} e ${contar(backup.insumos.length, 'insumo')}`;
      const mensagem = `Backup de ${data}, com ${resumo}. Os dados de agora serão substituídos.`;
      if (!(await confirmar('Restaurar backup', mensagem, 'Restaurar'))) return;
      await restaurarBackup(backup);
      avisar('Backup restaurado', `Pronto: ${resumo}.`);
    });

  return (
    <>
      <Text style={styles.secao}>Backup</Text>
      <Text style={[styles.detalhe, styles.explicacao]}>
        Salve uma cópia dos produtos, insumos e ajustes para trocar de aparelho ou não perder nada.
      </Text>
      <View style={[styles.botoes, styles.botoesBackup]}>
        <Pressable
          accessibilityRole="button"
          disabled={ocupado}
          style={[styles.botaoSecundario, styles.botaoBackup]}
          onPress={restaurar}>
          <Text style={styles.botaoSecundarioTexto}>Restaurar backup</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={ocupado}
          style={[styles.botao, styles.botaoBackup]}
          onPress={salvar}>
          <Text style={styles.botaoTexto}>Salvar backup</Text>
        </Pressable>
      </View>
    </>
  );
}

/** Somadas aos impostos, as taxas precisam ficar abaixo de 100%. */
function useValidarTaxas() {
  const { ajustes } = useAjustes();
  return (taxas: number) =>
    taxas + ajustes.impostos >= 1 ? 'Somada aos impostos, a taxa passa de 100%.' : null;
}

/** Um canal: nome, taxas e frete grátis, cada um editável ali mesmo. */
function CartaoCanal({ canal, podeExcluir }: { canal: Canal; podeExcluir: boolean }) {
  const { renomearCanal, setTaxasCanal, setFreteCanal, excluirCanal } = useAjustes();
  const validarTaxas = useValidarTaxas();
  const [renomeando, setRenomeando] = useState(false);
  const [nome, setNome] = useState(canal.nome);
  const freteSalvo = canal.frete.toFixed(2).replace('.', ',');
  const [textoFrete, setTextoFrete] = useState(freteSalvo);

  async function salvarNome() {
    if (!nome.trim()) {
      avisar('Nome vazio', 'Digite o nome do canal.');
      return;
    }
    try {
      await renomearCanal(canal.id, nome);
      setRenomeando(false);
    } catch (erro) {
      if (!ehNomeRepetido(erro)) throw erro;
      avisar('Nome repetido', 'Já existe um canal com esse nome.');
    }
  }

  async function excluir() {
    const mensagem = `Excluir ${canal.nome}? Os preços dos produtos nesse canal também serão apagados.`;
    if (await confirmar('Excluir canal', mensagem, 'Excluir')) {
      await excluirCanal(canal.id);
    }
  }

  async function salvarFrete() {
    const frete = lerReais(textoFrete);
    if (frete === null) {
      avisar('Valor inválido', 'Digite um valor como 12,99.');
      return;
    }
    await setFreteCanal(canal.id, { freteAtivo: true, frete });
    Keyboard.dismiss();
  }

  return (
    <View style={[styles.cartao, styles.cartaoColuna]}>
      {renomeando ? (
        <View style={styles.linha}>
          <TextInput
            style={[styles.campo, styles.campoNome]}
            value={nome}
            onChangeText={setNome}
            accessibilityLabel={`Novo nome de ${canal.nome}`}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={salvarNome}
          />
          <Pressable
            accessibilityRole="button"
            style={styles.link}
            onPress={() => setRenomeando(false)}>
            <Text style={styles.linkNeutro}>Cancelar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.botao} onPress={salvarNome}>
            <Text style={styles.botaoTexto}>Salvar</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.linha}>
          <Text style={[styles.nomeCanal, styles.textos]}>{canal.nome}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Renomear ${canal.nome}`}
            style={styles.link}
            onPress={() => {
              setNome(canal.nome);
              setRenomeando(true);
            }}>
            <Text style={styles.linkTexto}>Renomear</Text>
          </Pressable>
          {podeExcluir && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Excluir ${canal.nome}`}
              style={styles.link}
              onPress={excluir}>
              <Text style={styles.linkExcluir}>Excluir</Text>
            </Pressable>
          )}
        </View>
      )}

      <LinhaPorcentagem
        rotulo="Taxas"
        rotuloAcessivel={`Taxas de ${canal.nome}`}
        detalhe={DETALHE_TAXAS}
        valor={canal.taxas}
        validar={validarTaxas}
        onSalvar={(taxas) => setTaxasCanal(canal.id, taxas)}
      />

      <View style={styles.linha}>
        <View style={styles.textos}>
          <Text style={styles.rotulo}>Frete grátis</Text>
          <Text style={styles.detalhe}>
            {canal.freteAtivo
              ? `A loja paga ${formatarReais(canal.frete)} por pedido`
              : 'O cliente paga o frete'}
          </Text>
        </View>
        <Switch
          accessibilityLabel={`Frete grátis em ${canal.nome}`}
          value={canal.freteAtivo}
          onValueChange={(freteAtivo) =>
            setFreteCanal(canal.id, { freteAtivo, frete: canal.frete })
          }
          trackColor={{ false: Palette.border, true: Palette.primary }}
          thumbColor={Palette.surface}
          ios_backgroundColor={Palette.border}
          {...switchWebProps}
        />
      </View>

      {canal.freteAtivo && (
        <View style={styles.linha}>
          <Text style={[styles.detalhe, styles.textos]}>Valor por pedido</Text>
          <Text style={styles.rotulo}>R$</Text>
          <TextInput
            style={[styles.campo, styles.campoReais]}
            value={textoFrete}
            onChangeText={setTextoFrete}
            keyboardType="decimal-pad"
            accessibilityLabel={`Valor do frete grátis em ${canal.nome}, em reais`}
            selectTextOnFocus
          />
          {textoFrete !== freteSalvo && (
            <Pressable accessibilityRole="button" style={styles.botao} onPress={salvarFrete}>
              <Text style={styles.botaoTexto}>Salvar</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

/** Formulário para acrescentar um canal ao fim da lista. */
function NovoCanal({ onFechar }: { onFechar: () => void }) {
  const { criarCanal } = useAjustes();
  const validarTaxas = useValidarTaxas();
  const [nome, setNome] = useState('');
  const [taxa, setTaxa] = useState('');

  async function salvar() {
    if (!nome.trim()) {
      avisar('Nome vazio', 'Digite o nome do canal, como Rappi ou WhatsApp.');
      return;
    }
    const taxas = taxa.trim() === '' ? 0 : lerPorcentagem(taxa);
    if (taxas === null) {
      avisar('Taxa inválida', 'Digite uma porcentagem como 12,5.');
      return;
    }
    const erro = validarTaxas(taxas);
    if (erro) {
      avisar('Taxa inválida', erro);
      return;
    }
    try {
      await criarCanal({ nome, taxas });
      onFechar();
    } catch (falha) {
      if (!ehNomeRepetido(falha)) throw falha;
      avisar('Nome repetido', 'Já existe um canal com esse nome.');
    }
  }

  return (
    <View style={[styles.cartao, styles.cartaoColuna]}>
      <Text style={styles.nomeCanal}>Novo canal</Text>
      <TextInput
        style={[styles.campo, styles.campoNome]}
        value={nome}
        onChangeText={setNome}
        placeholder="Nome, como Rappi ou WhatsApp"
        placeholderTextColor={Palette.placeholder}
        accessibilityLabel="Nome do canal"
        autoFocus
      />
      <View style={styles.linha}>
        <View style={styles.textos}>
          <Text style={styles.rotulo}>Taxas</Text>
          <Text style={styles.detalhe}>{DETALHE_TAXAS}</Text>
        </View>
        <TextInput
          style={styles.campo}
          value={taxa}
          onChangeText={setTaxa}
          placeholder="0"
          placeholderTextColor={Palette.placeholder}
          keyboardType="decimal-pad"
          accessibilityLabel="Taxas do novo canal, em porcentagem"
        />
        <Text style={styles.rotulo}>%</Text>
      </View>
      <View style={styles.botoes}>
        <Pressable accessibilityRole="button" style={styles.botaoSecundario} onPress={onFechar}>
          <Text style={styles.botaoSecundarioTexto}>Cancelar</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.botao} onPress={salvar}>
          <Text style={styles.botaoTexto}>Salvar</Text>
        </Pressable>
      </View>
    </View>
  );
}

type LinhaPorcentagemProps = {
  rotulo: string;
  /** Para o leitor de tela, quando o rótulo se repete na tela. */
  rotuloAcessivel?: string;
  detalhe?: string;
  /** Fração: 0.05 = 5%. */
  valor: number;
  /** Devolve a mensagem de erro, ou null se o valor serve. */
  validar: (valor: number) => string | null;
  onSalvar: (valor: number) => void;
};

/** Campo de porcentagem com botão Salvar, que só aparece depois de mudar o valor. */
function LinhaPorcentagem({
  rotulo,
  rotuloAcessivel = rotulo,
  detalhe,
  valor,
  validar,
  onSalvar,
}: LinhaPorcentagemProps) {
  // O que está salvo, sem o "%": 0.065 -> "6,5".
  const salvo = formatarPorcentagem(valor).slice(0, -1);
  const [texto, setTexto] = useState(salvo);

  function salvar() {
    const novo = lerPorcentagem(texto);
    if (novo === null) {
      avisar(`${rotuloAcessivel}: valor inválido`, 'Digite uma porcentagem como 6,5.');
      return;
    }
    const erro = validar(novo);
    if (erro) {
      avisar(`${rotuloAcessivel}: valor inválido`, erro);
      return;
    }
    onSalvar(novo);
    Keyboard.dismiss();
  }

  return (
    <View style={styles.linha}>
      <View style={styles.textos}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {detalhe && <Text style={styles.detalhe}>{detalhe}</Text>}
      </View>
      <TextInput
        style={styles.campo}
        value={texto}
        onChangeText={setTexto}
        keyboardType="decimal-pad"
        accessibilityLabel={`${rotuloAcessivel}, em porcentagem`}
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

/** Uma porcentagem sozinha num cartão, como a meta e os impostos. */
function CartaoPorcentagem(props: LinhaPorcentagemProps) {
  return (
    <View style={[styles.cartao, styles.cartaoColuna]}>
      <LinhaPorcentagem {...props} />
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
  explicacao: {
    marginTop: 4,
    marginHorizontal: ScreenPadding,
  },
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
  cartaoColuna: {
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  textos: {
    flex: 1,
  },
  nomeCanal: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    lineHeight: 24,
    color: Palette.text,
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
  campoReais: {
    width: 90,
  },
  campoNome: {
    flex: 1,
    width: undefined,
    textAlign: 'left',
  },
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.primary },
  linkExcluir: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.dangerText },
  linkNeutro: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.textSecondary },
  botoes: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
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
  botaoSecundario: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 10,
  },
  botoesBackup: {
    marginTop: 16,
    marginHorizontal: ScreenPadding,
  },
  botaoBackup: {
    flex: 1,
    alignItems: 'center',
  },
  botaoSecundarioTexto: { fontFamily: FontFamily.semiBold, fontSize: 14, color: Palette.text },
  adicionar: {
    marginTop: 16,
    marginHorizontal: ScreenPadding,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.primary,
    borderRadius: 14,
  },
  adicionarTexto: { fontFamily: FontFamily.semiBold, fontSize: 15, color: Palette.primary },
});
