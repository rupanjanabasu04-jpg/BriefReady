import { replyRequest } from "./handler";
export function POST(request: Request) {
  return replyRequest(request);
}
