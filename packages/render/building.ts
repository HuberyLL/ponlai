// The render pipeline's building entry point: the parts a building is put together from, and the
// structures those parts make.
//
// It is plain code and loads in plain node, as the plants' entry point (plants.ts) does, and it is
// apart from the headless one (data.ts) for the same reason: the world generator's pin must not
// move while no building of these stands in the world.
export { type Block, growBlock } from './building/Block.ts';
export { type Bearing, Build, Stock, type Structure } from './building/Build.ts';
export { type Bundle, growBundle } from './building/Bundle.ts';
export { type Cane, growCane, sheafOf } from './building/Cane.ts';
export { type Cloth, hangCloth } from './building/Cloth.ts';
export { type Carved, growCarved } from './building/Carved.ts';
export { type Coat, growCoat } from './building/Coat.ts';
export { type Culm, type CulmCoat, type CulmPiece, growCulm } from './building/Culm.ts';
export { type Paint, type Point, type Stroke, doubled, laid, ringed } from './building/Drawing.ts';
export type { Carving, Form, Placed } from './building/Form.ts';
export { Heap } from './building/Heap.ts';
export { type Nail, type Strap, growHook, growNail, growStrap } from './building/Iron.ts';
export { type Lashing, type Standing, feel, marksIn, tieCrossing, tieHead } from './building/Lashing.ts';
export { type Log, type Shaped, growLog, shapeLog } from './building/Log.ts';
export { type Mat, weaveMat } from './building/Mat.ts';
export { type MatWall, matWall } from './building/MatWall.ts';
export type { PartMaterial } from './building/Material.ts';
export type { Rgb as Colour } from './ground/Skin.ts';
export { arc, beads, cloud, curl, disc, flower, fret, leaf, lobedPetal, pathOf, peony, peonyLeaf, petal, ring, scroll, vine } from './building/Motifs.ts';
export { type Pane, growPane } from './building/Pane.ts';
export { type Closing, type Corner, type Edges, type Over, type Side, edgesOf, heightOf, levelOn, onSide, outOf, reachAt, rowOn, tipOf, upTo } from './building/plan/Roof.ts';
export { type Course, type Hole, type Stretch, type WallFace, courseOf, facesOf, headAt, joined, openAt, slabsOf } from './building/plan/Courses.ts';
export { type Rafter, raftersOf } from './building/plan/Rafters.ts';
export { type Lap, type Layer, type Loose, crossed, lapped, strung, trackOf } from './building/plan/Rows.ts';
export { type Bar, type Bay, type Brackets, type Fill, type FramePlan, type Skeleton, type Wall, closedAt, framed as frameOf, inBays, ring as ringOf, riseOf, together } from './building/plan/Skeleton.ts';
export { bentAt, drawnIn, growPipe, limp, wayOf } from './building/Pipe.ts';
export { type LaidRope, layRope } from './building/Rope.ts';
export { type Laid, type Sheet as ThinSheet, growSheet } from './building/Sheet.ts';
export { type Thatch, thatch } from './building/Thatch.ts';
export { type Solid, groundOf, layLine } from './building/Tie.ts';
export { type Timber, growTimber } from './building/Timber.ts';
export { type Place, type Run, type Touch, runsAt, touched } from './building/Touch.ts';
export type { Vec } from './vegetation/grown/Axis.ts';
