# The island

What the island is made of: its shape, its coast, the checks a world passes, the sea floor round it,
its plants, its stone outcrops and the wind. How it looks is judged by eye from the game's camera, and no
page sets it.

Contents:

- [The island's shape](#the-islands-shape)
- [The coast](#the-coast)
- [Playability](#playability)
- [The sea floor](#the-sea-floor)
- [The plants](#the-plants)
- [The parked plants](#the-parked-plants)
- [The stone outcrops](#the-stone-outcrops)
- [The wind](#the-wind)

## The island's shape

- The island is generated whole when a world begins, from the world's seed and size, and does not
  change in play ([Game design](game-design.md#the-island)). It is not grown or eroded: its shape
  is drawn directly, by rules that pick values within natural ranges.
- The sizes are 3,000, 5,000 and 8,000 m² of flat land (small, medium and large), whatever the
  island's shape and coast: the land is drawn large enough that the coast's band leaves that much
  flat, so a beach is added to the island, never taken from its flat land. The medium island holds
  a town of about thirty islanders with little to spare, the small one is tight and the large one
  roomy; each size is about 1.6 times the last, so a step shows in play.
- The shape follows a recipe: round, long, crescent, branched, ring or teardrop. A recipe is a
  skeleton of lines with a width at each point, spread out and blended smoothly. Each world draws
  its recipe once, every recipe as likely as the others, and its proportions once; middle values
  are common and the extremes rare.
- A round island is an uneven oval, swollen on one side. A teardrop is a round body with a tail that
  narrows to a point in the island's lee, the way sand trails behind an island. A ring is a closed loop
  of land, wider on one side, round a shallow lagoon: the lagoon's shore is sand all round, and so is
  the outer coast.
- No archipelago yet: the generator can draw several pieces of land, but every piece must be
  reachable on foot, so no recipe draws one.
- The skeleton and the coast's bays and headlands are scaled to the size, so an island of any size
  has the same few of them and reads as one simple shape. Noise only wiggles the coast. A beach's
  width, a cliff's height and the coast's profile are the same on every size.
- The island is flat, because the game is about planning and building: a plateau about 2 m above the
  sea, with a very gentle swell that stays within about 10 cm under a house's 8 m footprint. No hills,
  valleys, rivers or marshes, and no cliffs inland. The land rises and falls only in a band along the
  coast, where nothing is built.

## The coast

- The ground is two layers, rock and sand, and the ground is the higher of the two: a beach ends where
  its sand runs out against the rock.
- Every island has one beach on the open sea, a single continuous stretch of its coast, and the rest
  of its coast is rock: the first islanders wake on it and the coconut palms grow there. An island with
  a bay has its beach in the bay, over a third to a half of the coast. An island without a bay has a
  shorter beach in its lee, the side that faces away from the swell. A teardrop has its beach round the
  end of its tail. About one island in seven has a beach all the way round, and so has every ring. Each
  world draws the heading its swell comes from, and the sea shows the swell from that heading.
- The dry sand is about a dozen metres wide. The bank behind it rises onto the plateau in a slope the
  islanders walk up and down anywhere along the beach: only where it runs into a cliff at a beach's
  ends is a few metres of it too steep to climb.
- Off the beach the coast is sea cliff. It stands at the plateau's height, about 2 m above the sea, too
  steep to climb down.

## Playability

Every world's flat land is its size's by construction: its largest stretch of flat land is measured
and the land drawn again, larger or smaller, until the two agree within 1%. Then it is checked
before it is played on: the ground under a house's footprint is level, the land is one piece, no
part of it is too narrow to use, some of it lies far enough in from the coast for a grove and a
stand of pines, it fits the world, and the ground the islanders walk is one piece, so the beach and
the island's top are one walk. The coast needs no check: every island has its beach, a single
stretch by construction. A world that fails gives way to another drawn from the same seed, up to a
limit, so the same seed and size always make the same world. The checks' values:
`packages/island/world/Playability.ts`.

## The sea floor

- The sea floor is built as the land is, in layers that each draw one thing: the terrain's sand and
  rock, the stones that stand on it, the life attached to the floor, and the life that swims. The
  floor's large shapes (the reef platform, its moat, its crest, the fall) are the terrain's own
  heights. What is small (a stone, a coral, a meadow's shoots) is a model on the floor.
- The island stands on a platform of reef rock that runs all the way round it: behind the shore's first
  metres a moat of sand 2.5 to 4 m down, then patch reefs and the reef flat 1 to 2 m down, then the
  crest, under a metre down. Past the crest the fore reef falls to a terrace 6 to 8 m down, and from
  its edge the bed runs down to the deep floor at 40 to 55 m. A ring island's lagoon has a level floor
  of its own.
- The platform reaches farther on the side the swell comes from. There its crest is whole; in the lee
  it is broken, and the sand takes more of it. Passes of sand cut through it from the moat out to the
  sea.
- Stones lie at the rock coast's foot, from cobbles to stacks that stand out of the water. Seagrass
  grows on the platform's sand, more of it in the lee; corals and seaweed stand on the reef's rock
  ([Life and islanders](life-and-islanders.md#the-floor-and-the-shadows)).

## The plants

The plants stand in layers round the woods, with open meadow between them. They never fill the island.

- The tallest layer is the bamboo's groves and stands of three to six pines, about one stand per
  2,600 m² of land, each on the open land farthest from the woods already there and none at the land's
  middle. Every island holds at least four pines.
- The bamboo grows in a few groves in from the walker's loop, off a clearing about the land's middle:
  about a tenth of the land. No island is without one. Its name and its first idea come from Penglai's
  own bamboo (浮筠之簳, Shiyi ji: "green leaves, purple stems, seeds as big as pearls").
- The middle layer stands at the woods' open edges: bananas and heliconias at a grove's, and round every
  wood a skirt of shrubs, with strelitzias among them by the groves. Small islands of the same plants
  stand on the open meadow, well clear of the woods. Every island holds at least eight shrubs.
- Monsteras, elephant ears and ferns grow in the shade inside a grove's edge and under the pines'
  crowns, and ferns now and then along the top of a cliff.
- Palms grow on a beach, above its swash; their number follows the beach's length. Every island holds
  at least four: where its beach is short, the rest stand on the top of the coast in its lee.
- The meadow is grass and covers the island's top to the cliff's edge. The walker's loop, about 5 m in
  from the coast, stays open meadow.
- The game starts on the beach: on the dry sand of the open sea's beach, with sand all round for
  three people to lie a few steps apart, within 8 m of a palm, and of such places the one nearest
  the land's middle.
- Each plant keeps clear of the others' crowns, and each has a seed of its own that names it.
- A felled pine, palm or shrub and a cut culm leave nothing behind: no stump, no fallen trunk. What the
  plants first made of the ground stays as it was. A tree that grows back stands where it stood, at a
  few sizes, as a smaller tree of the same form.
- Plants that matter to play are content placed in the world, not terrain
  ([Game design](game-design.md#the-island)).

## The parked plants

No world places these; their code stays.

- The flowers of the texts on the immortals' islands: the yaoxiang (遙香草, Shiyi ji: "flowers like
  cinnabar, leaves narrow and white, like the day lily"), a day lily's clump, and the zhuyu (祝餘,
  Shanhai jing: "like chives, with blue-green flowers"), a chive's.
- Broadleaf trees, alone and far apart on the open meadow.
- The yunpeng (芸蓬, Shiyi ji: "white as snow, a stem two zhang long, at night it gives a white
  light"), a herb of the sunken mountain Yuanjiao: single clumps of white stalks on the open meadow
  that light the ground round them by night. It returns by its count alone.

## The stone outcrops

In a few places the island's rock comes out through the meadow: an outcrop of one to three jointed
blocks, the largest one and a half to two and a half metres across, with a scatter of pieces
broken off them lying round on the grass. The outcrops are the island's stone for the game: each
block and piece can be taken, and a taken stone is gone from the ground.

- There is about one outcrop per 1,400 m² of land, never fewer than two and never more than nine, far
  apart from each other. The first is a short walk from the land's middle, within 26 m, so the first
  stone is near the open ground; each next one stands where the meadow is farthest from those already
  there. At least two of them, the first among them, have three or more pieces lying round.
- An outcrop stands on the open meadow, well inland: none on a beach or its bank, none along the
  rim and the walker's loop, none in a grove or under a pine's crown, none on a plant.
- The wear of the grass round a stone belongs to the place: it stays when a stone is taken. No shade is
  painted on the ground round a stone, so a taken stone leaves none behind.

## The wind

- All vegetation moves in one wind. Still air is the rest pose.
- The wind turns with the weather and has levels: light, gentle, fresh, strong. It is gentle most of
  the time, fresh at times, light or strong rarely. It comes mostly from within 40 degrees of the
  prevailing wind, and now and then from the opposite side.
- The landscape keeps the prevailing wind: it sets which parts of the meadow are exposed to it.
