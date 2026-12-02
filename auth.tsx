import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/planner/auth-screen";
export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Sign In & Create Profile — Velmore" },
    { name: "description", content: "Sign in to Velmore and personalize your chronotype and protected daily routines." },
    { property: "og:title", content: "Your Personal Space — Velmore" },
    { property: "og:description", content: "Create your own balanced day with a personal Velmore profile." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: AuthScreen,
});