import { NextResponse, type NextRequest } from "next/server";
import { NOT_FOUND_PATH, routeDecision } from "@/lib/routing";

/**
 * Old filter URLs move to their own pages; the home page with a city and city pages after the
 * first render internal routes; unknown countries and cities get a real 404. See src/lib/routing.ts.
 */
export function proxy(request: NextRequest) {
  const decision = routeDecision(request.nextUrl.pathname, request.nextUrl.searchParams);
  if (!decision) return NextResponse.next();
  if ("redirect" in decision) return NextResponse.redirect(new URL(decision.redirect, request.url), 308);
  if ("rewrite" in decision) return NextResponse.rewrite(new URL(decision.rewrite, request.url));
  // No route matches this path, so Next renders src/app/not-found.tsx with status 404.
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
