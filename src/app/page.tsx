/** Home for the default city; see src/components/home/HomePage.tsx. */
import { HomePage, homeMetadata } from "@/components/home/HomePage";
import { homeCity } from "@/lib/home";

export const metadata = homeMetadata;

export default function Home() {
  return <HomePage city={homeCity({})} />;
}
