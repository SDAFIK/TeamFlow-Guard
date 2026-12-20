export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let available = false;
  let authOnly = false;
  if (process.env.TEAMFLOW_BACKEND === "supabase" &&
      process.env.TEAMFLOW_PUBLIC_DEMO_ENABLED === "true" && url && key) {
    const options: RequestInit = {
      headers: { apikey: key }, redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(3000),
    };
    try {
      const [auth, database] = await Promise.all([
        fetch(new URL("/auth/v1/settings", url), options),
        fetch(new URL("/rest/v1/rpc/tf_guest_readiness", url), options),
      ]);
      // Older projects lack this optional RPC. Fall back to the existing Auth
      // check only for PostgREST's missing-function response.
      authOnly = database.status === 404 && (await database.json())?.code === "PGRST202";
      if (auth.ok && (database.ok || authOnly)) {
        const settings = await auth.json();
        available = settings?.external?.anonymous_users === true &&
          settings.disable_signup === false && (authOnly || await database.json() === true);
      }
    } catch {
      // Timeout, an invalid response or a paused project leaves the sample accessible.
    }
  }
  return Response.json({ available, ...(authOnly ? { check: "auth-only" } : {}) }, { headers: { "Cache-Control": "no-store" } });
}
