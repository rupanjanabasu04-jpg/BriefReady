export const dynamic = "force-dynamic";
export function GET() {
  return Response.json(
    { gemini: !!process.env.GEMINI_API_KEY?.trim() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
