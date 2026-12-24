import { AccessCheckError, createMachineClient, MemberRequestError } from "@businessmode/sdk";
import type { Config } from "./config";
import type { Assignment } from "./session";

export class DemoError extends Error {
  constructor(public status: number, message: string, public requestId?: string | null) { super(message); }
}

export function businessmode(config: Config) {
  const client = createMachineClient({ baseUrl: config.apiUrl, apiKey: config.apiKey });
  return {
    async hasAccess(sessionId: string, { fresh = false } = {}) {
      try {
        return await client.hasAccess(externalUserId(sessionId), config.entitlement, {
          fresh,
          signal: AbortSignal.timeout(8000),
        });
      } catch (error) {
        if (error instanceof AccessCheckError) throw serviceError(error.requestId);
        throw new DemoError(503, "We could not check access. Please try again.");
      }
    },
    async redeem(sessionId: string, code: string): Promise<Assignment> {
      try {
        const { licenseId, assignmentId } = await client.redeemAccessCode(
          { code, externalUserId: externalUserId(sessionId) },
          { signal: AbortSignal.timeout(8000) },
        );
        return { session: sessionId, license: licenseId, assignment: assignmentId };
      } catch (error) {
        if (error instanceof MemberRequestError) {
          const { status, requestId } = error;
          if (status === 429) throw new DemoError(429, "Too many attempts. Please wait a minute.", requestId);
          if ([400, 404, 409].includes(status)) {
            throw new DemoError(status, "This code could not grant access. Check the code or try the demo code.", requestId);
          }
          throw serviceError(requestId);
        }
        // No automatic mutation retry. Retrying the same code and guest is domain-idempotent.
        throw new DemoError(503, "We could not confirm redemption. Retry the same code in this session.");
      }
    },
    async release(value: Assignment) {
      try {
        await client.releaseSeat(
          { licenseId: value.license, assignmentId: value.assignment },
          { signal: AbortSignal.timeout(3000) },
        );
      } catch (error) {
        if (!(error instanceof MemberRequestError)) throw error;
        if (error.status !== 404) throw serviceError(error.requestId);
      }
    },
  };
}

export type AccessService = ReturnType<typeof businessmode>;
export function externalUserId(sessionId: string) { return `todo_demo:${sessionId}`; }

function serviceError(requestId: string | null) {
  return new DemoError(503, "BusinessMode is temporarily unavailable. Please try again.", requestId);
}
