# Contributing to LAZER Tools

Thanks for helping. This project is part of [vorhand.co.uk](https://www.vorhand.co.uk); this repository is the standalone LAZER Tools bundle.

## Ground rules

- **Client-side only.** No backend, database, paid API, environment variables or file uploads.
- **No tracking.** No analytics, ads or cookies. `localStorage` only for favourites/recent/scores/settings.
- **Lightweight and smooth** on phone and desktop. No heavyweight frameworks or blur/shadow effects that repaint on scroll.
- **Genuinely functional.** No stubs or placeholders. Every item gets a unique icon, a plain-English description, how-to steps and an example, and is logged to a proper browsable category.
- **Licence-clean.** Copy only licence-compatible code/text with attribution in `THIRD-PARTY-NOTICES.md`; otherwise write a clean-room version inspired by how good projects work. Never copy GPL/CC-BY-SA/CC-BY-NC/unlicensed material.
- Clearly label anything that needs an internet connection; it must only connect on an explicit user tap.

## Workflow

1. Fork and branch.
2. Make the change; keep modules lazy-loaded.
3. Run `npm test` (syntax, counts, referenced files) and click through the changed item on a narrow phone width and desktop width — no overlaps, clipping or squashed aspect ratios, and shelf/card clicks must actually open.
4. Open a pull request describing what changed and how you tested it.

## Reporting bugs / ideas

Use the Submit feedback / bug / idea button on the live site, or open an issue with the page, item name, device/browser and what happened.
