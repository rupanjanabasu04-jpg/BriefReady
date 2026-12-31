import { reviewRequest } from "../app/api/review/handler";
import { POST as reply } from "../app/api/reply/route";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/review" || path === "/api/reply") {
      const headers = new Headers(request.headers);
      headers.set(
        "x-vercel-forwarded-for",
        request.headers.get("cf-connecting-ip") || "shared",
      );
      const input = new Request(request, { headers });
      const response =
        request.method === "POST"
          ? await (path === "/api/review"
              ? reviewRequest(input, env)
              : reply(input))
          : new Response(null, { status: 405, headers: { Allow: "POST" } });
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
