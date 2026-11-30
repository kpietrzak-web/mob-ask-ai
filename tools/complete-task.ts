import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

const completeTaskTool: ToolDefinition = {
  schema: {
    name: "complete_task",
    description:
      "Oznacz zadanie jako wykonane (status 'completed'). Użyj gdy użytkownik prosi o zamknięcie / wykonanie / odhaczenie zadania." +
      " Akcja jest odwracalna (użytkownik może przywrócić zadanie w aplikacji)." +
      " O trybie (czat sam vs potwierdzenie vs otwarcie zadania) decyduje poziom automatyzacji — nie Ty." +
      " Ustaw mechanism='direct' gdy użytkownik wyraźnie prosi; 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — wyraźna prośba; 'proposal' — propozycja (karta)" },
        id:        { type: "number", description: "ID zadania" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, id } = input as { mechanism?: string; id: number };

    return dispatchAction(ctx, {
      actionId: "complete_task",
      mechanism,
      payload: { id },
      redirectPayload: { taskId: id },
      buildSummary: () => ({ id }),
    });
  },
};

export default completeTaskTool;
