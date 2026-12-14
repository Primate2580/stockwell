import { redirect } from "next/navigation";

/** Products live in the Inventory catalogue (one list for products, prices and stock), so this menu item opens it. */
export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  redirect(`/${businessSlug}/inventory`);
}
