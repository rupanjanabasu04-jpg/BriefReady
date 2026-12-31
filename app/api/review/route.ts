import { reviewRequest } from "./handler";
export function POST(request: Request) {
  return reviewRequest(request, {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  });
}
