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

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookieState = request.cookies.get("ludopedia_oauth_state")?.value;

  if (!code || !state || !cookieState || state !== cookieState) {
    return NextResponse.redirect(`${baseUrl}/meu-perfil?ludopedia=invalid_state`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${baseUrl}/login?redirect=/meu-perfil`);
  }

  try {
    const basicToken = Buffer.from(`${appId}:${appKey}`).toString("base64");
    const tokenRes = await fetch("https://ludopedia.com.br/tokenrequest", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        `${baseUrl}/meu-perfil?ludopedia=token_error`
      );
    }

    const tokenPayload = (await tokenRes.json()) as {
      access_token?: string;
    };
    const accessToken = tokenPayload.access_token;

    if (!accessToken) {
      return NextResponse.redirect(
        `${baseUrl}/meu-perfil?ludopedia=token_error`
      );
    }

    let ludopediaUserId: string | null = null;
    let ludopediaUsername: string | null = null;

    try {
      const userRes = await fetch("https://ludopedia.com.br/api/v1/usuario", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (userRes.ok) {
        const userJson = (await userRes.json()) as {
          id_usuario?: number | string;
          nm_usuario?: string;
          usuario?: string;
        };
        if (userJson.id_usuario) {
          ludopediaUserId = String(userJson.id_usuario);
        }
        ludopediaUsername =
          userJson.nm_usuario ?? userJson.usuario ?? null;
      }
    } catch {
      // Metadados opcionais do usuário
    }

    const { error: upsertError } = await supabase
      .from("user_ludopedia_connections")
      .upsert(
        {
          user_id: user.id,
          ludopedia_user_id: ludopediaUserId,
          ludopedia_username: ludopediaUsername,
          access_token: accessToken,
          connected_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return NextResponse.redirect(`${baseUrl}/meu-perfil?ludopedia=db_error`);
    }

    const response = NextResponse.redirect(
      `${baseUrl}/meu-perfil?ludopedia=connected`
    );
    response.cookies.delete("ludopedia_oauth_state");
    return response;
  } catch {
    return NextResponse.redirect(`${baseUrl}/meu-perfil?ludopedia=token_error`);
  }
}
