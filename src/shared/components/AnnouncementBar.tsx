"use client";

import Link from "next/link";
import { Phone, MapPin, Tag } from "lucide-react";
import WhatsAppIcon from "./WhatsAppIcon";

interface AnnouncementBarProps {
  badgeLabel?: string;
  bannerText?: string;
  bannerLink?: string;
  branchesLabel?: string;
  showBranches?: boolean;
  whatsappLabel?: string;
  whatsappNumber?: string;
  showWhatsapp?: boolean;
  helplineLabel?: string;
  phone?: string;
  showHelpline?: boolean;
}

export default function AnnouncementBar({
  badgeLabel = "Offer",
  bannerText = "Summer Holiday Sale: Up to ₹8,000 off on International Packages! Limited spots.",
  bannerLink = "",
  branchesLabel = "8+ Global & Domestic Branches",
  showBranches = true,
  whatsappLabel = "WhatsApp Support",
  whatsappNumber = "919100228152",
  showWhatsapp = true,
  helplineLabel = "24/7 Helpline",
  phone = "+91 91002 28152",
  showHelpline = true,
}: AnnouncementBarProps) {
  const cleanWaDigits = (whatsappNumber || phone || "919100228152").replace(/[^0-9]/g, "") || "919100228152";
  const cleanLink = (bannerLink || "").trim();
  const isExternalLink = /^https?:\/\//i.test(cleanLink);
  const badgeText = badgeLabel.trim();

  const textNode = cleanLink ? (
    isExternalLink ? (
      <a
        href={cleanLink}
        target="_blank"
        rel="noopener noreferrer"
        className="truncate text-[11px] sm:text-xs text-slate-200 hover:text-amber-300 underline-offset-2 hover:underline transition-colors"
      >
        {bannerText}
      </a>
    ) : (
      <Link
        href={cleanLink}
        className="truncate text-[11px] sm:text-xs text-slate-200 hover:text-amber-300 underline-offset-2 hover:underline transition-colors"
      >
        {bannerText}
      </Link>
    )
  ) : (
    <span className="truncate text-[11px] sm:text-xs text-slate-200">{bannerText}</span>
  );

  return (
    <div className="w-full bg-slate-950 text-slate-200 text-xs sm:text-sm py-2 sm:py-2.5 border-b border-slate-800 relative z-50 overflow-hidden">
      <div className="w-full px-3 sm:px-6 lg:px-10 xl:px-12 2xl:px-16 flex flex-col sm:flex-row justify-between items-center gap-1.5 sm:gap-2">
        <div className="flex items-center gap-2 font-medium max-w-full overflow-hidden">
          {badgeText.length > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
              <Tag className="w-3 h-3 mr-1 text-amber-400" aria-hidden="true" /> {badgeText}
            </span>
          )}
          {textNode}
        </div>

        {(showBranches || showWhatsapp || showHelpline) && (
          <div className="flex items-center gap-3 sm:gap-4 text-xs font-semibold shrink-0">
            {showBranches && (
              <Link
                href="/branches"
                className="hidden md:flex items-center gap-1.5 text-slate-300 hover:text-amber-400 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>{branchesLabel}</span>
              </Link>
            )}

            {showBranches && showWhatsapp && (
              <span className="hidden lg:inline text-slate-700" aria-hidden="true">|</span>
            )}
            {showBranches && !showWhatsapp && showHelpline && (
              <span className="hidden md:inline text-slate-700" aria-hidden="true">|</span>
            )}

            {showWhatsapp && (
              <a
                href={`https://wa.me/${cleanWaDigits}?text=Hi%20Yellow%20Ribbon%20Travels`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 transition-colors bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-2.5 py-1 rounded-full"
                title="Instant WhatsApp Support"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 fill-brand-whatsapp" />
                <span>{whatsappLabel}</span>
              </a>
            )}

            {showWhatsapp && showHelpline && (
              <span className="hidden lg:inline text-slate-700" aria-hidden="true">|</span>
            )}

            {showHelpline && (
              <a
                href={`tel:${phone.replace(/\s+/g, "")}`}
                className="flex items-center gap-1.5 text-amber-400 hover:text-amber-300 transition-colors bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 px-2.5 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs tabular-nums"
              >
                <Phone className="w-3 h-3" aria-hidden="true" />
                <span>
                  {helplineLabel ? `${helplineLabel}: ${phone}` : phone}
                </span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
