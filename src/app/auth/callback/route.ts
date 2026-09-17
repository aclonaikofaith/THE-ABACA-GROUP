import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/actions";

/**
 * Magic-link landing. Supabase redirects here with a PKCE `code`, which we
 * trade for a session cookie. A non-allowlisted email is signed straight back
 * out so it never reaches the app shell.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=link_invalid`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=link_invalid`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.toLowerCase();

  if (email) {
    const { data: allowed } = await supabase
      .from("app_users")
      .select("email, active")
      .eq("email", email)
      .maybeSingle();

    if (!allowed || !allowed.active) {
      await supabase.auth.signOut();
      return NextResponse.redirect(
        `${origin}/login?error=not_allowed&email=${encodeURIComponent(email)}`,
      );
    }
  }

  return NextResponse.redirect(`${origin}${safeNextPath(next)}`);
}
