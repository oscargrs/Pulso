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
- **Abas:** Hoje, Água, Peso, Ajustes. Alimentação, Atividades e Saúde entram nas próximas fases.
- **Recipientes iniciais:** Copo 200 ml, Copo grande 300 ml, Garrafinha 500 ml. Dá para editar na aba Água.
- **Meta de água inicial: 2000 ml.** Muda em Ajustes.
- **Gráfico de peso usa a primeira pesagem do dia e a média de 7 dias.** Todas as pesagens ficam salvas e aparecem na lista.
- **Backup em JSON:** "Exportar" abre o compartilhamento do Android (Drive, WhatsApp etc.). "Restaurar" substitui todos os dados do celular, depois de pedir confirmação.
- **Lembretes são notificações locais agendadas.** Não precisam de servidor nem de internet.

## Uso de agentes
- Eu fiz a base (banco, componentes, abas, Hoje, Ajustes, backup). Dois agentes fizeram em paralelo os módulos de Água e de Peso, cada um só na própria pasta (`src/features/agua`, `src/features/peso`).
