// Structurally valid for the SDK, accepted only by the local test API.
export const testApiKey = "bm_sk_" + "x".repeat(43);

export const testLicenseId = "9e621f25-73f1-46fa-a497-25b271db68fa";
export const testOrganizationId = "85588f3f-d89d-43e2-abe1-4bdb52258a23";

export function redemptionFixture() {
  const seats = new Map<string, {
    assignmentId: string; redemptionId: string; redeemedAt: string;
  }>();
  return {
    redeem(externalUserId: string) {
      const row = seats.get(externalUserId) ?? {
        assignmentId: crypto.randomUUID(),
        redemptionId: crypto.randomUUID(),
        redeemedAt: new Date().toISOString(),
      };
      seats.set(externalUserId, row);
      return {
        ...row, externalUserId, licenseId: testLicenseId, organizationId: testOrganizationId,
        accessCodeId: "7b06cb14-73ff-4bc3-8484-f103db04b518",
      };
    },
    userForRelease(path: string) {
      for (const [user, seat] of seats) {
        if (path === `/v1/licenses/${testLicenseId}/assignments/${seat.assignmentId}`) return user;
      }
      throw new Error("Release must use the license and assignment returned by redemption");
    },
  };
}
