import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CreateTableForm } from "@/components/mesas/create-table-form";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function NovaMesaPage() {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  let defaultNeighborhood: string | undefined;

  if (hasSupabaseEnv) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login?redirect=/mesas/nova");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("neighborhood")
      .eq("id", user.id)
      .maybeSingle();

    defaultNeighborhood = profile?.neighborhood ?? undefined;
  } else {
    redirect("/login?redirect=/mesas/nova");
  }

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
          quem participa e só os aprovados veem o endereço exato.
        </p>
      </div>

      <CreateTableForm defaultNeighborhood={defaultNeighborhood} />
    </div>
  );
}
