import { createFileRoute } from "@tanstack/react-router";
import { AuthScreen } from "@/components/planner/auth-screen";
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Welcome to Velmore — Your Personal Daily Planner" },
    { name: "description", content: "Sign in, create a personal profile, or explore the Velmore student demo. Plan around your energy and protected health routines." },
    { property: "og:title", content: "Welcome to Velmore" },
    { property: "og:description", content: "A calmer day starts with you. Your personal wellness planner and student demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }), component: AuthScreen,
});
