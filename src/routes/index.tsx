import { createFileRoute, Link } from "@tanstack/react-router";
import { Gavel, Wrench, Hammer, FlaskConical, GraduationCap, Film } from "lucide-react";
import { AppHeader, RuleCardButton } from "@/components/film/parts";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Film Room — Learn the volleyball overlap rule" },
      { name: "description", content: "Short practice drills that teach new volleyball players the rotation and overlap rule." },
      { property: "og:title", content: "Film Room — Learn the volleyball overlap rule" },
      { property: "og:description", content: "Judge, fix, and build legal rotations in quick phone-friendly drills." },
    ],
  }),
  component: Home,
});

const MODES = [
  { to: "/learn", title: "Learn", icon: GraduationCap, body: "New to this? Start here: six spots, seven checks." },
  { to: "/judge", title: "Judge", icon: Gavel, body: "Look at a lineup. Is it legal or an overlap?" },
  { to: "/fix", title: "Fix", icon: Wrench, body: "Something's wrong. Move players to make it legal." },
  { to: "/build", title: "Build", icon: Hammer, body: "Place all six players in serve receive." },
  { to: "/sandbox", title: "Sandbox", icon: FlaskConical, body: "Drag anyone anywhere and watch the rule check live." },
] as const;

function Home() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-display text-5xl font-bold uppercase leading-none md:text-6xl">
          Know where to stand <span className="text-primary">before the serve.</span>
        </h1>
        <p className="mt-3 text-muted-foreground">Quick drills to master the overlap rule. About 10 minutes a session.</p>
        <div className="mt-4"><RuleCardButton /></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => (
            <Link key={m.to} to={m.to} className="group rounded-xl border border-border bg-card p-4 transition hover:border-primary hover:shadow-md">
              <m.icon className="size-6 text-primary" />
              <h2 className="mt-2 font-display text-2xl font-bold uppercase">{m.title}</h2>
              <p className="text-sm text-muted-foreground">{m.body}</p>
            </Link>
          ))}
          {[{ t: "Film Room", i: Film }].map((c) => (
            <div key={c.t} aria-disabled className="rounded-xl border border-dashed border-border p-4 opacity-60">
              <c.i className="size-6 text-muted-foreground" />
              <h2 className="mt-2 font-display text-2xl font-bold uppercase">{c.t}</h2>
              <p className="text-sm text-muted-foreground">Coming soon</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
