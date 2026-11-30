import { type ToolDefinition } from "./types";
import { dispatchAction } from "./actionDispatch";

/**
 * Gathers the data for a new bank account and hands it to the app to add.
 *
 * This is an APP-executed action: the chat server does NOT call `POST /bank-accounts`
 * itself. The IBAN needs app-side normalization (the app prepends the portal country prefix
 * when missing and formats it) and a uniqueness check against the user's existing accounts,
 * both of which live in the mobile form (`AddBankAccountScreen`). So the action always opens
 * the app's add-bank-account form pre-filled (`in_app_redirect` at every automation level);
 * the user reviews and submits. The model only collects name / iban / currency.
 *
 * Availability is gated per organization: the tool is only offered to the model when the
 * user's org has the `enableAddingBankAccounts` feature (see `featureConfig.ts`). Mirrors the
 * app flag `config/providers/<brand>.json → enableAddingBankAccounts`.
 */
const addBankAccountTool: ToolDefinition = {
  schema: {
    name: "add_bank_account",
    description:
      "Dodaj (zapisz) nowe konto bankowe użytkownika. Zbierasz dane konta i wywołujesz to narzędzie RAZ;" +
      " aplikacja otwiera wypełniony formularz dodawania konta, gdzie użytkownik sprawdza i zatwierdza" +
      " (aplikacja sama poprawnie formatuje i uzupełnia IBAN o prefiks kraju oraz sprawdza duplikaty)." +
      " Pola: name (nazwa/etykieta konta, wymagane), iban (numer konta / IBAN, wymagane)," +
      " currency (kod waluty, np. PLN/EUR — jeśli użytkownik nie poda, pomiń, formularz użyje waluty firmy)." +
      " Ustaw mechanism='direct' gdy użytkownik wprost prosi o dodanie konta, albo 'proposal' gdy tylko proponujesz.",
    input_schema: {
      type: "object",
      properties: {
        mechanism: { type: "string", enum: ["direct", "proposal"], description: "'direct' — użytkownik wprost prosi o dodanie konta; 'proposal' — proponujesz dodanie (karta do kliknięcia)" },
        name:      { type: "string", description: "Nazwa / etykieta konta bankowego (wymagane)" },
        iban:      { type: "string", description: "Numer konta bankowego / IBAN (wymagane). Możesz podać bez prefiksu kraju — aplikacja go uzupełni." },
        currency:  { type: "string", description: "Kod waluty konta, np. PLN, EUR (opcjonalne — domyślnie waluta firmy)" },
      },
      required: ["name", "iban"],
    },
  },
  async execute(input, ctx) {
    const { mechanism, name, iban, currency } = input as {
      mechanism?: string;
      name?: unknown;
      iban?: unknown;
      currency?: unknown;
    };

    const prefill: Record<string, unknown> = {
      name: typeof name === "string" ? name : undefined,
      iban: typeof iban === "string" ? iban : undefined,
      currency: typeof currency === "string" && currency ? currency : undefined,
    };

    ctx.track?.("add_bank_account", { mechanism: mechanism === "proposal" ? "proposal" : "direct" });

    return dispatchAction(ctx, {
      actionId: "add_bank_account",
      mechanism,
      // App-executed: this is the form pre-fill carried by the intent.
      payload: prefill,
      redirectPayload: prefill,
      label: typeof name === "string" && name ? name : undefined,
    });
  },
};

export default addBankAccountTool;
