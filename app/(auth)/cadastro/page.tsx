"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { signUpAction } from "@/actions/auth";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function CadastroPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [neighborhood, setNeighborhood] = useState<string>(
    MANAUS_NEIGHBORHOODS[0]
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await signUpAction({
        fullName,
        username,
        neighborhood,
        email,
        password,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      if (result.data.needsEmailConfirmation) {
        toast.success(
          "Conta criada! Verifique seu e-mail para confirmar o cadastro."
        );
        router.push("/login");
      } else {
        toast.success("Cadastro concluído! Bem-vindo(a) ao BG Manaus!");
        router.push("/");
        router.refresh();
      }
    });
  }

  return (
    <Card className="border-border shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">Criar conta em Manaus/AM</CardTitle>
        <CardDescription>
          Preencha seus dados para encontrar mesas próximas ao seu bairro e
          montar sua ludoteca.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Nome completo</Label>
            <Input
              id="fullName"
              type="text"
              required
              placeholder="Ex.: Mariana Souza"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="username">Nome de usuário</Label>
              <Input
                id="username"
                type="text"
                required
                placeholder="mariana_bg"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Bairro em Manaus</Label>
              <Select
                value={neighborhood}
                onValueChange={(value) => {
                  if (value) setNeighborhood(value);
                }}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione o bairro" />
                </SelectTrigger>
                <SelectContent>
                  {MANAUS_NEIGHBORHOODS.map((bairro) => (
                    <SelectItem key={bairro} value={bairro}>
                      {bairro}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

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
            <Label htmlFor="password">Senha (mínimo 6 caracteres)</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Crie uma senha segura"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
            />
          </div>
        </CardContent>
        <CardFooter className="mt-4 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <UserPlus className="size-4" />
            )}
            Criar Minha Conta
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Já tem uma conta?{" "}
            <Link
              href="/login"
              className="font-semibold text-primary hover:underline"
            >
              Entrar agora
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
