import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // If env vars aren't configured (e.g. local dev without Supabase), pass through.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect portal + admin routes. Admin-specific authorization happens
  // inside the admin layout (email whitelist).
  const protectedPrefixes = ["/portal", "/admin", "/employee"];
  if (!user && protectedPrefixes.some((p) => request.nextUrl.pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Remember a *safe* destination — auth-page guesses like /admin/login
    // resolve to the area home so we never bounce back to a 404.
    url.search = "";
    url.searchParams.set("next", safeNext(request.nextUrl.pathname));
    return NextResponse.redirect(url);
  }

  // Bounce already-authenticated users away from auth pages.
  const authPages = ["/login", "/signup", "/forgot-password"];
  if (user && authPages.includes(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/portal/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
