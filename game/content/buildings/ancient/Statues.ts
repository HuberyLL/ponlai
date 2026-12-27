// What stands before these buildings, put together of rounded blocks and limbs: a king who sits, a snake's head at
// the foot of a stair, a lion that lies with a man's face. They are what a mason has when the block is roughed out:
// from the road one knows them, a face from near by they have not.
//
// Each stands on y = 0 with its front toward + z, drawn as large as its `high`.
import type { Carved, Placed, Point, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import type { StandingKit } from '../Masses.ts';
import type { Quarry } from './Stones.ts';

const box = ( size: Vec, at: Vec, turn?: Vec, soft = 0.12 ): Placed => ( { form: { kind: 'box', size }, at, turn, soft } ), limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, soft = 0.12, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, soft } ), ball = ( size: Vec, at: Vec, soft = 0.12 ): Placed => ( { form: { kind: 'ball', size }, at, soft } );
const both = ( of: ( e: 1 | - 1 ) => readonly Placed[] ): Placed[] => ( [ 1, - 1 ] as const ).flatMap( of );
/** A plate cut to an outline seen from before, so thick. */
const plate = ( line: readonly Point[], thick: number, at: Vec, soft = 0.08, turn?: Vec ): Placed => ( { form: { kind: 'sawn', thick, line }, at, soft, turn } );

/** A head with its cloth: the face, the cloth's two wings to the shoulders, a beard, a crown; its neck stands on 0. */
const head = ( crown: boolean ): Placed[] => [
	limb( [ [ 0, - 0.2, - 0.05, 0.36 ], [ 0, 0.35, 0, 0.34 ] ] ), ball( [ 1.02, 1.3, 1.06 ], [ 0, 0.75, 0.05 ], 0.1 ), ball( [ 0.66, 0.5, 0.6 ], [ 0, 0.4, 0.27 ], 0.12 ),
	plate( [ [ - 0.52, 1.36 ], [ 0.52, 1.36 ], [ 0.74, 0.95 ], [ 0.92, 0.1 ], [ 0.7, - 0.32 ], [ - 0.7, - 0.32 ], [ - 0.92, 0.1 ], [ - 0.74, 0.95 ] ], 0.5, [ 0, 0, - 0.24 ], 0.05 ), box( [ 1.02, 0.16, 0.9 ], [ 0, 1.27, 0.06 ], undefined, 0.05 ),
	...both( ( e ) => [ box( [ 0.36, 1.05, 0.2 ], [ 0.6 * e, - 0.35, 0.2 ], undefined, 0.06 ), ball( [ 0.3, 0.13, 0.14 ], [ 0.22 * e, 0.86, 0.52 ], 0.03 ), limb( [ [ 0.06 * e, 1, 0.53, 0.035 ], [ 0.22 * e, 1.04, 0.54, 0.045 ], [ 0.4 * e, 0.98, 0.42, 0.03 ] ], 0.03 ), ball( [ 0.12, 0.34, 0.24 ], [ 0.54 * e, 0.78, 0.05 ], 0.03 ) ] ),
	limb( [ [ 0, 0.98, 0.52, 0.05 ], [ 0, 0.74, 0.62, 0.085 ], [ 0, 0.68, 0.6, 0.1 ] ], 0.05 ), limb( [ [ - 0.17, 0.5, 0.52, 0.045 ], [ 0, 0.52, 0.575, 0.06 ], [ 0.17, 0.5, 0.52, 0.045 ] ], 0.03 ), limb( [ [ 0, 0.22, 0.42, 0.13 ], [ 0, - 0.32, 0.5, 0.15 ] ], 0.05 ), limb( [ [ 0, 1.3, 0.5, 0.05 ], [ 0, 1.44, 0.6, 0.075 ], [ 0, 1.54, 0.58, 0.05 ] ], 0.03 ),
	...crown ? [ { form: { kind: 'turned', line: [ [ 1.26, 0 ], [ 1.26, 0.54 ], [ 1.6, 0.6 ], [ 1.95, 0.66 ], [ 1.95, 0.5 ], [ 2.4, 0.4 ], [ 2.75, 0.2 ], [ 2.92, 0.22 ], [ 3, 0.12 ], [ 3.02, 0 ] ] }, at: [ 0, 0, - 0.05 ], turn: [ 0, 0, Math.PI / 2 ], soft: 0.04 } as Placed ] : [],
];
const headed = ( crown: boolean, at: Vec ): Placed => ( { form: { kind: 'joined', of: head( crown ), soft: 0.05 }, at, soft: 0.12 } );

/** A king on his seat, his hands on his knees; 12.8 high. */
const KING: Placed[] = [
	box( [ 4.1, 3.4, 4.6 ], [ 0, 1.7, - 1.25 ], undefined, 0.05 ), box( [ 4.1, 1.6, 0.8 ], [ 0, 4.1, - 3.15 ], undefined, 0.05 ), box( [ 4.3, 0.35, 7.4 ], [ 0, 0.17, 0.1 ], undefined, 0.03 ), box( [ 1.1, 8.2, 0.8 ], [ 0, 5.4, - 2.9 ], undefined, 0.05 ),
	...both( ( e ) => [ limb( [ [ 0.82 * e, 3.7, - 1.4, 0.92 ], [ 0.86 * e, 3.75, 1.2, 0.74 ] ] ), limb( [ [ 0.86 * e, 3.75, 1.35, 0.72 ], [ 0.86 * e, 2.1, 1.55, 0.6 ], [ 0.86 * e, 0.75, 1.45, 0.42 ] ] ), box( [ 0.85, 0.5, 2 ], [ 0.86 * e, 0.55, 2.35 ], undefined, 0.15 ), limb( [ [ 1.62 * e, 7.6, - 1.5, 0.56 ], [ 1.78 * e, 5.9, - 1.2, 0.46 ], [ 1.5 * e, 4.85, - 0.3, 0.4 ] ] ), limb( [ [ 1.5 * e, 4.85, - 0.3, 0.4 ], [ 1.05 * e, 4.65, 1.35, 0.3 ] ] ), box( [ 0.66, 0.24, 0.95 ], [ 0.98 * e, 4.58, 1.6 ], undefined, 0.1 ), ball( [ 1.5, 1.1, 0.8 ], [ 0.62 * e, 7.2, - 0.95 ], 0.25 ) ] ),
	box( [ 3.3, 0.55, 3 ], [ 0, 4.25, - 0.4 ], undefined, 0.2 ), limb( [ [ 0, 4.7, - 1.5, 1.05 ], [ 0, 5.8, - 1.5, 0.95 ], [ 0, 7, - 1.55, 1.05 ] ], 0.3, 1 ), box( [ 3.5, 1.5, 1.5 ], [ 0, 7.25, - 1.55 ], undefined, 0.5 ), headed( true, [ 0, 8.5, - 1.35 ] ),
	// (a small figure stands at his legs)
	...both( ( e ) => [ limb( [ [ 1.75 * e, 0.4, 1.5, 0.26 ], [ 1.75 * e, 1.7, 1.45, 0.3 ], [ 1.75 * e, 2.4, 1.4, 0.34 ] ], 0.06 ), ball( [ 0.55, 0.62, 0.55 ], [ 1.75 * e, 2.85, 1.42 ], 0.05 ) ] ),
];
/** A lion that lies, with a man's head; 5 high, 11 long. */
const SPHINX: Placed[] = [
	box( [ 4, 0.5, 11.6 ], [ 0, 0.25, 0 ], undefined, 0.03 ), limb( [ [ 0, 1.95, - 4.2, 1.35 ], [ 0, 2.05, - 1, 1.4 ], [ 0, 2.2, 1.8, 1.3 ] ], 0.3 ), limb( [ [ 0, 2.2, 1.6, 1.3 ], [ 0, 2.6, 2.4, 1 ] ], 0.4 ),
	...both( ( e ) => [ limb( [ [ 0.95 * e, 0.95, 1.4, 0.55 ], [ 0.95 * e, 0.85, 5, 0.42 ] ] ), box( [ 0.95, 0.6, 0.9 ], [ 0.95 * e, 0.8, 5.2 ], undefined, 0.2 ), ball( [ 1.3, 2.3, 3.2 ], [ 1.05 * e, 1.5, - 3.6 ], 0.3 ), limb( [ [ 1.5 * e, 0.8, - 4, 0.4 ], [ 1.55 * e, 0.8, - 1.7, 0.36 ] ] ) ] ), headed( false, [ 0, 3.45, 2.2 ] ),
];
/** A snake's head, its mouth open, feathers behind it; 2 high, 3 long. */
const SERPENT: Placed[] = [
	box( [ 1.25, 1.1, 1.5 ], [ 0, 0.62, - 0.85 ], undefined, 0.15 ), box( [ 1.15, 0.36, 1.9 ], [ 0, 0.18, 0.45 ], [ - 0.04, 0, 0 ], 0.08 ), box( [ 1.18, 0.5, 1.9 ], [ 0, 1.16, 0.45 ], [ - 0.2, 0, 0 ], 0.12 ), limb( [ [ - 0.45, 1.35, 1.35, 0.2 ], [ 0, 1.48, 1.42, 0.26 ], [ 0.45, 1.35, 1.35, 0.2 ] ], 0.1 ),
	...both( ( e ) => [ ball( [ 0.22, 0.42, 0.5 ], [ 0.6 * e, 1.28, 0.05 ], 0.03 ), limb( [ [ 0.6 * e, 1.62, - 0.3, 0.09 ], [ 0.62 * e, 1.6, 0.2, 0.1 ], [ 0.58 * e, 1.42, 0.5, 0.07 ] ], 0.03 ), limb( [ [ 0.4 * e, 1.05, 1.25, 0.1 ], [ 0.4 * e, 0.62, 1.32, 0.05 ] ], 0.02 ), limb( [ [ 0.4 * e, 0.36, 1.2, 0.08 ], [ 0.4 * e, 0.66, 1.18, 0.04 ] ], 0.02 ), ...[ 0, 1, 2 ].map( ( k ) => limb( [ [ 0.62 * e, 0.5 + 0.4 * k, - 0.5, 0.1 ], [ 0.68 * e, 0.6 + 0.42 * k, - 1.1, 0.14 ], [ 0.62 * e, 0.75 + 0.45 * k, - 1.6, 0.09 ] ], 0.03 ) ) ] ),
	limb( [ [ 0, 0.42, 0.4, 0.2 ], [ 0, 0.46, 1.3, 0.16 ], [ 0, 0.34, 1.75, 0.12 ] ], 0.04, 1.6 ), ...[ - 0.4, 0, 0.4 ].map( ( x ) => limb( [ [ x, 1.5, - 0.9, 0.12 ], [ 1.2 * x, 1.85, - 1.3, 0.13 ], [ 1.3 * x, 1.98, - 1.7, 0.07 ] ], 0.03 ) ),
];
const standing = ( of: readonly Placed[], high: number, { cut }: Quarry, fine: number ): StandingKit => ( { as: 'standing', high, of: { ...cut, chips: undefined, edge: 2 * fine, fine, form: { kind: 'joined', soft: 0.06, of } } as Carved } );
export const seatedKing = ( stone: Quarry ) => standing( KING, 11.6, stone, 0.03 ), lyingLion = ( stone: Quarry ) => standing( SPHINX, 5, stone, 0.025 ), snakeHead = ( stone: Quarry ) => standing( SERPENT, 2, stone, 0.014 );
