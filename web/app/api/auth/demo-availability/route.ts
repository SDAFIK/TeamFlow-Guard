// Public deployment capability. No session or workspace data is read here.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let available = false;
  if (process.env.TEAMFLOW_BACKEND === "supabase" &&
      process.env.TEAMFLOW_PUBLIC_DEMO_ENABLED === "true" && url && key) {
    try {
      const response = await fetch(new URL("/auth/v1/settings", url), {
        headers: { apikey: key },
        redirect: "error",
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok) {
        const settings = await response.json();
        available = settings?.external?.anonymous_users === true && settings.disable_signup === false;
      }
    } catch {
      // Account sign-in stays accessible during provider outages.
    }
  }
  return Response.json({ available }, { headers: { "Cache-Control": "no-store" } });
}
