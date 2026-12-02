import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/planner/dashboard";
import { studentProfile } from "@/lib/profile";
export const Route = createFileRoute("/demo")({
  head: () => ({ meta: [
    { title: "Student Demo — Velmore" },
    { name: "description", content: "Explore Velmore with a sample student schedule, energy check-ins, and protected health routines." },
    { property: "og:title", content: "Student Demo — Velmore" },
    { property: "og:description", content: "Try a balanced day with Velmore’s interactive student profile." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: () => <Dashboard profile={studentProfile} demo />,
});