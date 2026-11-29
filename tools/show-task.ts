import type { ToolDefinition } from "./types";
import { emitNavigation } from "./actionDispatch";

const showTaskTool: ToolDefinition = {
  schema: {
    name: "show_task",
    description: "Otwórz konkretne zadanie na liście zadań w aplikacji mobilnej.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "number", description: "ID zadania" },
      },
      required: ["id"],
    },
  },
  async execute(input, ctx) {
    const { id } = input as { id: number };
    emitNavigation(ctx, { actionId: "show_task", type: "SHOW_TASK", mechanism: "direct", payload: { id } });
    return { success: true };
  },
};

export default showTaskTool;
