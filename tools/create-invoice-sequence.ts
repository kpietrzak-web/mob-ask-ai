import type { ToolDefinition } from "./types";
import { emitNavigation } from "./actionDispatch";

/**
 * Opens the "create invoice sequence" (numeracja / seria faktur) form in the mobile app.
 *
 * This is a NAVIGATION-only action (in_app_redirect at every level): the sequence form is
 * a two-step schema builder — the user picks the element order (symbol / year / month /
 * incremental number), separation symbol, number length and a live-preview example — so
 * the chat never builds that payload itself. It simply opens the pre-step form and lets
 * the user compose and save the sequence with full in-app validation and preview.
 *
 * (Reading existing sequences is handled by get_invoice_sequences; opening the list is
 * handled by show_sequences.)
 */
const createInvoiceSequenceTool: ToolDefinition = {
  schema: {
    name: "show_create_sequence",
    description:
      "Otwórz w aplikacji formularz tworzenia nowej sekwencji numeracji faktur (serii)." +
      " Użyj gdy użytkownik chce dodać/stworzyć nową numerację lub serię faktur, albo zmienić" +
      " schemat numeracji (np. dodać miesiąc, zmienić symbol, długość numeru)." +
      " To jest przekierowanie do formularza — użytkownik sam układa schemat (symbol, rok," +
      " miesiąc, numer kolejny), ustawia separator i podgląd przykładu, a następnie zapisuje." +
      " Czat NIE tworzy sekwencji sam ani nie przyjmuje gotowego schematu — zawsze otwiera formularz.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    emitNavigation(ctx, {
      actionId: "show_create_sequence",
      type: "SHOW_CREATE_SEQUENCE",
      mechanism: "direct",
    });
    return { success: true };
  },
};

export default createInvoiceSequenceTool;
