# Yellow Ribbon Travels — Design System

## Brand Palette & Surfaces

- **Canvas**: Crisp light hospitality surfaces (`#ffffff` and warm off-white `#fffdf9` background wash) with `slate-900` / `slate-950` primary ink and `slate-600` secondary copy.
- **Primary Brand Accent**: Warm yellow/amber ribbon palette (`amber-400` / `amber-500` primary interactive highlights, paired with dark `slate-950` high-contrast button text or deep `amber-700` accents on light cards).
- **Secondary Accent**: Ocean/sky `cyan` (`cyan-600` / `cyan-700` / `cyan-50`) for trust badges, branch metadata, and admin status indicators. Purple/indigo gradients are excluded.
- **Card Discipline**: Single bordered container per card (`border border-slate-200 bg-white`), avoiding nested rounded boxes inside cards. Scrim overlays over destination photography are applied directly without nested glass frames.

## Typography

- **Primary Sans**: Local self-hosted `Plus Jakarta Sans` (`--font-sans`) via `next/font/local` WOFF2 assets (zero runtime Google Fonts network dependency).
- **Display Script**: Local self-hosted `Great Vibes` (`--font-script`) preserved exclusively for the iconic cursive `"Yellow Ribbon Travels"` hero signature and script accents.
- **Numeric Alignment**: `tabular-nums` applied on prices, durations, phone numbers, counts, and dashboard metrics.

## Motion & Mobile Ergonomics

- **Motion**: CSS transitions targeting composite properties (`transform`, `opacity`, `color`) rather than `transition-all`. Respects `prefers-reduced-motion: reduce` globally and pauses background HLS video offscreen.
- **Mobile-Native Rules**: `viewportFit: "cover"`, `hoverOnlyWhenSupported: true` in Tailwind config, `-webkit-tap-highlight-color: transparent`, `overscroll-behavior-y: none`, `touch-action: manipulation`, `dvh` admin shell height, and `16px` minimum coarse-pointer form input sizing to avoid iOS Safari auto-zoom.
