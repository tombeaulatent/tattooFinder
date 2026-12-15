import "dotenv/config";
import cors from "cors";
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PORT } from "./config.js";
import { logError, logInfo } from "./logger.js";
import { searchRouter } from "./routes/search.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", searchRouter);

// En prod uniquement car en dev, le front Vite (5173) évite de resservir un vieux dist (ex. tuiles Carto)
const serveClient = process.env.SERVE_CLIENT === "1" || process.env.NODE_ENV === "production";
const clientDist = path.resolve(__dirname, "../../client/dist");
if (serveClient && existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

process.on("uncaughtException", (err) => {
  logError("process", "uncaughtException", err);
});
process.on("unhandledRejection", (reason) => {
  logError("process", "unhandledRejection", reason);
});

const server = app.listen(PORT, () => {
  logInfo("server", `API tattoo shops sur http://localhost:${PORT}`);
  if (!serveClient) {
    logInfo(
      "server",
      `UI de dev : http://localhost:5173 (ne pas ouvrir le :${PORT} pour la carte)`
    );
  }
});

server.on("error", (err) => {
  logError("server", `Échec écoute port ${PORT}`, err);
});

// Antibes 25 km + scrape peut dépasser 2 min
server.setTimeout(300_000);
server.headersTimeout = 310_000;
server.requestTimeout = 300_000;
