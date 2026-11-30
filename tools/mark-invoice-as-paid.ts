import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const markInvoiceAsPaidTool: ToolDefinition = {
  schema: {
    name: "mark_invoice_as_paid",
    description:
      "Oznacz fakturę sprzedażową jako OPŁACONĄ (zarejestruj płatność za fakturę)." +
      " Użyj gdy użytkownik mówi, że faktura została zapłacona / opłacona, lub prosi o" +
      " oznaczenie jej jako opłaconej / zarejestrowanie wpłaty." +
      " UWAGA: to NIE to samo co zaksięgowanie (mark_invoice_as_accounted). Zaksięgowanie to" +
      " zmiana statusu księgowego (robocza → zaksięgowana); oznaczenie jako opłaconej to" +
      " zarejestrowanie faktu zapłaty (kwota, data, sposób płatności)." +
      " Czat NIE rejestruje płatności sam — zawsze otwiera formularz oznaczenia jako opłaconej," +
      " gdzie użytkownik potwierdza kwotę, sposób płatności, konto i datę (obsługa wpłat" +
      " częściowych i przeliczeń walutowych). Opcjonalnie możesz przekazać datę płatności," +
      " jeśli użytkownik ją poda; formularz i tak pozwoli ją zmienić." +
      " Ustaw mechanism='direct' gdy użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        id:        { type: "number", description: "ID faktury" },
        date:      { type: "string", description: "Opcjonalna data płatności w formacie YYYY-MM-DD; pominięta = formularz użyje daty domyślnej" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, id, date } = input as { mechanism?: string; id: number; date?: string };

    return dispatchAction(ctx, {
      actionId: "mark_invoice_as_paid",
      mechanism,
      payload: { id, date },
      // The app opens the mark-as-paid form (MarkAsPaidScreen) by invoiceId; `date` prefills
      // the payment-date field when provided, otherwise the form defaults it.
      redirectPayload: { invoiceId: id, date },
      buildSummary: () => ({ id, date }),
    });
  },
};

export default markInvoiceAsPaidTool;
