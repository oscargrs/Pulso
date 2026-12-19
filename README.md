<div align="center">

<img src="assets/images/icon.png" width="104" alt="Logo do Pulso">

# Pulso

**Água, comida, peso e os dados da sua pulseira num só lugar, sem conta e sem nuvem.**

Grátis, código aberto e sem anúncios · Android 8 ou mais novo

[![Última versão](https://img.shields.io/github/v/release/oscargrs/Pulso?label=vers%C3%A3o&color=2386F0)](https://github.com/oscargrs/Pulso/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/oscargrs/Pulso/total?color=2386F0)](https://github.com/oscargrs/Pulso/releases)
![Android](https://img.shields.io/badge/Android-8%2B-0b1220)
![Expo](https://img.shields.io/badge/Expo%20SDK-58-0b1220)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0b1220)

### [⬇ Baixar para Android](https://github.com/oscargrs/Pulso/releases/latest/download/Pulso-android-arm64.apk)

<sub>APK para quase todos os celulares · outros processadores na <a href="https://github.com/oscargrs/Pulso/releases/latest">página da versão</a> · <a href="#english">English below</a></sub>

<br>

<img src="docs/tela-hoje.png" width="23%" alt="Tela Hoje com água, comida e peso">&nbsp;
<img src="docs/tela-agua.png" width="23%" alt="Tela de água">&nbsp;
<img src="docs/tela-saude.png" width="23%" alt="Tela Saúde com bike e passos">&nbsp;
<img src="docs/tela-escuro.png" width="23%" alt="Tela de peso no modo escuro">

</div>

---

## ✨ O que ele faz

| | |
|---|---|
| 💧 **Água** | Meta diária, botões com os seus copos e garrafas, lembretes ao longo do dia e histórico por semana, mês e dia da semana (para ver em que dias você bebe menos). |
| 🍽️ **Comida com IA** | Escreva o que comeu ("2 ovos, 1 pão francês, café com leite") e o Gemini estima calorias, proteína, carboidrato e gordura. Dá para corrigir item por item ou anotar à mão. |
| ⚖️ **Peso** | Várias pesagens por dia, gráfico de evolução, tendência da semana, IMC e quanto falta para a meta. |
| 🚴 **Bike, caminhada e corrida** | Quilômetros e tempo de pedal da semana, com as atividades que o Strava e a pulseira mandam para o Health Connect. |
| ⌚ **Pulseira e relógio** | Passos, sono e batimentos de qualquer pulseira que fale com o Health Connect (Mi Band, Amazfit, Galaxy Watch e outras). |
| 🔥 **Metas e sequências** | Dias seguidos batendo a meta de água, comida, peso e passos, e semanas seguidas de exercício. |
| 🌙 **Modo escuro** | Automático (segue o celular), claro ou escuro. |
| 🔄 **Atualização automática** | Quando sai uma versão nova, o Pulso avisa, mostra o que mudou e se atualiza com um toque, sem perder dados. |
| 💾 **Backup** | Exporte tudo num arquivo e restaure em outro celular. |

## 🔒 Seus dados ficam no celular

O Pulso não tem conta, servidor nem propaganda. Tudo é salvo num banco de dados dentro do próprio aparelho. Só duas coisas saem dele, e só se você usar:

- **Estimativa de comida:** o texto da refeição vai para o Gemini, do Google, com a **sua** chave (grátis). A chave fica guardada no armazenamento seguro do Android e não entra no backup.
- **Atualização:** o app consulta a página de versões deste repositório no GitHub.

Os dados de saúde são **lidos** do Health Connect, nunca enviados para fora.

## 🚀 Como instalar

1. No celular, baixe o [**Pulso-android-arm64.apk**](https://github.com/oscargrs/Pulso/releases/latest/download/Pulso-android-arm64.apk).
2. Toque no arquivo. Na primeira vez, o Android pede para permitir instalar apps desta origem (o navegador ou o app de arquivos).
3. Se o Play Protect avisar que o app é desconhecido, toque em **Mais detalhes → Instalar mesmo assim**. Ele avisa só porque o app não veio da Play Store.
4. Abra o Pulso e preencha o perfil em **Ajustes** (engrenagem no canto de qualquer aba).

| Arquivo | Para |
|---|---|
| **`Pulso-android-arm64.apk`** | quase todos os celulares (recomendado) |
| `Pulso-android-armeabi-v7a.apk` | celulares antigos de 32 bits |
| `Pulso-android-x86_64.apk` | emuladores |

> **Atualizações:** quando sai uma versão nova, o Pulso avisa ao abrir e baixa o APK certo para o seu celular. Para procurar na hora, vá em **Ajustes → Sobre o Pulso → Procurar atualização**. Não desinstale para atualizar: desinstalar apaga os dados.

### ⌚ Ligar a pulseira e o Strava

1. No app da pulseira (Mi Fitness, Zepp Life, Samsung Health...), ative a sincronização com o **Health Connect**.
2. No **Strava**: *Configurações → Aplicativos e dispositivos → Health Connect*.
3. No Pulso, abra a aba **Saúde** e toque em **Conectar ao Health Connect**.

### 🍽️ Ligar a estimativa de comida

1. Pegue uma chave grátis no [Google AI Studio](https://aistudio.google.com/apikey).
2. No Pulso: **Ajustes → Estimativa de comida (IA)**, cole a chave e toque em **Testar e salvar**.

O modelo padrão é `gemini-flash-latest`, que sempre aponta para o Flash mais novo, então não é preciso trocar nada quando o Google lança uma versão nova.

## ❓ Problemas comuns

<details>
<summary><b>"App não instalado" ao atualizar</b></summary>

Acontece se a versão instalada foi assinada com outra chave (por exemplo, uma compilada por você mesmo). Exporte um backup em **Ajustes → Backup**, desinstale, instale a versão nova e restaure o backup.
</details>

<details>
<summary><b>A aba Saúde não mostra nada</b></summary>

Confira se o app da pulseira está mandando dados para o Health Connect (abra o Health Connect nas configurações do celular e veja se aparecem passos de hoje). Depois, em **Ajustes → Health Connect**, veja se todos os tipos estão como *Liberado*.
</details>

<details>
<summary><b>A pedalada não aparece</b></summary>

O painel de bike usa as atividades do tipo *ciclismo* do Health Connect. No Strava, confira se a conexão com o Health Connect está ativa e se a atividade foi salva como *Pedalada*.
</details>

## 🛠️ Para desenvolvedores

Feito com [Expo](https://expo.dev) (SDK 58) e React Native, em TypeScript estrito, com [expo-router](https://docs.expo.dev/router/introduction/), [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/), [Reanimated](https://docs.swmansion.com/react-native-reanimated/), [react-native-health-connect](https://github.com/matinzd/react-native-health-connect) e [gifted-charts](https://gifted-charts.web.app/). As decisões de produto e técnicas estão anotadas em [`DECISOES.md`](DECISOES.md).

**Rodar** (precisa de Node, JDK 17 e Android SDK, com um emulador ou celular em modo de depuração):

```bash
npm install
npx expo run:android   # compila o app de desenvolvimento e abre no aparelho
```

Depois da primeira compilação, `npx expo start` basta para mudanças só em código JS.

**Gerar os APKs** (assinados, um por processador, em `dist\<versão>\`):

```powershell
.\scripts\gerar-apk.ps1
```

A chave de assinatura fica fora do projeto, em `%USERPROFILE%\.pulso`. Sem a mesma chave, o Android não aceita a atualização por cima.

**Lançar uma versão:** suba `version` e `android.versionCode` no `app.json`, gere os APKs e publique uma release com a tag `vX.Y.Z` contendo `Pulso-android-arm64.apk`, `Pulso-android-armeabi-v7a.apk` e `Pulso-android-x86_64.apk`. O app compara a própria versão com a tag da última release e oferece a atualização.

**Estrutura**

```text
src/
├── app/                  rotas (expo-router)
│   ├── (abas)/           Hoje, Água, Comida, Peso e Saúde
│   ├── detalhes/         histórico, copos, lembretes, evolução, saúde
│   ├── ajustes.tsx       perfil, aparência, metas, IA, Health Connect, backup e sobre
│   └── sequencias.tsx
├── components/           Tela, painéis, listas, carregando, aviso de atualização
├── features/
│   ├── agua/  peso/  alimentacao/  metas/
│   └── saude/            Health Connect, atividades, passos, sono e batimentos
├── db/                   migrações e configurações (SQLite)
├── lib/                  datas, números, notificações, backup, atualização
└── constants/theme.ts    cores, fonte e espaçamentos
scripts/
├── gerar-apk.ps1         build assinado por processador
└── gerar-logo.py         ícone, abertura e logo (Pillow)
```

## ⚖️ Aviso

O Pulso é um projeto de código aberto de [oscargrs](https://github.com/oscargrs), feito para uso pessoal e em família. As estimativas de calorias são aproximadas, e nada aqui substitui a orientação de um médico ou nutricionista.

---

<a id="english"></a>

<details>
<summary><h2>🇬🇧 English</h2></summary>

**Pulso** is a free, open-source Android health app (in Portuguese) that keeps water, food, weight and your wristband data in one place, with no account and no cloud.

**[⬇ Download for Android](https://github.com/oscargrs/Pulso/releases/latest/download/Pulso-android-arm64.apk)** (Android 8+)

- **Water:** daily goal, your own cups and bottles as one-tap buttons, reminders and history by week, month and weekday.
- **Food with AI:** describe a meal in plain words and Gemini estimates calories and macros (bring your own free API key).
- **Weight:** several weigh-ins a day, trend chart, weekly change, BMI and distance to goal.
- **Cycling, walking and running:** weekly distance and time from Strava and your band, through Health Connect.
- **Band and watch:** steps, sleep and heart rate from any device that syncs to Health Connect.
- **Goals and streaks**, **dark mode**, **backup/restore** and **automatic updates** from this repository's releases.

Everything is stored on the phone. Only the meal text (sent to Gemini with your key) and the update check (GitHub) leave the device.

**Developers:** `npm install`, then `npx expo run:android`. Signed per-ABI APKs: `.\scripts\gerar-apk.ps1`. Built with Expo SDK 58, React Native, TypeScript, expo-router, expo-sqlite, Reanimated and react-native-health-connect.

</details>
