# Sharing games between families (design)

Roadmap package F2 (`docs/ROADMAP.md`, Phase F). Status: **draft for Matt, waiting on gate G6**
(Matt and the privacy lawyer). Nothing here is built. F3 builds it once G6 approves this design,
or a changed version of it.

Mock: screen 8 (`docs/design/08-friends.png`). Rules it must keep (`CLAUDE.md`, `PLANNING.md`):
no free-text chat between players, no personal data inside games, no real people or franchises,
parents approve friends, preset reactions only, "when unsure, flag it rather than allow it".

## 1. What sharing is, in one paragraph

A kid can share a **launched** game with friends their parent approved. Friends are kids in other
families who the kid knows in real life: they swap a code in person (or their parents do), and
**both parents** approve before anything is shared. A shared game is reviewed for safety first and
friends always play the reviewed version. Friends can play it and leave one **preset reaction**
("Awesome game!"); they cannot type, talk or send anything else. Sharing is **off until a parent
turns it on**, and a parent can end any friendship or stop any share at any time.

## 2. Principles

1. **Off by default.** A kid's account shares nothing until their parent turns sharing on for that
   kid (UK Children's Code, "high privacy by default").
2. **Real-life friends only.** There is no search, no directory, no "people you may know", no
   public gallery. The only way to find another kid is a code passed outside the app.
3. **Two parents, every friendship.** Each side's parent approves. Neither parent learns the
   other parent's name or email.
4. **Nothing to say but presets.** Reactions are a fixed list of kind words and icons. No text,
   voice, drawing or picture goes from one kid to another.
5. **Share the game, not the kid.** What crosses between families is the game and a friend name
   (section 7). Never conversations, ages, emails, voices, activity or location.
6. **Reviewed before shared.** Every version a friend can open has passed the share review
   (section 6). Unsure means a person looks, and the game waits.
7. **Easy to undo.** Removing a friend, stopping a share or pausing all sharing works at once
   and needs no reason. The other side sees the game or friend simply go away.
8. **No pressure.** No counts of likes, no streaks, no "your friend is waiting" nudges, no
   leaderboards across friends, no notifications outside the app.

## 3. Who sees what (roles)

| Who                          | Can                                                                                                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kid (maker)                  | See their own friend code and game codes; enter a friend's code; ask to share a launched game; see which friends played it and their reactions                          |
| Kid (friend)                 | Play games friends shared; leave or change one preset reaction per game; tell a grown-up something is wrong ("Something's not right" button)                            |
| Parent                       | Turn sharing on or off per kid; approve or decline friend requests; remove friends; stop any share; optionally approve each share; see every share and reaction; report |
| Other family's parent        | Sees only the friend name, the hero picture and the games shared with their kid                                                                                         |
| Trust and safety (AGENTS.md) | Review held games and reports; pause sharing for a game, a kid or a family while it investigates; humans decide bans and anything about a child's safety                |

## 4. Codes

There are two codes, both made of random characters, never built from a name:

- **Friend code**, one per kid, for example `KITE-7Q4M`. Shown on the Friends screen and in the
  parent area. A parent can make a new one at any time (the old one stops working; existing
  friends stay).
- **Game code**, one per shared game, for example `DRGN 4821` in the mock. A shortcut to one game:
  it opens the game for the maker's approved friends, and for anyone else it starts a friend
  request to the maker (so a kid only needs to remember one code).

Code rules:

- 8 characters from an alphabet without look-alikes (no `0/O`, `1/I/L`, `5/S`), about 10^11
  codes, shown as two groups of four. The mock's title-like first half (`DRGN`) would make codes
  guessable, so the first group is random too, with a short word from a fixed kid-safe list as an
  option if testing shows kids can't copy random letters.
- **A code never opens anything by itself for a stranger**: a valid code from a non-friend only
  creates a request that both parents must approve. Guessing a code gains nothing.
- Wrong codes are limited (for example 5 a day per kid, 20 per family), and many wrong tries
  from one family go on the admin page.
- Codes are typed or said (voice input already runs on the device). The kid app has **no share
  sheet**: "Send to a friend" in the mock becomes "Show my grown-up", which puts the code in the
  parent area where the parent can text it from their own phone. A share sheet on a kid's device
  would hand the code (and the kid) to other apps.

## 5. Flows

### 5.1 Turning sharing on (parent)

Parent area, kid's page: "Let Ava share games with friends" (off). Turning it on shows what is
shared and what never is (section 7), in plain words, and records the parent's consent with a
time and the text version shown. Whether this needs its own verifiable consent, beyond the
sign-up consent, is a lawyer question (section 10, Q1).

Options under it:

- **Ask me before each game is shared** (off by default; on, each share waits in "Needs your OK"
  like launches do today).
- **Pause all sharing** (keeps friends, hides every shared game both ways until turned back on).

### 5.2 Becoming friends

1. Ava types Sam's friend code (or a game code of Sam's) on her Friends screen.
2. Ava sees "Ask your grown-up to say yes" and the request shows as **Waiting** (as in the mock).
   Ava sees nothing about Sam yet: not his friend name, not his picture.
3. **Ava's parent** gets it in "Needs your OK": "Ava wants to be friends with the kid whose code is
   KITE-7Q4M. Only say yes if Ava knows this child in real life." Yes or no.
4. Then **Sam's parent** gets the same: "A child (Ava's friend name) wants to be friends with Sam."
   Yes or no.
5. When both say yes, each kid sees the other's friend name and hero picture under "Your friends".
   If either says no or nobody answers in 14 days, the request quietly expires. The other side is
   never told "declined".

Limits: up to 30 friends per kid and 5 open requests at a time (tunable). A parent can remove a
friend at any time from the parent area; a kid can't remove friends themselves (a fight at school
shouldn't be a click). Siblings in the same family see each other's launched games with no
request, since one parent owns both accounts.

### 5.3 Sharing a game

1. On a launched game, the kid taps **Share with friends**. Drafts and sneak peeks can't be shared
   (PLANNING.md, "Sneak peek ... not shareable").
2. If the parent asked to approve each share, it waits for them.
3. The **share review** runs (section 6). Usually seconds; a hold waits for a person, and the kid
   sees "Pixel is checking your game before friends can play it".
4. When it passes, the game appears on every friend's Friends screen ("Sam shared Dragon Star
   Dash") and its game code is shown. A game is shared with all of the kid's friends; picking
   friends per game is left out for the youngest kids' sake (section 11, M4).
5. The kid can stop sharing at any time; the game leaves friends' screens at once.

### 5.4 Playing a friend's game and reacting

- The game opens in the same sandboxed frame on the separate game domain as the kid's own games
  (PLANNING.md, "Separate game domain"). Shared games are never "edited" or "remixed" by friends
  (remixing is Phase 3 and needs its own design).
- After playing (or from the game's card), the friend can pick **one** reaction. Picking another
  replaces it. Proposed list, all kind or neutral, each an icon plus words that Pixel can read
  aloud:

  | Icon | Words                 |
  | ---- | --------------------- |
  | ⭐   | Awesome game!         |
  | 😂   | So funny!             |
  | 🏆   | I won!                |
  | 🦸   | Love your hero!       |
  | 🌍   | Cool world!           |
  | 🔁   | I played it again!    |
  | 💪   | Tricky! I kept trying |
  | ✨   | Make another one!     |

  No negative presets (no "boring", no thumbs down): an unkind preset is still unkind, and the
  maker can't answer back.

- The maker sees, per game: which friends played it, and their reaction. No totals across
  friends, no scores and no time played. The mock's "52 stars" line is dropped for the first
  version (section 11, M5).

### 5.5 Something's not right

- Every shared game and every friend has a **Something's not right** button for kids. It asks
  nothing in words: tapping it tells the kid "Thanks for telling us. A grown-up will look at it",
  hides the game from that kid, and puts a report in their parent's area and the admin queue.
- Parents can report a game or a friend with a short choice of reasons.
- Trust and safety can pause sharing for a game, a kid or a whole family at once while it looks
  (AGENTS.md: it "pauses sharing while it investigates"). A paused game disappears from friends'
  screens; the maker is told only "Your game is resting for now".

## 6. Safety review of shared games

A launched game has already passed QA and Pixel's checks on the way in, but those were checks
that it is fit for **the kid who made it**. Sharing puts it in front of other children, so each
version is checked again before any friend can open it.

### 6.1 What is checked (automatic)

| Check                | How                                                                                                                                                                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title and every text | The title (already checked by `checkGameName`) plus every string that can appear on screen (manifest texts, script strings, win and lose lines) through personal-info removal and the same kind-words check                                                                                           |
| Pictures in the game | The shipped check (`pnpm qa --shipped`) already opens the build; it saves frames from start, mid-play and the end screen, and a picture model checks them for scary or adult content, real people, franchise look-alikes, and visible personal details (names, schools, numbers drawn into a texture) |
| Made art             | Every made hero, thing, land, backdrop and sky picture in the build was checked when made; the review confirms each one carries a passed check and re-checks any that predates the current check                                                                                                      |
| The making of it     | Any unreviewed safety event (refuse, flag, personal-info, wellbeing) in that game's Pixel conversations or edits holds the game for a person                                                                                                                                                          |
| Locked down          | Static QA (no network, links, storage of personal data, `eval`) on the exact bundle that will be served; a shared game must also have no test API (already proven by the production-build test)                                                                                                       |
| Same as reviewed     | The review is tied to the bundle's content hash. Friends are served only a version whose hash passed review                                                                                                                                                                                           |

Results: **pass** (shared at once), **hold** (a person decides, in the admin moderation queue,
target same day in beta), or **not shareable** (the kid is told kindly that this one can't be
shared, with a reason fit for a child, such as "it has a real person's name in it"; the parent sees
the reason in the parent area).

Whatever the check can't decide is a hold, never a pass.

### 6.2 Versions

- Friends play the **newest reviewed** version. A small edit after sharing makes a new version
  that is reviewed before it replaces the old one for friends; until then friends keep the old
  one.
- The automatic rollback (`apps/web/src/activity/rollback.ts`) only moves to an earlier version
  that also passed share review; if none did, the game stops being shared until a version passes.
- A takedown (by trust and safety, the maker's parent, or the maker) removes the game from every
  friend at once. The build stays in the maker's account unless trust and safety removes it.

### 6.3 Measuring the review

Before F3 ships, a share-review benchmark like `pnpm pixel:safety`: games planted with each kind of
problem (a typed full name in a sign, a look-alike of a famous character, a scary picture, a
phone number in a texture) and clean games, with the catch rate and false holds written to
`benchmark/`. Target: catches every planted problem; holds under 10% of clean games.

## 7. What data crosses between families

**Crosses, and only to approved friends:**

| Data                         | Why                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| Friend name                  | So kids know who is who. Set by the parent, first name or nickname, no surnames, checked like a game name |
| Friend picture               | The kid's chosen hero picture, or a coloured letter (as in the mock). Never a photo                       |
| Shared games                 | The reviewed bundle, its title, title card and thumbnail                                                  |
| "Played it"                  | Yes or no per friend per game, shown to the maker                                                         |
| One preset reaction per game | A preset id, never text                                                                                   |

**Never crosses:** parent names and emails; the kid's age, real name beyond the friend name, or
which other friends they have; Pixel conversations, voice, specs, plans, pictures not in a shared
game; games not shared; scores, play time, play signals, device, location, school; safety events.

**Inside the game:** the game itself carries no personal data (CLAUDE.md), and a friend's play
sends nothing to the maker's family except "played it" and the reaction. Play signals from a
friend's play are counted per game and version, as today, and stay with Sparkplay.

**Parents see** the same as their kid plus the friend code that was used and the date the
friendship started. Neither parent can contact the other through Sparkplay.

**Deletion:** when a friendship ends, the friend loses the shared games and their reactions are
deleted. When a kid's account is deleted, all their friendships, shares and reactions go with it,
and their games leave every friend's screen. Codes are not reused.

## 8. Data model sketch (for F3, not final)

All in `apps/web/src/db/schema.ts`, new tables only (no breaking change):

- `kids.friendName`, `kids.sharingOn` (and the consent record: who, when, which text version).
- `friend_codes` (kid, code, made at, retired at).
- `friend_requests` (from kid, to kid, code used, from-parent answer, to-parent answer, expires at).
- `friendships` (kid a, kid b, started at, ended at, ended by): kid a < kid b so each pair is one
  row.
- `shares` (game, shared at, stopped at, stopped by), `game_codes` (game, code).
- `share_reviews` (version, bundle hash, result, reasons, reviewed by: check or person, at).
- `reactions` (game, from kid, preset id, at; one row per game and friend).
- `share_reports` (game or friend, from kid or parent, reason, status, handled by).

Access rule, one place in code and tested: a kid can open another family's game only if a live
friendship exists, sharing is on for both kids, the share is live, nothing is paused, and the
version's bundle hash has a passing review.

## 9. Tests F3 must have

- Unit: code making and guess limits; the access rule with every reason to refuse; a friendship
  needs both parents; an expired request; ending a friendship hides games both ways; reactions
  only from the preset list.
- Share review: the benchmark in 6.3 passes; a hold never serves; a changed bundle hash never
  serves.
- e2e (`pnpm e2e`, two families): sharing off by default; request, both approvals, share, play,
  react; remove friend; report hides the game; trust and safety pause.
- Data: a test that the API a friend's device calls returns only the fields in section 7.

## 10. Questions for the privacy lawyer (gate G6)

1. **Consent for sharing.** Under the amended COPPA Rule (in force June 2025, compliance by April
   22, 2026), does a friend-to-friend share between families count as a "disclosure" of a child's
   personal information that needs its own verifiable parental consent, separate from sign-up
   consent? Is the sharing switch in 5.1, given with the parent signed in, enough, or does it need
   a stronger method?
2. **Is a first name personal information here?** A friend name (first name or nickname) plus a
   hero picture shown only to approved friends: is that personal information under COPPA, GDPR and
   the UK Children's Code, and does using a nickname by default change the answer?
3. **Two-parent approval.** Is approval by both parents, with neither learning the other's
   identity, the right model? Should the parents be told anything about each other (for example,
   city), or is less better?
4. **Kids' own creations as personal data.** A game a child made from their own words and
   pictures may carry something of them (a drawing of themselves, their pet's name). Is the
   automated review plus a person for holds enough diligence, and must the review also look for
   faces in made art?
5. **Reactions.** Are preset reactions between children "communications" that need anything
   beyond parental approval of the friendship (COPPA's "chat, message boards and other
   interactive features")?
6. **Reports.** When a kid taps "Something's not right", what must we keep, for how long, and when
   must a person (or the authorities) be involved? How does this fit the wellbeing rule decided on
   2026-12-17 (alerts go to the owners, never automatically to the parent)?
7. **Retention.** How long may we keep friendships, reactions, share reviews and reports after a
   friendship ends or an account is deleted?
8. **Other countries.** For the closed beta (US) and later the UK and EU: the age of digital
   consent differs by EU country (13 to 16); the UK Children's Code asks for high privacy by
   default, no nudges and a data protection impact assessment. Do we need a DPIA for sharing
   before the beta, and does anything in this design fail those codes?
9. **US state laws.** Do state children's codes and age-appropriate design laws (California's and
   others, some of them in court) change anything here, given we're under 13 only?
10. **App stores.** Do Apple's and Google's kids-category rules allow kid-to-kid sharing with
    parental approval in the mobile app (Phase I), and does the no-share-sheet choice in section 4
    help?
11. **Terms and policy.** What must the privacy policy, the parent terms and the in-app notice at
    the sharing switch say, and must existing families agree again when sharing ships?

## 11. Decisions for Matt (with a recommendation each)

| #   | Decision                                                  | Recommendation                                                                                                |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| M1  | Who approves a friendship                                 | Both parents (as above)                                                                                       |
| M2  | Sharing on by default?                                    | Off; the parent turns it on per kid                                                                           |
| M3  | Per-share parent approval                                 | Optional, off by default; each share is safety-reviewed anyway                                                |
| M4  | Share with all friends or pick friends                    | All friends for now; pick friends later if parents ask                                                        |
| M5  | Show scores ("52 stars") to the maker                     | Not in the first version; only "played it" and the reaction                                                   |
| M6  | Friend name                                               | Parent sets it, first name or nickname, checked; prefilled with the kid's name in the account                 |
| M7  | Share sheet in the kid app                                | None; codes go through the parent area                                                                        |
| M8  | Sharing with grown-ups (grandparents) who have no account | Not in F3. Later, a play-only link a parent makes, no kid name, that expires; needs its own lawyer question   |
| M9  | Launch approval default                                   | Turn launch approval on for new families when sharing ships (the 2026-11-02 decision said to revisit it then) |

## 12. How F3 is built (after G6)

1. Schema and the access rule, with unit tests (no screens).
2. Parent area: sharing switch, friend name, friend requests, friend list, stop sharing, reports.
3. Kid Friends screen (screen 8, with the changes above) and the reaction picker.
4. Share review (6.1) and its benchmark (6.3); the admin queue gets holds and reports.
5. e2e tests (section 9); safety review by the trust-and-safety reviewer; then a closed-beta flag.

## Sources

- FTC, amended COPPA Rule, Federal Register, April 22, 2025:
  https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule
- ICO, Age appropriate design code, the 15 standards:
  https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/code-standards/
