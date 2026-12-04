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

export default async function NovaMesaPage() {
  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login?redirect=/mesas/nova");
  }

  const defaultAddress = await getMyPrivateAddress(user.id);
  const defaultNeighborhood = profile?.neighborhood ?? undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/mesas"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-2 gap-1.5 text-muted-foreground",
          })}
        >
          <ArrowLeft className="size-4" />
          Voltar para Mesas
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Criar Nova Mesa Presencial
        </h1>
        <p className="text-sm text-muted-foreground">
          Convide outros jogadores de Manaus para uma partida. Você controla
          quem participa e escolhe o nível de privacidade do local.
        </p>
      </div>

      <CreateTableForm
        defaultNeighborhood={defaultNeighborhood}
        defaultAddress={defaultAddress}
      />
    </div>
  );
}
