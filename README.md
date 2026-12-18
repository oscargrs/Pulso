# Pulso

App Android de saúde para uso em casa: água, peso, alimentação com IA e, nas próximas fases, atividades do Strava e dados da pulseira via Health Connect. Tudo fica salvo no próprio celular.

## Rodar

Precisa de Node, JDK 17 e Android SDK (com um emulador ou celular em modo depuração).

```bash
npm install
npx expo run:android   # compila o app de desenvolvimento e abre no emulador/celular
```

Depois da primeira compilação, `npx expo start` basta para mudanças só em JS.

## Estrutura

```
src/
  app/              rotas (cada arquivo é uma aba)
  components/ui.tsx componentes compartilhados (Tela, Cartao, Botao, Campo...)
  db/               migrações e acesso ao perfil/lembretes
  features/agua/    módulo de água (dados + tela)
  features/peso/    módulo de peso (dados + tela)
  features/alimentacao/ refeições, estimativa pelo Gemini e histórico
  lib/              datas, números, notificações, backup
```

## Roteiro

1. ✅ Base, água, peso, tela Hoje, ajustes e backup
2. ✅ Alimentação com IA (Gemini Flash)
3. Health Connect (passos, sono, batimentos da Mi Band)
4. Strava (caminhada e bike)
5. Metas e sequências em todos os módulos
6. Depois: login e nuvem, iPhone, widget

Veja também [DECISOES.md](DECISOES.md).
