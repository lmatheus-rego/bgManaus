import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";
import { CreateTableForm } from "@/components/mesas/create-table-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nova Mesa — Mesa Aberta Manaus",
  description: "Crie uma mesa presencial de Board Game ou RPG em Manaus.",
};

export default async function NovaMesaPage() {
  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login?redirect=/mesas/nova");
  }

  const defaultAddress = await getMyPrivateAddress(user.id);
  const defaultNeighborhood = profile?.neighborhood ?? undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/30 p-5 text-white shadow-md">
        <div
          aria-hidden="true"
          className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-85"
        />
        <div className="relative z-10 space-y-2">
          <Link
            href="/mesas"
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className:
                "-ml-2 gap-1.5 text-emerald-100 hover:bg-white/10 hover:text-white",
            })}
          >
            <ArrowLeft className="size-4" />
            Voltar para Mesas
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Criar Mesa Aberta
          </h1>
          <p className="text-xs text-emerald-100/90 sm:text-sm">
            Escolha o jogo (ou deixe em aberto), defina data ou combine no chat
            e chame jogadores em Manaus.
          </p>
        </div>
      </div>

      <CreateTableForm
        defaultNeighborhood={defaultNeighborhood}
        defaultAddress={defaultAddress}
      />
    </div>
  );
}
