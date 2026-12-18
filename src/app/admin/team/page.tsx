import { TeamForm } from "@/components/admin-platform/forms";
import { Card } from "@/components/ui/card";
import { listTeam } from "@/server/services/platform";

export default async function Page() {
  const { team, me } = await listTeam();
  return (
    <>
      <Card className="p-5"><TeamForm /></Card>
      <Card className="divide-y">
        {team.map((u) => <p key={u.id} className="px-5 py-3 text-[13px]"><strong>{u.firstName} {u.lastName}</strong>{u.id === me ? " (you)" : ""}, {u.email}: {u.platformRole === "ADMIN" ? "Admin" : "Support"}</p>)}
      </Card>
    </>
  );
}
