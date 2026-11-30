import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

/**
 * Opens the "issue similar invoice" form in the mobile app ("wystaw podobną" / "wystaw
 * ponownie"). This creates a BRAND-NEW invoice pre-filled from an existing one (the app's
 * IncomeFormPurpose.IssueAgain flow): same contractor and items, but fresh dates and a new
 * number from the sequence — the user reviews and issues it.
 *
 * NOTE: this is NOT the same as send_invoice_duplicate — a "duplikat" sends a PDF copy of an
 * EXISTING invoice (stamped "DUPLIKAT"); "issue similar" creates a NEW invoice. Picking the
 * wrong one matters, so the prompt spells out the distinction.
 *
 * Navigation-only (in_app_redirect at every automation level, execution = app): the chat
 * never issues the invoice itself — it only opens the pre-filled create form so the user
 * reviews the lines, dates and amounts (which the app recomputes) and confirms on screen.
 */
const issueSimilarInvoiceTool: ToolDefinition = {
  schema: {
    name: "issue_similar_invoice",
    description:
      "Wystaw NOWĄ fakturę podobną do istniejącej (\"wystaw podobną\", \"wystaw taką samą\", \"wystaw ponownie\")." +
      " Tworzy nową fakturę na podstawie wskazanej: te same pozycje i kontrahent, ale nowe daty i nowy numer z sekwencji." +
      " To NIE jest duplikat — duplikat (send_invoice_duplicate) to kopia PDF ISTNIEJĄCEJ faktury ze stemplem" +
      " \"DUPLIKAT\", a tutaj powstaje NOWA faktura. Najpierw ustal ID faktury źródłowej po numerze przez get_invoices." +
      " Czat NIE wystawia faktury sam — zawsze otwiera wypełniony formularz, w którym użytkownik sprawdza pozycje," +
      " daty i kwoty (liczy je aplikacja) i zatwierdza. Zwykle mechanism='direct'.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta do kliknięcia)" },
        label:     { type: "string", description: "Tekst przycisku dla propozycji (mechanism='proposal'), np. 'Wystaw podobną do A1/1/2026'" },
        icon:      { type: "string", description: "Opcjonalna ikona Font Awesome 5 Free, np. 'copy'" },
        id:        { type: "number", description: "ID faktury źródłowej (pole id z get_invoices) — wymagane" },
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

    ctx.track?.("issue_similar_invoice", { channel: "chat_user_request" });

    // Always in_app_redirect (config) — opens the pre-filled create form; no server write.
    return dispatchAction(ctx, {
      actionId: "issue_similar_invoice",
      mechanism,
      label,
      icon,
      payload: { id },
      redirectPayload: { id },
      buildSummary: () => ({ id }),
    });
  },
};

export default issueSimilarInvoiceTool;
