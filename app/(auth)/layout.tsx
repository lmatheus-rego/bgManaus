import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-marajoara-subtle relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Link href="/" className="transition-opacity hover:opacity-90">
          <BrandLogo size="lg" />
        </Link>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
