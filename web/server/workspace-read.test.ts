import { afterEach, expect, it, vi } from "vitest";
import { workspaceRead } from "@/lib/workspace-read";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("recovers once from a transient gateway failure", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, {status:503}))
    .mockResolvedValueOnce(Response.json({id:"saved"}));
  vi.stubGlobal("fetch", fetch);
  const read = workspaceRead("/projects");
  await vi.advanceTimersByTimeAsync(500);
  await expect(read).resolves.toEqual({id:"saved"});
  expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([401, 403, 429])("does not retry HTTP %i", async status => {
  const fetch = vi.fn().mockResolvedValue(Response.json({}, {status}));
  vi.stubGlobal("fetch", fetch);
  await expect(workspaceRead("/me")).rejects.toMatchObject({status});
  expect(fetch).toHaveBeenCalledTimes(1);
});
