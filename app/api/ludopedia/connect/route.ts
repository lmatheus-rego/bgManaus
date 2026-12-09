import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function resolveBaseUrl(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  const baseUrl = resolveBaseUrl(request);
  const appId = process.env.LUDOPEDIA_APP_ID?.trim();
  const appKey = process.env.LUDOPEDIA_APP_KEY?.trim();

  if (!appId || !appKey) {
    return NextResponse.redirect(
      `${baseUrl}/meu-perfil?ludopedia=not_configured`
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${baseUrl}/login?redirect=/meu-perfil`);
  }

  const state = randomUUID();
  const redirectUri = `${baseUrl}/api/ludopedia/callback`;

  const authUrl = new URL("https://ludopedia.com.br/oauth");
  authUrl.searchParams.set("app_id", appId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set("ludopedia_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });

  return response;
}
