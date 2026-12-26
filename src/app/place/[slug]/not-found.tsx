import Link from "next/link";

export default function PlaceNotFound() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-bold text-ink">Place not found</h1>
      <p className="mt-2 text-body">This place isn&apos;t in Foodie, or its link has changed.</p>
      <Link href="/" className="mt-6 inline-block text-brand hover:underline">
        Find somewhere to eat
      </Link>
    </div>
  );
}
