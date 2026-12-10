import { DevShell } from "./dev-shell";

export default async function Page({ params }: { params: Promise<{ page?: string[] }> }) {
  const { page } = await params;
  return <DevShell page={page?.[0] ?? "overview"} />;
}
