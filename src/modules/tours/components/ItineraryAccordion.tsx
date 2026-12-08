"use client";

import { useState } from "react";
import { ItineraryDay } from "../domain/tour.entity";
import { ChevronDown, MapPin, Utensils, BedDouble } from "lucide-react";

interface ItineraryAccordionProps {
  itinerary: ItineraryDay[];
}

export default function ItineraryAccordion({ itinerary }: ItineraryAccordionProps) {
  const [openDays, setOpenDays] = useState<number[]>([1]);

  const toggleDay = (dayNum: number) => {
    setOpenDays((prev) =>
      prev.includes(dayNum) ? prev.filter((d) => d !== dayNum) : [...prev, dayNum]
    );
  };

  const expandAll = () => {
    setOpenDays(itinerary.map((item) => item.day));
  };

  const collapseAll = () => {
    setOpenDays([]);
  };

  if (!itinerary || itinerary.length === 0) {
    return (
      <div className="p-6 bg-paper-2 border border-rule text-center text-sm font-body text-muted">
        Detailed day-wise itinerary will be shared upon inquiry.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center pb-3 border-b border-rule">
        <span className="text-xs font-display font-medium text-muted num">
          {itinerary.length} days plan
        </span>
        <div className="flex items-center gap-3 text-xs font-display">
          <button
            type="button"
            onClick={expandAll}
            className="font-bold text-ink hover:text-accent transition-colors whitespace-nowrap"
          >
            Expand all
          </button>
          <span className="text-rule-2" aria-hidden="true">/</span>
          <button
            type="button"
            onClick={collapseAll}
            className="text-muted hover:text-ink transition-colors whitespace-nowrap"
          >
            Collapse all
          </button>
        </div>
      </div>

      <div className="divide-y divide-rule border-b border-rule">
        {itinerary.map((item) => {
          const isOpen = openDays.includes(item.day);
          const hasVisitPoints =
            Array.isArray(item.visit_points) && item.visit_points.length > 0;
          return (
            <div key={item.day} className="bg-paper">
              <button
                type="button"
                onClick={() => toggleDay(item.day)}
                aria-expanded={isOpen}
                className="w-full text-left py-4 px-1 flex items-center justify-between gap-4 hover:bg-paper-2 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display font-bold text-xs px-2.5 py-1 bg-ink text-paper num">
                    Day {item.day}
                  </span>
                  <span className="font-display font-bold text-base text-ink">
                    {item.title}
                  </span>
                  {!isOpen && item.overnight && (
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-display text-muted">
                      <BedDouble className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                      {item.overnight}
                    </span>
                  )}
                  {!isOpen && item.meals && (
                    <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-display text-muted">
                      <Utensils className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      {item.meals}
                    </span>
                  )}
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-ink shrink-0 transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="px-4 pb-5 pt-3 text-sm font-body text-ink-2 leading-relaxed border-t border-rule bg-paper-2 space-y-3">
                  {(item.overnight || item.meals) && (
                    <div className="flex flex-wrap items-center gap-3 pb-1 text-xs font-display">
                      {item.overnight && (
                        <span className="inline-flex items-center gap-1.5 text-ink bg-paper border border-rule-2 px-2.5 py-1">
                          <BedDouble className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
                          <span>Overnight: {item.overnight}</span>
                        </span>
                      )}
                      {item.meals && (
                        <span className="inline-flex items-center gap-1.5 text-ink bg-paper border border-rule-2 px-2.5 py-1">
                          <Utensils className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                          <span>Meals: {item.meals}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {item.description && (
                    <p className="whitespace-pre-line">{item.description}</p>
                  )}

                  {hasVisitPoints && (
                    <div className="pt-3 border-t border-rule space-y-2">
                      <div className="text-xs font-display font-medium text-muted">
                        Planned sightseeing highlights
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.visit_points!.map((point, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-paper border border-rule text-xs font-display text-ink-2"
                          >
                            <MapPin className="w-3 h-3 text-accent shrink-0" aria-hidden="true" />
                            <span>{point}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
