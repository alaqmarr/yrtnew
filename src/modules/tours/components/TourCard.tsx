"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Tour } from "../domain/tour.entity";
import { Star, Clock, MapPin, ArrowRight, CheckCircle2 } from "lucide-react";
import WhatsAppIcon from "@/shared/components/WhatsAppIcon";
import { dedupeLabels, getTourCardDescription, normalizeKey } from "@/shared/lib/display-dedupe";

interface TourCardProps {
  tour: Tour;
}

export default function TourCard({ tour }: TourCardProps) {
  const [imgSrc, setImgSrc] = useState(
    tour.images?.[0] || "/videos/hero/poster.webp"
  );

  const showDestinationBadge =
    Boolean(tour.destination_name?.trim()) &&
    normalizeKey(tour.destination_name) !== normalizeKey(tour.title);

  const highlights = dedupeLabels(
    tour.highlights || [],
    [tour.title, tour.destination_name, tour.category],
    2
  );

  const cardDescription = getTourCardDescription({
    title: tour.title,
    subtitle: tour.subtitle,
    overview: tour.overview,
    destination_name: tour.destination_name,
    highlights,
  });

  const discountPercentage =
    tour.original_price && tour.original_price > tour.price
      ? Math.round(((tour.original_price - tour.price) / tour.original_price) * 100)
      : null;

  const tourUrl = `/tours/${tour.slug || tour.id}`;
  const whatsappUrl = `https://wa.me/919100228152?text=${encodeURIComponent(
    `Hi Yellow Ribbon Travels, I am interested in: ${tour.title} (Starting from ₹${tour.price.toLocaleString("en-IN")})`
  )}`;

  return (
    <div className="group rounded-3xl overflow-hidden bg-white border border-slate-200/90 shadow-tour-card hover:shadow-tour-card-hover hover:border-amber-400/80 hover:-translate-y-1 transition-transform duration-300 flex flex-col h-full relative">
      {/* 1. THUMBNAIL AREA (No opacity-0 infinite spinner lock) */}
      <div className="relative aspect-[16/10.5] overflow-hidden bg-slate-100">
        <Image
          src={imgSrc}
          alt={tour.title}
          fill
          loading="lazy"
          decoding="async"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 33vw, 25vw"
          onError={() => setImgSrc("/videos/hero/poster.webp")}
          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />

        {/* Cinematic Gradient Overlays for Badges Legibility */}
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/60 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent pointer-events-none" />

        {/* Top Badges (Category & Discount/Featured) */}
        <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between pointer-events-none z-10">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-white/90 backdrop-blur-md text-slate-900 border border-white/70 shadow-md">
            {tour.category}
          </span>

          <div className="flex items-center gap-1.5">
            {tour.featured && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-400/95 backdrop-blur-md text-slate-950 border border-amber-200 shadow-md">
                <Star className="w-3 h-3 fill-slate-950 text-slate-950" aria-hidden="true" />
                Featured
              </span>
            )}
            {discountPercentage && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md border border-white/40 tracking-tight">
                {discountPercentage}% OFF
              </span>
            )}
          </div>
        </div>

        {/* Frosted Duration & Rating Badges at Bottom of Image */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold z-10 pointer-events-none tabular-nums">
          <div className="flex items-center gap-1.5 bg-slate-950/65 px-2.5 py-1 rounded-full backdrop-blur-md border border-white/20 shadow-md min-w-0">
            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {tour.duration_days}D / {tour.duration_nights}N
            </span>
          </div>

          <div className="flex items-center gap-1 bg-slate-950/65 px-2.5 py-1 rounded-full backdrop-blur-md border border-white/20 shadow-md shrink-0">
            <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" aria-hidden="true" />
            <span>{tour.rating}</span>
            <span className="text-white/80 font-normal text-[11px]">({tour.review_count})</span>
          </div>
        </div>
      </div>

      {/* 2. BODY CONTENT AREA */}
      <div className="p-5 sm:p-6 flex flex-col flex-grow justify-between bg-gradient-to-b from-white to-slate-50/40">
        <div>
          {/* Destination and Tour Type Row */}
          <div className="flex items-center justify-between gap-2 mb-2.5 min-w-0">
            {showDestinationBadge ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-800 text-[11px] font-bold border border-amber-300/40 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                <span className="truncate">{tour.destination_name}</span>
              </div>
            ) : (
              <div />
            )}

            {tour.tour_type && (
              <span className="text-[11px] font-semibold text-slate-500 truncate shrink-0 max-w-[45%]">
                {tour.tour_type}
              </span>
            )}
          </div>

          {/* Tour Title (2-line clamped with min-height for uniform card grid alignment) */}
          <h3 className="font-black text-lg sm:text-[19px] text-slate-950 group-hover:text-amber-600 transition-colors line-clamp-2 min-h-[3.25rem] leading-snug mb-2">
            <Link href={tourUrl} className="hover:underline">
              {tour.title}
            </Link>
          </h3>

          {/* Overview / Subtitle */}
          {cardDescription && (
            <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
              {cardDescription}
            </p>
          )}

          {/* Key Highlights (Frosted light container) */}
          {highlights.length > 0 && (
            <div className="rounded-2xl p-3 bg-slate-100/75 backdrop-blur-xs border border-slate-200/70 mb-4 space-y-1.5">
              {highlights.map((hl, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 font-medium min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span className="truncate">{hl}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. PRICING & ACTIONS BOTTOM ROW */}
        <div className="pt-3.5 sm:pt-4 border-t border-slate-200/70 flex items-center justify-between gap-2 sm:gap-3 mt-auto">
          {/* Price Block */}
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-amber-700/80 leading-none mb-1">
              Starting From
            </div>
            <div className="flex items-baseline gap-1 sm:gap-1.5 tabular-nums">
              <span className="text-lg sm:text-2xl font-black text-slate-950 tracking-tight leading-none whitespace-nowrap">
                ₹{tour.price.toLocaleString("en-IN")}
              </span>
              {tour.original_price && tour.original_price > tour.price && (
                <span className="text-[11px] sm:text-xs text-slate-400 line-through font-medium whitespace-nowrap">
                  ₹{tour.original_price.toLocaleString("en-IN")}
                </span>
              )}
            </div>
            <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium block mt-0.5">
              per person (all incl.)
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:p-3 rounded-xl sm:rounded-2xl text-white bg-emerald-500 hover:bg-emerald-600 shadow-md transition-colors flex items-center justify-center"
              title="Quick WhatsApp Booking Inquiry"
              aria-label={`Inquire about ${tour.title} on WhatsApp`}
            >
              <WhatsAppIcon className="w-4 h-4 fill-white" />
            </a>

            <Link
              href={tourUrl}
              className="group/btn inline-flex items-center justify-center gap-1 sm:gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black text-white bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 shadow-md transition-colors whitespace-nowrap"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
