# UNIC Main Screen — Final Polish Notes

**Date:** 2026-12-07  
**Status:** direction selected; implementation not yet approved.

## Visual direction

- Primary direction: Orb / Dark.
- Material language: Hybrid / Emotional Glass.
- Use the A1.4–A1.7 generated screens as visual references only. None is a final production specification.
- Image-generation iterations A1.x are paused. Do not generate A1.8+ unless the user explicitly reopens that work.

## Preserve

- Deep navy background and restrained blue accents.
- Main Orb with thin orbit ring inside the date/hero card.
- Overall hierarchy and functional structure of the A1.x main screen.
- Glass-like bottom navigation.
- Exactly three bottom tabs: Расписание, Сессия, Настройки.

## Final implementation changes

1. Background: remove bright diagonal light trails; retain restrained, soft local blue glow and depth.
2. Lesson card: remove the duplicate decorative sphere/orb from the right side.
3. Glass materials: improve actual translucency, layered depth, restrained reflections/refraction and edge highlights. Avoid opaque blue gradients that merely look luminous.
4. Layout: rebalance vertical spacing so the lower screen does not feel accidentally empty. Do not fill space with invented widgets, lessons or decoration.
5. Navigation: retain three tabs and clear active state; slightly reduce visual heaviness while preserving touch targets.
6. Telegram header: preserve platform-required behavior while integrating UNIC branding carefully.

## Product/navigation decisions

- Session section contains separate categories for зачёты and экзамены.
- “О нас” belongs inside Настройки, not in bottom navigation.
- Map is postponed.
- Do not add a fourth tab.
- Do not restore removed/unused user or class-monitor schedule editing.

## Data invariants

For group Р-11, 05.12.2026 first pair remains:
- Социальная психология
- Практика
- ауд. 1-22
- Демидова И.Н.

## Approval gate

Do not edit Mini App main, Android production UI, Worker or Figma until the user explicitly approves implementation. First prepare an implementation plan and identify exact files/components that would change. Do not silently treat an AI-generated mockup as an approved design.

## 3D Stage A

- Stage A v3 is already completed; do not repeat its work.
- The A/B/C asset choice remains open.
- Stage B must not start before explicit approval.
- The available Library contained the v3 archive SHA-256 file but not the actual ZIP bytes at the time these GitHub docs were uploaded. Checksum reference: 5ae5466df843265fafad526207de6d7b6d82e89dba6f2f40e641816e7bc2884b.
