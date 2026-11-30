/**
 * POST /action/execute — performs a server-side write for an action the user confirmed in
 * the app (the confirm bottom sheet) or tapped on a self_execute proposal card.
 *
 * The app sends `{ actionId, payload }` where `payload` is exactly what the chat emitted
 * in the action's confirm/self_execute event (for create_invoice it is the computed
 * summary). No LLM round-trip: this reuses the same tool writers the chat uses, so the
 * write path is identical whether it runs inline (self_execute) or on confirm.
 *
 * Only server-executed actions reach here. App-executed actions (accept invoice, approve
 * month, …) are run by the app itself after confirmation and never hit this endpoint.
 */
import type { Request, Response } from "express";
import { Sentry } from "./config";
import type { ApiContext } from "./tools/types";
import { getActionConfig } from "./chatActions";
import { writeInvoiceFromSummary, type InvoiceSummary } from "./tools/create-invoice";
import { writeInvoiceEditFromSummary, type InvoiceEditSummary } from "./tools/edit-income";
import { writeContractorFromData } from "./tools/create-contractor";
import { writeSendInvoice } from "./tools/send-invoice";

type Writer = (payload: Record<string, unknown>, ctx: ApiContext) => Promise<unknown>;

const SERVER_WRITERS: Record<string, Writer> = {
  create_invoice: (payload, ctx) => writeInvoiceFromSummary(payload as unknown as InvoiceSummary, ctx),
  edit_income: (payload, ctx) => writeInvoiceEditFromSummary(payload as unknown as InvoiceEditSummary, ctx),
  create_contractor: (payload, ctx) => writeContractorFromData(payload, ctx),
  send_invoice: (payload, ctx) => writeSendInvoice(payload, ctx),
};

export async function actionExecuteHandler(req: Request, res: Response) {
  const token = (req.headers.authorization ?? "").replace("Bearer ", "");
  const apiUrl = (req.headers["x-api-url"] as string) ?? "";
  const { actionId, payload } = (req.body ?? {}) as {
    actionId?: string;
    payload?: Record<string, unknown>;
  };

  if (!actionId || !getActionConfig(actionId)) {
    return res.status(400).json({ success: false, error: "unknown_action" });
  }
  const writer = SERVER_WRITERS[actionId];
  if (!writer) {
    return res.status(400).json({ success: false, error: "not_server_executable" });
  }

  const ctx: ApiContext = { token, apiUrl, emit: () => {} };
  try {
    const result = await writer(payload ?? {}, ctx);

    return res.json({ success: true, result });
  } catch (err) {
    console.error("[action/execute]", actionId, err);
    Sentry.captureException(err, { extra: { actionId } });

    return res.status(500).json({ success: false, error: "execution_failed" });
  }
}
