"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { MapPin, Plus, Power, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormMessage } from "@/components/auth/auth-card";
import { ConfirmDialog } from "@/components/directory/confirm-dialog";
import { RowMenu } from "@/components/directory/row-menu";
import { roleLabels } from "@/config/roles";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { inviteStaffSchema, type InvitableRole } from "@/server/validation/admin";
import type { StaffInvite, StaffMember } from "@/server/services/admin";
import { changeStaffRoleAction, inviteStaffAction, revokeStaffInviteAction, setStaffActiveAction, setStaffBranchesAction } from "@/app/(app)/[businessSlug]/admin-actions";

type Branch = { id: string; name: string };
const ALL = "all";

export function InviteStaffButton({ slug, roles, branches }: { slug: string; roles: InvitableRole[]; branches: Branch[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const { register, control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(inviteStaffSchema, { defaultValues: { email: "", role: roles.includes("CASHIER") ? "CASHIER" : (roles[0] ?? "CASHIER"), branchId: "" } });

  const close = () => { setOpen(false); setFormError(null); setSent(null); reset(); };
  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const r = await inviteStaffAction(slug, v);
    if (r.ok) { setSent(v.email); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not create the invitation.");
  });

  return (
    <>
      <Button size="md" onClick={() => setOpen(true)}><Plus />Invite team member</Button>
      <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
        <DialogContent>
          {sent ? (
            <>
              <DialogHeader><DialogTitle>Invitation saved</DialogTitle><DialogDescription>{sent} will be added to your business when they create an account with that email and verify it.</DialogDescription></DialogHeader>
              <FormMessage tone="success">Email delivery is simulated until an email provider is connected, so nothing was sent. In development, read the message in the dev outbox.</FormMessage>
              <DialogFooter><Button onClick={close}>Done</Button></DialogFooter>
            </>
          ) : (
            <form onSubmit={onSubmit} noValidate className="space-y-4">
              <DialogHeader><DialogTitle>Invite a team member</DialogTitle><DialogDescription>They get access as soon as they sign up with this email address. Invitations expire after 7 days.</DialogDescription></DialogHeader>
              <Field label="Email" htmlFor="i-email" error={errors.email?.message}><Input id="i-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...register("email")} /></Field>
              <div className="grid grid-cols-2 gap-4">
                <Controller control={control} name="role" render={({ field }) => (
                  <Field label="Role" error={errors.role?.message}>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
                      <SelectContent>{roles.map((r) => <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                )} />
                <Controller control={control} name="branchId" render={({ field }) => (
                  <Field label="Branch access" error={errors.branchId?.message}>
                    <Select value={field.value || ALL} onValueChange={(v) => field.onChange(v === ALL ? "" : v)}>
                      <SelectTrigger aria-label="Branch access"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value={ALL}>All branches</SelectItem>{branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                )} />
              </div>
              {formError ? <FormMessage>{formError}</FormMessage> : null}
              <DialogFooter><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button type="submit" loading={isSubmitting}>Send invitation</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function RoleDialog({ slug, member, open, onClose }: { slug: string; member: StaffMember; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [role, setRole] = React.useState<InvitableRole | "OWNER">(member.role);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setRole(member.role); setError(null); } }, [open, member.role]);
  const save = async () => {
    setBusy(true); setError(null);
    const r = await changeStaffRoleAction(slug, { membershipId: member.id, role });
    setBusy(false);
    if (r.ok) { onClose(); router.refresh(); } else setError(r.message ?? "Could not change the role.");
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Change role for {member.name}</DialogTitle><DialogDescription>The new role applies the next time they open a page.</DialogDescription></DialogHeader>
        <Select value={role} onValueChange={(v) => setRole(v as InvitableRole)}>
          <SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
          <SelectContent>{member.assignableRoles.map((r) => <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>)}</SelectContent>
        </Select>
        {error ? <FormMessage>{error}</FormMessage> : null}
        <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={save} loading={busy} disabled={role === member.role}>Save role</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BranchAccessDialog({ slug, member, branches, open, onClose }: { slug: string; member: StaffMember; branches: Branch[]; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [picked, setPicked] = React.useState<string[]>(member.branchIds);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setPicked(member.branchIds); setError(null); } }, [open, member.branchIds]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const save = async () => {
    setBusy(true); setError(null);
    const r = await setStaffBranchesAction(slug, { membershipId: member.id, branchIds: picked });
    setBusy(false);
    if (r.ok) { onClose(); router.refresh(); } else setError(r.message ?? "Could not save branch access.");
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Branch access for {member.name}</DialogTitle><DialogDescription>Tick the branches they may work in. Leave all unticked for access to every branch.</DialogDescription></DialogHeader>
        <ul className="space-y-1.5">
          {branches.map((b) => (
            <li key={b.id}><label className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] hover:bg-surface"><input type="checkbox" checked={picked.includes(b.id)} onChange={() => toggle(b.id)} className="h-4 w-4 accent-[var(--brand-600)]" />{b.name}</label></li>
          ))}
        </ul>
        {error ? <FormMessage>{error}</FormMessage> : null}
        <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={save} loading={busy}>Save access</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function StaffRowActions({ slug, member, branches }: { slug: string; member: StaffMember; branches: Branch[] }) {
  const [role, setRole] = React.useState(false);
  const [access, setAccess] = React.useState(false);
  const [status, setStatus] = React.useState(false);
  const active = member.status === "ACTIVE";
  if (!member.manageable) return null;
  return (
    <>
      <RowMenu label={`Actions for ${member.name}`} items={[
        { label: "Change role", icon: <ShieldCheck className="h-4 w-4" />, onSelect: () => setRole(true) },
        { label: "Branch access", icon: <MapPin className="h-4 w-4" />, onSelect: () => setAccess(true) },
        { label: active ? "Suspend access" : "Restore access", icon: <Power className="h-4 w-4" />, onSelect: () => setStatus(true), danger: active, separatorBefore: true },
      ]} />
      <RoleDialog slug={slug} member={member} open={role} onClose={() => setRole(false)} />
      <BranchAccessDialog slug={slug} member={member} branches={branches} open={access} onClose={() => setAccess(false)} />
      <ConfirmDialog
        open={status} onClose={() => setStatus(false)} danger={active}
        title={`${active ? "Suspend" : "Restore"} ${member.name}?`}
        description={active ? "They are signed out of this business immediately and cannot get back in until you restore access. Their past sales and records stay." : "They can sign in and work again with their current role."}
        confirmLabel={active ? "Suspend access" : "Restore access"}
        action={() => setStaffActiveAction(slug, { membershipId: member.id, active: !active })}
      />
    </>
  );
}

export function RevokeInviteButton({ slug, invite }: { slug: string; invite: StaffInvite }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`Revoke invitation for ${invite.email}`}><X />Revoke</Button>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="Revoke this invitation?" description={`${invite.email} will no longer be able to join with it. You can invite them again later.`} confirmLabel="Revoke invitation" action={() => revokeStaffInviteAction(slug, invite.id)} />
    </>
  );
}
