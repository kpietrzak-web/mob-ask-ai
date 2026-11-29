import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const submitBugReportTool: ToolDefinition = {
  schema: {
    name: "submit_bug_report",
    description:
      "Otwórz formularz zgłoszenia błędu lub sugestii do zespołu CashDirector." +
      " Użyj gdy użytkownik zgłasza problem z aplikacją, chce coś zaraportować lub zaproponować ulepszenie." +
      " Zgłoszenie zawsze otwiera formularz (użytkownik wpisuje treść). Ustaw mechanism='direct' gdy" +
      " użytkownik jawnie prosi o zgłoszenie; 'proposal' (z label) gdy opisuje problem z działaniem aplikacji.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        label:     { type: "string", description: "Tekst przycisku dla propozycji, np. 'Zgłoś błąd'" },
      },
      required: [],
    },
  },
  async execute(input, ctx) {
    const { mechanism, label } = input as { mechanism?: string; label?: string };
    // Business event: channel distinguishes an explicit user request from a proactive suggestion.
    ctx.track?.("submit_bug_report", {
      channel: mechanism === "proposal" ? "chat_suggestion" : "chat_user_request",
    });

    return dispatchAction(ctx, { actionId: "submit_bug_report", mechanism, label });
  },
};

export default submitBugReportTool;
