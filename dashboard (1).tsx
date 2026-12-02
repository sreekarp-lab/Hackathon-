import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Dashboard } from "@/components/planner/dashboard";
import { personalProfileQuery } from "@/lib/profile-query";
export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: ({ context }) => context.queryClient.ensureQueryData(personalProfileQuery),
  head: () => ({ meta: [
    { title: "My Day — Velmore" },
    { name: "description", content: "Your personal daily timeline, energy check-ins, and protected health routines in Velmore." },
    { property: "og:title", content: "My Day — Velmore" },
    { property: "og:description", content: "A balanced daily plan personalized around your energy and essential routines." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: PersonalDashboard,
});
function PersonalDashboard() {
  const { data: profile } = useSuspenseQuery(personalProfileQuery);
  return <Dashboard key={profile.id} profile={profile} demo={false} />;
}