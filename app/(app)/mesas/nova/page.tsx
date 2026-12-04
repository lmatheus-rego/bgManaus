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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1.5">
        <Link
          href="/mesas"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-2 gap-1.5 text-muted-foreground",
          })}
        >
          <ArrowLeft className="size-4" />
          Mesas
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Nova Mesa
        </h1>
        <p className="text-sm text-muted-foreground">
          Monte sua mesa de Board Game ou RPG em Manaus.
        </p>
      </div>

      <CreateTableForm
        defaultNeighborhood={defaultNeighborhood}
        defaultAddress={defaultAddress}
      />
    </div>
  );
}
