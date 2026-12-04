import Link from "next/link";
import { Dice5 } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-950/5 via-background to-amber-500/5 px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
        >
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Dice5 className="size-6" />
          </div>
          <div className="text-left">
            <span className="block text-lg font-bold tracking-tight">
              BG Manaus
            </span>
            <span className="block text-xs text-muted-foreground">
              Comunidade de Board Games • Manaus/AM
            </span>
          </div>
        </Link>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
