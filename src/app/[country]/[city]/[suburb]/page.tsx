import type { Metadata } from "next";
import { BrowseFilterPage, browseFilterMetadata } from "@/components/BrowseFilterPage";

type Props = PageProps<"/[country]/[city]/[suburb]">;

const toParams = (params: Props["params"]) =>
  params.then((p) => ({ country: p.country, city: p.city, slug: p.suburb }));

export function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  return browseFilterMetadata("suburb", toParams(params), searchParams);
}

export default function SuburbPage({ params, searchParams }: Props) {
  return <BrowseFilterPage kind="suburb" params={toParams(params)} searchParams={searchParams} />;
}
