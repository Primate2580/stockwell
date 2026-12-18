"use client";
import * as React from "react";
import { ActionForm, LabeledInput, LabeledSelect } from "@/components/action-form";
import { MessageBox } from "@/components/support/forms";
import { sendMessageAction } from "@/app/(app)/[businessSlug]/message-actions";

export function MessageComposer({ slug, customers, staff }: { slug: string; customers: number; staff: number }) {
  const [audience, setAudience] = React.useState("one");
  const [result, setResult] = React.useState("");
  return (
    <>
      <ActionForm action={(v) => sendMessageAction(slug, v)} submit="Send email" onDone={(r) => { if (r.ok) { setAudience("one"); setResult(`Sent to ${r.sent}${r.failed ? `, ${r.failed} failed` : ""}.`); } }}>
        <LabeledSelect label="Send to" name="audience" value={audience} onChange={(e) => setAudience(e.target.value)} options={[
          { value: "one", label: "One email address" }, { value: "customers", label: `Customers (${customers})` }, { value: "staff", label: `My staff (${staff})` },
        ]} />
        {audience === "one" ? <LabeledInput label="Email address" name="to" type="email" required className="w-72" /> : null}
        <LabeledInput label="Subject" name="subject" required maxLength={150} className="w-full" />
        <MessageBox />
      </ActionForm>
      {result ? <p role="status" className="mt-2 text-xs text-brand">{result}</p> : null}
    </>
  );
}
