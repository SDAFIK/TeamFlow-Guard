import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/auth/demo-availability/route";

beforeEach(() => {
  vi.stubEnv("TEAMFLOW_BACKEND", "supabase");
  vi.stubEnv("TEAMFLOW_PUBLIC_DEMO_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://preview.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([
  [true, false, true],
  [false, false, false],
  [true, true, false],
])("checks provider anonymous=%s and signup disabled=%s", async (anonymous, disabled, available) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({
    external: { anonymous_users: anonymous }, disable_signup: disabled,
  })).mockResolvedValueOnce(Response.json(true)));
  expect(await (await GET()).json()).toEqual({ available });
});

it("keeps guest entry unavailable on a provider outage", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("provider unavailable")));
  expect(await (await GET()).json()).toEqual({ available: false });
});

it("skips the provider when the deployment disables guest access", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("TEAMFLOW_PUBLIC_DEMO_ENABLED", "false");
  expect(await (await GET()).json()).toEqual({ available: false });
  expect(fetch).not.toHaveBeenCalled();
});

it("keeps guest entry unavailable when Auth is healthy but the database is down", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ external: { anonymous_users: true }, disable_signup: false })).mockResolvedValueOnce(new Response(null, { status: 503 })));
  expect(await (await GET()).json()).toEqual({ available: false });
});

it.each([
  [404, "PGRST202", true, true],
  [404, "PGRST202", false, false],
  [404, "PGRST205", true, false],
  [403, "42501", true, false],
] as const)("handles database %s %s and anonymous=%s", async (status, code, anonymous, available) => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ external: { anonymous_users: anonymous }, disable_signup: false }))
    .mockResolvedValueOnce(Response.json({ code }, { status })));
  const result = await (await GET()).json();
  expect(result.available).toBe(available);
  if (available) expect(result.check).toBe("auth-only");
});
