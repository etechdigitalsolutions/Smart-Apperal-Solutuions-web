import { afterEach, describe, expect, it, vi } from "vitest";
import { authService } from "./authService";

describe("account deletion request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts deletion credentials to the storefront same-origin endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        success: true,
        message: "Account deleted.",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await authService.deleteAccount({
      currentPassword: "test-password",
      reason: "test reason",
    });

    expect(response.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account/delete",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({
          currentPassword: "test-password",
          reason: "test reason",
        }),
      }),
    );
  });
});
