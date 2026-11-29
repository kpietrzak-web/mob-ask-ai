import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const downloadInvoicePdfTool: ToolDefinition = {
  schema: {
    name: "download_income_pdf",
    description:
      "Pobierz fakturę jako PDF w aplikacji mobilnej. Użyj gdy użytkownik prosi o pobranie / PDF faktury." +
      " O trybie (pobranie od razu vs otwarcie faktury) decyduje poziom automatyzacji — nie Ty." +
      " Ustaw mechanism='direct' gdy użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz" +
      " (np. przy 'pokaż mi fakturę XX' możesz zaproponować pobranie PDF).",
    input_schema: {
      type: "object",
      properties: {
        mechanism:    { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        label:        { type: "string", description: "Tekst przycisku dla propozycji, np. 'Pobierz PDF faktury 1/2024'" },
        icon:         { type: "string", description: "Opcjonalna ikona Font Awesome 5 Free, np. 'file-pdf'" },
        incomeId:     { type: "number", description: "ID faktury" },
        incomeNumber: { type: "string", description: "Numer faktury (do przycisku)" },
      },
      required: ["incomeId"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, label, icon, incomeId, incomeNumber } = input as {
      mechanism?: string;
      label?: string;
      icon?: string;
      incomeId: number;
      incomeNumber?: string;
    };

    return dispatchAction(ctx, {
      actionId: "download_income_pdf",
      mechanism,
      label,
      icon,
      payload: { incomeId, incomeNumber },
      redirectPayload: { invoiceId: incomeId, invoiceNumber: incomeNumber },
      buildSummary: () => ({ incomeId, incomeNumber }),
    });
  },
};

export default downloadInvoicePdfTool;
