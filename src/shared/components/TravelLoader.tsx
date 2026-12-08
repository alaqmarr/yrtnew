"use client";

import { Plane, Compass } from "lucide-react";

interface TravelLoaderProps {
  message?: string;
  submessage?: string;
}

export default function TravelLoader({
  message = "Yellow Ribbon Travels",
  submessage = "Preparing your tailored travel experience…",
}: TravelLoaderProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[360px] p-8 text-center select-none">
      {/* Flight & Compass Orbital Container */}
      <div className="relative w-36 h-36 flex items-center justify-center mb-8">
        <div className="absolute inset-2 rounded-full border border-dashed border-amber-400/60" />

        <div className="absolute inset-8 rounded-full border border-slate-200/90 bg-white/95 shadow-card flex items-center justify-center">
          <Compass className="w-10 h-10 text-amber-500" aria-hidden="true" />
        </div>

        {/* Pure CSS Orbiting Airplane (zero framer-motion bundle cost) */}
        <div className="absolute inset-0 flex items-start justify-center animate-[spin_4.5s_linear_infinite] motion-reduce:animate-none">
          <div className="-mt-3 flex flex-col items-center">
            <div className="w-8 h-8 rounded-full bg-amber-500 text-white shadow-md flex items-center justify-center rotate-45">
              <Plane className="w-4 h-4 fill-white text-white" aria-hidden="true" />
            </div>
            <div className="w-1 h-6 bg-gradient-to-b from-amber-400/80 to-transparent" />
          </div>
        </div>
      </div>

      {/* Brand Title with Cursive Calligraphy */}
      <h3 className="font-cursive text-3xl sm:text-4xl text-amber-600 font-normal tracking-wide drop-shadow-xs mb-2">
        {message}
      </h3>

      {/* Subtitle */}
      <p className="text-xs sm:text-sm font-semibold text-slate-500">
        {submessage}
      </p>
    </div>
  );
}
