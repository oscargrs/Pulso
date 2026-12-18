import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Configuração comum de notificações locais. Cada módulo agenda as próprias,
 * sempre com um identificador que começa com o prefixo do módulo (ex.: "agua-", "peso-"),
 * para poder cancelar só as dele com cancelarPorPrefixo.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const CANAL_LEMBRETES = 'lembretes';

let canalPronto = false;

/** Pede permissão (se ainda não tiver) e cria o canal Android. Devolve true se pode notificar. */
export async function garantirPermissao(): Promise<boolean> {
  if (Platform.OS === 'android' && !canalPronto) {
    await Notifications.setNotificationChannelAsync(CANAL_LEMBRETES, {
      name: 'Lembretes',
      // eslint-disable-next-line import/namespace -- falso positivo: o enum existe (tsc confere)
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    canalPronto = true;
  }
  const atual = await Notifications.getPermissionsAsync();
  if (atual.granted) return true;
  if (!atual.canAskAgain) return false;
  const pedido = await Notifications.requestPermissionsAsync();
  return pedido.granted;
}

/** Agenda uma notificação diária no horário dado. */
export async function agendarDiaria(
  identificador: string,
  hora: number,
  minuto: number,
  titulo: string,
  corpo: string
) {
  await Notifications.scheduleNotificationAsync({
    identifier: identificador,
    content: { title: titulo, body: corpo },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hora,
      minute: minuto,
      channelId: CANAL_LEMBRETES,
    },
  });
}

export async function cancelarPorPrefixo(prefixo: string) {
  const agendadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    agendadas
      .filter((n) => n.identifier.startsWith(prefixo))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
}
