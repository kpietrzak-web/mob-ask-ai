import { apiUrl, type ToolDefinition } from "./types";

export type TaskStatus =
  | "new" | "completed" | "rejected" | "canceled" | "blocked" | "delayed";
export type TaskPriority =
  | "undefined" | "low" | "medium" | "high" | "critical" | "problem";
export type TaskCategory =
  | "close_month" | "pay_taxes" | "pay_invoices" | "contractor_arrears" | "accountants" | "other";

export interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  createdAt: string;
  dueDate: string;
  priority?: TaskPriority;
  category?: TaskCategory;
}

export interface TasksResponse {
  tasks: Task[];
  count: number;
  links: { current: string; next: string | null; prev: string | null; last: string };
}

export interface TasksParams {
  limit?: number;
  offset?: number;
  phrase?: string;
  status?: TaskStatus[];
  priority?: TaskPriority[];
  category?: TaskCategory[];
  dueDateFrom?: string;
  dueDateTo?: string;
}

const tasksTool: ToolDefinition = {
  schema: {
    name: "get_tasks",
    description:
      "Pobierz listę zadań użytkownika (to-do w aplikacji księgowej, np. zamknięcie miesiąca, opłacenie podatków/faktur)." +
      " Użyj gdy użytkownik pyta 'jakie mam zadania?', o konkretne zadania, zaległości lub co ma do zrobienia." +
      " Domyślnie pokazuj zadania ze statusem 'new' (do zrobienia); filtruj po statusie/priorytecie/kategorii/dacie gdy użytkownik o to prosi.",
    input_schema: {
      type: "object",
      properties: {
        limit:       { type: "number", description: "Liczba wyników na stronę" },
        offset:      { type: "number", description: "Pominięcie pierwszych N wyników (zacznij od 0)" },
        phrase:      { type: "string", description: "Wyszukiwanie po tytule zadania" },
        status:      { type: "array", items: { type: "string", enum: ["new", "completed", "rejected", "canceled", "blocked", "delayed"] }, description: "Filtruj po statusie zadania (domyślnie 'new' = do zrobienia)" },
        priority:    { type: "array", items: { type: "string", enum: ["undefined", "low", "medium", "high", "critical", "problem"] }, description: "Filtruj po priorytecie" },
        category:    { type: "array", items: { type: "string", enum: ["close_month", "pay_taxes", "pay_invoices", "contractor_arrears", "accountants", "other"] }, description: "Filtruj po kategorii" },
        dueDateFrom: { type: "string", description: "Termin wykonania od (YYYY-MM-DD)" },
        dueDateTo:   { type: "string", description: "Termin wykonania do (YYYY-MM-DD)" },
      },
      required: [],
    },
  },
  async execute(input, ctx) {
    const params = input as TasksParams;
    const qs = new URLSearchParams();

    qs.set("sort[dueDate]", "ASC");

    if (params.limit !== undefined)  qs.set("limit", String(params.limit));
    if (params.offset !== undefined) qs.set("offset", String(params.offset));
    if (params.phrase)               qs.set("phrase", params.phrase);
    if (params.dueDateFrom)          qs.set("dueDateFrom", params.dueDateFrom);
    if (params.dueDateTo)            qs.set("dueDateTo", params.dueDateTo);

    params.status?.forEach((s) => qs.append("status[]", s));
    params.priority?.forEach((p) => qs.append("priority[]", p));
    params.category?.forEach((c) => qs.append("category[]", c));

    const url = `${apiUrl(ctx, "/tasks")}?${qs.toString()}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${ctx.token}` },
    });
    return res.json() as Promise<TasksResponse>;
  },
};

export default tasksTool;
