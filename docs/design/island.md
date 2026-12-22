# The island

What the island's land and plants look like and why, and what to avoid: its shape, its coast, the
checks a world passes, the sea floor round it, the cliffs, the meadow, the bamboo, the island's
other plants, the stone outcrops, the yunpeng and the wind. What every subject shares (lighting,
exposure, post-processing) is in [Art direction](art-direction.md); the measured values are in
[Look values](../reference/look-values.md).
The island by night: [Night](night.md).

Contents:

- [The island's shape](#the-islands-shape)
- [The coast](#the-coast)
- [Playability](#playability)
- [The sea floor](#the-sea-floor)
- [The cliffs](#the-cliffs)
- [The rim](#the-rim)
- [The meadow](#the-meadow)
- [The flowers (parked)](#the-flowers-parked)
- [The yunpeng (parked)](#the-yunpeng-parked)
- [The bamboo](#the-bamboo)
- [The other plants](#the-other-plants)
- [The stone outcrops](#the-stone-outcrops)
- [What grows and what does not](#what-grows-and-what-does-not)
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
- A round island is an uneven oval, longer one way than the other and swollen on one side. Avoid a
  disc. A teardrop is a round body with a tail that narrows to a point in the island's lee, the way
  sand trails behind an island. A ring is a closed loop of land, wider on one side, round a shallow
  lagoon: the lagoon's shore is sand all round, and so is the outer coast.
- No archipelago yet: the generator can draw several pieces of land, but every piece must be
  reachable on foot, so no recipe draws one.
- The skeleton and the coast's bays and headlands are scaled to the size, so an island of any size
  has the same few of them and reads as one simple shape. Noise only wiggles the coast. A beach's
  width, a cliff's height and the coast's profile are the same on every size.
- The coast is always irregular and natural, never drifting toward a square or a circle.
- The island is flat, because the game is about planning and building: a plateau about 2 m above
  the sea, with a very gentle swell that stays within about 10 cm under a house's 8 m footprint. No
  hills, valleys, rivers or marshes, and no cliffs inland. The land rises and falls only in a band
  along the coast, where nothing is built, and never rises toward the coast: the plateau runs to a
  cliff's edge at its own level. Avoid a raised rim along the cliffs, which reads as a levee.

## The coast

- The ground is two layers, rock and sand, and the ground is the higher of the two. What lies on top
  follows from the layers, so no surface has an outline of its own: a beach ends where its sand runs
  out against the rock.
- Every island has one beach on the open sea, a single continuous stretch of its coast, and the rest
  of its coast is rock: the first islanders wake on it and the coconut palms grow there. Sand stays
  where the waves let it. An island with a bay has its beach in the bay, over a third to a half of
  the coast. An island without a bay has a shorter beach in its lee, the side that faces away from
  the swell. A teardrop has its beach round the end of its tail. Whatever its shape and size, about
  one island in seven has a beach all the way round, as a sand island has, and so has every ring.
  Each world draws the heading its swell comes from, and the sea shows the swell from that heading,
  so the exposed coast is where its waves run in hardest and worlds differ in which way their
  beaches face. Avoid a beach on the coast that faces the swell.
- The land meets the sea in two ways only: as a beach's sand or as a sea cliff's stone. All the
  coast off the beach is sea cliff. Turf never slopes into the water: a grass slope that plunged
  into deep water read as a kerb round the island.
- A beach is a face of sand that rises through the waterline to a near-level berm, with the land's
  rock rising out of the sand behind it in a slope the islanders walk. It narrows to nothing toward
  each end, where the rock comes back to the waterline.
- A beach is concave from the bank to the sea, as a real beach's profile is: the sand is steepest
  at the waterline and flattens out seaward, under the water as a wide shallow band that levels off
  onto the floor's sand. The dry sand is about a dozen metres wide, and the bank behind it rises
  gently out of the sand and rounds over onto the plateau, with no shoulder standing over the
  beach. Avoid a beach that drops off a metre or two out, or a bank that bulges over the sand: both
  read as a small mound, not a beach.
- A beach reads as sand, never as soil or stone: pale dry sand with wind ripples across the
  prevailing wind on the berm, damp sand below it drying in patches, a still band of dark, glossy
  wet sand at the water ([The surf](sea-and-sky.md#the-surf)), and under the water the sea floor's
  own sand. The turf starts where the rock rises out of the sand; the berm is bare. Avoid a line of
  dried weed along the berm: across a berm metres wide it reads as dark specks, as dirt on the sand.
- Behind a beach the plateau rolls down to the sand as a grass bank: the grass grows on the slope,
  with no bare stretch along it. The islanders walk up and down it anywhere along the beach: only
  where it runs into a cliff at a beach's ends is a few metres of it too steep to climb.
- The cliff's stone shows only on the cliffs: no stone band or ring runs round a beach or along
  its bank. The island's ground runs into the sea floor without a seam or a crack, sand into sand and
  rock into rock.
- A sea cliff stands at the plateau's height, about 2 m above the sea, too steep to climb down. The
  rock coast stands in deeper water than the beach does, and the blocks a cliff has shed lie at its
  foot.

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
  heights.
  What is small (a stone, a coral, a meadow's shoots) is a model on the floor.
- The shallows are the floor that is seen through the water: from the shore out to 10 m of depth,
  where the game's camera no longer tells the sand from the deep water.
- The floor's depth is real, and the water's colour comes from it. The depth comes in levels with
  lines between them, so the sea round the island has bands of colour, not one fade from pale to
  deep blue:
  - The island stands on a platform of reef rock that runs all the way round it. The platform is
    the island's own: its width, its depths, its reef and its seagrass do not follow where the
    beach is. The island stands on it. A beach is a wedge of sand at the shore whose toe meets
    the moat within about 7 m of the waterline, and a cliff stands in about 3 m of water.
  - Behind the shore's first metres lies the moat, a floor of sand 2.5 to 4 m down, the deepest
    part of the platform. A ring island's lagoon has a level floor of its own.
  - Seaward of the moat the rock comes up through the sand: first patch reefs and a net of
    ridges, then the reef flat, 1 to 2 m down, whose lows hold pools of sand.
  - The crest, the platform's seaward rim, is its shallowest part, under a metre down.
  - Past the crest the fore reef falls to a terrace 6 to 8 m down. From the terrace's edge the
    bed falls away at a slope of about one in two and runs down to the deep floor at 40 to 55 m.
    The deep floor's depth varies from place to place.
  - The shallows reach from about the island's radius out in the lee to half as much again or
    more on the side the swell comes from. That width swells and narrows round the island, and
    its edge is scalloped. The shallows are neither a ring of one width nor a copy of the
    coastline.
  - Away from the coast the floor's contours round off: they follow the coast as a whole, blurred,
    rather than the nearest stretch alone. No crease or line runs out from the coast across the
    floor.
- The floor's ground is the reef's rock and the sand in its lows, with the island's own rock
  running down under the sand at a rocky coast's foot. No stone is drawn on the ground: a stone of
  any size is a solid of its own.
- The stones lie against the rock coast: the blocks fallen at the cliff's foot and patches of
  stones a little farther out. A beach holds none, and none lies out in the shallows. Each is a
  solid of its own on the bed, from a cobble half buried in the sand to a stack that stands out of
  the water. A few stacks stand out of the sea round an island, where the water is shallow enough
  for their size; none stands as high as the island.
- The reef is the platform's rock, and the sand lies in its lows. It is part of the floor's
  height, not a solid placed on the sand. No reef stands out of the sea.
  - The rock is rough and the sand fills its lows, so a pool of sand has the outline the rock's
    own relief gives it. The rock's tops are not level: they lie shallowest at the crest, deeper
    toward the moat, and rise and fall by decimetres from place to place.
  - The reef takes two fifths to a half of the shallows. It differs round the island: on the side
    the swell comes from the crest is whole and most of the flat is rock; in the lee the crest is
    broken and the sand takes more than half.
  - The reef's front, toward the sea, is cut into spurs and grooves that run down the fore reef.
  - Passes of sand cut through the platform from the moat out to the sea and part the reef into a
    few large masses. A few holes, metres deeper than the floor round them, lie in the flat.
  - From above, the reef is darker than any sand. A thick brown growth of algae covers its rim, its
    front and most of its top, and leaves paler patches grazed short. The corals and the seaweed
    stand on that rock (`docs/design/life-and-islanders.md`).
  - No reef stands against the shore, beach or cliff: the first metres of sand there are clear.
- A stone is a piece of the island's rock and breaks as the cliff does: along its joints and its
  beds. It reads by its steps, ledges and clefts, never as a rounded lump. A stack keeps the
  rock's joints and its beds' dip; a fallen block lies tilted. The breaks are sharp above the
  waves and rounded under them.
- Large blocks heap below the stretches of cliff that shed them. Elsewhere the floor is mostly
  clear sand. Avoid stones sprinkled evenly round the coast.
- What lies on the floor:
  - cobbles with an olive film close against the cliff's foot;
  - rounded stones in a low mottle, close in colour to the sand at the same depth and a little
    greyer at every time of day, with silted sand between them that thins out within a few metres;
  - clean sand whose ripples, a hand's width apart, run along the coast;
  - on the sand the swell does not rake, a thin olive film of microalgae in soft patches a few
    metres across, a little darker than the clean sand, most of it on the sheltered sand where the
    seagrass grows;
  - at the foot of the reef's rock and where the sand lies thin over it, dark rubble strewn on the
    sand, thinning out within a few metres, so the rock's edge frays into the sand;
  - seagrass on the platform's sand, in the moat and the larger pools, off the shore's first
    metres, the stones and the reef's rock, more of it in the lee: meadows with bare gaps in them,
    smaller patches round them and lone tufts farther out
    (`docs/design/life-and-islanders.md`). Its blades alone draw a meadow: the sand under them is
    the bed's, in the shadow the blades cast, which ends where they do.
- Nothing on the floor runs one way across the whole sea.
- The deep sea is deep enough that the floor's light fades out before the far floor's edge, so no
  edge shows across the sea.

## The cliffs

- The cliffs read as natural rock, never masonry: no level courses or evenly spaced joints, and no
  lumps of dissolved limestone. A weathered face has shed blocks along its joints and beds. Its
  breaks are sharp above the waves and rounded in the wave zone and at the crest.
- No pocket reads as a black hole or a pair of eyes in shadow.
- Under the meadow the wall weathers back to an upper slope rather than jutting as a slab. It rolls
  over into the meadow in a broad convex shoulder of weathered stone, never a sharp corner: broader
  on some stretches, tighter on others, the breaks through it blunted rather than notched.
- No ledge follows the waterline. No waterfalls.
- Moss and greenery on the wall stay in its upper 1.2 m; the lower cliff stays bare stone.
- Sunlit stone keeps its grain and its grey. A cliff face turned to the sun is the brightest ground
  in the frame, but never a flat cream-white sheet.
- The stone is kept darker than real limestone, the one departure from physically plausible values
  on record. Otherwise, the exposure set for the meadow would push it past the shoulder of the tone
  curve. Its albedo stays higher than the meadow's, so a face lit from the side stands out from the
  grass as a pale cliff rather than a dark band. The albedos: [Look
  values](../reference/look-values.md#albedo).
- The wall's foot, in and under the water, is the same stone wet. Under the water it keeps nearly
  all of its dry albedo, and it darkens only as the water over it dims and colours the floor beside
  it, so nothing pale runs along it at a low sun or under cloud.

## The rim

- Plants and the meadow's cover are rooted on the island's top, never on the cliff faces.
- The meadow runs out onto the shoulder and meets the stone where it steepens, with no sod rolled
  over the edge. The sward runs to the edge on every coast, windward and lee alike. Avoid drawing
  the windward lip as short, yellow grass, thin over gravel and worn down to the stone: from above
  it reads as one more zone.
- At the lip the turf ends on its soil over the stone, never a dark hole.
- Never project the ground texture from above onto the lip's bevel: on the slope it stretches into
  stripes.

## The meadow

### From the island view

- The meadow is one even sward: a uniform carpet of grass with only soft, broad changes over it.
  Avoid a field of tussocks or lumps.
- The island's top is one sward, about 0.5 m tall, with no zones across it. Avoid tiers of height
  and tint by the soil (a short yellow-green band along the windward coast, a taller, deeper grass
  on deep soil, gravel patches inland): from above they read as a map laid over the meadow.
- Its height swings gently: patches a few metres across over broad swells, a short turf here and a
  taller sward there, running into each other blade by blade. From above that is a soft mottling,
  never a zone, a line, a path or a hollow. A short turf walled by tall grass, two levels, reads as
  a hole dug into the lawn.
- Avoid large patches of different tone, dryness or bare earth: they break the lawn into what reads
  from the island view as camouflage and dark blotches. No pattern of dots on the blades.

### Close up

- Dense, long, sword-shaped blades, wide to high up and tapering to a point, arcing over under their
  weight. Each is a little taller or shorter, turned and leaning its own way, so they cross rather
  than look combed.
- The grass grows in clumps about a metre across that share their height, lean and colour, and
  differ from each other only a little (a tenth of the height either way). The field is not a mown
  lawn, and the wind moves it in broad sweeps but never combs it flat as one pile. The layering
  comes from the grass itself: each clump gives its blades their lean and its stroke its colour.
- Avoid clumps grown as visible mounds (a quarter of them half again as tall, leaning out, each lit
  on one side and shaded on the other): they make the island's top read as a field of lumps.
- Each blade reads as a rounded leaf, its light turning across its width (a short one folded into
  two leaves), and only a little apart from its neighbours in value and colour.
- From the ground up the sward has a meadow's layers: dead leaves and the old leaves' straw sheaths
  low in it, the green leaves over them. No flowering stems stand over it.
- No low herbs grow under it (clover mats, plantain rosettes): from the island view they do not
  read.

### Colour

- One grass colour, a bright, fresh, natural green, matte with only a faint gloss. A pale sheen over
  the blades reads as plastic.
- The colour (fresh green, yellow green, olive, a few dry leaves) changes from stroke to stroke, a
  few clumps sharing one, a little either way, so the lawn reads as a painter's strokes of one green
  and its average stays one colour. Avoid a single dyed green, which reads as plastic, and every
  blade and clump its own value and height, which from the island view breaks the lawn into a
  grainy scatter of tufts over dark ground.
- The blades keep a sunlit leaf's albedo, within real ones
  ([Look values](../reference/look-values.md#albedo)).
- The gaps between blades are a deep, cooler green, never near black, under tips that stand out
  lighter, and yellow-green where the sun shines through them.
- Under a closed sky the lawn keeps its green, the sky's light having passed among the blades. It
  does not turn yellow when the sun goes in.
- Looking toward the sun the whole lawn glows; away from it the lawn is plainer and greener.

### Lighting in the grass

- The shadowing inside the grass comes from the grass itself, never from painted darkening. The
  blades and clumps toward the sun shadow those behind them and the ground under and beside them,
  softly, as light passes between the blades, darkening toward the ground: a deep green, never
  black.
- Shadows cast on the meadow by anything standing on it are soft and light.
- The only large shadows that cross the meadow are the real clouds', drifting with the cloud layer
  overhead. No patches are painted or animated onto the island to vary its light.

### The ground

- The island's ground is one soil, under the meadow and under the bamboo alike: a brown earth that
  shows through the gaps between the blades near and far, with grain from a scanned ground texture.
  The meadow's colour is the colour of its blades over that earth. The values:
  [Look values](../reference/look-values.md#albedo).
- The groves' floor is the same soil and the same grass, sparser ([The bamboo](#the-bamboo)).

### The short turf

- The short turf is a closed mat, as a wind-cropped or shallow-soil turf is: its leaves splayed out
  over the ground, its base olive with thatch and only flecks of earth.
- From every view and at every zoom the meadow is one dense sward, a little yellower where it is
  short. Bare earth shows only in its few gaps. Avoid thin grass over brown ground, and a ground
  that changes colour as the camera zooms.

## The flowers (parked)

The meadow draws no flowers, and no option brings them back. Whether the meadow keeps flowers
round the groves is open. The design, kept for when it
returns:

- The flowers are part of the meadow: whole plants among the grass, never heads floating over it.
  The two kinds below take their names and looks from the texts on the immortals' islands, which
  inspire the island's plants without binding them ([The creatures](life-and-islanders.md#the-creatures)).
- The yaoxiang (遙香草, Shiyi ji: "flowers like cinnabar, leaves narrow and white, like the day lily")
  is a day lily's clump: a fountain of narrow, pale silvery leaves and two to four scapes over the
  sward, each holding cinnabar trumpets out at a slant, each its own way, dark in the throat, with
  buds, a closed trumpet or a spent flower among them.
- The zhuyu (祝餘, Shanhai jing: "like chives, with blue-green flowers") is a chive's clump of dark
  blue-green leaves under round heads of sky-blue star florets, loose enough to see the stars, just
  over the sward, with tight pale buds and half-open heads among them.
- The plants differ: taller and shorter scapes (some heads held low among the blades and shaded
  with them), larger and smaller flowers, a little apart in colour.
- They are all in flower at once, the year round: the island's sign of an immortals' land.
- They grow in swaths of one kind, as if painted by a broad brush, some 6 m across, spread evenly
  over the island's top. From the island view each swath is one stroke of colour on the lawn,
  cinnabar or sky blue, its flowers covering about a third of its middle (the green showing between
  them) and thinning at its rim; a few single plants stand between the swaths.
- Each swath's kind is its ground's: the zhuyu in the exposed coast's wind-cropped turf, the shallow
  pockets and on dry ground, among shorter grass; the yaoxiang over the rest of the meadow, most in
  the sheltered sward. None on the lip, and none in the bamboo's groves or their shade, where
  flowers render dull.
- Avoid flowers scattered as small drifts or single heads: from the island view they read as specks
  or confetti, never as the island's colour.
- They are lit as the meadow is, darker low among the blades and lighter at the top, and never
  brighter than the sunlit grass tips: a flower that outshines the lawn reads as lit from within.
  They sway with the grass.

## The yunpeng (parked)

The island holds no yunpeng: among the plants that give the island its layers it was one accent too
many. The kind, its light and its rules stay, and it returns by its count alone. The design, kept
for when it returns:

- A herb of the sunken mountain Yuanjiao grows in the meadow: the yunpeng (芸蓬, Shiyi ji: "white as
  snow, a stem two zhang long, at night it gives a white light").
- Single clumps of straight white stalks stand far apart (at least about 13 m) on the open meadow,
  out of the bamboo's groves and their inner floor and in from the cliff's edge: their count
  follows the open meadow's area, so a small island, whose meadow is small, may have none.
- It is an accent, never a stand: tall and glowing, a drift of such clumps would hide the islanders
  by night.
- Its glow by night stays a soft white that lights the ground round a clump, never a lamp.

## The bamboo

- Penglai's own bamboo (浮筠之簳, Shiyi ji: "green leaves, purple stems, seeds as big as pearls")
  grows in a few groves, as a running bamboo's: culms that vary in height and girth, the taller the
  thicker, edges that run out in lobes and single culms ahead of them on the open meadow. Avoid one
  round crown and a closed forest.
- The groves stand anywhere on the land in from the walker's loop, except a clearing about the
  land's middle, the flat land nearest the world's centre: open ground to build on. They hold about
  a tenth of the land: one to a few groves on a small island, more on a large one, fewer and smaller
  on a narrow one, and never none: a narrow island, such as a ring round a lagoon, holds one where
  its land is widest. With the pines they are the island's tallest layer, seen against the sea from
  the island view.
- Its culms are tall and slender, bare to about half their height, their leaves narrow and in loose
  drooping layers, so the culms show from above between them.
- Its stems are a warm olive green, one family with its leaves and the meadow, a little darker than
  the leaves. The old culms keep that lightness and turn yellower and duller as a whole, with a
  dull light brown mottle low down; each node carries a thin pale ring with a darker band above
  it, and the culms differ a little in lightness, so a grove seen from inside is not a fence of one
  green. Avoid culms darker than the grove floor in the same light: in shadow they read as black
  or blue-grey bars. The old text gives the bamboo its name; no culm is purple.
- Its leaves are nearly as matte as the meadow's blades: no pale sheen over a crown, whose lit
  leaves stay a plain green and whose depth stays dark. The inner leaves of a crown and the crowns
  deep in a grove are darker. Up close, about a quarter of the leaves have a browned, dried tip and
  a few are old and yellow; a leaf's underside is a duller, bluer green than its upper face.
- Each plant's leaves take their own colour along one band, from a clear saturated green to a pale
  yellow green, hue and lightness together, the plants spread evenly along it, so a grove's crowns
  read as many greens around the same mean, not one block of colour. No plant is darker than that
  green: a dull grey green end, darker than charcoal under the crown's own shade, made a culm read
  near black in full sun.
- Under a sun more than a few degrees up, a crown's shaded leaves still take a share of the sun
  through the leaves above, so its dark side reads green rather than as dark and as blue as the
  sky. At a sun on the horizon, under a closed sky and by night they take none.
- A leaf lit from behind glows on its own colour, so a grove seen against the sun has no black
  side.
- Under a closed sky the crowns keep their green as the lawn does, a dark, rich green, the sky's
  light having passed through and off their leaves. At a low sun they take its warm colour instead.
- A grove is dark inside, its canopy hiding most of the sky from its floor; its culms are lit where
  the sun finds them. Its floor in shadow reads darker than the open shade at its edge, and darker
  still deeper in. Its culms in shadow stand a little darker than the crowns over them, olive
  stems against the light between, and the faces toward the grove's open sides read lighter than
  those toward its inside.
- Its floor is the meadow's ground and grass, the grass thinning over a few metres about the culm
  line to about a third of the meadow's under the culms, at its full height, along a ragged edge.
  Under the culms nothing else grows; ferns stand in the shade at a grove's edge.

## The other plants

The island holds its plants in layers round its woods, with open meadow between them; the plants
never fill the island. The tallest layer is the bamboo's groves and a few stands of pines, a middle
layer stands at the woods' open edges and in small islands on the meadow, and a low layer grows in
the woods' shade. Most of the low and middle plants are there to be looked at: broad leaves and
bright flowers against the bamboo's and the pines' fine dark greens.

- Broadleaf trees stand alone on the open meadow, far apart and clear of the groves, each a
  landmark the eye finds from the island view, never part of a wood. They are parked while their
  look is reworked: the island grows none.
- Pines stand in stands of three to six, about one stand per 2,600 m² of land, each stand on the
  open land farthest from the woods already there, so the woods spread over the island with
  meadow between them. None stands at the land's middle. A stand's middle pine is its tallest and
  the others smaller the farther out, with a young pine or two at its edge: a stand is never a row
  of equal cones. Every island holds at least four pines: where its open land is too narrow or lies
  about the middle, a stand goes nearer the coast and the groves.
- Bananas stand in small groups of two to five clumps on the open side of a grove's edge, where
  the meadow meets the culms: a mid-height layer between the grass and the bamboo. Heliconias
  stand in small groups just in front of a grove's edge.
- Every wood has a skirt: shrubs in a band 1 to 3 m out beyond the bamboo's canopy or a pine's
  crown, larger near the wood and smaller beyond, with heliconias and strelitzias among them by the
  groves. The band breaks now and then. Without it, the woods rose bare from the grass and read as
  lone green blocks from the island view. No ferns in it: in the sun, a fern seen from above reads
  as a dark star on the grass.
- Now and then, well clear of the woods, a small island of the middle layer stands in the sun on
  the open meadow: a shrub or a few with a group of strelitzias on one side, or a clump of shrubs
  of mixed sizes. An island stands whole or not at all, so no strelitzia stands alone on the
  grass. Every island holds at least eight shrubs: where it has few woods to skirt, more of these
  islands stand nearer the coast and the woods.
- Monsteras, elephant ears and ferns grow low in the shade just inside a grove's edge and under
  the pines' crowns, each kind in drifts of its own. Ferns also grow in a ring under each broadleaf
  tree's crown and now and then along the top of a cliff, smaller there, between its edge and the
  walker's loop.
- Palms grow on a beach, above its swash, alone or a few together, leaning out to the sea; their
  number follows the beach's length. Every island holds at least four: where its beach is short,
  the rest stand on the top of the coast in its lee, between the cliff's edge and the walker's
  loop, leaning out over the sea.
- The game starts on the beach: on the dry sand of the open sea's beach, with sand all round for
  three people to lie a few steps apart, within 8 m of a palm, and of such places the one nearest
  the land's middle. Where a ring's lagoon has a beach too, the start is still on the open sea's.
- Each plant keeps clear of the others' crowns, and each has a seed of its own that names it.
- A felled pine, palm or shrub and a cut culm leave nothing behind: no stump, no fallen trunk.
  Its shadow goes with it. What the plants first made of the ground stays as it was: the grove's
  floor of fallen leaves, its shade in the ambient light and the meadow's thinning under it, and
  the skirt of shrubs round a felled pine. A tree that grows back stands where it stood, at a few
  sizes, as a smaller tree of the same form, never another tree.

## The stone outcrops

In a few places the island's rock comes out through the meadow: an outcrop of one to three jointed
blocks, the largest one and a half to two and a half metres across, with a scatter of pieces
broken off them lying round on the grass. The outcrops are the island's stone for the game: each
block and piece can be taken, and a taken stone is gone from the ground.

- There are few outcrops, about one per 1,400 m² of land, never fewer than two and never more than
  nine, far apart from each other. The first is a short walk from the land's middle, within 26 m,
  so the first stone is near the open ground; each next one stands where the meadow is farthest
  from those already there. At least two of them, the first among them, have three or more pieces
  lying round: where the meadow is narrow, they may stand nearer the walker's loop, the groves and
  the pines, and nearer each other.
- An outcrop stands on the open meadow, well inland: none on a beach or its bank, none along the
  rim and the walker's loop, none in a grove or under a pine's crown, none on a plant. The rock
  that shows at the coast is the cliffs'; an outcrop is the same rock showing through the turf
  inland. Avoid stones sprinkled evenly over the meadow, and avoid a band of stone along the rim.
- A block is a piece of the cliff's rock and reads as one: the cliff's stone, its grain and grey,
  broken along the same joints and beds, its top level or gently tilted, sunk deep into the turf
  so a little over half of it shows. An outcrop's blocks are turned alike, to the rock's joints,
  and lean against the largest, so they read as one body of rock broken apart, not as boulders
  dropped on the grass. The pieces lie flat, bedded in the turf, turned any way.
- The ground round each stone is worn: bare soil right at its foot, then the grass thin and short
  for a metre or so, longer and thicker farther out, so the stones sit in the meadow and do not
  float on it. The wear belongs to the place: it stays when a stone is taken.
- No dark ring of shade is painted on the ground round a stone; its contact shade comes from the
  light (the sun's shadow and the screen's ambient occlusion), so a taken stone leaves no shade
  behind.

## What grows and what does not

- Besides the meadow, the island grows only the plants above, in layers with open meadow between
  them: the island is a low, rolling top ringed by cliffs and beaches, never a closed forest.
- The walker's loop, about 5 m in from the coast, stays open meadow, so nothing that grows there
  hides the walker's legs.
- Plants that matter to play are content placed in the world, not terrain
  ([Game design](game-design.md#the-island)).

## The wind

- All vegetation moves in one wind: gusts visibly sweep the meadow and change as they go. Still air
  is the rest pose.
- The wind turns with the weather and has levels: light, gentle, fresh, strong. It is gentle most of
  the time, fresh at times, light or strong rarely. It comes mostly from within 40 degrees of the
  prevailing wind, and now and then from the opposite side.
- The landscape keeps the prevailing wind: it sets which parts of the meadow are exposed to the
  wind.
