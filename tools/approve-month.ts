import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const approveMonthTool: ToolDefinition = {
  schema: {
    name: "approve_month",
    description:
      "Zgłoś miesiąc do zamknięcia przez księgowego. Użyj gdy użytkownik prosi o zamknięcie miesiąca" +
      " lub gdy get_close_month_status wskazuje, że miesiąc można już zamknąć. O trybie (ekran od razu" +
      " vs potwierdzenie) decyduje poziom automatyzacji — nie Ty. Ustaw mechanism='direct' gdy" +
      " użytkownik wyraźnie prosi; 'proposal' (z label) gdy proponujesz po sprawdzeniu statusu.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        label:     { type: "string", description: "Tekst przycisku dla propozycji, np. 'Zamknij styczeń 2024'" },
        month:     { type: "string", description: "Miesiąc w formacie YYYY-M, np. '2024-1'" },
      },
      required: [],
    },
  },
  async execute(input, ctx) {
    const { mechanism, label, month } = input as { mechanism?: string; label?: string; month?: string };

    return dispatchAction(ctx, {
      actionId: "approve_month",
      mechanism,
      label,
      payload: month ? { month } : undefined,
      buildSummary: () => ({ month }),
    });
  },
};

export default approveMonthTool;
