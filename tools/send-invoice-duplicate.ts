import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const sendInvoiceDuplicateTool: ToolDefinition = {
  schema: {
    name: "send_invoice_duplicate",
    description:
      "Zduplikuj fakturę. Użyj gdy użytkownik prosi o duplikat lub kopię faktury." +
      " O trybie decyduje poziom automatyzacji — nie Ty. Ustaw mechanism='direct' gdy" +
      " użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz.",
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
      actionId: "send_invoice_duplicate",
      mechanism,
      payload: { id },
      redirectPayload: { invoiceId: id },
      buildSummary: () => ({ id }),
    });
  },
};

export default sendInvoiceDuplicateTool;
