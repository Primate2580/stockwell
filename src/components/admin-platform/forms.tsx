"use client";
import { ActionForm, LabeledInput, LabeledSelect } from "@/components/action-form";
import { MessageBox } from "@/components/support/forms";
import { answerTicketAction, manageBusinessAction, setTeamRoleAction } from "@/app/admin/actions";
import { PLANS } from "@/config/plans";

export function ManageBusiness({ businessId, suspended }: { businessId: string; suspended: boolean }) {
  return (
    <div className="flex flex-wrap items-end gap-8">
      <ActionForm action={(v) => manageBusinessAction({ ...v, businessId, intent: "extend" })} submit="Grant time" success="Updated.">
        <LabeledSelect label="Plan" name="plan" options={PLANS.map((p) => ({ value: p.tier, label: p.name }))} />
        <LabeledInput label="Days" name="days" type="number" min={1} max={366} defaultValue={30} className="w-24" />
      </ActionForm>
      <ActionForm action={() => manageBusinessAction({ businessId, intent: suspended ? "restore" : "suspend" })} submit={suspended ? "Restore access" : "Suspend account"} variant="outline" />
    </div>
  );
}

export function Answer({ ticketId }: { ticketId: string }) {
  return (
    <ActionForm action={(v) => answerTicketAction({ ...v, ticketId })} submit="Send reply">
      <MessageBox label="Your reply" />
      <label className="flex w-full items-center gap-2 text-xs"><input type="checkbox" name="intent" value="close" />Close this request</label>
    </ActionForm>
  );
}

export function TeamForm() {
  return (
    <ActionForm action={(v) => setTeamRoleAction(v)} submit="Save" success="Saved.">
      <LabeledInput label="Email of a verified account" name="email" type="email" required className="w-72" />
      <LabeledSelect label="Access" name="role" options={[{ value: "SUPPORT", label: "Support" }, { value: "ADMIN", label: "Admin" }, { value: "NONE", label: "Remove" }]} />
    </ActionForm>
  );
}
