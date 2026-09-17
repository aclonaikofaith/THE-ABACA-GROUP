import { requireAdmin } from "@/lib/auth";

/** Every Master Data page is admin-only; gate the whole section in one place. */
export default async function MasterDataLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();
  return <>{children}</>;
}
