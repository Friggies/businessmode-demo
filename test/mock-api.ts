// Test process only. Production routes always use the configured BusinessMode API.
import { createServer } from "node:http";
import { redemptionFixture, testApiKey } from "./fixtures";

const assignments = new Set<string>();
const seats = redemptionFixture();
createServer(async (request, response) => {
  response.setHeader("Content-Type", "application/json");
  const url = new URL(request.url!, "http://127.0.0.1:4010");
  if (url.pathname === "/health") { response.end("{}"); return; }
  if (request.headers.authorization !== `Bearer ${testApiKey}`) { response.writeHead(401); response.end("{}"); return; }
  if (url.pathname === "/v1/access") {
    const hasAccess = assignments.has(url.searchParams.get("externalUserId")!);
    const checkedAt = new Date();
    response.end(JSON.stringify({ hasAccess, checkedAt: checkedAt.toISOString(),
      cacheUntil: new Date(checkedAt.getTime() + (hasAccess ? 60_000 : 5_000)).toISOString() })); return;
  }
  if (url.pathname === "/v1/access-codes/redeem" && request.method === "POST") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body.code !== "TRY_BUSINESSMODE") {
      response.writeHead(404); response.end(JSON.stringify({ error: { code: "access_code_not_found", message: "Code not found" } })); return;
    }
    assignments.add(body.externalUserId);
    response.end(JSON.stringify(seats.redeem(body.externalUserId))); return;
  }
  if (request.method === "DELETE" && url.pathname.startsWith("/v1/licenses/")) {
    assignments.delete(seats.userForRelease(url.pathname));
    response.writeHead(204).end(); return;
  }
  response.writeHead(404); response.end("{}");
}).listen(4010, "127.0.0.1", () => console.log("Local test API listening on 4010"));
