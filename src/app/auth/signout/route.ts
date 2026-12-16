import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url), {
    status: 302,
  });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
