import type { ToolDefinition } from "./types";
import { emitNavigation } from "./actionDispatch";

const showSequencesTool: ToolDefinition = {
  schema: {
    name: "show_sequences",
    description:
      "Otwórz listę sekwencji numeracji faktur (serii) w aplikacji mobilnej." +
      " Użyj gdy użytkownik pyta o numerację lub serie faktur i chce je zobaczyć lub zmienić domyślną.",
    input_schema: {
      type: "object",
      properties: {},
      required: [],
    },
  },
  async execute(_input, ctx) {
    emitNavigation(ctx, { actionId: "show_sequences", type: "SHOW_SEQUENCES", mechanism: "direct" });
    return { success: true };
  },
};

export default showSequencesTool;
