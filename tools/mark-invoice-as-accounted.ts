import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const markInvoiceAsAccountedTool: ToolDefinition = {
  schema: {
    name: "mark_invoice_as_accounted",
    description:
      "Zaksięguj (zaakceptuj) fakturę — zmień status z roboczej na zaksięgowaną." +
      " Użyj gdy użytkownik prosi o zaksięgowanie / zaakceptowanie / zatwierdzenie faktury." +
      " O trybie (czat sam vs potwierdzenie vs otwarcie faktury) decyduje poziom automatyzacji — nie Ty." +
      " Ustaw mechanism='direct' gdy użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        id:        { type: "number", description: "ID faktury" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, id } = input as { mechanism?: string; id: number };

    return dispatchAction(ctx, {
      actionId: "mark_invoice_as_accounted",
      mechanism,
      payload: { id },
      redirectPayload: { invoiceId: id },
      buildSummary: () => ({ id }),
    });
  },
};

export default markInvoiceAsAccountedTool;
