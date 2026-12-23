import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot, shouldShowAdAt } from "@/components/AdSlot";
import { COUNTRIES, getCity, getCountry } from "@/config/regions";
import { RATING_LABELS } from "@/lib/ranking/score";

export function generateStaticParams() {
  return COUNTRIES.flatMap((c) => c.cities.filter((x) => x.live).map((x) => ({ country: c.code, city: x.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[country]/[city]">): Promise<Metadata> {
  const { country, city } = await params;
  const ci = getCity(country, city);
  return ci ? { title: `Best food in ${ci.name}: top places & dishes | Foodie` } : {};
}

// Placeholder rows until the DB is seeded. Replace with a place_score query.
const SAMPLE = Array.from({ length: 12 }, (_, i) => ({
  rank: i + 1,
  name: `Sample place ${i + 1}`,
  cuisine: ["Japanese", "Thai", "Cafe", "Korean", "Italian", "Malaysian"][i % 6],
  score: (3.9 - i * 0.04).toFixed(2),
}));

export default async function CityPage({ params }: PageProps<"/[country]/[city]">) {
  const { country, city } = await params;
  const c = getCountry(country);
  const ci = getCity(country, city);
  if (!c || !ci || !ci.live) notFound();

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-6 py-12 lg:grid-cols-[1fr_300px]">
      <div>
        <Link href={`/${c.code}`} className="text-sm text-stone-500 hover:text-orange-600">
          ← {c.brand}
        </Link>
        <h1 className="mt-2 text-3xl font-bold text-stone-900">Best food in {ci.name}</h1>
        <p className="mt-2 text-stone-600">Ranked by the Foodie Score: credibility-weighted, not a raw average.</p>

        <ol className="mt-8 space-y-3">
          {SAMPLE.map((p, i) => (
            <li key={p.rank} className="space-y-3">
              <div className="flex items-center gap-4 rounded-xl border border-stone-200 p-4">
                <span className="w-8 text-center text-lg font-bold text-stone-400">{p.rank}</span>
                <div className="flex-1">
                  <p className="font-semibold text-stone-900">{p.name}</p>
                  <p className="text-sm text-stone-500">{p.cuisine}</p>
                </div>
                <span className="text-xl font-bold text-orange-600">{p.score}</span>
              </div>
              {shouldShowAdAt(i) && <AdSlot variant="in-feed" />}
            </li>
          ))}
        </ol>
      </div>

      <aside className="space-y-6">
        <div className="rounded-xl border border-stone-200 p-4">
          <h2 className="font-semibold text-stone-900">How we rate</h2>
          <ul className="mt-2 space-y-1 text-sm text-stone-600">
            {Object.entries(RATING_LABELS).map(([n, label]) => (
              <li key={n}>
                <span className="font-semibold text-orange-600">{n}</span> {label}
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden lg:block">
          <AdSlot variant="sidebar" />
        </div>
      </aside>
    </main>
  );
}
