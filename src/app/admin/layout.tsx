import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { defaultBrand } from "@/config/brand";
import { requirePlatform } from "@/server/auth/platform";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requirePlatform();
  const links = [["/admin", "Overview"], ["/admin/businesses", "Warehouses & presses"], ["/admin/support", "Customer service"], ...(me.platformRole === "ADMIN" ? [["/admin/payments", "Payments"], ["/admin/team", "Team"]] : [])] as [string, string][];
  return (
    <div className="min-h-screen min-w-[1100px] bg-background">
      <header className="flex h-14 items-center gap-6 border-b bg-white px-6">
        <p className="font-display text-[15px] font-semibold">{defaultBrand.name} admin</p>
        <nav aria-label="Admin" className="flex flex-1 gap-4">{links.map(([href, label]) => <Link key={href} href={href} className="text-[13px] font-medium text-muted-foreground hover:text-foreground">{label}</Link>)}</nav>
        <SignOutButton variant="icon" />
      </header>
      <main className="mx-auto max-w-6xl space-y-6 p-6">{children}</main>
    </div>
  );
}
