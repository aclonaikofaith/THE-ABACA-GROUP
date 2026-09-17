import { ComingSoon } from "@/components/ComingSoon";

export const metadata = { title: "Events Calendar" };

export default function EventsPage() {
  return (
    <ComingSoon
      title="Events Calendar"
      description="Tag dates with what happened, so last year's results can be read in context."
      phase={5}
      willInclude={[
        "Month and list views; everyone who can sign in can add and edit events",
        "Type, date range, scope (all / brand / store) and free-text remarks",
        "Store openings and closures generated automatically from the store records",
      ]}
    />
  );
}
