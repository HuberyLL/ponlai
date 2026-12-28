// The render pipeline's building entry point: what only a building has. Its skeleton, how a wall, a roof, a vault
// or a stair is laid along it out of pieces, and what the years take from it. The pieces themselves, and what
// they are made of, are behind the making's entry point (making.ts).
//
// It is plain code and loads in plain node, as the plants' entry point (plants.ts) does, and it is
// apart from the headless one (data.ts) for the same reason: the world generator's pin must not
// move while no building of these stands in the world.
export { type MatWall, matWall } from './building/MatWall.ts';
export { type Corner, type Side, acrossOf, heightOf, levelOn, levelsOn, meeting as roofsMeeting, onSide, outOf, reachAt, risesOf, roofOver, rowOn, runsOf, saddled, seenAt, seenRuns, tipOf, upTo, valleysOf } from './building/plan/Roof.ts';
export { type Arc, type Arch, arcsOf, halfAt, outlineOf, topOf, voussoirsOf } from './building/plan/Arches.ts';
export { type Area, type Oblong, type Spot, boundsOf, crossingsAt, lessBy, linesOver, oblongsOf, setOut, turnedTo, within } from './building/plan/Areas.ts';
export { type FrontBay, type Storey, balconyOn, blockOf, curtained, gridOf, gridOutline, inRow, insetBy, loggiasOn, pitchedOver, portalsOf, roundedAt, rowWide, sideOf, stepsTo } from './building/plan/Blocks.ts';
export { poles, scaffold, street } from './building/plan/Streets.ts';
export { inEach, like, walledIn } from './building/plan/Boxes.ts';
export { type Weathering, buttress, flying } from './building/plan/Buttress.ts';
export { type Banding, type Head, type Opens, type Roofing, type Storey as CarriedStorey, box, carried, evenly, headed, moveOut } from './building/plan/Carried.ts';
export { arcade, bridge, postedHall, roofed, sails, wheel } from './building/plan/Works.ts';
export { type Pattern, type Stick, framedWall } from './building/plan/Framing.ts';
export { and, columnFor, fronted, ringWall, seats, steppedUnder, stepsUp, walledAs } from './building/plan/Fronted.ts';
export { type Ceiling, coffered } from './building/plan/Ceilings.ts';
export { type Corbel, crenelled, lengthOf, machicolated, onOutline } from './building/plan/Corbels.ts';
export { type Hole, type Outline, type Stretch, type WallFace, alongRun, battled, cornersOf, courseOf, endOf, facesOf, headAt, headsOf, joined, longOf, outlinesAt, roundRun, shifted, slabsOf } from './building/plan/Courses.ts';
export { type Face as WallSide, facesOfWalls, heaped, levelsOf, straightened } from './building/plan/Faces.ts';
export { Aging, type Decay, shortened } from './building/plan/Decay.ts';
export { type Front as Facade, type Opening, after, gridded, parted } from './building/plan/Front.ts';
export { type Comb, cellsOf } from './building/plan/Combs.ts';
export { type Honeycomb, type Tinge, growCell } from './building/Honeycomb.ts';
export { type Palette, type Relieved, type Row as PictureRow, bent, faded, jointed, registered, signed } from './building/plan/Registers.ts';
export { type FittedPlan, type Fixed, fitted, leftOf } from './building/plan/Fitted.ts';
export { type MassFace, type Recess, buttressed, facesOfLeaning, facesOfMass, heightOver, ringAt } from './building/plan/Masses.ts';
export { type Panel, archArea, framing, oblongArea, spandrels } from './building/plan/Panels.ts';
export { type Cord, type Held, type Hung, awning, curtain, edgeOf, offCloth, onCloth, overPoles, sail, tautOf } from './building/plan/Hung.ts';
export { moved } from './building/plan/Moved.ts';
export { gabled, porch } from './building/plan/Porches.ts';
export { type Member, type Order, ORDERS, colonnade, contracted, entablature, farOf, highOf, mouldingLine, raked, rotunda, sizesOf, swelling } from './building/plan/Orders.ts';
export { type PlantCharacter, type Planting, cladInLeaves, livesIn, plantedOn } from './building/plan/Planted.ts';
export { type CreptStrand, clingingTo, creptOver, nearestSteads, rootedOver } from './building/plan/Crept.ts';
export { type SoilBed, type Stead, type SteadFace, lotAt, oblongFace, steadsOf } from './building/plan/Steads.ts';
export { raftersOf } from './building/plan/Rafters.ts';
export { type Lap, type Layer as RoofLayer, type Loose, climbed, crossed, lapped, strung, trackOf } from './building/plan/Rows.ts';
export { type Bar, type Bay, type Brackets, type Fill, type Flight as StairFlight, type Floor, type FramePlan, type Ground, type Post, type Rail, type Roof, type Skeleton, type Wall, bones, framed as frameOf, inBays, married, riseOf, rectangle, ring as ringOf, stacked, together as skeletonsTogether } from './building/plan/Skeleton.ts';
export { stairs, woundRamp } from './building/plan/Stairs.ts';
export { type Hold as LeadHold, type Led, type LedFace, type LedStrand, type LedTo, type LeadPlan, Leads } from './building/plan/Leads.ts';
export { type Swelled, type Swelling, swollen } from './building/plan/Swell.ts';
export { terraced, widened } from './building/plan/Terraces.ts';
export { bayPlaces, dormers, loadHigh, pieces, pilastered, ranged, stack, walkRound } from './building/plan/Ranged.ts';
export { type Garb, STANCES, dyed, elephant, goose, hood, horse, lion, mirrored, monster, person, rearing, sized as sizedAs, unlike } from './building/plan/Rounded.ts';
export { type Robed, type Robes, headOf, robed } from './building/plan/Robed.ts';
export { type Bent, type Grip, GRIPS, handOf } from './building/plan/Hands.ts';
export { type Skull, type Remains, skeletonOf, skullOf } from './building/plan/Bones.ts';
export { bankOf, cloudOf, curlOf, lockOf, toward } from './building/plan/Clouds.ts';
export { type Coiled, type Coils, coiled, grouped, serpentHead } from './building/plan/Coiled.ts';
export { type BeastHead, type Guardian, type Held as HeldBeast, beastHead, chainOf, guardian, pawOf, shackles } from './building/plan/Guardians.ts';
export { SPANS, roundPath, spanAlong, spanHall, spanPoints, spanScreen, spanned } from './building/plan/Spans.ts';
export { type Pile, type SteppedPlan, type StoreyLayer, type StoreyPiece, facing, fourfold, pileHigh, pileLine, piled, steppedRing, steppedSection, tapered } from './building/plan/Towers.ts';
export { drum, ironLadder, mainOn, ringWalk } from './building/plan/Vessels.ts';
export { type Dressing, DRESSINGS, dressed } from './building/plan/Windows.ts';
export { type Facet, type Hull, type Mound as HeapedMound, type Outfit, type Thing as OutfitThing, boxFacets, cornersAbout, gatheredOutfits, loftedFacets, outfit, outfitAt, placeIn, standAt, thingAt } from './building/plan/Outfit.ts';
export { latticeBars } from './building/plan/Lattices.ts';
export { cellField, cellWing, radiatorWing } from './building/plan/Wings.ts';
export { type Link as DoorLink, type Module, MODULE_DOOR, ballModule, blownModule, bodiesOfModules, dockedModules, drumModule, hullsOfModules, lockModule, nodeModule, servedModules, tunnelModule } from './building/plan/Modules.ts';
export { type Winding, winding, windingTo } from './building/plan/Winding.ts';
export { bow, cornered, hoop, mirroredSurface, outlines, overBall, ribbon, ring as oval, turnedBody } from './building/plan/Curves.ts';
export { type Lattice, ballOfCells, beyond, bracedNet, clippedNet, latticeOn, meeting } from './building/plan/Nets.ts';
export { type Curved, type Parting, type Rim, type Share, type Surface as CurvedSurface, along as profileAlong, curveThrough, parts, ribsOf, shellOf, surfaceOf, trackOn } from './building/plan/Surfaces.ts';
export { type FaceStone, type Vault, stonesOn, vaultOf } from './building/plan/Vaults.ts';
export { type Thatch, thatch } from './building/Thatch.ts';
