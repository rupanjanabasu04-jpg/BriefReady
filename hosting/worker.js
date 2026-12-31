import { reviewRequest } from "../app/api/review/handler";
import { replyRequest } from "../app/api/reply/handler";
import { sharedLimit } from "./quota.mjs";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/capabilities")
      return Response.json(
        { gemini: !!env.GEMINI_API_KEY },
        { headers: { ...security, "Cache-Control": "no-store" } },
      );
    if (path === "/api/review" || path === "/api/reply") {
      const limit = (_req, scope, max = 30) =>
        sharedLimit(
          env.DB,
          request.headers.get("cf-connecting-ip"),
          scope,
          max,
        );
      let response;
      try {
        response =
          request.method !== "POST"
            ? new Response(null, { status: 405, headers: { Allow: "POST" } })
            : path === "/api/review"
              ? await reviewRequest(request, env, limit)
              : await replyRequest(request, limit);
      } catch {
        response = Response.json(
          { error: "Service unavailable", requestId: crypto.randomUUID() },
          { status: 503 },
        );
      }
      if (response.status === 429)
        response.headers.set(
          "Retry-After",
          String(60 - (Math.floor(Date.now() / 1000) % 60)),
        );
      for (const [name, value] of Object.entries(security))
        response.headers.set(name, value);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    if (!Object.hasOwn(files, path))
      return new Response("Page not found", { status: 404 });
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    const [type, data] = files[path];
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      {
        headers: {
          ...security,
          "Content-Type": type,
          "Cache-Control":
            path === "/" ? "no-cache" : "public,max-age=31536000,immutable",
        },
      },
    );
  },
};
