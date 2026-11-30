import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const showKsefNotificationSettingsTool: ToolDefinition = {
  schema: {
    name: "show_ksef_notification_settings",
    description:
      "Otwórz w aplikacji ekran ustawień powiadomień e-mail KSeF (zakładka KSeF → Powiadomienia e-mail)." +
      " Użyj gdy użytkownik chce zmienić ustawienia powiadomień KSeF (np. powiadomienia o fakturach" +
      " sprzedaży / kosztowych, o wysłaniu dokumentu do KSeF, raport dzienny, powiadomienie o braku" +
      " dokumentów) albo pyta jak to zrobić (np. \"zmień ustawienia powiadomień KSeF\", \"wyłącz" +
      " powiadomienia o fakturach z KSeF\", \"chcę dostawać raport dzienny z KSeF\"). Czat NIE zmienia" +
      " tych ustawień sam — zawsze tylko otwiera ekran powiadomień KSeF, gdzie użytkownik sam włącza /" +
      " wyłącza poszczególne powiadomienia i zapisuje. Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    ctx.track?.("show_ksef_notification_settings", { channel: "chat_user_request" });

    // Always in_app_redirect at every automation level (config) — the chat only navigates
    // to the KSeF notification-settings screen; it never changes a setting itself (each
    // notification is a per-type toggle the user switches and saves on screen).
    return dispatchAction(ctx, {
      actionId: "show_ksef_notification_settings",
      mechanism: "direct",
    });
  },
};

export default showKsefNotificationSettingsTool;
