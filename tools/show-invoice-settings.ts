import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const showInvoiceSettingsTool: ToolDefinition = {
  schema: {
    name: "show_invoice_settings",
    description:
      "Otwórz w aplikacji ekran ustawień faktur (Ustawienia → Ustawienia faktur)." +
      " Użyj gdy użytkownik chce zmienić ustawienia faktur, np. domyślny sposób liczenia kwot" +
      " (netto / brutto), albo pyta jak to zmienić (np. \"zmień ustawienia faktur\", \"ustaw" +
      " domyślnie brutto\", \"chcę liczyć faktury od netto\"). Czat NIE zmienia tych ustawień sam" +
      " — zawsze tylko otwiera ekran ustawień faktur, gdzie użytkownik sam wybiera i zapisuje" +
      " preferencję. Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    ctx.track?.("show_invoice_settings", { channel: "chat_user_request" });

    // Always in_app_redirect at every automation level (config) — the chat only navigates
    // to the invoice-settings screen; it never changes a setting value itself (the setting
    // is a device-local preference the user toggles and saves on screen).
    return dispatchAction(ctx, { actionId: "show_invoice_settings", mechanism: "direct" });
  },
};

export default showInvoiceSettingsTool;
