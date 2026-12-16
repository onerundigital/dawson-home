import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password = String(body.password || "");
    const expectedPassword = process.env.DASHBOARD_PASSWORD || "";

    if (!expectedPassword) {
      return NextResponse.json(
        { error: "DASHBOARD_PASSWORD is not set in Vercel" },
        { status: 500 }
      );
    }

    if (!password || password !== expectedPassword) {
      return NextResponse.json(
        { error: "Incorrect password" },
        { status: 401 }
      );
    }

    const token = await createSessionToken("home@local");
    const response = NextResponse.json({ ok: true, email: "home@local" });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to sign in" },
      { status: 500 }
    );
  }
}
