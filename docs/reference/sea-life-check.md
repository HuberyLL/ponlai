# Sea-life check

The sea-life check, `tools/island/verify-sea-life.mjs`, builds worlds as the page builds them and
checks that every kind of the sea's swimmers gets its groups on each. Its usage, options, output,
cost and exit codes are in its header (`node tools/island/verify-sea-life.mjs --help --full`). This
page covers what the rest holds: [the stepped runs](#the-stepped-runs) (`--schools`), [the
ecology's census](#the-ecologys-census) (`--ecology`), [the birds' runs](#the-birds-runs)
(`--birds`), [the crabs' runs](#the-crabs-runs) (`--crabs`) and the
[stutters](#stutters-in-the-drawn-motion) the schools', the birds' and the crabs' runs read in
the drawn motion. The names in capitals are the tool's constants.

## The stepped runs

The stepped runs (`--schools`): the sea's life laid out on each world's habitat without anything
drawn (SeaMotion.ts `SeaLifeMotion`), its schools and its large swimmers run from scene time FROM
for `--span` seconds, their states compared together:

- twice at 60 frames a second, which must end bit for bit the same (no wall clock, no order taken
  from anything unordered)
- once at uneven frames (ODD_FRAMES), which must end the same as at 60 (the steps lie on the scene
  clock's grid, whatever the frames)
- a scene jump to the end's time from a page that ran elsewhere, against a fresh load at that time:
  the same (ARCHITECTURE.md rule 4)
- sighted (SeaMotion.ts `sees`: a view turning about the island, the schools out of it carried):
  twice the same, a jump with a still view as a fresh load's; only the schools in view judged

The state compared holds each group's mind too (SeaMotion.ts `mindState`: its activity, needs, mode
and hunt), and every kind's members must number the same at the end as at the start; and two runs
sampled every second, the first one by day and one through the dusk (the night's share rising over
the span's first half, then night): a fish under its kind's floor gap's half or over its ceiling,
over land (the coast's distance), or farther from its school's target than LEASH times the target's
reach (its radius, drawn out by the kind's stretch) plus LEASH_ADD metres fails; a school fails when
its largest group of fish linked by gaps under LINK times their attraction zone holds less than
CLUSTER of them in more than APART of the samples, or less than END at the end. In the same samples
a large swimmer under its kind's floor gap's half or over its ceiling, over land, or with its centre
out of its kind's water by more than ROOM_CELL (the lattice its ways are made on sees the edge no
finer; but for a kind that shelters in its reef by night, once the night has begun, and a group
hiding there) fails, and so does any group on a way whose centre swam under STUCK_MOVE metres over
STUCK_SECONDS samples, or a slow kind's under STUCK_SHARE of what its own speed covers then (stuck).
Each course (a large swimmers' group's route, a school's target's, SeaLayout.ts `courseRoute`) fails
where it bends tighter than the least radius it was made to (less ROUTE_TOLERANCE, the samples read
as chords) or where its water ends nearer one of its samples than its clearance less ROOM_CELL
(looked for in ROUTE_RAYS directions, apart from the lattice the route was made on; the water's end
counts where it is out of the water a cell farther out too, since the lattice does not see a speck
of the floor narrower than its cell). The table gives each world's state hash, the three comparisons
and the simulation's cost a scene second (the sampling left in), for each kind of school by day and
by dusk its schools' least and last share together and the nearest a threat's centre came to a
target, and each kind of large swimmers' groups.

The first run at 60 frames a second is also read frame by frame as the page draws it (SeaMotion.ts
`drawnStates`: each member between its run's last two steps), member by member: its place, heading
and pitch must move without a [stutter](#stutters-in-the-drawn-motion), the failure listing each
kind and what jumped. A body shivers when
its bend's change from one frame to the next reverses within SHIVER_BACK seconds of its last
reversal, each change over SHIVER (the bend spans -0.3 to 0.3, SeaLife.ts): bent one way and back
again quicker than a turn reverses; a heading swings back when its turn rate reverses, both rates over
SWING_TURN rad/s; a member is held when its drawn velocity is over HELD_SPEED body lengths a second
while its place moves less than HELD_SHARE of that. A kind fails when its members shiver more than
SHIVER_MOST times a member a minute on average (a body bent to its turns reverses its bend about as
often as its turn reverses), or are held more than HELD_MOST frames a member a minute (a school's
fish stopped by too shallow a step is held for one step). The swings are reported, not judged. The
table gives each kind's three counts and its stutters a member a minute on each world.

## The ecology's census

The ecology's census (`--ecology`): the sea's life run headless over a day from hour 0 (the sun's
elevation and the night's share at each moment as the page reads them, sky/DayCycle.ts), sampled
every ECO_SAMPLE seconds. It prints, per world: the reef's water (the sea within ECO_MARGIN of the
reef's box, deeper than ECO_FLOOR), the coast's length and the reefs (SeaLayout.ts `reefPatches`);
per kind its layer, groups, members, groups per 1000 m² of its own water and its groups' ranges (the
ECO_CELL cells their members swam over the day) as a share of that water; every range together as a
share of the reef's water; the fish's spread over the shallows by day (EVEN_CELL squares, standard
EVEN_SHARE) and at a moment (the share of the squares with fish, those with CROWD or more groups,
and per layer the Clark-Evans ratio of the groups' centres: reported, no standard); per predator the
prey groups whose range comes within PERCEIVE of its own (SeaLayout.ts: how far its hunt perceives
prey); per kind the share of its drawn members more than CREST_SLACK past the reef's crest (standard
CREST_MOST, OFF_SHALLOWS left out); and per view of the game's camera (VIEWS at VIEW_HEADINGS
headings: the coast's views with their pivot on the shore looking out, the island's with its pivot
on the land's centre) and per time of day (night, twilight, day) the groups and the schools of the
flow whose centres it sees (the mean, the least), the leads it sees and the share of samples with
one, and the share of the reefs it sees with a ground group by them. Then the coast's views, which
find what a mean hides (the life heaped in places, a stretch of coast left bare): a far and a near
view at each of the coast's stations (COAST_SPACING apart, SeaLayout.ts `coastStations`), looking
out to sea; per view and time of day the flow's schools each sees (the jellies by night alone),
their emptiest tenth, the share seeing two or more and the share seeing nothing at all, a lead's
share, and the five emptiest stations; each read against its standard (SPREAD_STANDARD), as is each
predator's prey (PREY_LEAST). Then the minds (SeaMotion.ts `minds`): per kind the share of its
groups' samples at each activity by night, twilight and day, and the commonest by ACT_HOURS hours of
the day; per predator its strikes and catches by period and a group's strikes a game hour of each;
per kind the longest a group went starving while about (SeaMind.ts `Mind.starving`: the time at rest
not counted) and, for a kind that rests, without rest. Its numbers are read against the standards in
docs/design/life-and-islanders.md; it fails only the needs: a group of a kind that finds its food (a
predator's hunger is its hunts' luck) starving longer than STARVING_MOST seconds, or one that rests
going without rest longer than AWAKE_MOST.

## The birds' runs

The birds' runs (`--birds`): the seabirds on each world without anything drawn (packages/island/
life/birds/Birds.ts `BirdsMotion`, over the bamboo's culms, the pines and the palms as the page
plants them (Birds.ts `plantStands`), in a steady breeze, BIRD_WIND), run as
the schools are, for `--span` seconds but at least BIRD_SPAN: twice at 60 frames a second, once at
uneven frames and a scene jump against a fresh load, each the same bit for bit. Every flight of the
roster (BIRD_FLIGHTS) has birds on every world, the pelicans' line its loop, and the land gives
perches (BirdPerches.ts). In the first run, sampled every second, a bird in flight under CLEAR
metres over what stands under it (the ground, the sea or the plants' crowns: BirdAir.ts `top`) or
farther than STRAY metres off the coast fails, and a tern or a line's pelican over land (a forager
circles over the water but may cut across a point of land moving on to its next circle); a standing
bird fails off its ground by more than FOOT or under a crown, a floating one off the water or over
land. The sanderlings find their beaches by the terrain's beach share (Terrain.ts `beachShare`, as
the page does); a feeding one fails off its sand by more than FOOT, the flock fails feeding in the
water (its sand under the still sea) in more than SOAKED of its samples, and one in flight fails
under LOW metres over the ground or the sea; a world whose coast has no beach long enough for a
flock has none. Every step of that run, every behaviour of BIRD_DOINGS must show at least once (a
sanderling's only with a beach). Every frame of that run, each bird's drawn sample (Birds.ts
`drawn`: its place, yaw, pitch, roll and head) must move without a
[stutter](#stutters-in-the-drawn-motion), within one mode (Flight.ts `MODE`) and not under the
water, where a bird is not drawn; the failure lists each species and state and what jumped. Then a walker
stands SCARE metres from a perched bird, which must
be off its perch within a second, and SCARE_FLOCK metres from a feeding sanderling, whose flock must
be up within a second and down, feeding, within FLOCK_BACK seconds. The table gives each world's
state hash, the comparisons, the cost a scene second, its perches, the scares' outcomes, the
sanderlings' share in the water, the behaviours not seen and each flight's birds, least clearance
and farthest distance off the coast.

## Stutters in the drawn motion

The schools', the birds' and the crabs' runs read their first run's every frame as the page draws it
(the tool's `hitchMeter`; the crabs' scare tests too, a crab's place as backed into its den and its
heading, a hidden crab not drawn), each animal's last three drawn samples, for what reads on screen
as a stutter. Within one mode, a frame's step is at most HITCH times the last frame's and
HITCH_SLACK metres more, and the other way round: an animal that stops dead for a frame and jumps
on, or stops dead, fails. Each angle changes its rate by at most TURN rad a frame (its second
difference, wrapped to a half turn): a turn that starts at its fastest fails, a quick and smooth one
(a sanderling's jabbing bill, about half TURN) passes. Each failure is counted by kind and what
jumped, and shows its first case.

## The crabs' runs

The crabs' runs (`--crabs`): the ghost crabs, the hermit crabs, the coconut crabs and the lobsters
on each world without anything drawn (packages/island/life/crabs/Crabs.ts `CrabsMotion`, their homes
from the land and the trees as the page plants them, the lobsters' from the reef), run as the birds
are, from noon (the day CRAB_DAY seconds long): twice at 60 frames a second, once at uneven frames
and a scene jump against a fresh load, each the same bit for bit. A world with palms on its beaches
has burrows, and a world with trees in its coast's band has coconut crabs' dens, and a world with a
reef lobsters' dens. In the first run, sampled every second, more than WADED of the shown crabs'
samples standing more than WADE metres under their ground's edge (a ghost crab's the wet band's top,
a hermit crab's and a coconut crab's the dry ground's; a lobster standing that far over
LOBSTER_DEEP), sampled in the first run and in the midnight run of the shares out, fails, and every
behaviour of CRAB_DOINGS must show at least once on a world with that species. A walker coming at
SCARE_PACE stands SCARE_GHOST metres from a ghost crab out of its burrow, which must be fleeing or
in a burrow within GHOST_GONE seconds, and SCARE_HERMIT metres from a hermit crab, which must be in
its shell within HERMIT_IN seconds; a walker SCARE_COCONUT metres from a coconut crab foraging at
midnight must find it on guard, backing off or home within COCONUT_GUARD seconds, and one
SCARE_LOBSTER metres from a lobster out at midnight must find it darting away or going home within
LOBSTER_FLICK seconds. More of the ghost crabs of all the worlds run together must be out at
midnight than at noon (a world's few crabs make a few trips each down their burrows in the span,
which swings one world's share by more than the day's difference), each share read over OUT_SPAN
seconds after OUT_SETTLE seconds from a start; at least COCONUT_NIGHT of the coconut crabs must be
out of their dens at midnight, read the same way, and no more than COCONUT_DAY still out at the next
noon, run from midnight; the lobsters the same. The table gives each world's state hash, the
comparisons, the cost a scene second, its burrows, ghost crabs, hermit crabs and palms, its coconut
crabs, trunks and dens under a bank, its lobsters, the shares out at noon and at midnight, the
scares' outcomes, the lowest crab over its edge and the behaviours not seen.
