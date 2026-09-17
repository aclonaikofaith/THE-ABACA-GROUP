import { LinkButton } from "@/components/ui";

export const metadata = { title: "Not permitted" };

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-sunken px-4">
      <div className="max-w-md text-center">
        <h1 className="text-lg font-semibold text-ink">Administrators only</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Your account can view, filter and export everything, and can add or
          edit events — but uploading data and editing master data is restricted
          to administrators.
        </p>
        <div className="mt-6">
          <LinkButton href="/dashboard" variant="primary">
            Back to the dashboard
          </LinkButton>
        </div>
      </div>
    </main>
  );
}
