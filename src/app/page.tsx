import Link from "next/link";
import { COUNTRIES } from "@/config/regions";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Foodie: find the best food, dish by dish",
  description:
    "Trusted rankings of places and dishes: find the best spots for a dish, a cuisine or a suburb. Launching in New Zealand.",
  path: "/",
});

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium uppercase tracking-widest text-brand">Foodie</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Find the best food, dish by dish.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-body">
        Trusted rankings for places and dishes in your area: what&apos;s new, what&apos;s trending, and what&apos;s
        genuinely the best.
      </p>

      <section className="mt-12">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Choose a region</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {COUNTRIES.map((c) => (
            <li key={c.code}>
              <Link
                href={`/${c.code}`}
                className="block rounded-2xl border border-line p-6 transition hover:border-orange-400 hover:shadow-sm"
              >
                <span className="text-xl font-semibold text-ink">{c.brand}</span>
                <span className="mt-1 block text-muted">{c.cities.filter((x) => x.live).map((x) => x.name).join(", ")} live now</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
