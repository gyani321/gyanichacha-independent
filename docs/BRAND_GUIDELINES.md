# GyaniChacha brand guidelines

Phase 7.2 · 18 December 2026

The [owner's reference](design-references/gyanichacha-brand-reference.png) sets the visual direction. Use an ivory reading surface, a clear dark-green action, fine rules and generous space around type. Reserve the full-width photographic treatment for the public introduction.

## Identity and artwork

Keep GyaniChacha in Latin letters in both locales. Use the full lockup on light headers and the monochrome treatment on the deep forest footer. Keep its aspect ratio, with clear space around the book. The compact mark fits collapsed navigation and previews. Use the original WebP as a decorative background. All copy, links and focus indicators remain HTML. Keep the books in the lower right on small screens.

| File under public/assets/brand | Application | Source and licence |
| --- | --- | --- |
| academic-hero.webp | Responsive background and social preview, 1644 × 676 | Owner-supplied generated concept |
| gyanichacha-logo.png | Horizontal wordmark, 1086 × 199 | Owner-supplied generated concept |
| brand-icon.png | Book mark, 512 square, touch icon and legacy icon URL | Owner-supplied generated concept |
| favicon.ico | Browser tab | Owner-supplied brand package |

The owner approved these files for this project. The [asset notes](../public/assets/brand/README.txt) provide no separate redistribution licence or trademark clearance. Keep the reference out of the rendered UI. No stock photography, external image service or new illustration is involved.

## Type

- Lora Variable 400–700, normal and italic, sets editorial headings and the class-range emphasis. Its available weights cover both the large name and smaller headings. Libre Baskerville and DM Serif Display were alternatives considered.
- Inter Variable 100–900 sets body text, controls, tables and application headings. It keeps the existing compact interface metrics without adding Manrope or a second Latin sans.
- Noto Sans Devanagari Variable 100–900 supplies Hindi glyphs. Use normal letter spacing and a taller line box for matras. Keep English and Hindi layouts flexible.
- Fontsource packages provide local WOFF2 files with unicode ranges and swap display. Lora 5.3.1, Inter 5.3.1 and Noto Sans Devanagari 5.3.2 use SIL Open Font License 1.1. See the LICENSE file in each installed @fontsource-variable package.

## Colour and contrast

Use the semantic variables in [tokens.css](../src/styles/tokens.css). The table omits the common `--color-` prefix.

| Token | Value | Use |
| --- | --- | --- |
| brand | #193629 | Primary actions |
| brand-strong | #112219 | Deep forest, footer, hover |
| canvas | #F5F0E6 | Warm ivory workspace |
| accent | #A66B40 | Antique copper rules and accents |
| brand-soft | #E4E8D9 | Muted sage panels and selected rows |
| ink | #191C18 | Charcoal ink |
| surface / surface-muted / surface-raised | #FFFDF8 / #F1EDDF / #FFFFFF | Reading surfaces |
| ink-soft / muted | #343C33 / #535C52 | Supporting copy |
| border / border-strong | #D8D3C4 / #8E907F | Dividers and controls |
| accent-strong / accent-light / accent-soft | #874922 / #EFAE77 / #F6E6D4 | Copper text and CTA, dark-surface emphasis, tints |
| on-brand / on-accent | #FFFDF8 / #FFFFFF | Reversed text |
| focus / highlight | #874922 / #FFDFB5 | Keyboard outline and selection |

Solid colour contrast ratios from relative luminance are 15.15 for ink on ivory, 6.12 for muted on ivory, 12.90 for on-brand on forest, 6.87 for surface on strong copper, 5.60 for strong copper on sage and 8.68 for light copper on deep forest. White on antique copper gives only 4.38. Use the stronger shade for buttons with small labels. Check photographs at each crop separately.

## Content and interaction

Class previews illustrate four age-specific experiences. Catalogue coverage varies by board, class and subject. Keep the authorized staging notice visible and use demonstration labels for sample interfaces. Never publish student records, simulated performance claims, payment offers or child registration invitations. Use real destinations and native controls, visible keyboard focus and reduced-motion support.
