# Design basics

The few rules every page follows. Tokens live in `src/app/globals.css`; Tailwind turns each one
into utilities (`text-brand`, `border-line`, `bg-brand-soft` and so on).

## Colour

Use the token names for text, links and lines, never raw palette shades, so contrast stays at
WCAG AA (4.5:1 for normal text) everywhere. The E2E tests run axe on each main page and fail on
any contrast problem.

| Token | Value | Contrast on white | Use for |
|---|---|---|---|
| `ink` | stone-900 `#1c1917` | 17:1 | Headings, place names, primary text |
| `body` | stone-600 `#57534e` | 7.6:1 | Paragraphs |
| `muted` | stone-500 `#78716c` | 4.8:1 | Secondary text, counts, captions. The lightest text allowed |
| `line` | stone-200 `#e7e5e4` | (not text) | Borders, dividers |
| `brand` | orange-700 `#c2410c` | 5.2:1 | Links, scores, filled buttons and chips (white text on it is 5.2:1) |
| `brand-strong` | orange-800 `#9a3412` | 7.3:1 | Hover on brand |
| `brand-soft` | orange-50 `#fff7ed` | (background) | Tinted notice panels |

Avoid orange-600 and lighter for text, and stone-400 and lighter for text: they fail AA on
white. Lighter shades are fine for borders and hover outlines (`hover:border-orange-400`).
Status colours: green-700 for open, amber-700 for unknown hours, both AA on white.

## Type scale

Tailwind's default sizes, used like this:

| Role | Classes |
|---|---|
| Page title (one `h1` per page) | `text-3xl font-bold tracking-tight` (`sm:text-4xl` on hero and error pages) |
| Section heading (`h2`) | `text-xl font-semibold` |
| Label above a group | `text-xs font-semibold uppercase tracking-wide text-muted` |
| Body | `text-base text-body` |
| Small print, captions | `text-sm` or `text-xs`, `text-muted` |
| Score | `text-xl` (lists) or `text-3xl` (place page), `font-bold text-brand` |

Font: Geist (sans), loaded with `next/font`.

## Layout

- The root layout owns `<header>`, `<main id="main">` and `<footer>`. Pages render a container
  inside `<main>`, never their own `<main>`.
- Container: `mx-auto w-full max-w-6xl px-4 sm:px-6`, so page content lines up with the header
  and footer. Vertical padding `py-8 sm:py-12`.
- Grid: one column on phones; content plus a 300 px sidebar from `lg` (`lg:grid-cols-[1fr_300px]`).
  Card grids go to two columns at `sm` and three at `lg`.
- Every interactive element shows a focus ring when reached by keyboard (a global
  `:focus-visible` rule). The first Tab stop on every page is "Skip to content".
- Buttons: primary `rounded-full bg-brand px-4 py-2 font-medium text-white hover:bg-brand-strong`;
  secondary `rounded-full border border-line px-4 py-2 text-ink hover:border-orange-400`.
- Light theme only for now; a dark theme is a later design task.
