"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/app/(app)/[businessSlug]/directory-actions";
import type { NotificationView } from "@/server/services/directory";

export function MarkAllReadButton({ slug, disabled }: { slug: string; disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  return (
    <Button variant="outline" size="md" disabled={disabled} loading={busy} onClick={async () => { setBusy(true); await markAllNotificationsReadAction(slug); setBusy(false); router.refresh(); }}>
      <CheckCheck />Mark all as read
    </Button>
  );
}

export function NotificationList({ slug, items, timeZone }: { slug: string; items: NotificationView[]; timeZone: string }) {
  const router = useRouter();
  const [now] = React.useState(() => new Date());
  const open = async (n: NotificationView) => {
    if (n.read) return;
    await markNotificationReadAction(slug, n.id);
    router.refresh();
  };
  return (
    <ul className="divide-y">
      {items.map((n) => (
        <li key={n.id}>
          <button type="button" onClick={() => open(n)} className={cn("flex w-full items-start gap-3.5 px-6 py-4 text-left transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-hidden", !n.read && "bg-brand-50/50")} aria-label={`${n.read ? "" : "Unread: "}${n.title}`}>
            <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full", n.read ? "bg-muted text-muted-foreground" : "bg-mint text-mint-fg")}><Bell className="h-4 w-4" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-[13.5px] leading-5", n.read ? "font-medium" : "font-semibold")}>{n.title}</span>
              {n.body ? <span className="block text-xs text-muted-foreground">{n.body}</span> : null}
            </span>
            <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{timeAgo(new Date(n.at), now, timeZone)}</span>
            {!n.read ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden /> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
