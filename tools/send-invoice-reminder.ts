import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const sendInvoiceReminderTool: ToolDefinition = {
  schema: {
    name: "send_invoice_reminder",
    description:
      "Wyślij przypomnienie o płatności za fakturę. Użyj gdy użytkownik prosi o przypomnienie." +
      " O trybie (czat sam vs otwarcie faktury) decyduje poziom automatyzacji — nie Ty." +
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
      actionId: "send_invoice_reminder",
      mechanism,
      payload: { id },
      redirectPayload: { invoiceId: id },
      buildSummary: () => ({ id }),
    });
  },
};

export default sendInvoiceReminderTool;
