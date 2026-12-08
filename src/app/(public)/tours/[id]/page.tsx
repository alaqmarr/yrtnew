import { notFound } from "next/navigation";
import { tourService } from "@/modules/tours/service/tour.service";
import TourDetailClient from "@/modules/tours/components/TourDetailClient";

export const revalidate = 60;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  // Try ID first, then slug
  const tour =
    (await tourService.getTourById(id)) ||
    (await tourService.getTourBySlug(id));

  if (!tour) return { title: "Tour Not Found" };

  return {
    title: tour.title,
    description: tour.overview.slice(0, 160),
    alternates: {
      canonical: `/tours/${tour.slug || id}`,
    },
    openGraph: {
      title: `${tour.title} | Yellow Ribbon Travels`,
      description: tour.overview.slice(0, 160),
      images: tour.images?.[0] ? [{ url: tour.images[0] }] : [],
    },
  };
}

export default async function TourDetailPage({ params }: PageProps) {
  const { id } = await params;
  const tour =
    (await tourService.getTourById(id)) ||
    (await tourService.getTourBySlug(id));

  if (!tour) {
    notFound();
  }

  const tripSchema = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: tour.title,
    description: tour.overview.slice(0, 300),
    image: tour.images?.[0] || undefined,
    url: `https://yellowribbontravels.com/tours/${tour.slug || tour.id}`,
    touristType: tour.category,
    offers: {
      "@type": "Offer",
      price: tour.price,
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: `https://yellowribbontravels.com/tours/${tour.slug || tour.id}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tripSchema) }}
      />
      <TourDetailClient tour={tour} />
    </>
  );
}
