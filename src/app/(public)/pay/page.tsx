import PayOnlinePortal from "@/modules/payments/components/PayOnlinePortal";
import Breadcrumbs from "@/shared/components/Breadcrumbs";

export const metadata = {
  title: "Pay Online with Razorpay",
  description:
    "Secure online payments for holiday packages, flight tickets, hotel deposits, and custom itineraries via Razorpay. Supports UPI, Cards, NetBanking with instant GST receipts.",
  alternates: { canonical: "/pay" },
};

export default function PayPage() {
  return (
    <div className="w-full max-w-[1920px] 2xl:max-w-[2160px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 2xl:px-16 py-8 sm:py-12 space-y-8 sm:space-y-12">
      <Breadcrumbs items={[{ label: "Pay Online (Razorpay)" }]} />
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <h1 className="text-4xl sm:text-5xl font-black text-slate-950 tracking-tight">
          Pay Online via Razorpay
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          Pay deposits, advance bookings, or settle your balance using UPI, Credit/Debit Cards, or NetBanking directly through our verified Razorpay gateway.
        </p>
      </div>

      {/* Main Payment Portal */}
      <PayOnlinePortal />
    </div>
  );
}
