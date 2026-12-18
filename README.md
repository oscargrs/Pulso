# Pulso

App Android de saúde para uso em casa: água, peso, alimentação com IA e dados da pulseira via Health Connect (passos, sono, batimentos e exercícios, incluindo os do Strava). Tudo fica salvo no próprio celular.

## Rodar

Precisa de Node, JDK 17 e Android SDK (com um emulador ou celular em modo depuração).

```bash
npm install
npx expo run:android   # compila o app de desenvolvimento e abre no emulador/celular
```

Depois da primeira compilação, `npx expo start` basta para mudanças só em JS.

## Gerar o APK para os celulares

```powershell
.\scripts\gerar-apk.ps1
```

O APK sai em `dist\Pulso-<versão>.apk` e funciona em celulares Android 8 ou mais novos. A chave de assinatura fica em `%USERPROFILE%\.pulso`; **guarde uma cópia dela** (veja DECISOES.md, fase 5).

### Instalar no celular
1. Mande o APK para o celular (WhatsApp para você mesmo, Drive ou cabo USB).
2. Toque no arquivo. Na primeira vez, o Android pede para permitir "instalar apps desconhecidos" para o app de onde você abriu (WhatsApp, Arquivos...).
3. Se o Play Protect avisar que o app é desconhecido, toque em "Mais detalhes" → "Instalar mesmo assim". Ele avisa porque o app não veio da Play Store.
4. Abra o Pulso e preencha o perfil em Ajustes (engrenagem na tela Hoje). Na aba Saúde, toque em "Conectar ao Health Connect".

### Atualizar
Gere o APK novo e instale por cima, do mesmo jeito. Os dados continuam, desde que o APK tenha sido assinado com a mesma chave. **Não desinstale antes**: desinstalar apaga os dados (exporte um backup em Ajustes antes, por garantia).

## Estrutura

```
src/
  app/(abas)/       rotas das abas (Hoje, Água, Comida, Peso, Saúde)
  app/ajustes.tsx   Ajustes, aberto pela engrenagem da tela Hoje
  app/sequencias.tsx  sequências completas, abertas pela tela Hoje
  app/detalhes/     telas de detalhe (histórico, copos, lembretes, evolução, saúde)
  components/abertura.tsx  abertura azul com o logo, ao abrir o app
  components/ui.tsx componentes compartilhados (Tela, Heroi, Grupo, Linha, Cartao, Botao...)
  db/               migrações e acesso ao perfil/lembretes
  features/agua/    módulo de água (dados + tela)
  features/peso/    módulo de peso (dados + tela)
  features/alimentacao/ refeições, estimativa pelo Gemini e histórico
  features/saude/   leitura do Health Connect e tela Saúde
  lib/              datas, números, notificações, backup
scripts/gerar-logo.py  gera o ícone, a abertura e o logo (precisa do Pillow)
```

## Roteiro

1. ✅ Base, água, peso, tela Hoje, ajustes e backup
2. ✅ Alimentação com IA (Gemini Flash)
3. ✅ Health Connect (passos, sono, batimentos da Mi Band)
4. ✅ Strava (caminhada e bike), pelo Health Connect
5. ✅ APK para instalar nos celulares
6. ✅ Metas e sequências (água, comida, peso, passos e exercício por semana)
7. ✅ Visual novo: logo do Pulso, telas mais limpas e detalhes a um toque
8. Depois: login e nuvem, iPhone, widget

Veja também [DECISOES.md](DECISOES.md).
