# Decisões tomadas sem você (18/12/2026)

Tomei estas decisões sozinho enquanto você estava fora. Todas podem ser trocadas.

## Nome e lugar
- **Nome do app: Pulso.** Escolhi um nome curto e provisório. A pasta é `Documents/GitHub/pulso`, e trocar depois dá pouco trabalho (`app.json` → `name`).
- **Pacote Android: `app.pulso.saude`.** Esse identificador é obrigatório para compilar. Ele só fica difícil de mudar depois de publicar na Play Store.
- **Git só local.** Fiz o commit na pasta, mas não criei repositório no GitHub nem dei push. Criar o repositório é publicar, então deixei essa decisão para você.

## Tecnologia
- **Expo SDK 58 (a versão atual) com expo-router e abas nativas.** É o modelo padrão do Expo.
- **`expo-sqlite` direto, sem Drizzle.** Instalei o Drizzle e depois tirei: as migrações dele exigem configuração extra no Babel, e para 5 tabelas não compensa. As migrações ficam em `src/db/migracoes.ts`, uma por versão (`PRAGMA user_version`).
- **Sem Zustand.** Cada tela recarrega os dados ao ganhar foco (`useFocusEffect`), então não precisa de estado global por enquanto.
- **Gráficos: `react-native-gifted-charts`.** Usa só SVG, sem Skia, então é mais leve.
- **Datas salvas como texto ISO no horário local** (`2026-12-18T07:30:00`). Assim "o dia" é o dia do celular, e agrupar por dia no SQLite fica simples.
- **Só Android.** Apaguei os arquivos específicos de web do modelo. O iPhone fica para depois, como combinado.

## Funcionalidade
- **Abas:** Hoje, Água, Comida, Peso, Saúde. Ajustes abre pela engrenagem da tela Hoje (veja a fase 3).
- **Recipientes iniciais:** Copo 200 ml, Copo grande 300 ml, Garrafinha 500 ml. Dá para editar na aba Água.
- **Meta de água inicial: 2000 ml.** Muda em Ajustes.
- **Gráfico de peso usa a primeira pesagem do dia e a média de 7 dias.** Todas as pesagens ficam salvas e aparecem na lista.
- **Backup em JSON:** "Exportar" abre o compartilhamento do Android (Drive, WhatsApp etc.). "Restaurar" substitui todos os dados do celular, depois de pedir confirmação.
- **Lembretes são notificações locais agendadas.** Não precisam de servidor nem de internet.

## Uso de agentes
- Eu fiz a base (banco, componentes, abas, Hoje, Ajustes, backup). Dois agentes fizeram em paralelo os módulos de Água e de Peso, cada um só na própria pasta (`src/features/agua`, `src/features/peso`).

## Build e teste
- **O build Android falha na pasta original** por causa do limite de 260 caracteres de caminho do Windows (o `react-native-reanimated` gera caminhos muito longos). Para não mexer no registro do sistema sem você, compilei a partir de uma cópia em `C:\pb`, só para a arquitetura do emulador (x86_64). Para resolver de vez, escolha **uma** destas opções:
  - ativar caminhos longos no Windows (PowerShell como administrador: `New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force`, depois reiniciar);
  - ou mover o projeto para um caminho curto (ex.: `C:\dev\pulso`).
  A pasta `C:\pb` é só uma cópia de build e pode ser apagada.
- **Testado no emulador (Android 16, ClipikTest):** Hoje, Água, Peso e Ajustes abrem, e registrar água e peso funciona e aparece na tela Hoje. Também conferi o tema claro e o escuro. **Não testei:** disparo real das notificações, exportar e restaurar backup, e celular físico.
- **Corrigido depois do teste:** a linha da meta no gráfico de água não ficava tracejada e os rótulos do eixo arredondavam errado (2,3 L em vez de 2,25 L). O resumo do peso dizia "Hoje de manhã" mesmo para pesagem à tarde.

# Fase 2: alimentação com IA (18/12/2026)

## Como a IA funciona
- **Gemini chamado direto pela API REST, sem SDK.** É uma única requisição com resposta em JSON num formato fixo (itens com kcal, proteína, carboidrato e gordura), então o SDK não traria nada além de peso.
- **Modelo padrão: `gemini-flash-latest`.** É o apelido que sempre aponta para o Flash mais novo, então o app não quebra quando o Google aposenta uma versão. Dá para trocar o nome do modelo em Ajustes.
- **Custo:** a cota gratuita do Gemini Flash cobre com folga três pessoas registrando refeições. Se um dia passar disso, cada estimativa custa frações de centavo, bem abaixo dos R$10 por mês.
- **O prompt pede porções brasileiras e usa a tabela TACO como referência.** A IA devolve a lista de itens, e você revisa e corrige cada um antes de salvar. Nada é salvo sem passar pela revisão.
- **A chave da API fica no armazenamento seguro do Android** (`expo-secure-store`), fora do banco. Por isso ela **não vai no backup**: quem restaurar num celular novo precisa colar a chave de novo.
- **Eu não coloquei nenhuma chave.** Você precisa criar uma (gratuita) e colar em Ajustes → "Estimativa de comida (IA)". O botão "Testar e salvar" confere se ela funciona.

## Funcionalidade
- **Também dá para registrar sem IA** ("Adicionar manualmente"). Só o nome é obrigatório, e campo vazio conta como zero.
- **Tipo da refeição sugerido pelo horário** (café das 5h às 10h, almoço das 11h às 15h, jantar das 18h às 22h, lanche no resto), mas dá para trocar.
- **Comidas frequentes:** um item pode ser salvo como frequente e depois registrado com um toque.
- **Meta de calorias:** se você não definir uma em Ajustes, o app estima pelo perfil (fórmula de Mifflin-St Jeor × 1,4, atividade leve). Para isso o perfil precisa de altura, nascimento, sexo e uma pesagem.
- **Histórico de semana e mês, média por dia, macros, calorias por refeição e dias da semana.** A média não conta o dia de hoje, que ainda está em andamento.

## Uso de agentes
- Eu fiz a parte de dados e a integração com o Gemini (`dados.ts`, `gemini.ts`), a migração do banco e os Ajustes. Os agentes fizeram as telas em paralelo: registro e revisão, lista de refeições e frequentes, e histórico.

## Correções feitas no teste
- **O teclado cobria o campo digitado** (Android com tela de borda a borda não rola sozinho). Agora a tela rola até o campo quando o teclado abre. Vale para todos os formulários do app.
- **O histórico não atualizava ao salvar ou apagar uma refeição**, só ao trocar de aba. A causa foi o compilador do React, que descartava a dependência usada para recarregar. Corrigido.

## Testado e não testado
- **Testado no emulador:** registrar refeição à mão, ver no total do dia, na lista e no histórico, e apagar. Sem chave, o botão da IA avisa e leva aos Ajustes.
- **Não testei a chamada real ao Gemini**, porque ela precisa da sua chave. Esse é o primeiro teste a fazer.
- **Backup antigo:** um backup exportado antes desta fase não tem as tabelas de comida. Restaurá-lo mantém as refeições que já estão no celular em vez de apagá-las. Como o app ainda não está nos celulares de vocês, deixei assim.

# Fase 3: Health Connect (18/12/2026)

## Como funciona
- **Biblioteca `react-native-health-connect` 5.2.** A versão 6 exige React Native 0.89, e o Expo 58 usa a 0.88. Quando o Expo subir, dá para atualizar.
- **O Pulso só lê, nunca escreve no Health Connect.** Lê passos, distância, sono, batimentos e batimentos em repouso. Isso cobre o que a Mi Band 9 (pelo Mi Fitness ou Zepp Life) manda. O relógio do seu pai funciona se o app dele também sincronizar com o Health Connect, o que a maioria das marcas faz.
- **Nada é copiado para o banco do Pulso.** Cada tela lê na hora do próprio Health Connect, que também fica no celular. Não há sincronização para dar errado, e correções feitas pela pulseira aparecem sozinhas. Esses dados também não entram no backup do Pulso, porque continuam guardados no Health Connect.
- **Limite do Health Connect:** na primeira conexão, o app só enxerga os últimos 30 dias anteriores à permissão. Daí em diante, o histórico vai se acumulando.
- **Sono:** cada noite conta no dia em que a pessoa acordou. Se a pulseira mandou as fases do sono, o tempo acordado no meio da noite é descontado. Quando dois apps gravam o mesmo sono, ele conta uma vez só. Cochilos somam no total, mas não mudam o horário de deitar e de acordar.
- **Meta de passos: 8.000 por dia**, ajustável em Ajustes → Metas.

## Telas
- **Aba Saúde:** passos de hoje, gráfico de 7 ou 30 dias com a linha da meta, média e dias na meta; passos médios por dia da semana (em quais dias anda mais e menos); sono da última noite com as fases e o histórico; batimentos médios, mínimo, máximo e em repouso.
- **Tela Hoje:** ganhou um cartão com os passos e o sono da noite, que só aparece depois de conectar.
- **Ajustes:** cartão "Pulseira e relógio" mostra o que está liberado, com botões para liberar e para abrir o Health Connect.

## Ajustes saiu da barra de abas
- **O Android aceita no máximo 5 abas.** Com a Saúde, seriam 6. Ajustes é o que se usa menos, então virou um botão de engrenagem no canto da tela Hoje, com botão de voltar.

## Uso de agentes
- Eu fiz a leitura do Health Connect (`health-connect.ts`), as permissões, a reorganização das abas, os Ajustes e o cartão da tela Hoje. Um agente fez a tela Saúde em paralelo. Ele achou dois erros no meu cálculo do sono (sono contado em dobro e cochilo mudando o horário de acordar), que corrigi.

## Build
- **Com biblioteca nativa nova, o app precisa ser recompilado** (`npx expo run:android`). O problema de caminho longo do Windows continua, então as opções da fase 1 seguem valendo.
- **Ao copiar o projeto para `C:\pb`, não exclua pastas chamadas `android`.** Isso apagou a parte nativa da biblioteca e o build falhou.

## Testado e não testado
- **Testado no emulador:** conectar e liberar as permissões, as telas vazias, e a aba Saúde, o cartão da tela Hoje e os Ajustes com 41 dias de dados de exemplo. Para inserir os dados usei uma tela temporária, compilada só na cópia de teste e apagada antes do commit; o app de verdade não pede permissão de escrita. O emulador ficou com esses dados de exemplo no Health Connect.
- **Não testei com a Mi Band de verdade.** Primeiro teste no celular da sua mãe: no Mi Fitness (ou Zepp Life), ligar a sincronização com o Health Connect, depois abrir o Pulso → Saúde → Conectar.

# Fase 4: Strava (18/12/2026)

## Pelo Health Connect, não pela API do Strava
- **A API do Strava ficou paga.** Desde junho de 2026 ela só funciona para quem tem a assinatura do Strava, bem acima do teto de R$10 por mês. Os termos novos também proíbem guardar as atividades por mais de 7 dias, e o Pulso guarda histórico.
- **O app do Strava no Android já manda as atividades com GPS para o Health Connect** (tempo, distância e calorias), de graça. O Pulso já lê o Health Connect, então só passou a ler também os exercícios. Bônus: entram juntos os exercícios que a Mi Band ou o relógio registram.
- **Para funcionar no celular:** no app do Strava, ligue o Health Connect (Configurações → Aplicativos e dispositivos → Health Connect). No Pulso, toque em "Liberar" no cartão Atividades da aba Saúde.
- **Se um dia vocês assinarem o Strava**, dá para ligar a API direto. Mas, pelos termos, o app teria que apagar as atividades depois de 7 dias.

## Como as atividades aparecem
- **Caminhada** inclui trilha; **bike** inclui bike ergométrica; **corrida** inclui esteira; o resto vira "outro exercício".
- **A distância e as calorias de cada atividade vêm só do app que a registrou.** Assim, os passos da pulseira no mesmo horário não somam na distância da pedalada do Strava.
- **Treino gravado em dobro** (Strava e pulseira ao mesmo tempo, sobrepostos e do mesmo tipo) conta uma vez só, ficando o registro com mais distância.
- **Cartão Atividades na aba Saúde:** tempo total, distância por tipo, minutos de exercício por dia (semana ou mês), os dias da semana em que você mais se exercita e os que você nunca se exercita, e a lista das recentes com o nome dado no Strava.

## Testado e não testado
- **Testado no emulador** com 20 atividades de exemplo (caminhadas, pedaladas e corridas): liberar a permissão, totais, gráfico, frase dos dias da semana e "Ver todas" no mês. A tela temporária usada para inserir os dados foi apagada antes do commit.
- **Não testei com o Strava de verdade.** Não sei com certeza se o Strava grava as calorias como "ativas" ou "totais", então o Pulso lê as duas e usa a que vier. Também não sei se o nome da atividade vai junto; se não for, aparece só o tipo.

# Fase 5: APK para os celulares (18/12/2026)

- **APK instalado direto, sem Play Store.** Para três celulares da família, publicar na Play Store custaria US$ 25 (taxa única) e exigiria revisão a cada versão. Um APK mandado pelo WhatsApp resolve. O Android avisa que o app é "desconhecido"; é normal, porque não veio da loja.
- **Gerado no próprio computador, sem EAS Build.** O EAS (o serviço de build da Expo) funciona, mas pede conta na Expo e tem fila no plano gratuito. O script `scripts\gerar-apk.ps1` gera o APK localmente em uns 10 minutos.
- **Chave de assinatura própria, guardada fora do projeto** (`%USERPROFILE%\.pulso`): o arquivo `pulso-release.jks` e a senha em `assinatura.properties`. Ela não vai para o git.
  - **Guarde uma cópia dessa pasta** (pen drive ou Drive pessoal). O Android só aceita instalar uma versão nova por cima se ela tiver a mesma assinatura. Sem a chave, seria preciso desinstalar, e desinstalar apaga os dados de água, peso e comida do celular.
- **Só para processadores ARM** (arm64-v8a e armeabi-v7a), que são os de praticamente todos os celulares. Fica menor do que incluir também os processadores de emulador.
- **Caminhos longos do Windows.** O projeto em `Documents\GitHub\pulso` passa do limite de 260 caracteres na compilação nativa. Por isso o script copia tudo para `C:\pb` e compila a parte em C++ em `C:\pc`. Se um dia você ativar os caminhos longos do Windows (registro `LongPathsEnabled`, precisa de administrador), essas cópias deixam de ser necessárias. Não ativei porque é uma configuração do sistema inteiro.
- **A versão do app** vem de `app.json` (`expo.version`) e vai no nome do arquivo: `dist\Pulso-1.0.0.apk`. Para a próxima versão, aumente esse número e o `android.versionCode`.
- **Testado:** o APK sai assinado com a chave do Pulso, para os dois tipos de processador ARM. Ele não roda no emulador do computador, que é x86 e não carrega bibliotecas ARM do React Native. Por isso testei uma variante x86 do mesmo build de release: o app abre sem o servidor de desenvolvimento, e água, peso, comida, a conexão com o Health Connect e as Atividades funcionam. **Ainda falta instalar num celular de verdade.**

# Fase 6: Metas e sequências (18/12/2026)

## O que conta como "cumprir a meta"
- **Água:** chegar na meta do dia (Ajustes → Metas).
- **Comida:** registrar pelo menos uma refeição no dia. Escolhi o hábito de registrar, e não "ficar dentro das calorias", porque a meta de calorias pode ser para emagrecer, manter ou ganhar peso, e um dia acima não deveria apagar semanas de registro. A barra de calorias continua na tela Hoje.
- **Peso:** pesar-se no dia. A meta de peso desejado é de longo prazo e continua no gráfico da aba Peso.
- **Passos:** chegar na meta de passos do dia (padrão 8.000).
- **Exercício:** meta por **semana**, não por dia, porque ninguém treina todo dia. O padrão é 150 minutos por semana, a recomendação da OMS para adultos, e dá para mudar em Ajustes. A semana começa na segunda.

## Regras da sequência
- **Hoje ainda não conta contra.** Se a meta de hoje não foi cumprida, a sequência conta até ontem. Ela só quebra quando um dia inteiro passa sem cumprir. A bolinha de hoje fica tracejada enquanto ainda dá tempo.
- **O histórico é julgado pela meta atual.** Se a meta de água mudar de 2 L para 3 L, os dias antigos passam a contar com 3 L. É mais simples de entender do que guardar a meta de cada dia.
- **Recorde:** a maior sequência no histórico. Para água, comida e peso, olha 1 ano. Para passos e exercício, o que o Health Connect deixa ler (90 dias de passos e 13 semanas de exercício; o Health Connect costuma liberar só cerca de 30 dias antes da conexão).
- **Nunca cumpriu:** aparece "Comece hoje" em vez de "0 dias". Sequência quebrada: "Recomece hoje", com o recorde ao lado.

## Onde aparece
- **Cartão "Sequências" na tela Hoje**, depois de Peso: uma linha por meta, com a sequência atual, o recorde, as bolinhas dos últimos 7 dias (ou 7 semanas) e o que falta hoje. Tocar numa linha abre a aba correspondente.
- Passos e exercício só aparecem com o Health Connect conectado. Eles carregam depois do resto, para não atrasar a tela.

## Testado
- No emulador, com 30 dias de histórico de exemplo: água (6 seguidos, recorde 12), comida (11, recorde), peso (4), passos ("Recomece hoje", recorde 4) e exercício (5 semanas; mudando a meta para 60 min em Ajustes, a semana atual passou a contar e foi para 6). A tela temporária de dados de exemplo foi apagada antes do commit.

# Fase 7: Visual novo (18/12/2026)

O pedido: manter a identidade da abertura (logo branco no fundo azul), deixar o app mais calmo e com cara de app, e não de site, inspirado na Apple, com menos informação de uma vez e os detalhes atrás de botões.

## Logo
- **A abertura e o ícone antigos eram o logo do Expo**, o modelo do projeto, e não um logo do Pulso. Criei um logo próprio: uma linha de pulso branca (um batimento) sobre o mesmo azul. O fundo azul, que era o que você gostou, ficou igual.
- O logo é gerado pelo `scripts/gerar-logo.py` (precisa do Pillow: `pip install pillow`). Ele gera o ícone do app, o ícone adaptável do Android (fundo, frente e monocromático), a abertura e o logo usado dentro do app. Para mudar cor ou traço, é só mudar o script e rodar de novo.
- Ao abrir, o logo aparece no azul e some num esmaecimento suave, revelando a tela Hoje.

## A ideia de cada tela
- **Cada aba tem um painel azul no topo**, da mesma cor da abertura, com o número principal grande e a ação mais comum dentro dele:
  - Hoje e Água: o total de água, a barra e os botões de copo;
  - Comida: as calorias e os macros;
  - Peso: o último peso e o campo para pesar;
  - Saúde: os passos de hoje.
- **Embaixo, listas no estilo do iPhone**: linhas brancas com ícone colorido, nome, valor à direita e uma seta quando abrem outra tela. Gráficos, resumos, copos, lembretes e históricos saíram das telas principais e ficaram a um toque, em telas de detalhe com botão de voltar.
- **Tela Hoje:** a água em destaque (como você escolheu), depois "Seu dia" com Comida, Peso, Passos e Sono, cada um abrindo a sua aba. As sequências viraram uma linha só ("Comida 11 · Água 6 · ...") que abre a tela completa.
- **Água:** apagar um registro agora é tocar nele (pede confirmação), em vez de um botão "Apagar" em cada linha.
- **Peso:** o mesmo para as pesagens de hoje.
- **Comida:** o registro com IA continua na tela, porque é o que mais se usa. Os tipos de refeição ficaram numa linha só ("Café" em vez de "Café da manhã" no botão).
- **Saúde:** o resumo mostra uma linha por dado, com o valor recente (média de passos da semana, minutos de atividade, a última noite e os batimentos). Cada linha abre os gráficos só daquele dado. Se faltar permissão, a linha diz "Toque para liberar".

## Cores e letras
- Fundo cinza bem claro (#F2F4F8), cartões brancos sem borda, cantos mais arredondados e mais espaço entre as coisas. As cores de cada área ficaram (água azul, comida laranja, peso roxo, sucesso verde), um pouco mais sóbrias.
- Os títulos são grandes e em negrito, como no iPhone. O texto normal tem 16, e nada ficou gigante, como você pediu.
- O modo escuro segue o celular e usa as mesmas regras.

## Testado
- No emulador, claro e escuro: as cinco abas, as telas de detalhe (histórico de água, evolução do peso, batimentos, sequências), registrar peso pelo painel e anotar água.
- **A abertura com o logo novo só aparece depois de gerar o APK de novo**, porque ela fica na parte nativa do app. No emulador ainda aparece a antiga até lá.

## Ajustes pedidos depois
- **Trocar de aba deslizando o dedo.** Na tela de uma aba, arrastar para a esquerda vai para a próxima (Hoje → Água → Comida → Peso → Saúde), e para a direita volta. A barra de baixo continua funcionando. O arrasto só conta quando é claramente para o lado, para não atrapalhar a rolagem para cima e para baixo. Nas telas de detalhe (histórico, evolução...) ele não faz nada, porque lá o caminho é o botão de voltar.
- **Modo escuro em Ajustes → Aparência:** Automático (segue o celular, o padrão), Claro ou Escuro. Muda na hora e fica guardado, mesmo depois de fechar o app.
- **Logo:** entre quatro opções (linha de batimento, letra P, P com batimento e batimento no círculo), ficou a linha de batimento.
- **Tela Hoje com três painéis:** água (azul), comida e peso, cada um com sua ação: botões de água, "Anotar refeição" e o campo de peso. Passos e sono ficam num grupo "Pulseira", que só aparece quando o Health Connect está conectado.
- **Cores por assunto, com degradê de dois tons:** água no azul da marca; comida vai do coral ao rosa; peso vai do violeta ao anil. O laranja puro saiu, porque cansava. Os painéis ganharam círculos de luz suaves, para não ficarem chapados.
- **Fundo que muda com a rolagem:** cada aba tem um brilho colorido no topo, que troca aos poucos para uma segunda cor conforme se rola.
- **Sem barra de rolagem visível.**
- **Fonte arredondada (Nunito ExtraBold)** só nos títulos e nos números grandes. O resto continua na fonte do sistema, que é mais fácil de ler em texto corrido. A fonte vai dentro do app e funciona sem internet.
- **Arrastar de verdade:** a tela acompanha o dedo; ao soltar, sai pelo lado e a próxima entra deslizando. Trocar pela barra de baixo usa a mesma entrada. Na primeira e na última aba ela só cede um pouco, como um elástico. A barra de progresso enche animada, e o conteúdo aparece com um esmaecer curto.
- **Ajustes:** o nascimento só aceita números e as barras entram sozinhas. Feminino fica rosa e masculino azul quando escolhidos.
- **Modelo do Gemini:** o padrão é `gemini-flash-latest`, um apelido do Google que sempre aponta para o Flash mais novo. Não é preciso trocar quando sai versão nova; o campo "Modelo" só serve para fixar uma versão específica.
- **Listas com descrição em todos os itens.** Copos e garrafas, Lembretes e Lembrete de pesagem ganharam uma linha explicando o que abrem, como o Histórico já tinha.
- **A rolagem termina no último item.** O espaço extra embaixo vinha de uma folga para a barra de abas, mas no Android a barra já fica fora da área da tela. Agora sobra só um respiro curto, e a tela que cabe inteira nem rola.
- **Painel de bike na Saúde:** quilômetros dos últimos 7 dias em destaque, tempo pedalando, quantas pedaladas e a última saída. O botão "Ver pedaladas" abre as atividades. Os dados vêm dos exercícios do tipo bike no Health Connect (Strava ou pulseira), sem permissão nova. O painel só aparece para quem pedalou nas últimas 8 semanas: quem só caminha, como a mãe, continua vendo só os passos. A cor é um verde-água que puxa para o petróleo.
- **Carregamento com o logo:** no lugar da roda girando, aparece uma linha com a mesma grossura e cor do traço do logo, para parecer a continuação dele. A linha abre um vão exatamente onde o batimento está, então ele parece feito da própria linha, sem nada cruzando por trás. O batimento vai atravessando da esquerda para a direita, que some no fim e volta do começo. A cor acompanha a da aba. Vale também para "Estimando…" da IA e para o teste da chave.
- **Botão de Ajustes em todas as abas**, sempre no canto direito do título, e não só no Hoje.

## Publicação no GitHub e atualização automática (versão 1.3.0)

- **Repositório público `oscargrs/Pulso`.** Antes de abrir, conferi o histórico inteiro: não há chave de API, senha, `.env` nem a chave de assinatura. A chave fica em `%USERPROFILE%\.pulso`, fora do projeto; o build só lê o arquivo de lá.
- **Releases como as do Clipik:** tag `vX.Y.Z`, notas com "Novidades" e uma tabela "Qual arquivo baixar", e três APKs: `Pulso-android-arm64.apk` (quase todos os celulares), `Pulso-android-armeabi-v7a.apk` (celulares antigos de 32 bits) e `Pulso-android-x86_64.apk` (emuladores). Um APK por processador fica uns 30% menor que o APK único de antes.
- **O script de build gera os três de uma vez**, em `dist\<versão>\`. Ele aceita `-Versao` e `-Abis` para gerar uma versão de teste sem mexer no `app.json`.
- **Atualização dentro do app, copiada do Clipik:** uns segundos depois de abrir, o Pulso consulta a última release no GitHub. Se a tag for mais nova que a versão instalada, aparece uma janela com o que mudou e três opções: Atualizar agora, Depois e Pular esta versão. Atualizar baixa o APK do processador do celular, com a porcentagem na tela, confere o tamanho e abre o instalador do Android. Na primeira vez, o Android pede para permitir que o Pulso instale apps. Os dados continuam, porque todos os APKs usam a mesma chave.
- **Sem internet ou com o GitHub fora do ar, não aparece nada**, e o app tenta de novo na próxima abertura. "Pular esta versão" guarda a versão pulada; a próxima versão volta a avisar.
- **Ajustes → Sobre o Pulso** mostra a versão instalada, um botão "Procurar atualização" e o link do projeto.
- **README com cara de produto:** logo, selos de versão e downloads, botão de download direto, fotos das telas, o que o app faz, privacidade, instalação, como ligar a pulseira, o Strava e a IA, problemas comuns, seção para desenvolvedores e um resumo em inglês.

## Tela vazia ao abrir (versão 1.3.1)

- **O que era:** às vezes a tela abria só com o título, sem conteúdo e sem o símbolo de carregando. Os dados já tinham sido lidos; o conteúdo é que ficava invisível. Ele nascia transparente e uma animação o fazia aparecer. Quando a animação não rodava, ficava transparente até reiniciar o app. No emulador, com as animações do sistema desligadas, aconteceu em parte das aberturas.
- **A internet não tem relação:** água, comida, peso e saúde são lidos do próprio celular. Só a estimativa com IA e a busca de atualização usam a rede.
- **Entrada do conteúdo sem transparência:** agora ele só sobe alguns pixels. Se a animação falhar, o conteúdo continua visível.
- **Nada mais falha calado:** as telas de dados mostram o símbolo enquanto leem, um aviso depois de 6 segundos e, se der erro, o motivo com "Tentar de novo". Também releem os dados quando se volta para o app, menos em Ajustes, para não apagar o que se estava digitando.
- **Tela de erro geral:** se o banco não abrir ou uma tela quebrar, aparece o motivo em vez de o app fechar.
