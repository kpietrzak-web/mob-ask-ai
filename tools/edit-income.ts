import { apiUrl, type ToolDefinition, type ApiContext } from "./types";
import { computeItem, computeTotals, type CalculationType, type InvoiceItemInput } from "./invoiceCalc";
import { dispatchAction, emitChatAction } from "./actionDispatch";
import type { InvoiceSummary, ComputedInvoiceItem } from "./create-invoice";

/**
 * Edits an existing sales invoice via the accounting API `PUT /invoices?id={id}` — the
 * same endpoint and payload the mobile edit form uses (identical body to `POST /invoices`,
 * just with the invoice id in the query string).
 *
 * Mirrors `create_invoice`: the model only gathers the fields to change and calls this
 * tool; the execution mode comes from `chatActions.config.json` (edit_income is `confirm`
 * except on full control, where it is `in_app_redirect`):
 *   - confirm         → `buildEditSummary` fetches the current invoice, overlays the
 *                        requested changes, recomputes net/VAT/gross + totals + the
 *                        anticipated number WITHOUT writing; the summary is shown in the
 *                        app's confirm bottom sheet. On "Potwierdź" the app calls
 *                        /action/execute, which runs `writeInvoiceEditFromSummary`.
 *   - in_app_redirect → opens the invoice edit form in the app (no write here).
 *
 * All amounts are computed in code (invoiceCalc.ts), never by the model.
 */

/** Summary carried through confirm/execute for an edit — an InvoiceSummary plus the id. */
export interface InvoiceEditSummary extends InvoiceSummary {
  id: number;
}

interface EditInputError {
  error: "missing_id" | "invoice_not_found" | "network";
  message: string;
}

/** Fields of the current invoice the tool reads to seed the edit (GET /invoices?id=). */
interface CurrentInvoice {
  id: number;
  number?: string;
  status?: string;
  issueDate?: string;
  saleDate?: string;
  paymentDeadline?: string;
  paymentMethod?: string;
  bankAccountId?: number | null;
  sequenceId?: number | null;
  splitPayment?: boolean;
  calculationType?: string;
  comments?: string;
  currency?: string;
  exchangeRate?: { factor?: number; rate?: number; date?: string | null } | null;
  contractor?: { id?: number } | null;
  receiver?: { id?: number } | null;
  items?: Array<{
    name?: string;
    quantity?: number;
    unitNet?: number;
    taxRate?: number;
    unit?: string;
  }>;
}

function extractMessages(body: unknown): string[] {
  if (!body || typeof body !== "object") return [];
  const b = body as { message?: unknown; messages?: unknown; errors?: unknown };
  const out: string[] = [];
  if (typeof b.message === "string") out.push(b.message);
  if (Array.isArray(b.messages)) out.push(...b.messages.filter((m): m is string => typeof m === "string"));
  if (Array.isArray(b.errors)) {
    for (const e of b.errors) {
      if (e && typeof e === "object") {
        const eo = e as { message?: unknown; code?: unknown };
        if (typeof eo.message === "string") out.push(eo.message);
        if (typeof eo.code === "string") out.push(eo.code);
      }
    }
  }
  return out;
}

/** Fetches the current invoice to seed the edit (GET /invoices?id= returns {invoices:[…]}). */
async function fetchCurrentInvoice(ctx: ApiContext, id: number): Promise<CurrentInvoice | null> {
  try {
    const params = new URLSearchParams({ id: String(id), offset: "0" });
    const res = await fetch(`${apiUrl(ctx, "/invoices")}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${ctx.token}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { invoices?: CurrentInvoice[] };
    return body.invoices?.[0] ?? null;
  } catch {
    return null;
  }
}

const editIncomeTool: ToolDefinition = {
  schema: {
    name: "edit_income",
    description:
      "Edytuj istniejącą fakturę sprzedażową. To ten sam endpoint co formularz edycji w aplikacji." +
      " NIE decydujesz, czy pokazać potwierdzenie, zapisać od razu czy otworzyć formularz — o trybie decyduje" +
      " aplikacja wg poziomu automatyzacji użytkownika. Twoim zadaniem jest podać ID faktury oraz TYLKO te pola," +
      " które mają się zmienić — reszta zostanie wzięta z aktualnej faktury. Kwoty liczy narzędzie, nie Ty." +
      " Jeśli podasz items, zastępują one WSZYSTKIE pozycje faktury (podaj komplet pozycji po zmianie)." +
      " Ustaw mechanism='direct' gdy użytkownik WYRAŹNIE prosi o zmianę; 'proposal' gdy tylko proponujesz (karta do kliknięcia).",
    input_schema: {
      type: "object",
      properties: {
        mechanism:       { type: "string", enum: ["direct", "proposal"], description: "'direct' — użytkownik wyraźnie poprosił; 'proposal' — proponujesz akcję (karta do kliknięcia)" },
        label:           { type: "string", description: "Tekst przycisku dla propozycji (mechanism='proposal'), np. 'Edytuj fakturę A1/1/2026'" },
        icon:            { type: "string", description: "Opcjonalna ikona Font Awesome 5 Free, np. 'pen'" },
        id:              { type: "number", description: "ID edytowanej faktury — wymagane" },
        status:          { type: "string", enum: ["accounted", "entered"], description: "'accounted' = zaksięgowana, 'entered' = szkic. Domyślnie bez zmian." },
        contractorId:    { type: "number", description: "ID kontrahenta (pole id z get_contractors). Domyślnie bez zmian." },
        receiverId:      { type: "number", description: "ID odbiorcy jeśli inny niż kontrahent. Domyślnie bez zmian." },
        calculationType: { type: "string", enum: ["N", "G"], description: "'N' = ceny pozycji netto, 'G' = brutto. Domyślnie bez zmian." },
        paymentMethod:   { type: "string", enum: ["transfer", "cash", "compensation"], description: "Metoda płatności. Domyślnie bez zmian." },
        bankAccountId:   { type: "number", description: "ID konta bankowego (get_bank_accounts). Domyślnie bez zmian." },
        splitPayment:    { type: "boolean", description: "Split payment. Domyślnie bez zmian." },
        issueDate:       { type: "string", description: "Data wystawienia YYYY-MM-DD. Domyślnie bez zmian." },
        saleDate:        { type: "string", description: "Data sprzedaży YYYY-MM-DD. Domyślnie bez zmian." },
        paymentDeadline: { type: "string", description: "Termin płatności YYYY-MM-DD. Domyślnie bez zmian." },
        comments:        { type: "string", description: "Uwagi do faktury. Domyślnie bez zmian." },
        items: {
          type: "array",
          description: "Nowy KOMPLET pozycji faktury (zastępuje wszystkie istniejące). Podaj tylko gdy zmieniasz pozycje. Kwoty policzy narzędzie.",
          items: {
            type: "object",
            properties: {
              name:      { type: "string", description: "Nazwa usługi/towaru" },
              quantity:  { type: "number", description: "Ilość (domyślnie 1)" },
              unitPrice: { type: "number", description: "Cena jednostkowa — netto dla calculationType=N, brutto dla G" },
              taxRate:   { type: "number", description: "Stawka VAT: -2=NP, -1=ZW, 0, 5, 8, 23" },
              unit:      { type: "string", description: "Jednostka miary, np. szt., godz., usł." },
            },
            required: ["name", "unitPrice", "taxRate"],
          },
        },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const data = input as Record<string, unknown>;
    const mechanism = data.mechanism === "proposal" || data.mechanism === "suggested" ? "proposal" : "direct";
    const built = await buildEditSummary(data, ctx);

    if ("error" in built) {
      // Could not load/compute (e.g. missing id or invoice not found). For a proposal we
      // can still offer to open the edit form in the app; a direct edit needs the invoice.
      const id = data.id != null ? Number(data.id) : undefined;
      if (mechanism === "proposal" && id != null) {
        emitChatAction(ctx, {
          mechanism: "proposal",
          executionMode: "in_app_redirect",
          execution: "server",
          actionId: "edit_income",
          type: "EDIT_INCOME",
          payload: { id },
          label: data.label as string | undefined,
          icon: data.icon as string | undefined,
        });

        return { proposed: true, incomplete: true };
      }

      return built;
    }

    const summary = built;

    return dispatchAction(ctx, {
      actionId: "edit_income",
      mechanism,
      label: data.label as string | undefined,
      icon: data.icon as string | undefined,
      // confirm / self_execute: the full computed summary is also the execute payload
      // (sent back to /action/execute on "Potwierdź").
      payload: summary as unknown as Record<string, unknown>,
      // in_app_redirect: the EDIT_INCOME intent only needs the id (opens the edit form).
      redirectPayload: { id: summary.id },
      buildSummary: () => summary,
      serverExecute: () => writeInvoiceEditFromSummary(summary, ctx),
    });
  },
};

/**
 * Computes the full edited-invoice summary (amounts, totals, anticipated number) WITHOUT
 * writing. Seeds every field from the current invoice, then overlays the fields the model
 * asked to change. Shared by the tool (preview for the confirm sheet) and /action/execute.
 */
export async function buildEditSummary(
  data: Record<string, unknown>,
  ctx: ApiContext,
): Promise<InvoiceEditSummary | EditInputError> {
  const id = data.id != null ? Number(data.id) : NaN;
  if (!id || Number.isNaN(id)) return { error: "missing_id", message: "Brak ID edytowanej faktury (id)." };

  const current = await fetchCurrentInvoice(ctx, id);
  if (!current) return { error: "invoice_not_found", message: "Nie znaleziono faktury do edycji." };

  const has = (key: string) => data[key] !== undefined && data[key] !== null;

  const calculationType = (
    has("calculationType")
      ? (data.calculationType as string) === "G" ? "G" : "N"
      : current.calculationType === "G" ? "G" : "N"
  ) as CalculationType;

  const status = (
    has("status")
      ? (data.status as string) === "entered" ? "entered" : "accounted"
      : current.status === "entered" ? "entered" : "accounted"
  ) as "accounted" | "entered";

  const contractorId = has("contractorId") ? Number(data.contractorId) : Number(current.contractor?.id);

  // Items: a provided `items` array replaces ALL lines; otherwise reuse the current ones.
  // The current invoice stores unitNet; recompute from it so N/G changes stay consistent.
  const rawItems = Array.isArray(data.items)
    ? (data.items as Array<Record<string, unknown>>).map((it) => ({
        name: String(it.name ?? ""),
        quantity: Number(it.quantity ?? 1),
        unitPrice: Number(it.unitPrice ?? 0),
        taxRate: Number(it.taxRate ?? 0),
        unit: it.unit as string | undefined,
      }))
    : (current.items ?? []).map((it) => ({
        name: String(it.name ?? ""),
        quantity: Number(it.quantity ?? 1),
        unitPrice: Number(it.unitNet ?? 0),
        taxRate: Number(it.taxRate ?? 0),
        unit: it.unit as string | undefined,
      }));

  const items: ComputedInvoiceItem[] = rawItems.map((it) =>
    computeItem(calculationType, it as InvoiceItemInput),
  );
  const totals = computeTotals(items, calculationType);

  const issueDate = (has("issueDate") ? (data.issueDate as string) : current.issueDate) ?? current.issueDate ?? "";
  const saleDate = (has("saleDate") ? (data.saleDate as string) : current.saleDate) ?? issueDate;
  const paymentDeadline =
    (has("paymentDeadline") ? (data.paymentDeadline as string) : current.paymentDeadline) ?? issueDate;
  const paymentMethod = (has("paymentMethod") ? (data.paymentMethod as string) : current.paymentMethod) ?? "transfer";
  const splitPayment = has("splitPayment") ? Boolean(data.splitPayment) : Boolean(current.splitPayment);
  const sequenceId = current.sequenceId ?? null;
  const number = current.number;
  const bankAccountId = has("bankAccountId")
    ? Number(data.bankAccountId)
    : current.bankAccountId ?? null;
  const receiverId = has("receiverId")
    ? Number(data.receiverId)
    : current.receiver?.id != null
      ? Number(current.receiver.id)
      : undefined;

  const currency = {
    code: current.currency || undefined,
    exchangeRate: Number(current.exchangeRate?.rate ?? 1),
    factor: Number(current.exchangeRate?.factor ?? 1),
    date: current.exchangeRate?.date || issueDate,
  };

  const comments = (has("comments") ? (data.comments as string) : current.comments) ?? "";

  return {
    id,
    status,
    contractorId,
    receiverId,
    number,
    sequenceId,
    issueDate,
    saleDate,
    paymentDeadline,
    paymentMethod,
    bankAccountId,
    splitPayment,
    currency,
    calculationType,
    comments,
    items,
    totals,
  };
}

/**
 * Writes the edited invoice to the accounting backend from a previously computed summary.
 * Called on confirm (via /action/execute). Uses `PUT /invoices?id={id}` with the same body
 * shape as create. Returns the same result shape the model/app expect.
 */
export async function writeInvoiceEditFromSummary(summary: InvoiceEditSummary, ctx: ApiContext): Promise<unknown> {
  const payload: Record<string, unknown> = {
    additionalData: null,
    bankAccountId: summary.bankAccountId,
    calculationType: summary.calculationType,
    comments: summary.comments ?? "",
    contractorId: summary.contractorId,
    issueDate: summary.issueDate,
    // On edit the number stays as the invoice's own number; the sequence keeps it.
    number: summary.sequenceId == null ? summary.number : undefined,
    paymentDeadline: summary.paymentDeadline,
    paymentMethod: summary.paymentMethod,
    receiverId: summary.receiverId,
    saleDate: summary.saleDate,
    splitPayment: summary.splitPayment,
    status: summary.status,
    currency: summary.currency,
    items: summary.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
      taxRate: i.taxRate,
      unitNet: i.unitNet,
      net: i.net,
      gross: i.gross,
    })),
    sequenceId: summary.sequenceId,
  };

  const params = new URLSearchParams({ id: String(summary.id) });

  let res: Response;
  try {
    res = await fetch(`${apiUrl(ctx, "/invoices")}?${params.toString()}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${ctx.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { success: false, error: "network", message: "Nie udało się połączyć z serwerem. Spróbuj ponownie.", summary };
  }

  const text = await res.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }

  if (!res.ok) {
    const messages = extractMessages(body);
    if (messages.includes("contractor_not_found")) {
      return { success: false, error: "contractor_not_found", message: "Nie znaleziono kontrahenta.", summary };
    }
    if (messages.includes("bank_account_not_found")) {
      return { success: false, error: "bank_account_not_found", message: "Konto bankowe faktury zostało usunięte — wybierz inne.", summary };
    }
    if (messages.includes("accounting_period_closed")) {
      return { success: false, error: "accounting_period_closed", message: "Okres księgowy jest zamknięty — nie można edytować faktury z tą datą.", summary };
    }
    return { success: false, error: "api_error", message: messages[0] ?? "Nie udało się zapisać zmian faktury.", summary };
  }

  const invoiceId = (body as { invoiceId?: number } | null)?.invoiceId ?? summary.id;
  // Business event: an invoice was edited via chat (write succeeded).
  ctx.track?.("edit_income", { ...(typeof summary.status === "string" ? { status: summary.status } : {}) });

  return { success: true, invoiceId, number: summary.number, status: summary.status, summary };
}

export default editIncomeTool;
