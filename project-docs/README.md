# UNIC — Project Context

This folder collects cross-cutting project documentation for ongoing design, 3D asset review, and native Android work. The production Worker/Mini App source remains in the existing repository structure; do not replace it with these documents.

## Documents

- [Stage A visual integration map](design/UNIC_StageA_Visual_Integration_Map.md) — provisional placement guidance; Stage A is not approved.
- [Figma design brief](design/UNIC_Figma_AI_Design_Brief.md) — design goals and constraints.
- [3D Blender brief for Claude](3d/UNIC_3D_Blender_Brief_for_Claude.md) — asset requirements and export expectations.
- [Stage A v3 archive checksum](3d/UNIC_3D_Library_StageA_Review_v3.zip.sha256) — SHA-256 reference for the v3 archive. The archive itself was not present among accessible Library files at upload time.
- [Native Android specification](android/UNIC_ANDROID_NATIVE_TZ.md) — requirements for the native Android client.

## Current design decisions (2026-12-07)

- Main-screen visual direction: Orb / Dark, with Hybrid / Emotional Glass material language.
- Main-screen A1.x image-generation iterations are paused; A1.4–A1.7 are references, not approved production layouts.
- Final implementation polish list: calm navy background; remove bright diagonal light trails; remove duplicate decorative sphere from lesson card; improve glass transparency/reflections/depth; rebalance vertical spacing; keep bottom navigation to exactly three tabs: Расписание, Сессия, Настройки.
- Session section: зачёты and экзамены separately. “О нас” belongs inside Настройки. Map is postponed.
- Do not modify Mini App main, Android production code, Worker, or Figma until the user explicitly approves implementation.
- Stage A v3 exists and its reported 140 checksums were verified by the project workflow; A/B/C asset choice remains open. Do not repeat Stage A v3 work or begin Stage B before approval.
- Preserve schedule correction: group Р-11, 05.12.2026 first pair — практика «Социальная психология», room 1-22, Демидова И.Н.

## Repository safety

- Never commit secrets, tokens, private keys, keystores, personal timetable/course files, local caches, build outputs, or private account identifiers.
- Keep existing Worker/Mini App source structure intact.
- Treat visual integration measurements as provisional unless measured from actual Figma frames.
