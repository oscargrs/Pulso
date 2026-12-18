# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users
A família do Oscar: ele, a mãe (Mi Band 9) e o pai (relógio de marca não identificada). Cada um usa o app no próprio celular Android, **sozinho**, no dia a dia: ao acordar, ao beber água, depois das refeições, ao se pesar. Os pais não são usuários técnicos, mas o app não deve virar um "app de acessibilidade" com tudo gigante: precisa ser claro e legível em tamanho normal.

## Product Purpose
Acompanhar a saúde do dia a dia num só lugar: água (meta, lembretes, recipientes), peso (várias pesagens por dia), comida (registro com estimativa por IA via Gemini), e os dados da pulseira e do Strava pelo Health Connect (passos, sono, batimentos, exercícios). Metas e sequências motivam a constância. Sucesso: abrir o app, entender o dia de relance e anotar a água em segundos.

## Positioning
App de família, local e gratuito: os dados ficam só no celular, sem conta e sem assinatura, juntando num lugar o que hoje fica espalhado entre o app da pulseira, o Strava e anotações.

## Operating Context
- Uso rápido e várias vezes ao dia; a ação mais frequente na tela Hoje é **ver como está o dia e anotar água**. Comida e peso ficam a um toque.
- Instalado por APK (sem Play Store). Android 8+.
- Lê o Health Connect; o app da pulseira (Mi Fitness / Zepp Life) e o Strava precisam estar ligados a ele.

## Capabilities and Constraints
- Expo SDK 58, React Native, expo-router, SQLite local, sem backend.
- Custo máximo de cerca de R$ 10 por mês (hoje: zero; Gemini no plano gratuito com a chave da própria pessoa).
- Backup por exportação de arquivo.
- Abas: Hoje, Água, Comida, Peso, Saúde; Ajustes a partir da tela Hoje.
- Interface em português do Brasil.

## Brand Commitments
- Nome: **Pulso**.
- O usuário pediu para manter o clima da tela de abertura em azul com um símbolo branco translúcido e brilhante, e quer o app inteiro nessa mesma linha. A logo da abertura original era da Expo (modelo do projeto) e será substituída por uma logo própria do Pulso no mesmo estilo.
- Inspiração declarada: o cuidado visual dos apps da Apple; algo agradável aos olhos, calmo.

## Evidence on Hand
- Dados reais só existem nos celulares da família; não há depoimentos, clientes nem números públicos e nada disso deve ser inventado.

## Product Principles
1. **O dia de relance.** Ao abrir, a pessoa entende como está o dia sem ler uma página inteira.
2. **Menos na tela, mais a um toque.** Detalhes, gráficos e análises ficam atrás de um toque, não todos de uma vez.
3. **Registrar em segundos.** A ação do momento (beber água) nunca está a mais de um toque.
4. **Tudo no celular.** Sem conta, sem nuvem, sem custo surpresa.

## Accessibility & Inclusion
Usuários de mais idade usando sozinhos: textos claros e diretos, alvos de toque confortáveis (48 dp), contraste bom e respeito ao tamanho de fonte do sistema, sem inflar a interface.
