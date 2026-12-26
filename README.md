# Calculadora CMV

App para donos de restaurante, lanchonete ou pizzaria saberem **quanto custa cada produto, qual o CMV em cada canal de venda e por quanto vender** para bater a meta.

Você cadastra os insumos com o preço de compra e quanto eles rendem depois de prontos, e monta cada produto com as quantidades que vão no prato. O app desconta as taxas do canal (iFood, 99Food, maquininha...), os impostos e o frete grátis que a loja banca, e mostra o que sobra de cada venda.

<p align="center">
  <img src="docs/screenshots/produtos.png" width="200" alt="Lista de produtos com CMV por canal" />
  <img src="docs/screenshots/produto.png" width="200" alt="Ficha do produto com preço por canal" />
  <img src="docs/screenshots/preco-sugerido.png" width="200" alt="Preço sugerido por canal" />
</p>
<p align="center">
  <img src="docs/screenshots/rendimento.png" width="200" alt="Rendimento calculado pela pesagem" />
  <img src="docs/screenshots/insumos.png" width="200" alt="Lista de insumos" />
  <img src="docs/screenshots/ajustes.png" width="200" alt="Ajustes de meta, impostos e canais" />
  <img src="docs/screenshots/boas-vindas.png" width="200" alt="Tela de boas-vindas" />
</p>

## O que o app faz

- **Insumos:** preço por kg, litro ou unidade. Dá para informar o que pagou e o tamanho da embalagem (ex.: R$ 23,90 por 500 g) e o app calcula o preço por kg. Mudar o preço de um insumo atualiza todos os produtos que usam ele.
- **Rendimento:** a carne perde água na chapa e o arroz cresce na panela. Informe o rendimento em % ou pese antes e depois do preparo (ex.: 1000 g crus viram 700 g prontos = 70%), e o custo passa a considerar o que de fato vai para o prato.
- **Ficha do produto:** ingredientes com a quantidade usada, custo total, preço de venda em cada canal, valor recebido após as taxas e o CMV.
- **Selo de CMV:** *Na meta*, *Atenção* ou *Alto*, conforme a meta e a margem de atenção definidas em Ajustes.
- **Preço sugerido:** escolha a meta de CMV no slider e veja o preço ideal em cada canal e quanto sobra por venda. Um toque aplica os preços.
- **Canais de venda livres:** Loja, Delivery próprio, iFood, 99Food, WhatsApp... Cada canal tem sua taxa (%) e, se a loja paga o frete, o valor por pedido.
- **Impostos opcionais:** liga ou desliga e informa a alíquota (ex.: 4% no Simples Nacional).
- **Tudo no aparelho:** os dados ficam num banco SQLite local, sem conta e sem internet.
- **Backup:** em Ajustes, salve uma cópia de tudo num arquivo (Drive, WhatsApp, e-mail) e restaure em outro celular ou no navegador.

## Como o cálculo funciona

```
custo do ingrediente = quantidade pronta × preço de compra / rendimento
recebido             = (preço − frete pago pela loja) × (1 − taxas do canal − impostos)
CMV                  = custo dos ingredientes / recebido
preço sugerido       = arredonda_para_cima(custo / (meta × (1 − taxas − impostos)) + frete) − 0,10
```

Exemplo: no X-Burger vão 150 g de blend bovino pronto. A carne custa R$ 42/kg e rende 70%, então esses 150 g custam R$ 9,00 (e não R$ 6,30). Com o pão, o queijo, o molho e a embalagem, o custo fica em R$ 14,22. Vendido a R$ 29,90 na loja (0% de taxa, 4% de impostos), ele rende R$ 28,70 e tem CMV de 50%. Para uma meta de 35%, o preço sugerido na loja é R$ 42,90; no iFood (26,2% de taxa), R$ 58,90.

## Usar o app

- **No navegador (qualquer aparelho):** [wesleymont-calculadora-cmv.expo.app](https://wesleymont-calculadora-cmv.expo.app)
- **No iPhone:** abra o link no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. O app ganha um ícone e abre em tela cheia.
- **No Android:** baixe o APK na página de [Releases](https://github.com/WesleyMont/Calculadora-CMV/releases). Permita a instalação de fontes desconhecidas quando o Android pedir.

Os dados ficam salvos só no aparelho (no navegador, na versão web).

## Tecnologias

- [Expo](https://expo.dev) SDK 58, React Native 0.88 e React 19 com React Compiler
- TypeScript
- Expo Router (navegação por arquivos, com abas)
- expo-sqlite, com migrações versionadas por `PRAGMA user_version`
- expo-file-system, expo-sharing e expo-document-picker para o backup em arquivo
- Jest + jest-expo, com os testes do banco rodando em SQLite em memória
- EAS Build para gerar o APK e EAS Hosting para a versão web

## Rodar o projeto

Precisa de Node.js e Yarn.

```bash
yarn            # instala as dependências
yarn start      # abre o Expo; leia o QR code com o app Expo Go
yarn web        # abre no navegador
yarn test       # roda os testes
yarn lint       # verifica o código
```

Para publicar a versão web e gerar o APK (precisa de uma conta Expo):

```bash
npx eas-cli login
npx expo export --platform web && npx eas-cli deploy --prod
npx eas-cli build -p android --profile preview
```

## Estrutura

```
src/
  app/              telas (Expo Router)
    (tabs)/         Produtos, Insumos e Ajustes
    produto/        ficha do produto e novo produto
    preco-sugerido/ preço sugerido por canal
    boas-vindas.tsx primeira configuração
  components/       formulário de insumo, selo de CMV, cartões
  contexts/         ajustes carregados para o app todo
  db/               acesso ao SQLite e migrações
  utils/            cálculo de CMV, preço sugerido, formatação e arquivo de backup
__tests__/          testes do cálculo, da formatação, do banco e do backup
```

## Autor

Wesley ([@WesleyMont](https://github.com/WesleyMont)), dono de pizzaria e delivery, criou o app para resolver um problema do dia a dia do negócio: saber se cada produto dá lucro em cada canal.
