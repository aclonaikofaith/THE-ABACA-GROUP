import { requireUser } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";
import { UserMenu } from "@/components/TopBar";
import { signOut } from "@/app/login/actions";

/**
 * The app shell. `requireUser` is the single allowlist gate for every page in
 * this group — middleware only guarantees a session exists.
 */
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen bg-paper-sunken">
      <Sidebar role={user.role} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-paper-line bg-paper/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <Sidebar role={user.role} />
            <span className="text-sm font-semibold tracking-tight">TAG</span>
          </div>
          {/* The global filter bar lands here in Phase 3. */}
          <div className="hidden flex-1 lg:block" />
          <UserMenu user={user} signOutAction={signOut} />
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
