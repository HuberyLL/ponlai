# Game content

This folder holds the content of the simulation behind the game, and this page gives the steps for
adding a piece of it. Why content is registered definitions that the core never names: [Rules across
the
layers](../../../../docs/reference/architecture-rules.md#rule-7-content-is-registered-definitions-the-core-names-none),
rule 7. What the game is: [Game design](../../../../docs/design/game-design.md).

A piece of content (a resource and what answers it, a kind of place, a building) is a module in
this folder. It registers its definitions with `register` ([registry.ts](../registry.ts)) and is
imported, in order, by [index.ts](index.ts). Its numbers and their reasons go in the module's
header.

## Add a piece of content

1. **Its definitions.** Write the ones it needs:
   - a need (`NeedDef`: where it starts, how much it falls a game day, and optionally how much
     faster in a cold or a hot air: `coldCost`, `heatCost`, [warmth.ts](../warmth.ts));
   - a state (`StateDef`: when it holds, from the numbers on the body; the abilities it scales; and
     the harm it does while a condition of its own holds, with the cause of death it is recorded
     as, [states.ts](../states.ts)). Whatever a need or the body temperature does to an islander
     goes through a state;
   - a key of the body (`BodyKeyDef`: how a new body gets it and how a body loaded from a save
     without it gets it, [body.ts](../body.ts));
   - an item with its weight in kilograms, by its real size, and its uses (`ItemDef`), registered
     with what gives it (the coconut with picking, [water.ts](water.ts)), and what a piece gives of
     each supply (`supplies`: a branch's fuel, [gather.ts](gather.ts)); its weight also decides where
     it is kept: a piece of `HEAVY` kilograms or more stays in piles where it was taken, a lighter
     one goes to a chest ([work.ts](../work.ts));
   - a kind of place (`PlaceKindDef`, derived from the ground and the land: [Rules across the
     layers](../../../../docs/reference/architecture-rules.md#rule-5-generic-generation), rule 5;
     options open wherever one stands are registered at the kind `ground`, [sleep.ts](sleep.ts));
   - an option at a kind of place (`OptionDef`, with `open`, `start`, `holds` when standing at the
     place is not enough, `during` and `finish`, `marked` when the player may mark a building for
     it, [marks.ts](../marks.ts), and its `motion`: the way the body moves while it
     runs, one of `MOTIONS` ([registry.ts](../registry.ts)), which only the view reads, `unaware` when whoever
     does it hears and sees nothing, and `restores`, the need it gives back while it runs: sleep);
   - a kind of building (`BuildingDef`: its footprint, its `work`, heavy and fine
     ([buildings.ts](../buildings.ts) says how the two go), its store, and the `materials` a site
     takes before it is worked on, [build.ts](build.ts)); a facility also says the supply it
     runs on, how much it uses an hour and the most it holds (`runs`), and what it does while it
     runs (`warms`, `lights`): [campfire.ts](campfire.ts), how it runs:
     [supply.ts](../supply.ts). Feeding it is the option `feed` at every building, so a new facility
     needs no new option ([feed.ts](feed.ts));
   - a supply (`SupplyDef`, a named quantity: [fuel.ts](fuel.ts));
   - a way of taking from a kind of the land's resources (`YieldDef`, [resources.ts](../resources.ts)
     says how taking works): the item it gives per unit (`each`), the work a unit takes and the
     ability it leans on (each a number, or a function of the resource's size: a pine's logs by its
     scale), whether the islanders
     take it unmarked (`own`), whether it takes the resource itself (`left`, its parts of at most
     `most` units: an outcrop's pieces) or what it bears (`bears`, at most `most`: a shrub's
     branches), the game seconds a unit takes to grow back (`regrow`), and for one that comes back
     small, the `sizes` it grows through, a step each `regrow`, and its `motion`, as an option's
     ([gather.ts](gather.ts), [fell.ts](fell.ts)).

   - an action of the body (`ActivityDef`, [activities.ts](../activities.ts)): one thing a content
     offers, done where the islander stands. Its `content` says which content an entry is about, its
     `list`, from the perception alone, what of it can be done now, an entry for every choice between
     things that differ, each with its `args`; `always` keeps it among the
     options after it failed; `handles` says how its pieces are counted; its `step` says which of
     the four actions comes next from where the world truly stands, or that it is done or cannot be
     done. What can be done is listed whether it is wise or not. New content most often needs none:
     an item with a use, a way of taking, a site's material or a supply is among the options through
     the actions there are ([actions.ts](actions.ts)). [carrying.ts](carrying.ts) has what the steps
     share.

   It changes items only through the items system (`transfer`, `bring`, `spend`). It checks counts
   first, and that the items fit by weight (`fits`: a bag holds its islander's load limit), and
   refuses with a reason of its own. It changes needs through `raiseNeed`.
   Work goes as fast as the islander's ability for it (`sim.ability( body, attribute )`, the
   attribute the work leans on: [abilities.ts](../abilities.ts)), and walking at `sim.walkSpeed`.
   Anything others show or keep is an event of [events.ts](../../sim/events.ts).
2. **Its words and looks, where the defaults are not enough** (the defaults: [Rules across the
   layers](../../../../docs/reference/architecture-rules.md#rule-9-presentation-by-outcome-and-event-category-with-a-default),
   rule 9).
   - Words: keys by its id in [zh-CN.json](../../ui/i18n/zh-CN.json) (`item`, `unit`,
     `need`, `place`, `doing.do`, `record.need`, and `activity` for an action of the body, by its use
     or way; `islander` for what the islanders read).
   - A need's icon and colour: [ui/data/needs.ts](../../ui/data/needs.ts).
   - An item's row among the resources the build bar's costs name:
     [ui/data/resources.ts](../../ui/data/resources.ts).
   - A building's model: [view/GameView.ts](../../view/GameView.ts). Its box grows the sun's
     shadow casters (`holdOpaque`); the sea mirrors it without registration.
   - A building the player places also needs its row in the build bar
     ([ui/data/buildings.ts](../../ui/data/buildings.ts)). Its place in the bar and
     its cost are design decisions, so a kind without a row has no default and cannot be chosen. A
     kind with materials gives its row's cost as a function that reads them from the rules.
3. **The save.** New content needs no new save format: a game loaded from an older save gives each
   body a new need at its start ([needs.ts](../needs.ts) `fillNeeds`) and a new key of the body
   by its `fill` ([body.ts](../body.ts)), and a new kind of building is saved as its buildings are.
   States are not saved: a loaded game finds them from the bodies. A change to the shape of
   something already saved raises `SAVE_FORMAT`: [save.ts](../../save.ts)'s header says when. So does
   a change to a kind's `work` once it is out: a save holds the heavy and the fine work done, and
   a building stands only with both at the kind's, so a new split would open the built ones again.
4. **The checks.**
   - `node tools/game/verify-game.mjs`: the rules, with the new content's asserts beside today's;
     its own content check, with the core naming none; and the exact maths of the rules and the
     content. A state's or a body's rule: `node tools/game/verify-islanders.mjs` beside it, and
     `node tools/game/verify-invariants.mjs`, which plays random games and checks every tick. A
     building's work: `node tools/game/verify-building.mjs`. A way of taking, a material or a
     change to the stand-in: `node tools/game/verify-gathering.mjs`, the stories of gathering,
     marks and sites, on the page's world and with `--world 2:small`; felling, a tree's growing back
     or a bed: `node tools/game/verify-felling.mjs`, on the page's world and with `--world 2:small`;
     a supply, a facility, feeding or warmth: `node tools/game/verify-supply.mjs`.
   - An action of the body, an event an islander should learn of, or anything of the options:
     `node tools/game/verify-agent.mjs`.
   - `node tools/game/verify-i18n.mjs` and `npm run typecheck`.
   - A run of `tools/game/play-game.mjs` with the stand-in agent (`--agent standin`, the default).
     Its transcript, timeline and summary show the content played, moved between bags and recorded,
     without the tool naming the content anywhere.
     For a change that should leave today's game as it was, compare the tool's outputs before and
     after, byte for byte. To see what a state or a need does to someone, set them up with
     `--body`, `--air` and `--forbid` and draw the run's curves with `tools/game/plot-curves.mjs`.

   The stand-in agent (`packages/game/sim/standin.ts`) picks from the options, so a new item or
   building reaches it through the actions there are, and a new kind of action does not until its
   rules name it.
