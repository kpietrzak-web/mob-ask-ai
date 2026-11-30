import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const changePinTool: ToolDefinition = {
  schema: {
    name: "change_pin",
    description:
      "Otwórz w aplikacji ekran zmiany kodu PIN. Użyj gdy użytkownik chce zmienić PIN do aplikacji" +
      " (np. \"zmień PIN\", \"chcę ustawić nowy PIN\"). Czat NIGDY nie zmienia PINu sam i NIGDY nie prosi" +
      " o podanie PINu ani go nie przyjmuje — zawsze tylko przekierowuje użytkownika na ekran zmiany PINu" +
      " (ze względów bezpieczeństwa). Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    ctx.track?.("change_pin", { channel: "chat_user_request" });

    // Always in_app_redirect at every automation level (config) — the chat only navigates
    // to the PIN-change screen; it never transmits or sets an actual PIN value.
    return dispatchAction(ctx, { actionId: "change_pin", mechanism: "direct" });
  },
};

export default changePinTool;
