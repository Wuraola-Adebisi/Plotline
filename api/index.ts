import { handle } from "../server/app.js";

export const config = { maxDuration: 60 };

// vercel.json sends /api/<path> here and passes <path> along as a query value.
const serve = (request: Request) => handle(request, new URL(request.url).searchParams.get("path") ?? undefined);

export { serve as GET, serve as POST, serve as DELETE };
