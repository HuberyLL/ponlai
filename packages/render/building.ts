// The render pipeline's building entry point: the parts a building is put together from, and the
// structures those parts make.
//
// It is plain code and loads in plain node, as the plants' entry point (plants.ts) does, and it is
// apart from the headless one (data.ts) for the same reason: the world generator's pin must not
// move while no building of these stands in the world.
export { growBent, growLeaned } from './building/Bend.ts';
export { type Block, growBlock } from './building/Block.ts';
export { type Asked, type Bearing, Build, type Fate, type Line as PieceLine, type Structure, seedOf } from './building/Build.ts';
export { type Bundle, growBundle } from './building/Bundle.ts';
export { type Cane, growCane, sheafOf } from './building/Cane.ts';
export { type Cloth, hangCloth } from './building/Cloth.ts';
export { type Carved, growCarved } from './building/Carved.ts';
export { type Coat, growCoat } from './building/Coat.ts';
export { type Culm, type CulmCoat, type CulmPiece, growCulm } from './building/Culm.ts';
export { growDrawn, oblongSection } from './building/Drawn.ts';
export { type Paint, type Point, type Stroke, doubled, laid, ringed } from './building/Drawing.ts';
export { type Carving, type Form, type Placed, lieOf } from './building/Form.ts';
export { Heap } from './building/Heap.ts';
export { type Nail, type Strap, growHook, growNail, growStrap } from './building/Iron.ts';
export { type Lashing, type Standing, evenLog, feel, marksIn, tieCrossing, tieHead } from './building/Lashing.ts';
export { type Log, type Shaped, growLog, shapeLog } from './building/Log.ts';
export { type Mat, weaveMat } from './building/Mat.ts';
export { type MatWall, matWall } from './building/MatWall.ts';
export type { PartMaterial } from './building/Material.ts';
export type { Rgb as Colour } from './ground/Skin.ts';
export { arc, beads, cloud, curl, disc, flower, fret, leaf, lobedPetal, pathOf, peony, peonyLeaf, petal, ring, scroll, vine } from './building/Motifs.ts';
export { type Pane, growPane } from './building/Pane.ts';
export { type Corner, type Side, acrossOf, heightOf, levelOn, levelsOn, onSide, outOf, reachAt, risesOf, roofOver, rowOn, runsOf, saddled, seenAt, seenRuns, tipOf, upTo, valleysOf } from './building/plan/Roof.ts';
export { type Arc, type Arch, arcsOf, halfAt, outlineOf, topOf, voussoirsOf } from './building/plan/Arches.ts';
export { type Area, type Spot, boundsOf, crossingsAt, lessBy, linesOver, oblongsOf, setOut, turnedTo, within } from './building/plan/Areas.ts';
export { type FrontBay, type Storey, balconyOn, blockOf, curtained, gridOf, gridOutline, inRow, insetBy, loggiasOn, pitchedOver, portalsOf, roundedAt, rowWide, sideOf, stepsTo } from './building/plan/Blocks.ts';
export { poles, scaffold, street } from './building/plan/Streets.ts';
export { inEach, like, walledIn } from './building/plan/Boxes.ts';
export { type Weathering, buttress, flying } from './building/plan/Buttress.ts';
export { type Head, type Opens, type Roofing, type Storey as CarriedStorey, box, carried, evenly, headed, moveOut } from './building/plan/Carried.ts';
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
export { type Inlay, type InlayPiece, type InlayTint, growInlay } from './building/Inlay.ts';
export { type Panel, archArea, framing, oblongArea, spandrels } from './building/plan/Panels.ts';
export { type StarPlan, insetRing, onGrid, starsOf } from './building/plan/Stars.ts';
export { moved } from './building/plan/Moved.ts';
export { gabled, porch } from './building/plan/Porches.ts';
export { type Member, type Order, ORDERS, colonnade, contracted, entablature, farOf, highOf, mouldingLine, raked, rotunda, sizesOf, swelling } from './building/plan/Orders.ts';
export { raftersOf } from './building/plan/Rafters.ts';
export { type Lap, type Layer, type Loose, climbed, crossed, lapped, strung, trackOf } from './building/plan/Rows.ts';
export { type Bar, type Bay, type Brackets, type Fill, type Flight, type Floor, type FramePlan, type Post, type Rail, type Roof, type Skeleton, type Wall, bones, framed as frameOf, inBays, married, riseOf, rectangle, ring as ringOf, stacked, together } from './building/plan/Skeleton.ts';
export { stairs, woundRamp } from './building/plan/Stairs.ts';
export { type Swelled, type Swelling, swollen } from './building/plan/Swell.ts';
export { terraced, widened } from './building/plan/Terraces.ts';
export { type Winding, winding, windingTo } from './building/plan/Winding.ts';
export { type FaceStone, type Vault, stonesOn, vaultOf } from './building/plan/Vaults.ts';
export { bentAt, drawnIn, growPipe, limp, wayOf } from './building/Pipe.ts';
export { type LaidRope, layRope } from './building/Rope.ts';
export { type Laid, type Sheet as ThinSheet, growSheet } from './building/Sheet.ts';
export { type Thatch, thatch } from './building/Thatch.ts';
export { type Solid, groundOf, layLine } from './building/Tie.ts';
export { type Timber, growTimber } from './building/Timber.ts';
export { type Place, type Run, type Touch, runsAt, touched } from './building/Touch.ts';
export type { Vec } from './vegetation/grown/Axis.ts';
