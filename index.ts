import express from "express";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import { chatHandler } from "./chat";
import { actionExecuteHandler } from "./actionExecute";
import { greetingHandler } from "./greeting";
import { attachRealtime } from "./realtime";
import { authMiddleware } from "./middleware/auth";
import { initUsageLogger, shutdownUsageLogger } from "./usage";
import { validateActionRegistry } from "./chatActions";
import { allToolNames } from "./tools";

// Fail fast on boot if the chat-actions config and the tool registry are out of sync.
validateActionRegistry(allToolNames);

void initUsageLogger();

const app = express();

// nginx runs on the same host; without this every user has the IP 127.0.0.1 and shares one rate limit.
app.set("trust proxy", "loopback");

app.use(express.json({ limit: "1mb" }));

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.post("/chat", authMiddleware, chatHandler);

app.delete("/chat", (_req, res) => res.sendStatus(204));

// Executes a server-side write after the user confirmed an action in the app.
app.post("/action/execute", authMiddleware, actionExecuteHandler);

// Proactive personalised greeting prepared in the background before the user opens the chat.
app.post("/greeting", authMiddleware, greetingHandler);

const server = app.listen(config.port);
attachRealtime(server);

// Flush buffered usage events before exiting.
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => {
    void shutdownUsageLogger().finally(() => {
      server.close();
      process.exit(0);
    });
  });
}
