# Trial: Ludo.ai for the made world's land, the hero and sounds (2026-11-24)

Matt's Ludo.ai key (Pro plan, API access) on the explore rehearsal's candy world, through the
same builder code as the Tripo version (`withLandscape`, `prepareLand`, `withGround`, `writeGame`).
44 Ludo credits used of 1,030.

## What it made

| Job                                                           | Ludo                                                                | Time              | Tripo (same job)        |
| ------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------- | ----------------------- |
| The land (the candy diorama picture to 3D)                    | 4 credits ("prop") or 15 ("hero"), ~52,000 triangles, 2048 textures | 3-5 min           | 30-40 credits           |
| The kid's robot: model and rig in one call                    | 15 + 1 credits                                                      | 3 min             | 30 + 25                 |
| Idle, walk, run, jump (preset animations, 656 to choose from) | 0.5 each                                                            | 85 s for all four | 10 each                 |
| A unicorn's neigh, a candy pickup (sound effects)             | 2 each                                                              | 8-13 s            | - (Kenney library)      |
| A 30 s candy-island music loop                                | 3                                                                   | 10 s              | - (our generated loops) |

The robot combined with its four animations and shrunk like a Tripo character (6,000 triangles,
0.6 MB, `copyAnimation` matched all 92 bone channels).

## How it looks (picture match, the same judge and frames)

`tripo-top-ludo-bottom.jpg`: Tripo's land on top, Ludo's ("hero") below.

| Land        | Layout | Things | Style | Colors | Overall |
| ----------- | ------ | ------ | ----- | ------ | ------- |
| Tripo       | 5      | 6      | 6     | 7      | 6       |
| Ludo (hero) | 5      | 6      | **7** | 7      | 6       |

Ludo's land keeps the picture's stacked cake tiers and is sharper; the judge missed the
chocolate river, waterfalls and bridge on both.

**But the hero can't climb Ludo's land**: the tiers rise 1,000 px across a 1,600 px island with
steep walls between them, so the walkable area is one small terrace at the front. That is the
diorama, not Ludo: the land picture should ask for gentle slopes or paths between levels (and
the layout step could start the hero on the biggest walkable area rather than the front one).

## Terms (read 2026-11-24, "Jet Play Terms of Service and EULA", 4 November 2026)

- Section 3: the account holder must be 18+ (us). Unlike World Labs, nothing makes us bind our
  own users to that.
- Section 6.3: we own the outputs and may use them "for any purpose, personal or commercial,
  including in games and other products you sell", on every plan.
- Section 6.7: Ludo may use inputs and outputs to train its models, and sends them to third-party
  model providers "under their own terms". Kids' words and pictures would go there: no personal
  data in prompts, and the lawyer checklist should cover it (and which providers Ludo uses).
