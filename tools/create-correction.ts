import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

/**
 * Opens the invoice-correction form ("korekta") in the mobile app, pre-filled from the source
 * invoice (the app's IncomeFormPurpose.IssueCorrection flow — a 6-step wizard that also picks
 * a correction numbering sequence).
 *
 * NAVIGATION-ONLY by design (in_app_redirect at every automation level, execution = app): a
 * correction is a legally sensitive document — the corrected amounts, the correction reason
 * and the VAT/PIT correction dates must be chosen deliberately on the form, where the app
 * recomputes net/VAT/gross against the original. The chat NEVER computes or posts a correction
 * itself; it only opens the pre-filled correction form so the user reviews and issues it.
 *
 * (There is no dedicated correction endpoint — corrections are posted via POST /invoices with
 * `correction` + `sourceDocumentId` fields the form assembles. We deliberately do not do that
 * server-side here.)
 */
const createCorrectionTool: ToolDefinition = {
  schema: {
    name: "create_correction",
    description:
      "Wystaw korektę do istniejącej faktury sprzedażowej (\"wystaw korektę\", \"skoryguj fakturę\", \"faktura" +
      " korygująca\"). Najpierw ustal ID faktury źródłowej po jej numerze przez get_invoices, potem wywołaj to" +
      " narzędzie z tym ID. Czat NIGDY nie wystawia korekty sam ani nie liczy kwot/powodu korekty — ZAWSZE tylko" +
      " otwiera wypełniony formularz korekty (niezależnie od poziomu automatyzacji), w którym użytkownik wskazuje" +
      " co koryguje (kwoty, pozycje), podaje powód korekty i daty korekty VAT/PIT, a aplikacja przelicza różnice" +
      " względem oryginału. Korekta to dokument prawny — dlatego decyzje podejmuje użytkownik na formularzu." +
      " Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta do kliknięcia)" },
        label:     { type: "string", description: "Tekst przycisku dla propozycji (mechanism='proposal'), np. 'Wystaw korektę do A1/1/2026'" },
        icon:      { type: "string", description: "Opcjonalna ikona Font Awesome 5 Free, np. 'file-edit'" },
        id:        { type: "number", description: "ID faktury źródłowej do skorygowania (pole id z get_invoices) — wymagane" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, label, icon, id } = input as {
      mechanism?: string;
      label?: string;
      icon?: string;
      id: number;
    };

    ctx.track?.("create_correction", { channel: "chat_user_request" });

    // Always in_app_redirect (config) — opens the pre-filled correction form; no server write.
    return dispatchAction(ctx, {
      actionId: "create_correction",
      mechanism,
      label,
      icon,
      payload: { id },
      redirectPayload: { id },
      buildSummary: () => ({ id }),
    });
  },
};

export default createCorrectionTool;
