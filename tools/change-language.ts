/**
 * change_language tool — switches the app's interface language.
 *
 * Emits a CHANGE_LANGUAGE action; the app validates the requested locale against the
 * languages it actually ships, then applies + persists it exactly like the Settings
 * language switch (single source of truth). Changing the language is low-risk and
 * instantly reversible, so on higher automation levels the app applies it directly;
 * at "more control" it opens the language settings screen pre-filled.
 *
 * The list of supported locales mirrors the app (scanner/src/providers/i18n/I18n.ts →
 * LOCALE_CONFIG). The app also advertises its own list via the X-Supported-Languages
 * header, and re-validates every requested code, so an older/newer app build can never
 * be told to switch to a locale it does not have.
 *
 * UWAGA: Powiązane z aplikacją mobilną (scanner):
 *   - src/intents/types.ts (CHANGE_LANGUAGE)
 *   - src/intents/parsers/aiChat.ts (przypadek CHANGE_LANGUAGE, matchSupportedLanguage)
 *   - src/providers/i18n/I18n.ts (LOCALE_CONFIG — lista obsługiwanych języków)
 *   - src/devTools/askAi/useChangeLanguageAction.ts (zachowanie wg poziomu automatyzacji)
 * Zmiana kodów języków wymaga aktualizacji po obu stronach.
 */
import type { ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

/**
 * Locale codes the app ships (endonyms in parentheses). Keep in sync with the app's
 * LOCALE_CONFIG. The model maps a natural-language name ("angielski", "po polsku",
 * "switch to Spanish") to one of these codes before calling the tool.
 */
export const SUPPORTED_LANGUAGE_CODES = [
  "pl_PL",
  "en_GB",
  "uk_UA",
  "de_DE",
  "es_ES",
] as const;

const LANGUAGE_DESCRIPTIONS = [
  "pl_PL — polski",
  "en_GB — angielski",
  "uk_UA — ukraiński",
  "de_DE — niemiecki",
  "es_ES — hiszpański",
].join(", ");

const changeLanguageTool: ToolDefinition = {
  schema: {
    name: "change_language",
    description:
      "Zmień język interfejsu aplikacji. Wywołuj WYŁĄCZNIE na wyraźne polecenie użytkownika" +
      " (np. 'zmień język na angielski', 'przełącz na polski', 'switch to Spanish'). Zmapuj nazwę języka" +
      " podaną przez użytkownika na właściwy kod z listy (" + LANGUAGE_DESCRIPTIONS + ") i przekaż go w polu" +
      " 'language'. Jeśli użytkownik prosi o język, którego aplikacja nie obsługuje — NIE wywołuj narzędzia," +
      " tylko wymień dostępne języki. O trybie (zmiana od razu vs otwarcie ekranu wyboru języka) decyduje poziom" +
      " automatyzacji, nie Ty. Ustaw mechanism='direct' gdy użytkownik wprost prosi o zmianę.",
    input_schema: {
      type: "object",
      properties: {
        language: {
          type: "string",
          enum: [...SUPPORTED_LANGUAGE_CODES],
          description:
            "Docelowy kod języka interfejsu. Dozwolone wartości: " + LANGUAGE_DESCRIPTIONS + ".",
        },
        mechanism: {
          type: "string",
          enum: ["direct", "proposal"],
          description: "'direct' — wyraźna prośba o zmianę języka; 'proposal' — propozycja (karta)",
        },
      },
      required: ["language"],
    },
  },

  async execute(input, ctx) {
    const { language, mechanism } = input as { language?: string; mechanism?: string };
    if (!language || !(SUPPORTED_LANGUAGE_CODES as readonly string[]).includes(language)) {
      return {
        success: false,
        error: "unsupported_language",
        message: `Nieobsługiwany język: ${language ?? "(brak)"}.`,
        supportedLanguages: SUPPORTED_LANGUAGE_CODES,
      };
    }

    return dispatchAction(ctx, {
      actionId: "change_language",
      mechanism,
      payload: { language },
    });
  },
};

export default changeLanguageTool;
