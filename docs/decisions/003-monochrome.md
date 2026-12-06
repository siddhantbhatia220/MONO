# ADR 003 — Pure Monochrome Design

## Status
Accepted

## Date
2026-07-12

## Context
Every productivity app uses color for status, priority, categories, and branding. MONO needed a visual identity decision.

## Options Considered

### Option A: Full Color Palette
Blue for links, red for errors, green for success, category colors, priority colors.

**Problems:**
- Requires constant maintenance as features grow
- Colors look inconsistent across dark/light modes
- High accessibility burden (contrast ratios per combination)
- Trend-driven — looks dated in 3 years

### Option B: Accent Color System
Monochrome base with one accent color (e.g., blue).

**Problems:**
- Still requires maintaining brand color decisions
- Accent colors often feel arbitrary
- Limits future theming options

### Option C: Pure Monochrome (Chosen)
Black, white, and grayscale only. No exceptions.

**Advantages:**
- Timeless — works in any context, any culture
- Perfect accessibility (monochrome passes all contrast requirements)
- Zero cognitive load on color decisions
- Elegant in both light and dark mode (simple inversion)
- Forces hierarchy through weight, size, and spacing — teaching better design instincts

## Decision
Pure monochrome. The design token system contains only `#ffffff`, `#000000`, and 10 shades of gray.

## Implementation
```css
--color-white:    #ffffff
--color-black:    #000000
--color-gray-50 to --color-gray-900: 10-stop grayscale
```

Priority is expressed through **weight** (Critical = solid black fill, Low = light gray).
Status is expressed through **opacity** and **strikethrough**.
Tags use gray fills with varying weight.

## Consequences
- Any AI tool working on this codebase must not add color
- Dark mode is a simple palette inversion (no separate color decisions needed)
- The constraint forces creative solutions through typography and spacing
- Future "themes" would be alternative grayscale palettes, not color themes
