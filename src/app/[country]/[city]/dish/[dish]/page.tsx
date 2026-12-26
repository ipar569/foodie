import type { Metadata } from "next";
import { BrowseFilterPage, browseFilterMetadata } from "@/components/BrowseFilterPage";

type Props = PageProps<"/[country]/[city]/dish/[dish]">;

const toParams = (params: Props["params"]) =>
  params.then((p) => ({ country: p.country, city: p.city, slug: p.dish }));

export function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return browseFilterMetadata("dish", toParams(params), searchParams);
}

export default function DishPage({ params, searchParams }: Props) {
  return <BrowseFilterPage kind="dish" params={toParams(params)} searchParams={searchParams} />;
}
