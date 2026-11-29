import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const editIncomeTool: ToolDefinition = {
  schema: {
    name: "edit_income",
    description:
      "Otwórz formularz edycji istniejącej faktury sprzedażowej. Użyj gdy użytkownik prosi o edycję" +
      " lub zmianę danych konkretnej faktury. Edycja zawsze otwiera formularz (użytkownik kończy sam)." +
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

    return dispatchAction(ctx, { actionId: "edit_income", mechanism, payload: { id } });
  },
};

export default editIncomeTool;
