# Sparkplay design

The owner's app mocks (exported from the design file, 2026-11-02). The web app follows them.
Screens 1–9 are the kid app (phone first, dark); 10 is the parent dashboard and 11 the admin
console (desktop, light).

| #   | Screen                       | Built in                                             |
| --- | ---------------------------- | ---------------------------------------------------- |
| 1   | My Games                     | `/games`                                             |
| 2   | Design with Pixel            | `/games/[id]` (planning)                             |
| 3   | I have what I need           | `/games/[id]` (ready)                                |
| 4   | Building the sneak peek      | `/games/[id]` (building)                             |
| 5   | Sneak peek ends              | `/games/[id]` (sneak peek)                           |
| 6   | Launched game + small edits  | `/play/[id]` (+ `/play/[id]/game` full screen)       |
| 7   | Big change = new game        | `/play/[id]/tweak` (new-game offer)                  |
| 8   | Share with friends           | not built yet (needs friend codes + parent approval) |
| 9   | Out of games: ask a grown-up | `/games/[id]` (launch allowance used)                |
| 10  | Parent dashboard             | `/parent`                                            |
| 11  | Admin console                | `/admin`                                             |

## Kid app tokens (dark)

- Background `#0E1024`; surfaces `#1C1F3F`, `#2A2D4F`; border `#343968`
- Text `#FFFFFF`; muted `#B8BEDD`; dim `#8A90B8`
- Orange `#FF8A2B` (main action, text on it `#1A1206`), blue `#5B8CFF`, green `#7BE495`
- Lexend (body), Space Grotesk (headings); cards 16px radius, buttons 14px

## Grown-up tokens (light: parents and admin)

- Background `#F3F6FF`; cards `#FFFFFF`; border `#E6E9F2`; admin sidebar `#1B1F3B`
- Text `#1B1F3B`; muted `#545A7A`
- Blue `#2F5BEA` (main action), orange `#FF7A1A` (upgrade / count badges), green `#17703D` on `#A8E2C0`
- Fredoka (headings), Nunito (body); cards 20–22px radius, pill buttons
