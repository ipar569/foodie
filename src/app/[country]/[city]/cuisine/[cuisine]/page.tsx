import type { Metadata } from "next";
import { BrowseFilterPage, browseFilterMetadata } from "@/components/BrowseFilterPage";

type Props = PageProps<"/[country]/[city]/cuisine/[cuisine]">;

const toParams = (params: Props["params"]) =>
  params.then((p) => ({ country: p.country, city: p.city, slug: p.cuisine }));

export function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return browseFilterMetadata("cuisine", toParams(params), searchParams);
}

export default function CuisinePage({ params, searchParams }: Props) {
  return <BrowseFilterPage kind="cuisine" params={toParams(params)} searchParams={searchParams} />;
}
