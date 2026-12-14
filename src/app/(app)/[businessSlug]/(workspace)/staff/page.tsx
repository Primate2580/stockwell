import { redirect } from "next/navigation";
import { InviteStaffButton, RevokeInviteButton, StaffRowActions } from "@/components/admin/staff-forms";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { roleLabels } from "@/config/roles";
import { timeAgo } from "@/lib/format";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getStaffPage } from "@/server/services/admin";

export const metadata = { title: "Staff Management" };
export const dynamic = "force-dynamic";

const statusBadge = { ACTIVE: { label: "Active", tone: "success" }, INVITED: { label: "Invited", tone: "warning" }, SUSPENDED: { label: "Suspended", tone: "danger" } } as const;

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "staff.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const { rows, pending, branches, assignableRoles } = await getStaffPage(ctx);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const now = new Date();
  const day = (iso: string) => new Intl.DateTimeFormat("en", { timeZone: business.timezone, month: "short", day: "numeric" }).format(new Date(iso));

  return (
    <>
      <Topbar left={<TopbarTitle>Staff Management</TopbarTitle>} right={<InviteStaffButton slug={business.slug} roles={assignableRoles} branches={branches} />} />
      <main className="space-y-6 p-6">
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow><TableHead className="px-6">Team member</TableHead><TableHead>Role</TableHead><TableHead>Branch access</TableHead><TableHead>Status</TableHead><TableHead>Last sign-in</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => {
                const b = statusBadge[m.status];
                return (
                  <TableRow key={m.id}>
                    <TableCell className="px-6"><p className="font-medium">{m.name}{m.isSelf ? <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span> : null}</p><p className="text-xs text-muted-foreground">{m.email}</p></TableCell>
                    <TableCell><Badge tone={m.role === "OWNER" ? "mint" : "neutral"}>{roleLabels[m.role]}</Badge></TableCell>
                    <TableCell className="max-w-[260px] truncate text-muted-foreground">{m.branchIds.length === 0 ? "All branches" : m.branchIds.map((id) => branchName.get(id) ?? "Unknown").join(", ")}</TableCell>
                    <TableCell><Badge tone={b.tone}>{b.label}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{m.lastLogin ? timeAgo(new Date(m.lastLogin), now, business.timezone) : "Never"}</TableCell>
                    <TableCell><StaffRowActions slug={business.slug} member={m} branches={branches} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableShell>

        <section aria-labelledby="pending">
          <h2 id="pending" className="mb-3 font-display text-base font-medium">Pending invitations</h2>
          <TableShell>
            <Table>
              <TableHeader><TableRow><TableHead className="px-6">Email</TableHead><TableHead>Role</TableHead><TableHead>Branch</TableHead><TableHead>Expires</TableHead><TableHead className="w-28"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {pending.length === 0 ? (
                  <TableRow><TableCell colSpan={5}><EmptyState title="No pending invitations" description="People you invite appear here until they create their account." className="py-10" /></TableCell></TableRow>
                ) : pending.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="px-6 font-medium">{i.email}</TableCell>
                    <TableCell><Badge tone="neutral">{roleLabels[i.role]}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{i.branch ?? "All branches"}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{day(i.expiresAt)}</TableCell>
                    <TableCell className="text-right"><RevokeInviteButton slug={business.slug} invite={i} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableShell>
        </section>
      </main>
    </>
  );
}
