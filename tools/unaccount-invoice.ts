import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const unaccountInvoiceTool: ToolDefinition = {
  schema: {
    name: "unaccount_invoice",
    description:
      "Cofnij księgowanie faktury — przywróć ją do statusu roboczej. Użyj gdy użytkownik prosi" +
      " o cofnięcie księgowania / odksięgowanie / przywrócenie faktury do wersji roboczej." +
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
      actionId: "unaccount_invoice",
      mechanism,
      payload: { id },
      redirectPayload: { invoiceId: id },
      buildSummary: () => ({ id }),
    });
  },
};

export default unaccountInvoiceTool;
