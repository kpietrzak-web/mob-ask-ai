/**
 * Generates `docs/chat-actions.md` from `chatActions.config.json` — a human-readable
 * table (rows = actions, columns = automation levels) plus a per-action rationale list.
 *
 * Run:  npm run generate:actions-doc   (or: npx tsx scripts/generateActionsDoc.ts)
 * The generated file is committed so reviewers can read the matrix without running code.
 */
import { writeFileSync } from "node:fs";
import { CHAT_ACTIONS_CONFIG, type ExecutionMode } from "../chatActions";
import { AUTOMATION_LEVELS } from "../automationLevels";

/** Task-wording aliases for the level ids used in code. Shown in the doc header. */
const LEVEL_ALIAS: Record<string, string> = {
  more_automation: "full_automation",
  balanced: "balanced",
  more_control: "full_control",
};

const MODE_LABEL: Record<ExecutionMode, string> = {
  self_execute: "self_execute",
  confirm: "confirm",
  in_app_redirect: "in_app_redirect",
};

const orderedLevels = [...AUTOMATION_LEVELS].sort((a, b) => a.order - b.order);

function header(): string[] {
  const cols = ["Akcja", "Kategoria", ...orderedLevels.map((l) => `${LEVEL_ALIAS[l.id] ?? l.id}`)];
  const sep = cols.map(() => "---");

  return [`| ${cols.join(" | ")} |`, `| ${sep.join(" | ")} |`];
}

function rows(): string[] {
  return Object.entries(CHAT_ACTIONS_CONFIG.actions).map(([id, cfg]) => {
    const cells = [
      `**${cfg.label}**<br>\`${id}\``,
      cfg.category,
      ...orderedLevels.map((l) => MODE_LABEL[cfg.modes[l.id]]),
    ];

    return `| ${cells.join(" | ")} |`;
  });
}

function rationales(): string[] {
  return Object.entries(CHAT_ACTIONS_CONFIG.actions).map(
    ([id, cfg]) => `- **${cfg.label}** (\`${id}\`): ${cfg.rationale}`,
  );
}

function build(): string {
  const levelLegend = orderedLevels
    .map((l) => {
      const alias = LEVEL_ALIAS[l.id];
      return alias && alias !== l.id ? `\`${l.id}\` (w zadaniu: \`${alias}\`)` : `\`${l.id}\``;
    })
    .join(", ");

  return [
    "<!-- GENERATED FILE — do not edit by hand.",
    "     Source: chatActions.config.json. Regenerate: npm run generate:actions-doc -->",
    "",
    "# Akcje czatu AI — tryby wykonania wg poziomu automatyzacji",
    "",
    `Wygenerowane z \`chatActions.config.json\` (wersja ${CHAT_ACTIONS_CONFIG.version}).`,
    "",
    "**Mechanizm wyzwolenia** (`direct` / `proposal`) jest niezależny od tabeli — decyduje o nim model" +
      " na podstawie wypowiedzi użytkownika. Tabela opisuje **tryb wykonania** wybierany z configu wg" +
      " aktywnego poziomu automatyzacji.",
    "",
    `Poziomy automatyzacji: ${levelLegend}.`,
    "",
    "Tryby wykonania:",
    "- `self_execute` — czat wykonuje akcję sam (serwer zapisuje lub aplikacja wykonuje intent); w czacie pojawia się tylko wynik.",
    "- `confirm` — aplikacja pokazuje bottom sheet z podsumowaniem; użytkownik klika „Potwierdź”, dopiero wtedy akcja się wykonuje.",
    "- `in_app_redirect` — aplikacja otwiera wypełniony formularz / właściwy ekran; użytkownik kończy sam.",
    "",
    ...header(),
    ...rows(),
    "",
    "## Uzasadnienie doboru trybów",
    "",
    ...rationales(),
    "",
  ].join("\n");
}

const outUrl = new URL("../docs/chat-actions.md", import.meta.url);
writeFileSync(outUrl, build(), "utf8");
console.log(`[chatActions] wrote ${outUrl.pathname}`);
