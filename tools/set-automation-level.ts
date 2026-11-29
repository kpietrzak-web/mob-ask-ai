/**
 * set_automation_level tool — changes the assistant automation level in the app.
 *
 * Emits a SET_AUTOMATION_LEVEL direct action; the app persists the new level (single
 * source of truth) and the settings slider updates immediately. From the next message
 * the app sends the new level back.
 *
 * UWAGA: Powiązane z aplikacją mobilną (scanner):
 *   - src/intents/types.ts (SET_AUTOMATION_LEVEL)
 *   - src/intents/parsers/aiChat.ts (przypadek SET_AUTOMATION_LEVEL)
 *   - src/devTools/askAi/automation/automationLevels.ts (lista poziomów)
 * Zmiana identyfikatorów poziomów wymaga aktualizacji po obu stronach.
 */
import type { ToolDefinition } from "./types";
import { AUTOMATION_LEVELS, isValidAutomationLevelId } from "../automationLevels";
import { emitChatAction } from "./actionDispatch";

const LEVEL_IDS = AUTOMATION_LEVELS.map((l) => l.id);

const setAutomationLevelTool: ToolDefinition = {
  schema: {
    name: "set_automation_level",
    description:
      "Zmień poziom automatyzacji asystenta w aplikacji. Wywołuj WYŁĄCZNIE na wyraźne polecenie użytkownika" +
      " (bezwzględne, np. 'włącz maksymalną automatyzację' / 'przełącz na więcej kontroli', albo względne," +
      " np. 'daj mi więcej kontroli' — wtedy przesuń o jeden krok od aktualnego poziomu). NIGDY nie zmieniaj" +
      " poziomu z własnej inicjatywy. Działa na każdym poziomie, także 'więcej kontroli'. Jeśli użytkownik jest" +
      " już na skrajnym poziomie i prosi o dalej w tę stronę — NIE wywołuj narzędzia, tylko poinformuj, że to już" +
      " najbardziej skrajny poziom. Po udanej zmianie krótko potwierdź aktywny poziom i co oznacza.",
    input_schema: {
      type: "object",
      properties: {
        levelId: {
          type: "string",
          enum: LEVEL_IDS,
          description:
            "Docelowy identyfikator poziomu. Poziomy od największej automatyzacji do największej kontroli: " +
            LEVEL_IDS.join(", ") + ".",
        },
      },
      required: ["levelId"],
    },
  },

  async execute(input, ctx) {
    const { levelId } = input as { levelId?: string };
    if (!isValidAutomationLevelId(levelId)) {
      return { success: false, error: "invalid_level", message: `Nieznany poziom: ${levelId}.`, validLevels: LEVEL_IDS };
    }

    // Not a config action — it changes a setting, handled specially by the app. Still
    // emitted with the unified contract so the app has a single code path.
    emitChatAction(ctx, {
      mechanism: "direct",
      executionMode: "self_execute",
      execution: "app",
      actionId: "set_automation_level",
      type: "SET_AUTOMATION_LEVEL",
      payload: { levelId },
    });

    return { success: true, levelId };
  },
};

export default setAutomationLevelTool;
