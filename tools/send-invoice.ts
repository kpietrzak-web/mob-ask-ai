import { apiUrl, type ApiContext, type ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

/** Sends the invoice email via the accounting backend. Runs now (self_execute) or on confirm/proposal tap. */
export async function writeSendInvoice(payload: Record<string, unknown>, ctx: ApiContext): Promise<unknown> {
  const { invoiceId, email } = payload as { invoiceId: number; email: string };
  const res = await fetch(apiUrl(ctx, "/send-invoice"), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ctx.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ invoiceId, email }),
  });
  const text = await res.text();

  return text ? JSON.parse(text) : { success: res.ok };
}

const sendInvoiceTool: ToolDefinition = {
  schema: {
    name: "send_invoice",
    description:
      "Wyślij fakturę na adres e-mail. To jest domyślna akcja wysyłki faktury." +
      " Użyj gdy użytkownik prosi o wysłanie faktury (np. 'wyślij fakturę XX/XX/XX na adres xxx@xxx.pl', 'wyślij tę fakturę mailem')." +
      " Jeśli użytkownik nie podał adresu e-mail, pobierz fakturę przez get_invoices (po numerze lub ID)," +
      " odczytaj e-mail kontrahenta z pola contractor.email i zapytaj użytkownika czy wysłać właśnie na ten adres." +
      " O tym, czy czat wyśle sam czy otworzy fakturę, decyduje poziom automatyzacji — nie Ty. Ustaw" +
      " mechanism='direct' gdy użytkownik wyraźnie prosi o wysyłkę; 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism:    { type: "string", enum: ["direct", "proposal"], description: "'direct' — użytkownik wyraźnie poprosił; 'proposal' — propozycja (karta do kliknięcia)" },
        invoiceId:    { type: "number", description: "ID faktury" },
        invoiceNumber:{ type: "string", description: "Numer faktury (do przycisku / otwarcia dokumentu)" },
        email:        { type: "string", description: "Adres e-mail odbiorcy" },
      },
      required: ["invoiceId", "email"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, invoiceId, invoiceNumber, email } = input as {
      mechanism?: string;
      invoiceId: number;
      invoiceNumber?: string;
      email: string;
    };

    return dispatchAction(ctx, {
      actionId: "send_invoice",
      mechanism,
      payload: { invoiceId, email },
      // Full control: open the invoice so the user sends it manually.
      redirectPayload: { invoiceId, invoiceNumber },
      serverExecute: () => writeSendInvoice({ invoiceId, email }, ctx),
    });
  },
};

export default sendInvoiceTool;
