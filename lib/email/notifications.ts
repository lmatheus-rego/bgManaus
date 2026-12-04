import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { NotificationType } from "@/types/database";

interface SendEmailParams {
  recipientUserId: string;
  subject: string;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaPath: string;
}

interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  sendEmail?: boolean;
  emailSubject?: string;
  emailCtaLabel?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveSiteUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  return (configured || "https://bg-manaus.vercel.app").replace(/\/+$/, "");
}

export async function getUserEmailById(userId: string): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (
    !supabaseUrl ||
    !serviceKey ||
    serviceKey.includes("sua-service-role") ||
    serviceKey.includes("placeholder")
  ) {
    return null;
  }

  try {
    const res = await fetch(
      `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/admin/users/${encodeURIComponent(
        userId
      )}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as { email?: string | null };
    return typeof data.email === "string" && data.email.includes("@")
      ? data.email
      : null;
  } catch {
    return null;
  }
}

export async function sendNotificationEmail({
  recipientUserId,
  subject,
  heading,
  body,
  ctaLabel,
  ctaPath,
}: SendEmailParams): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) return;

  const recipientEmail = await getUserEmailById(recipientUserId);
  if (!recipientEmail) return;

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    "Mesa Aberta Manaus <onboarding@resend.dev>";
  const fullUrl = `${resolveSiteUrl()}${
    ctaPath.startsWith("/") ? ctaPath : `/${ctaPath}`
  }`;

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#faf7f0;padding:24px;color:#1e241c;">
      <div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e4d9c5;border-radius:14px;overflow:hidden;">
        <div style="background:linear-gradient(125deg,#143b24,#1d5533,#523514);padding:20px 24px;color:#ffffff;">
          <p style="margin:0;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;color:#fde68a;font-weight:700;">
            Mesa Aberta Manaus • Board Games &amp; RPG
          </p>
          <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;color:#ffffff;">
            ${escapeHtml(heading)}
          </h1>
        </div>
        <div style="padding:24px;">
          <p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#2b2418;">
            ${escapeHtml(body)}
          </p>
          <a href="${escapeHtml(fullUrl)}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:#1f6e3d;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">
            ${escapeHtml(ctaLabel)}
          </a>
        </div>
        <div style="padding:14px 24px;background:#f3ede2;border-top:1px solid #e4d9c5;font-size:12px;color:#5c5749;">
          Você recebeu este aviso porque usa o portal Mesa Aberta Manaus.
        </div>
      </div>
    </div>
  `;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [recipientEmail],
        subject,
        html,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // E-mail não deve bloquear a ação principal do usuário
  }
}

export async function createUserNotification({
  userId,
  type,
  title,
  body,
  link,
  sendEmail = true,
  emailSubject,
  emailCtaLabel = "Abrir no Mesa Aberta Manaus",
}: CreateNotificationParams): Promise<void> {
  try {
    const admin = createAdminClient();
    const client = admin ?? (await createClient());

    await client.from("notifications").insert({
      user_id: userId,
      type,
      title,
      body,
      link,
    });
  } catch {
    // Falha silenciosa caso a migration 0005 ainda não tenha sido aplicada
  }

  if (sendEmail) {
    await sendNotificationEmail({
      recipientUserId: userId,
      subject: emailSubject || title,
      heading: title,
      body,
      ctaLabel: emailCtaLabel,
      ctaPath: link,
    });
  }
}

interface BroadcastSiteNotificationParams {
  excludeUserId?: string | null;
  type: Extract<NotificationType, "new_table" | "new_bazar_item" | "system">;
  title: string;
  body: string;
  link: string;
}

/**
 * Envia notificação EXCLUSIVAMENTE no site (sininho) para todos os jogadores
 * cadastrados, sem disparar e-mails.
 */
export async function broadcastSiteNotification({
  excludeUserId,
  type,
  title,
  body,
  link,
}: BroadcastSiteNotificationParams): Promise<void> {
  try {
    const admin = createAdminClient();
    const client = admin ?? (await createClient());

    let query = client.from("profiles").select("id");
    if (excludeUserId) {
      query = query.neq("id", excludeUserId);
    }

    const { data: recipients, error: profilesError } = await query;
    if (profilesError || !recipients || recipients.length === 0) {
      return;
    }

    const buildRows = (notificationType: NotificationType) =>
      recipients.map((recipient) => ({
        user_id: recipient.id,
        type: notificationType,
        title,
        body,
        link,
      }));

    const chunkSize = 200;
    const rows = buildRows(type);

    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await client.from("notifications").insert(chunk);

      // Fallback caso o banco ainda esteja na constraint antiga (antes da migration 0006)
      if (error?.code === "23514" && type !== "system") {
        const fallbackChunk = buildRows("system").slice(i, i + chunkSize);
        await client.from("notifications").insert(fallbackChunk);
      }
    }
  } catch {
    // Falha silenciosa caso a tabela notifications ainda não exista no Supabase
  }
}
