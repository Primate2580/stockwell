"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReceiptText } from "lucide-react";
import { Topbar } from "@/components/layout/topbar";
import { BranchSwitcher, type BranchOption } from "@/components/layout/branch-switcher";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";

/** Overview top bar: search on the left, branch filter and "Open POS" on the right. */
export function DashboardTopbar({ slug, branches, selectedBranch, canSell }: { slug: string; branches: BranchOption[]; selectedBranch: string | null; canSell: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = React.useTransition();

  const changeBranch = (id: string | null) => {
    startTransition(() => router.replace(id ? `${pathname}?branch=${id}` : pathname, { scroll: false }));
  };

  return (
    <Topbar
      left={<GlobalSearch slug={slug} />}
      right={
        <>
          {branches.length > 1 ? <BranchSwitcher branches={branches} value={selectedBranch} onChange={changeBranch} /> : null}
          {canSell ? <Button asChild size="md"><Link href={`/${slug}/pos`}><ReceiptText />Open POS</Link></Button> : null}
        </>
      }
    />
  );
}
