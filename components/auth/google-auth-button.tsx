"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface GoogleAuthButtonProps {
  mode: "login" | "signup";
  redirectTo?: string;
  disabled?: boolean;
}

export function GoogleAuthButton({
  mode,
  redirectTo = "/",
  disabled = false,
}: GoogleAuthButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleGoogleAuth() {
    if (!isSupabaseConfigured()) {
      toast.error("Autenticação não configurada neste ambiente.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const safeNext = redirectTo.startsWith("/") ? redirectTo : "/";
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        safeNext
      )}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
        },
      });

      if (error) {
        toast.error(
          error.message || "Não foi possível iniciar o acesso com o Google."
        );
        setIsLoading(false);
      }
    } catch {
      toast.error("Falha ao conectar com o Google.");
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full gap-2.5 border-border bg-background/70 font-semibold hover:bg-muted"
      onClick={() => void handleGoogleAuth()}
      disabled={disabled || isLoading}
    >
      {isLoading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
          />
          <path
            fill="#34A853"
            d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 8.2 2.5 5 4.7 3.6 7.4z"
          />
          <path
            fill="#FBBC05"
            d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-3.9 0-5.2-2.6-5.4-3.9l-3.2 2.5C4.8 19.3 8.1 21.5 12 21.5z"
          />
          <path
            fill="#4285F4"
            d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.4-1.1 2.4-2 3.1l2.9 2.4c1.7-1.6 2.8-4 2.8-7.8z"
          />
        </svg>
      )}
      {mode === "login" ? "Entrar com Google" : "Cadastrar com Google"}
    </Button>
  );
}
