import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const showReferralTool: ToolDefinition = {
  schema: {
    name: "show_referral",
    description:
      "Otwórz w aplikacji ekran programu poleceń (Ustawienia → Program poleceń)." +
      " Użyj gdy użytkownik chce zobaczyć swój program poleceń, link / kod polecający," +
      " listę zaproszeń, nagrody, albo chce KOGOŚ ZAPROSIĆ / WYSŁAĆ zaproszenie do programu" +
      " (np. \"pokaż mój program poleceń\", \"jaki mam link polecający\", \"chcę kogoś zaprosić\"," +
      " \"wyślij zaproszenie do programu poleceń\"). Czat NIE wysyła zaproszeń sam — zawsze tylko" +
      " otwiera ekran programu poleceń, gdzie użytkownik widzi swój link i sam wypełnia oraz" +
      " wysyła zaproszenie w natywnym formularzu. Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    ctx.track?.("show_referral", { channel: "chat_user_request" });

    // Always in_app_redirect at every automation level (config) — the chat only navigates to
    // the referral-program screen; it never sends an invitation itself (the invite needs a
    // message body with max-length validation that the user composes in the native form).
    return dispatchAction(ctx, { actionId: "show_referral", mechanism: "direct" });
  },
};

export default showReferralTool;
