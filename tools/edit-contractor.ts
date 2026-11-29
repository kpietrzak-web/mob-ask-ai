import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const editContractorTool: ToolDefinition = {
  schema: {
    name: "edit_contractor",
    description:
      "Otwórz formularz edycji danych istniejącego kontrahenta. Użyj gdy użytkownik prosi o zmianę" +
      " danych kontrahenta. Edycja zawsze otwiera formularz (użytkownik kończy sam)." +
      " Ustaw mechanism='direct' gdy użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        id:        { type: "number", description: "ID kontrahenta" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, id } = input as { mechanism?: string; id: number };

    return dispatchAction(ctx, { actionId: "edit_contractor", mechanism, payload: { id } });
  },
};

export default editContractorTool;
