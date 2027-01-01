# Anti-slop UI rules

This is the highest-priority UI guidance for Hearth. It applies to pages, shared components, examples and every interaction state. It takes precedence over other UI specs, component defaults and third-party skills. Use the [UI spec](ui-spec.md) and [tokens](../src/app/tokens.css) for implementation details.

## Start with the task

Before adding anything, identify what the person came to see or do. Start with the content, the decision and the next action. Let alignment, spacing and reading order explain the rest. Review existing screens with the same test.

- **Delete first.** Remove a line if the person can still choose, act and recover just as well without it. Cut greetings, filler, repeated headings, feature summaries and instructions that narrate visible controls. Leave space empty when there is nothing useful to say.
- **Make labels do the work.** Name the object or action directly. Keep a visible field label. Give optional help at the point of need. Under 「記一筆」, omit 「在這裡新增一筆收入或支出」. Keep 「切換幣別不會換算原有紀錄。」 beside the currency choice.
- **Keep consequences visible.** State scope, privacy, irreversible effects and unusual constraints before the relevant decision. Never bury them in fine print, a tooltip or a message that disappears. Preserve accessible names and instructions when removing visual repetition.
- **Avoid walls of small text.** Use the project scale at its default size — 16 px body and 14 px for controls and necessary supporting text. Reserve smaller sizes for incidental marks such as sparse axis ticks. Never shrink labels, values, errors or instructions to fit. Cut, wrap or regroup first. Respect larger text settings and maintain contrast in both themes.
- **Say it once.** Put one message where the person can act on it. Avoid repeating the same result in a banner, inline message and toast. Use the same name for an action throughout its flow.

## Visual rules

1. Remove routine arrows from buttons. Keep directional symbols when direction is part of the action.
2. Use spacing, separate columns, or ordinary punctuation to separate words. Avoid middots (`·`) and inline bullets (`•`).
3. Remove uppercase, widely tracked eyebrow labels above content blocks.
4. Use flat neutral graphite by default, such as `#FAFAFA` in light themes and `#141415` in dark themes. Avoid cream backgrounds, decorative gradients, and tinted filler panels.
5. Avoid italicizing a single word for emphasis in a headline.
6. Remove sparkle icons. Keep icons unboxed by default and avoid repeated colored backgrounds or decorative frames behind them.
7. Reserve cards for distinct, self-contained objects. Group ordinary content with open layouts and negative space.
8. Exclude `quiet` from generated copy. Where the idea matters, consider `restrained`, `minimal`, or `sparse`.
9. Remove decorative section numbers such as `01`, `02`, and `03`. Preserve numbers that convey order, identity, or data.
10. Express status directly. Avoid pulsing green status dots.
11. Remove blurry glows and diffuse decorative shadows behind focal content and controls.
12. Exclude Instrument Serif from the type palette.
13. Remove colored accent strips from box and card edges. Preserve functional focus indicators.
14. Avoid rows of three icon-led cards. Group the information by its meaning.
15. Remove decorative pills above headlines.
16. Exclude `real` and its compounds, including `real-time`, from generated copy. Use a precise term such as `live`, `direct`, `measured`, or `hardware` when supported by the facts.
17. Never invent metrics, trends, or statistics. Use measured or supplied data. Show `—` for unavailable values. Use zero, such as `0 Hz`, for a known zero or defined idle state.
18. Avoid two-word prose sentences. Remove filler or express the point in a complete, natural sentence. Keep action labels concise.
19. Remove scroll-triggered section fade-ins. Content must be visible as it enters the viewport.
20. Remove dithering, film grain, noise overlays, and decorative mesh gradients.
21. Do not give every section a subtitle, every field a hint or every value a caption. Add one only when it changes a decision or prevents a mistake.
22. Avoid repeated separator lines and nested bordered panels. Start with spacing and alignment. Use subtle elevation or an occasional 1 px hairline only where a boundary clarifies grouping.

## Keep one source of truth

- Define theme, type, spacing, sizing, radius, focus, elevation and motion in shared tokens. Let each shared control own its appearance, states and input behavior. Use the same public props in examples and product screens. The same props, theme, scale and available space must produce the same result.
- Pages and workspaces arrange controls. Never reach into a child to hide its label, redraw its surface or override its internal spacing. When a use case is missing, extend the shared component first and show it in [the catalog](../src/app/ui/examples.tsx). Keep layout responsive without creating page-specific versions of the same control.
- Keep one visible surface per control. Avoid stacking borders, outlines and shadows around a selection or shortcut. Reserve a distinct ring for keyboard focus. Keep the field, label, help and error together in one layout cell so an error never displaces a neighboring field.
- Check the shared example and an actual use together. Cover intentional differences with named props and tests. Remove superseded styles and references as callers migrate. Review visual differences before updating baselines.

## Color and control consistency

- Choose color by meaning, emphasis by importance. Use blue for routine primary actions, green for approval or confirmed success, orange for caution, red for destructive actions or errors, and neutral tones for ordinary secondary actions. For example, 「儲存」 stays blue, 「核准加入」 uses green, 「還原預設」 uses orange when it replaces edits, and 「確認刪除」 uses red. Give only the leading action in a group a strong fill.
- Share semantic tokens for solid fills, foregrounds, subtle surfaces and necessary edges across buttons, badges, alerts, toasts, dialogs and field states. Keep inputs neutral at rest. Express selection, validation, progress and keyboard focus independently. Pair color with a label, shape or recognizable symbol.
- Keep category colors consistent between pickers, calendars, lists, charts and legends. A category color has no bearing on the save button or the validity of a field.
- Check default, hover, pressed, selected, focused, pending, disabled and invalid states where applicable in both themes. Aim for at least 4.5:1 for ordinary text and 3:1 for essential control boundaries and focus against adjacent surfaces. Check forced colors too.
- Use the same field sizes, label alignment and spacing for the same task across pages. Default to labels above controls, 6 px between a label and its field, 16 px between fields and 24 px between groups. Keep inline labels close to their controls. Align related fields, including pickers and number steppers. Stack them when space runs out. Aim for 44 × 44 px touch targets without overlap.

## Loading, empty states and recovery

Design these states for each affected region. Keep navigation, unrelated controls and previously confirmed content usable whenever possible.

| Situation | Expected behavior |
| --- | --- |
| First load | Use `PageStatus` when the whole page must wait. Use `Loading` for a local wait. Name what is loading once. Avoid flashing indicators on fast responses or delaying ready content. |
| Predictable layout, noticeable wait | Use a skeleton only when it reserves useful space for known rows, text or charts. Match the final layout in both themes. Keep placeholders static, hidden from assistive technology and out of the tab order. Announce loading once for the region. Never stack a skeleton and a spinner for the same wait. |
| Refresh or filter change | Keep the last confirmed view when safe. Mark the affected region busy. Keep its labels, scope and values together until the new result is ready. Ignore outdated responses. Never expose another account's data. |
| Confirmed empty | Use `EmptyState` after a successful read. Name what is absent. Offer one useful action if available. Avoid a second button when that action is already obvious nearby. |
| No matches | Preserve the query, period and filters. Offer a way to clear or adjust the constraint. Keep this distinct from an empty account. |
| Failure, timeout or lost access | Stop loading. Preserve safe drafts. Explain the next safe step and retry only the failed scope. Use the permission state for denied access. Never substitute zeroes, sample data or an empty success state. |

## Atomic actions and feedback

- Give immediate feedback on activation. While a write is pending, show progress at its trigger, prevent duplicate submission by click, tap or Enter, and block only conflicting actions. Keep the control in place.
- Treat one save as one outcome. Commit dependent changes together. Update related totals, lists and charts from the same confirmed state. If independent writes can succeed separately, identify what was saved, retain the rest and retry only unfinished work.
- Distinguish a rejected write from an unknown outcome. Recheck uncertain results before repeating a write that could create a duplicate. Reconcile optimistic changes with the confirmed result. Never announce success early.
- Keep drafts through validation failures, retries, panel changes and resizing. Protect unsaved edits before replacing or discarding them. Distinguish autosave, preview and explicit save where the difference matters.
- Show actionable errors beside the relevant field and focus the first invalid control. Keep recovery instructions available until resolved. Reserve toasts for brief outcomes or undo. Confirm destructive actions with the affected object and consequence.

## Before shipping

Check the actual flow with slow and failed requests, rapid repeat actions, empty data and long content. Test narrow screens, both themes, enlarged text, reduced motion, touch and keyboard. Keep focus visible above keyboards and sticky controls, restore it when a dialog closes, and provide alternatives to hover and drag. Verify that each status is announced once. Remove any remaining copy that only describes the interface.
