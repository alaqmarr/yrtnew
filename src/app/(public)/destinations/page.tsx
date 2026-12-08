import type { Metadata } from "next";
import { Suspense } from "react";
import { destinationService } from "@/modules/destinations/service/destination.service";
import DestinationsCatalogClient from "@/modules/destinations/components/DestinationsCatalogClient";
import Breadcrumbs from "@/shared/components/Breadcrumbs";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Destinations Across India & Worldwide",
  description:
    "Explore breathtaking domestic and international travel destinations with handcrafted tour packages, private transport, and curated hotels from Yellow Ribbon Travels.",
  alternates: { canonical: "/destinations" },
};

export default async function DestinationsPage() {
  const destinations = await destinationService.getAllDestinations();

  return (
    <div className="w-full max-w-[1920px] 2xl:max-w-[2160px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16 py-8 sm:py-12 space-y-8 sm:space-y-12">
      <Breadcrumbs items={[{ label: "Destinations" }]} />
      <Suspense fallback={<div className="min-h-[400px]" />}>
        <DestinationsCatalogClient destinations={destinations} />
      </Suspense>
    </div>
  );
}
