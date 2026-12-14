import { Bell } from "lucide-react";
import { MarkAllReadButton, NotificationList } from "@/components/directory/notification-list";
import { UrlSelect } from "@/components/directory/url-controls";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PAGE_SIZE } from "@/lib/inventory";
import { getTenant } from "@/server/auth/context";
import { getNotifications } from "@/server/services/directory";
import { parseNotificationQuery } from "@/server/validation/directory";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  const query = parseNotificationQuery(await searchParams);
  const { rows, total, unread } = await getNotifications(ctx, query);

  return (
    <>
      <Topbar left={<TopbarTitle>Notifications</TopbarTitle>} right={<MarkAllReadButton slug={business.slug} disabled={unread === 0} />} />
      <main className="max-w-3xl space-y-4 p-6">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{unread === 0 ? "You are all caught up." : `${unread} unread`}</p>
          <UrlSelect param="filter" label="Show" value={query.filter} defaultValue="all" width={140} options={[{ value: "all", label: "All" }, { value: "unread", label: "Unread only" }]} />
        </div>
        <Card className="overflow-hidden">
          {rows.length === 0 ? <EmptyState icon={<Bell />} title={query.filter === "unread" ? "Nothing unread" : "No notifications yet"} description="Alerts about stock, sales and your team will appear here." className="py-14" /> : <NotificationList slug={business.slug} items={rows} timeZone={business.timezone} />}
          {total > PAGE_SIZE ? <div className="border-t"><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="notifications" /></div> : null}
        </Card>
      </main>
    </>
  );
}
