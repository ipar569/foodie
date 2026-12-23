import Link from "next/link";
import { COUNTRIES } from "@/config/regions";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-widest text-orange-600">Foodie</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
        Find the best food, dish by dish.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-stone-600">
        Trusted rankings for places and dishes in your area: what&apos;s new, what&apos;s trending, and what&apos;s
        genuinely the best.
      </p>

      <section className="mt-12">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Choose a region</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {COUNTRIES.map((c) => (
            <li key={c.code}>
              <Link
                href={`/${c.code}`}
                className="block rounded-2xl border border-stone-200 p-6 transition hover:border-orange-400 hover:shadow-sm"
              >
                <span className="text-xl font-semibold text-stone-900">{c.brand}</span>
                <span className="mt-1 block text-stone-500">{c.cities.filter((x) => x.live).map((x) => x.name).join(", ")} live now</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
