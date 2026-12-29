import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin } from "vite";
import { handle } from "./app.js";

async function forward(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(name, value);
  const response = await handle(
    new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }),
  );
  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(await response.text());
}

const middleware: Connect.NextHandleFunction = (req, res, next) => {
  if (!req.url?.startsWith("/api/")) return next();
  forward(req, res).catch(next);
};

/** Serves the API from `npm run dev` and `npm run preview`, so there is no second process to start. */
export function apiPlugin(): Plugin {
  return {
    name: "plotline-api",
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}
