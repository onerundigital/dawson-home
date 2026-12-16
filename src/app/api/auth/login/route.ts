import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: user, error } = await supabase
      .from("hub_users")
      .select("email, password_hash")
      .eq("email", email)
      .maybeSingle();

    if (error || !user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Invalid login credentials" },
        { status: 401 }
      );
    }

    const token = createSessionToken(user.email);
    const response = NextResponse.json({ ok: true, email: user.email });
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
