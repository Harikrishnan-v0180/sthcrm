---
name: Luminous Analytics
colors:
  surface: '#fcf8ff'
  surface-dim: '#dbd8e5'
  surface-bright: '#fcf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f2fe'
  surface-container: '#efecf9'
  surface-container-high: '#e9e6f3'
  surface-container-highest: '#e4e1ed'
  on-surface: '#1b1b23'
  on-surface-variant: '#464555'
  inverse-surface: '#302f39'
  inverse-on-surface: '#f2effb'
  outline: '#767586'
  outline-variant: '#c7c4d7'
  surface-tint: '#4849da'
  primary: '#4343d5'
  on-primary: '#ffffff'
  primary-container: '#5d5fef'
  on-primary-container: '#faf7ff'
  inverse-primary: '#c1c1ff'
  secondary: '#a7391e'
  on-secondary: '#ffffff'
  secondary-container: '#fd7958'
  on-secondary-container: '#6e1500'
  tertiary: '#006733'
  on-tertiary: '#ffffff'
  tertiary-container: '#008343'
  on-tertiary-container: '#e2ffe4'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c1c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2e2bc2'
  secondary-fixed: '#ffdad2'
  secondary-fixed-dim: '#ffb4a2'
  on-secondary-fixed: '#3c0700'
  on-secondary-fixed-variant: '#862208'
  tertiary-fixed: '#6bfe9c'
  tertiary-fixed-dim: '#4ae183'
  on-tertiary-fixed: '#00210c'
  on-tertiary-fixed-variant: '#005228'
  background: '#fcf8ff'
  on-background: '#1b1b23'
  surface-variant: '#e4e1ed'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: '1.3'
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '500'
    lineHeight: '1.6'
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-caps:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1'
    letterSpacing: 0.05em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '700'
    lineHeight: '1.2'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-padding: 24px
  card-gap: 20px
  section-margin: 32px
  inner-component: 12px
---

## Brand & Style

This design system is built on a "Soft Tech" aesthetic, blending the precision of enterprise SaaS with the approachability of modern lifestyle applications. It prioritizes clarity and high-velocity data processing through a **Modern Corporate** lens with **Glassmorphic** accents.

The visual narrative is defined by "breathing room"—generous whitespace, extreme corner radii, and a sophisticated interplay between flat surfaces and translucent overlays. It aims to evoke a sense of calm intelligence, making complex sales data feel manageable and inviting. The user should feel empowered and focused, supported by a UI that feels responsive and high-end.

## Colors

The palette is anchored by a sophisticated **Electric Indigo** (Primary) and a high-energy **Sunset Orange** (Secondary) used for action-oriented highlights and data emphasis. 

- **Primary (#5D5FEF):** Used for primary buttons, active states, and key data visualizations like the growth doughnut chart.
- **Secondary (#FF7A59):** Reserved for high-priority calls to action, growth indicators, and "hot" data points.
- **Success (#2ECC71):** Employed for positive trend lines and "New" status badges.
- **Background (#F4F7FE):** A cool-toned, soft grey that provides depth and allows white cards to "pop" effectively.
- **Text:** High-contrast charcoal for headings, with a softened slate for secondary metadata to maintain a clear visual hierarchy.

## Typography

The design system utilizes **Plus Jakarta Sans** across all levels to achieve a clean, modern, and slightly geometric feel. The type scale is optimized for dashboard readability, using tight letter spacing for large headings to maintain a compact, "designed" appearance.

- **Headlines:** Use Bold (700) weights to establish clear section boundaries.
- **Data Points:** Use Semi-Bold (600) for numeric values in cards to ensure they are the first thing a user sees.
- **Body Text:** Uses a mix of Regular (400) for general content and Medium (500) for interactive elements.
- **Labels:** Small, often muted colors, used for axes and secondary metadata.

## Layout & Spacing

The layout follows a **Fluid Grid** philosophy with fixed margins to ensure consistency. 

- **Grid:** A 12-column grid system is used for desktop, collapsing to 1 column for mobile.
- **Margins & Gutters:** External margins are set to 32px to give the dashboard a "contained" feel. Internal gutters between cards are fixed at 20px.
- **Safe Areas:** Cards utilize 24px of internal padding to ensure content does not feel cramped against the rounded corners.
- **Reflow:** On Tablet, 3-column widgets stack into 2-columns; on Mobile, all widgets transition to a single-column vertical scroll with reduced horizontal padding (16px).

## Elevation & Depth

Hierarchy is established through a combination of **Tonal Layering** and **Glassmorphism**.

1.  **Base Layer:** The soft grey background (#F4F7FE) acts as the canvas.
2.  **Surface Layer:** White cards use a very subtle, diffused shadow (0px 4px 20px rgba(0,0,0,0.03)) to appear slightly lifted.
3.  **Accent Layer (Glassmorphism):** The "AI Assistant" and specific floating overlays (like the search bar or special prompts) use a high-blur backdrop filter (20px-30px) with a semi-transparent dark or light fill. This creates a "premium" focus area that sits above the standard data widgets.
4.  **Interactive Elements:** Buttons and active states utilize a stronger shadow on hover to simulate physical tactility.

## Shapes

The shape language is defined by extreme **Roundedness**. This softens the "data-heavy" nature of the product.

- **Cards:** Use `rounded-xl` (1.5rem / 24px) to create a friendly, modern container.
- **Buttons & Inputs:** Use `rounded-lg` (1rem / 16px) for a consistent "squircle" feel.
- **Search Bar:** Fully pill-shaped (rounded-full) to distinguish it as a global utility.
- **Icon Enclosures:** Small utility icons (like filters or expanders) sit within circular or highly rounded square containers.

## Components

- **Cards:** Standard white background with 24px padding. Titles are Headline-sm with 16px bottom margin.
- **AI Assistant Card:** Dark-themed glassmorphism. Background should be a deep navy/charcoal with a subtle gradient and a backdrop-blur. The "Analyze" button inside should use the Primary Indigo.
- **Buttons:**
    - *Primary:* Solid fill (#5D5FEF) with white text, 16px padding.
    - *Iconic:* Ghost buttons with 1px light borders or soft grey backgrounds.
- **Status Chips:** Lightly tinted backgrounds with darker text (e.g., Light Green background for "New" text).
- **Data Visualizations:** 
    - Progress bars use rounded caps.
    - Charts should utilize the Primary, Secondary, and Tertiary colors with smooth, curved line-work (no sharp angles).
- **Input Fields:** Search bars and dropdowns should have a subtle 1px border (#E0E0E0) and use the `body-md` typography.