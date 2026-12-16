# Heartwood

A creepy side-scrolling roguelite. You have a gun, the enemies are trees, and the forest keeps count.

**To play:** open `index.html`. No server needed.

**To change it:** edit the TypeScript in `src/`, then build and reload the page.

| Command          | What it does                                                    |
| ---------------- | --------------------------------------------------------------- |
| `npm install`    | Once, to fetch TypeScript, esbuild and Prettier                 |
| `npm run build`  | Check the types, then write `dist/heartwood.js`                 |
| `npm run watch`  | Rebuild on every save. Faster, but does **not** check the types |
| `npm run check`  | Check the types only                                            |
| `npm run format` | Tidy the formatting                                             |

`dist/heartwood.js` is generated. Edits made there are lost at the next build.

## Where things are

Start with `src/types.ts`: it names and explains everything that exists in the game.

| I want to change...                           | Look in                                         |
| --------------------------------------------- | ----------------------------------------------- |
| How strong, fast or frequent something is     | `data/tuning.ts`, `data/trees.ts`, `data/weapons.ts` |
| A level's look, length or mix of trees        | `data/levels.ts`                                |
| What happens each step, and in what order     | `sim/update.ts`                                 |
| A species' attack, or a boss's                | `sim/species-attacks.ts`, `sim/boss-attacks.ts` |
| How trees and bosses move                     | `sim/trees.ts`, `sim/bosses.ts`                 |
| Damage, shields, dying, fire spreading        | `sim/combat.ts`                                 |
| What gets drawn, and in what order            | `render/render.ts`                              |
| The man's outfit in each level               | `render/outfits.ts`                             |
| Keys and the test menu                        | `controls.ts`, `cheats.ts`                      |

Three rules keep it easy to follow:

- `data/` holds numbers and descriptions, `sim/` changes the game, `render/` only draws it.
- Everything about the current run is in one object, `game`, from `state.ts`.
- The simulation moves in fixed steps of 1/60 second, so it plays the same on any screen.

## Adding things

The compiler lists what is missing. Add a name to `SpeciesKind`, `BossKind`, `WeaponKind` or `BossAttackKind`, run
`npm run check`, and it points to the places that need an entry, such as its stats and its attack.

## Testing

Type `trunk` in the game, even on the title screen, for a menu that jumps to any level or boss.

## Building and publishing

| Command | What it does | Takes |
| --- | --- | --- |
| `npm run watch` | Rebuilds `dist/heartwood.js` on every save, with source maps. Open `index.html`. | instant |
| `npm run check` | Type-checks. Remembers the last run, so repeats are quick. | 3 to 7 s |
| `npm run build` | `check`, then one build of `dist/heartwood.js`. | 3 to 7 s |
| `npm run release` | Writes `release/index.html`: the whole game, minified, in one file. | under 1 s |
| `npm run deploy:page` | `check`, `release`, then uploads the page. For when only the game changed. | about 7 s |
| `npm run deploy` | The same, but first brings AWS in line with `infra/heartwood.yaml`. | about 45 s |

The game is published at <https://heartwood.busyweb.co.za>. Everything in AWS (the private bucket, CloudFront,
the DNS records) belongs to the CloudFormation stack `heartwood-site` in `af-south-1` and is changed only by
editing `infra/heartwood.yaml` and running `npm run deploy`. Sign in first with
`aws sso login --profile heartwood`.
