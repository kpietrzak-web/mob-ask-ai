import type { ToolDefinition } from "./types";
import { emitNavigation } from "./actionDispatch";

const showContractorsTool: ToolDefinition = {
  schema: {
    name: "show_contractors",
    description: "Przejdź do listy kontrahentów w aplikacji mobilnej.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    emitNavigation(ctx, { actionId: "show_contractors", type: "SHOW_CONTRACTORS", mechanism: "direct" });
    return { success: true };
  },
};

export default showContractorsTool;
