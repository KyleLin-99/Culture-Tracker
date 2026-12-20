# Visual design: Forest floor + Underground

The app looks like the ground a culture grows in. Dark loam at night ("Forest floor"), oyster-cream at dawn ("Morning"), the same layout in both. Mockups: the "Culture Tracker redesign" canvas, Round 3 (chosen Dec 2026 after rounds of 3 and 5 directions).

## Ideas that carry the design

- **Soil layers.** The top of a screen is topsoil (`c.surface`): who you are, what this is, the main action. Going down, layers get darker (`c.strata[0..4]`), joined by a wavy edge (`SoilEdge`). On the culture screen, history sinks the same way: newest at the surface, older entries deeper, each with how many days back it was.
- **Mycelium links things.** Threads run under lists (`HyphaRail`) and between the "Needs you today" mushrooms (`GroundWithHyphae`). A chanterelle thread joins a culture to its parent in the recent list.
- **Lineage is roots.** `TreeList` draws the family tree as roots growing down from the first culture; the path to the culture you're looking at is the thick chanterelle root, other relatives branch off as thin hyphae. Every row is still a real list item you can tap (and a screen reader reads in order).
- **One chanterelle per screen.** `c.primary` fills exactly one button: the main job (Transfer, Scan, Save). Everything else is quiet.

## Tokens (`src/ui/theme.ts`)

Two palettes with the same keys, `dark` and `light`. Read the current one with `useTheme().c`; for StyleSheets use `makeStyles((c) => …)`. Never hard-code a color in a screen (the printed label preview and the camera frame are the only exceptions).

| Role | Dark | Light |
|---|---|---|
| Ground / topsoil / card | #1E1A15 / #26201A / #2A241D | #F4F0E8 / #EDE6D8 / #FFFDF8 |
| Text / muted | #F1E8D8 / #B7AA95 | #2F2419 / #6B5A49 |
| Chanterelle fill / link | #E8A13A / #E8A13A | #E8A13A (edge #A8661A) / #8E4F0B |
| Active (moss) | #A9C27F on #2F3A22 | #46652A on #E2EAD2 |
| Contaminated (rust) | #F29A80 on #3D221B | #A0381F on #F7E0D7 |

Every text/background pair and every meaningful edge is checked against WCAG 2.2 AA in `src/ui/__tests__/theme.test.ts` (text 4.5:1, edges 3:1). Add a pair there when you add a token.

Type: Fraunces for headings (`family.display`, `family.heading`), Work Sans for text (`family.body…`), JetBrains Mono for culture codes (`family.mono…`). All three are open-source Google Fonts loaded in `src/app/_layout.tsx`; set `fontFamily`, not `fontWeight`.

Dark or light follows the phone; people can choose in More › Appearance (stored on the device).

## Navigation

Tabs: **Home · Strains · [Scan] · Lab · More**. Scan is the raised chanterelle cap in the middle. Lab holds bench work (batches and runs, recipes, labels, trace, stats); More holds the lab and account (people, labs, settings, back office, account, feedback, about, appearance, sign out). Everything else opens on top of the tabs.

## Rules for screens

- One primary button; loading, empty, error (with "Try again" when it can reload) and offline states; targets at least 44 px (buttons 56).
- Anything that can't be undone asks first, in place (`ConfirmPanel`): retire, remove a note or photo, cancel an invite, change a role, turn off a share link, open or close sign-ups, sign out with unsent changes.
- Decorations are hidden from screen readers; meaning never lives only in a drawing or a color.
