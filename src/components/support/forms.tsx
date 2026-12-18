"use client";
import { useRouter } from "next/navigation";
import { ActionForm, LabeledInput } from "@/components/action-form";
import { createTicketAction, replyTicketAction } from "@/app/(app)/[businessSlug]/support-actions";

export function MessageBox({ label = "Message" }: { label?: string }) {
  return (
    <label className="flex w-full flex-col gap-1 text-xs font-medium">
      {label}
      <textarea name="body" required rows={5} maxLength={4000} className="rounded-[10px] border border-input bg-white p-3 text-[13px] font-normal focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
    </label>
  );
}

export function NewTicket({ slug }: { slug: string }) {
  const router = useRouter();
  return (
    <ActionForm action={(v) => createTicketAction(slug, v)} submit="Send to customer service" onDone={(r) => { if (r.ok) router.push(`/${slug}/support/${r.id}`); }}>
      <LabeledInput label="Subject" name="subject" required maxLength={120} className="w-full" />
      <MessageBox />
    </ActionForm>
  );
}

export function Reply({ slug, ticketId }: { slug: string; ticketId: string }) {
  return (
    <ActionForm action={(v) => replyTicketAction(slug, { ...v, ticketId })} submit="Send reply">
      <MessageBox label="Your reply" />
    </ActionForm>
  );
}
