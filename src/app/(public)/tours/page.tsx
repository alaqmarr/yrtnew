import type { Metadata } from "next";
import { Suspense } from "react";
import { tourService } from "@/modules/tours/service/tour.service";
import { destinationService } from "@/modules/destinations/service/destination.service";
import ToursCatalogClient from "@/modules/tours/components/ToursCatalogClient";
import Breadcrumbs from "@/shared/components/Breadcrumbs";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "All Holiday Tour Packages",
  description:
    "Explore our complete collection of domestic and international holiday tour packages. Filter by destination, category, and budget.",
  alternates: { canonical: "/tours" },
};

export default async function ToursPage() {
  const [tours, destinations] = await Promise.all([
    tourService.getTourSummaries(),
    destinationService.getAllDestinations(),
  ]);

  return (
    <div className="w-full max-w-[1920px] 2xl:max-w-[2160px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16 py-8 sm:py-12 space-y-8 sm:space-y-12">
      <Breadcrumbs items={[{ label: "Tour Packages" }]} />
      <Suspense fallback={<div className="min-h-[400px]" />}>
        <ToursCatalogClient tours={tours} destinations={destinations} />
      </Suspense>
    </div>
  );
}
