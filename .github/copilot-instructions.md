# Dantha Capital UI/UX Standards

Build all Dantha Capital interfaces around Apple Human Interface Guidelines and the principles of Clarity, Deference, and Depth.

## Typography and numbers

- Prefer the native system font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif`.
- Use `font-variant-numeric: tabular-nums` for Rupiah balances, transaction amounts, chart percentages, and other changing numeric values.
- Keep type hierarchy clear, legible, and consistent with native iOS and macOS controls.

## Color, surfaces, and materials

- Use a Dark Mode foundation: `#000000` for the base, `#1C1C1E` for inset grouped cards and lists, and `#2C2C2E` for nested surfaces.
- Pink/Rose (`#ec4899`, `#f43f5e`, `pink-500`, `rose-500`) is the primary interactive accent. Do not use purple, indigo, or violet accents.
- Use thin `0.5px`–`1px` separators such as `border-white/10`; prefer continuous rounded corners (`16px`–`20px` cards and sheets, `10px`–`12px` list rows).
- Avoid heavy drop shadows. Use layered contrast and thin borders to establish hierarchy.
- Use translucent materials such as `backdrop-blur-xl bg-zinc-950/75` for navigation bars, headers, and modal surfaces.

## Adaptive layouts

- Mobile iOS (<768px): use a large title navigation bar that condenses while scrolling, a translucent bottom tab bar for the primary Ringkasan, Transaksi, Agenda, and Tanya Masacika destinations, and touch targets of at least `44px` square. Do not use a hamburger menu.
- Mobile forms and chat/settings panels should use bottom sheets with a visible grabber and safe-area-aware spacing.
- Desktop macOS (>=768px): use a split view with a translucent left sidebar for account balance summaries, primary navigation, API key settings, and logout. Keep the central workspace spacious for charts, inset grouped lists, and Masacika.
- Keep compact controls integrated into desktop toolbars and preserve keyboard accessibility on both platforms.

## Components and motion

- Use Lucide line icons consistently with `strokeWidth={1.75}`.
- Keep one clear pink/rose primary action per view.
- Use a restrained spring-like transition curve, `cubic-bezier(0.22, 1, 0.36, 1)`, for tab changes, sheets, and swipe-to-reply interactions.
- Preserve reduced-motion preferences, visible focus states, and sufficient contrast.
