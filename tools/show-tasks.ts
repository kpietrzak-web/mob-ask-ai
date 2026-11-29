import type { ToolDefinition } from "./types";
import { emitNavigation } from "./actionDispatch";

const showTasksTool: ToolDefinition = {
  schema: {
    name: "show_tasks",
    description: "Przejdź do listy zadań w aplikacji mobilnej.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    emitNavigation(ctx, { actionId: "show_tasks", type: "SHOW_TASKS", mechanism: "direct" });
    return { success: true };
  },
};

export default showTasksTool;
