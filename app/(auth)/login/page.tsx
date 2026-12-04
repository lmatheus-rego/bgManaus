"use client";

import { Suspense, useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { signInAction } from "@/actions/auth";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginFormContent() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await signInAction({ email, password, redirectTo });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Bem-vindo(a) ao Mesa Aberta Manaus!");
      window.location.assign(result.data.redirectTo);
    });
  }

  return (
    <Card className="border-border shadow-md">
      <CardHeader>
        <CardTitle className="text-xl">Entrar na comunidade</CardTitle>
        <CardDescription>
          Acesse sua conta para participar de mesas de board games e RPG em
          Manaus.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <GoogleAuthButton
          mode="login"
          redirectTo={redirectTo}
          disabled={isPending}
        />

        <div className="relative flex items-center py-1">
          <span className="flex-1 border-t border-border" />
          <span className="px-3 text-xs text-muted-foreground">
            ou entre com e-mail
          </span>
          <span className="flex-1 border-t border-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LogIn className="size-4" />
            )}
            Entrar
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-border/70 pt-4">
        <p className="text-center text-sm text-muted-foreground">
          Ainda não tem conta?{" "}
          <Link
            href="/cadastro"
            className="font-semibold text-primary hover:underline"
          >
            Cadastre-se gratuitamente
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-6 text-center text-sm text-muted-foreground">
          Carregando formulário de login...
        </Card>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
