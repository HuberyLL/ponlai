// The render pipeline's making entry point: what things are made of and how a piece of one is made, whatever
// it is a piece of: a house, a jar, an axe. Materials, the ways a piece gets its form (cut, turned, drawn, bent,
// woven, laid as a rope, cast), what holds two pieces together, what is drawn on them, what use and weather leave
// on them, and the list in which the pieces of a thing stand.
//
// It is plain code and loads in plain node, as the plants' entry point (plants.ts) does. What only a building
// has, its skeleton and what is laid along it, is behind the buildings' (building.ts).
export type { Band as ItemBand } from './making/Band.ts';
export { growBent, growLeaned } from './making/Bend.ts';
export { type Block as MasonryBlock, growBlock } from './making/Block.ts';
export { type Asked, type Bearing, Build as StructureBuild, type Fate, type Line as PieceLine, type PlantPut, type Structure } from './making/Build.ts';
export { seedOf } from './util/noise.ts';
export type { Posture } from './making/Bones.ts';
export { type Bundle, growBundle } from './making/Bundle.ts';
export { type Cane, growCane, sheafOf } from './making/Cane.ts';
export { type Cloth, hangCloth } from './making/Cloth.ts';
export { clusterOf, crystalOf } from './making/Crystal.ts';
export { type Carved, growCarved } from './making/Carved.ts';
export { type Coat as PlasterCoat, growCoat } from './making/Coat.ts';
export { type Culm, type CulmCoat, type CulmPiece, growCulm } from './making/Culm.ts';
export { blades, grains, hooks, mask, thunder, wisps } from './making/Bronze.ts';
export { brushed, charmOf, column, sealOf } from './making/Brush.ts';
export { type Cover as BodyCover, type Hinge, ballOf, coverOf, halfAt as broadAt, hingeOf, lying, outAt, roundOf as outlineRound, setOn, turnTo } from './making/Covered.ts';
export { growDrawn, oblongSection } from './making/Drawn.ts';
export { type Paint, type Point, type Stroke as DrawnStroke, bentRound, doubled, laid, ringed } from './making/Drawing.ts';
export { type Blade as ToolBlade, type Carving, type Form, type Limb, type Placed, lieOf } from './making/Form.ts';
export { type Frame as BodyFrame, type Member as BodyMember, beast, bird, bonesOf, crawler, gripped, man, ownOf, serpent } from './making/Frames.ts';
export { Heap } from './making/Heap.ts';
export { type Nail, type Strap, growHook, growNail, growStrap } from './making/Iron.ts';
export { type Item as HeldItem, type Spot as ItemSpot, type Stuffs, growItem } from './making/Item.ts';
export { pinned, tailed } from './making/Joints.ts';
export { type Lashing, type Standing as StandingLog, evenLog, feel, marksIn, middleOf as middleOfLog, tieBeside, tieCrossing, tieHead } from './making/Lashing.ts';
export { type Station, pleats } from './making/Lofted.ts';
export { type Log, type Shaped, growLog, shapeLog } from './making/Log.ts';
export { type Mat, weaveMat } from './making/Mat.ts';
export type { PartMaterial } from './making/Material.ts';
export type { Rgb as Colour } from './ground/Skin.ts';
export * as figures from './making/Figures.ts';
export type { Figure } from './making/Figures.ts';
export { arc, beads, cloud, curl, disc, flower, fret, leaf, lobedPetal, pathOf, peony, peonyLeaf, petal, ring, scroll, vine } from './making/Motifs.ts';
export { type Pane, growPane } from './making/Pane.ts';
export { type Inlay, type InlayPiece, type InlayTint, growInlay } from './making/Inlay.ts';
export { type StarPlan, insetRing, onGrid, starsOf } from './making/Stars.ts';
export { type CellPane, growBentPane, growCellPane, growFoil } from './making/Cell.ts';
export { growSwept } from './making/Swept.ts';
export { growMolten } from './making/Molten.ts';
export { type Round as DrawnRound, roundOf } from './making/Rounds.ts';
export { type Hand as ScriptHand, signOf } from './making/Script.ts';
export { bentAt, drawnIn, growPipe, limp, wayOf } from './making/Pipe.ts';
export { type LaidRope, layRope } from './making/Rope.ts';
export { type Laid, type Sheet as ThinSheet, growSheet } from './making/Sheet.ts';
export type { Cut as SewnCut, Edge as SewnEdge } from './making/Sewn.ts';
export type { Stitches } from './making/Stitch.ts';
export type { Traced } from './making/Traced.ts';
export { growTrimmed } from './making/Trimmed.ts';
export type { Tuft as ItemTuft } from './making/Tuft.ts';
export { type Solid, groundOf, layLine } from './making/Tie.ts';
export { type Timber, growTimber } from './making/Timber.ts';
export { type Place as TouchedPlace, type Run, type Touch, runsAt, touched } from './making/Touch.ts';
export type { Coursed } from './making/Weathered.ts';
export type { Vec as MadeVec } from './vegetation/grown/Axis.ts';
