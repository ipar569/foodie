import Link from "next/link";

export default function PlaceNotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="text-2xl font-bold text-stone-900">Place not found</h1>
      <p className="mt-2 text-stone-600">This place isn&apos;t in Foodie, or its link has changed.</p>
      <Link href="/" className="mt-6 inline-block text-orange-600 hover:underline">
        Find somewhere to eat
      </Link>
    </main>
  );
}
