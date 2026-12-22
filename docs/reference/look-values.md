# Look values

This page lists the measured values of the island's look: lighting and shadows, exposure, water
and albedo. They record the look as it stands and change with it; none is a target to keep. Design
quantities (a size, a height or an angle chosen for the look) stay on the design page, beside the
decision they belong to. What each value means for the look, and why, is in
[Art direction](../design/art-direction.md) and the subject pages it lists.

## Lighting and shadows

| Quantity | Condition | Value |
| --- | --- | --- |
| Shadow-to-sunlight ratio on flat ground | clear day, noon | about 1/10 to 1/13 |
| Shadow-to-sunlight ratio on flat ground | clear day, afternoon | about 1/8 |
| Shadow-to-sunlight ratio on flat ground | clear day, low sun | about 1/3 to 1/6 |
| Sunlit-to-shadowed ratio of the open meadow | clear or fair day, noon | about 3 to 4.5 times |
| Lit meadow against the grass in a wide cast shadow beside it | clear day, sun at 22 degrees; camera 8 to 9 m from a lawn beside a wide cast shadow, looking 32 to 35 degrees down, the sun behind or to the side; lit and shadowed grass told apart by the light averaged over a few pixels | about 4.6 times (5.1 with the bounce light ungraded) |
| Light in that shadow divided by light on the lit grass, as r, g, b over g | the same | about 0.8, 1, 1.2 (0.8, 1, 1.3 with the bounce light ungraded) |
| A grove's floor in shadow against the open shadow at its edge | any | about half, darker deeper in |
| Contact shadow where a culm or a stone meets the ground | any | darker by a tenth at most |
| Ground among the grass in shadow, against no loss of sky | screen-space ambient occlusion on | a quarter to a third darker |
| A grove's floor, against no loss of sky | screen-space ambient occlusion on | about a fifth darker |
| A sunlit cliff's shadowed side against its lit side | clear day, golden hour, sun at 3 degrees | a stop or more under |
| A cumulus base against its sunlit tops | clear or fair day | about a stop under |
| Cirrus against the sky around it | clear or fair day, high sun | lighter by a few hundredths of Oklab L at most |
| The sky's lightness, sun at 15 degrees against 22 | overcast | little change |

## Exposure

| Quantity | Condition | Value |
| --- | --- | --- |
| Sunlit grey card on level ground, display value | clear noon | about 0.70 to 0.75 |
| The grey card in open shadow, display value | clear noon | near 0.15 |
| Moonlit grey card on level ground, green display value | deep night | about 0.24 to 0.30 |
| Moonlit grey card on the slopes the moon grazes, green display value | deep night | about 0.23 to 0.25 |
| The closed cloud deck's lightness on screen, away from the sun | overcast | about 0.33 |
| The meadow's lightness on screen under it | overcast | about 0.28 |

## Water

| Quantity | Value |
| --- | --- |
| Chlorophyll in the sea water | about 0.5 mg a cubic metre |
| Depth to which the stones and the seagrass's edges show through, everyday weather | some 5 to 7 m |
| Bubbles in the surf behind the white water, at full aeration | 0.5 % of the water's volume, in bubbles of about 1 mm radius |
| Fine sediment over the shallows where the surf is thickest, its backscattering in green | about 0.02 a metre, some seven times the clear sea's |
| The surf water (debug GUI, Water) | 1, the default |

## Albedo

Linear diffuse albedo of the island's main surfaces.

| Surface | Value |
| --- | --- |
| The meadow's blades | about 0.08, the albedo of a sunlit leaf: a green with red about 0.57 of green (0.52 at the root to 0.64 at the tip) and blue about an eighth |
| The cliff's stone | about 0.1, darker than real limestone (0.2 to 0.35) on purpose |
| The soil between the blades and under the groves | about 0.09, a yellow-brown earth, with grain from a scanned ground |
| The beach's dry sand | about 0.48 in green, red 0.60 and blue 0.35: a pale cream coral sand, the sea floor's sand dry (`packages/island/materials/GroundLook.ts`). Over it, drifts within about 10% of that colour, a grain of a few millimetres in relief, and wind ripples 0.105 m apart from 0.2 to 0.45 m above the sea. Wet sand down to about 0.71 to 0.73 times as light, glossy in the still band of wet sand up to 0.25 m above the sea |
| A grass bank's open earth | about 0.1, a moist topsoil (measured soils run from about 0.05 dark and wet to 0.4 light and dry), its root mat darker |
| The sea floor's clean sand, under the water | about 0.45 in green, red 0.57 and blue 0.33: a coral reef's carbonate sand, measured under the water (`packages/island/world/SeabedTile.ts` FLOOR_ALBEDO); the beach's sand is the same sand |
| The reef's rock | about 0.05 in green under its thick brown growth, red 0.08 and blue 0.025: brown algae, measured under the water; about 0.15 where it is grazed short, a third of the sand's (`packages/island/materials/GroundLook.ts`) |
| The bamboo's culms | about 0.08 averaged over a grove. A new culm: about 0.08, a warm olive, with red about three quarters of green and blue about a quarter. An old culm: as light, yellower and duller, with red about nine tenths of green. A dull light brown mottle as light as an old culm covers up to about a third of an old culm's base. Albedo varies 0.85 to 1.15 times from culm to culm |
| The bamboo's leaves | about 0.12 averaged over the crowns, with red about 0.6 of green and blue about a quarter of green. Each plant lies on a band from a clear saturated green at about 0.105 to a pale yellow green at about 0.13, spread evenly along it |
