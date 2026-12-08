import AnnouncementBar from "@/shared/components/AnnouncementBar";
import Navbar from "@/shared/components/Navbar";
import Footer from "@/shared/components/Footer";
import FloatingWhatsApp from "@/shared/components/FloatingWhatsApp";
import { siteSettingService } from "@/modules/site-settings/service/site-setting.service";

export const revalidate = 60; // ISR cache revalidation every 60 seconds

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await siteSettingService.getSettingsMap();

  return (
    <div className="relative flex flex-col min-h-screen bg-gradient-to-b from-amber-50/40 via-white/80 to-cyan-50/40">
      {settings.announcement_banner_active === "true" && (
        <div className="print:hidden">
          <AnnouncementBar
            badgeLabel={
              settings.announcement_banner_badge !== undefined
                ? settings.announcement_banner_badge
                : "Offer"
            }
            bannerText={settings.announcement_banner_text}
            bannerLink={settings.announcement_banner_link}
            branchesLabel={settings.announcement_banner_branches_label || "8+ Global & Domestic Branches"}
            showBranches={settings.announcement_banner_show_branches !== "false"}
            whatsappLabel={settings.announcement_banner_whatsapp_label || "WhatsApp Support"}
            whatsappNumber={settings.whatsapp_number || settings.phone_primary}
            showWhatsapp={settings.announcement_banner_show_whatsapp !== "false"}
            helplineLabel={settings.announcement_banner_helpline_label || "24/7 Helpline"}
            phone={settings.phone_primary}
            showHelpline={settings.announcement_banner_show_helpline !== "false"}
          />
        </div>
      )}
      <Navbar />
      <main id="main-content" className="flex-grow print:p-0 print:m-0">{children}</main>
      <div className="print:hidden">
        <Footer />
      </div>
      <FloatingWhatsApp phone={settings.whatsapp_number || settings.phone_primary} />
    </div>
  );
}
