// What is set down on its foot and leaves its mark there: the seal of a house, a seal that falls on somebody and is a
// hill, a weight for paper.
//
// A square block, over it four slopes like those of a roof, and on these something to take it by. In its foot stand its
// signs, cut and red from the paste.
import { type HeldItem as Item, type Placed, type Point, type DrawnStroke as Stroke, type MadeVec as Vec, arc, doubled, laid, mask, scroll, sealOf } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { tassel } from '../Looks.ts';
import { type Hung, type Ornament, type Pieces, type Stuff, TAU, filling, put } from './Kit.ts';

export interface Block {
	stuff: Stuff;
	/** how broad its foot is, how high the block under the slopes, how high the slopes, metres */
	wide: number;
	high: number;
	slopes: number;
	/** how broad it still is over the slopes, a share */
	top?: number;
	sides?: readonly Ornament[];
	slope?: readonly Ornament[];
	/** what one takes it by, so high */
	grip: { as: 'arch' | 'beast' | 'pearl'; high: number; stuff?: Stuff };
	/** the number of the first of its four signs */
	signs: number;
	hung?: Hung;
}

/** A beast that lies on its four feet and looks ahead, 1 long, before one its side: its head toward x. */
function couching( s: number, up: number ): Placed {

	const limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, flat?: number ): Placed => ( { form: { kind: 'limb', flat, line: line.map( ( [ x, y, z, r ] ) => [ x * s, y * s, z * s, r * s ] as const ) } } );
	const face: Stroke[] = mask( { wide: 0.4 * s, high: 0.34 * s, up: 1.4 * up, line: 0.011 * s } );
	return { form: { kind: 'joined', soft: 0.035 * s, of: [
		limb( [ [ - 0.36, 0.2, 0, 0.17 ], [ - 0.14, 0.25, 0, 0.18 ], [ 0.1, 0.27, 0, 0.18 ], [ 0.24, 0.38, 0, 0.16 ] ] ),
		{ form: { kind: 'ball', size: [ 0.38 * s, 0.4 * s, 0.4 * s ] }, at: [ 0.36 * s, 0.49 * s, 0 ], carved: [ { on: 'far', of: face } ] }, limb( [ [ 0.44, 0.38, 0, 0.13 ], [ 0.53, 0.38, 0, 0.11 ] ] ),
		...[ 1, - 1 ].flatMap( ( e ) => [
			limb( [ [ 0.18, 0.26, 0.13 * e, 0.1 ], [ 0.26, 0.09, 0.17 * e, 0.08 ], [ 0.42, 0.055, 0.17 * e, 0.065 ], [ 0.52, 0.05, 0.17 * e, 0.06 ] ] ), limb( [ [ - 0.32, 0.22, 0.12 * e, 0.14 ], [ - 0.2, 0.17, 0.2 * e, 0.12 ], [ - 0.3, 0.06, 0.2 * e, 0.07 ], [ - 0.12, 0.05, 0.21 * e, 0.06 ] ] ),
			limb( [ [ 0.3, 0.64, 0.1 * e, 0.045 ], [ 0.22, 0.74, 0.14 * e, 0.035 ], [ 0.1, 0.77, 0.15 * e, 0.012 ] ] ), limb( [ [ 0.26, 0.55, 0.17 * e, 0.05 ], [ 0.17, 0.55, 0.25 * e, 0.02 ] ], 1.6 ),
		] ),
		...[ 0, 1, 2, 3, 4 ].map( ( k ) => limb( [ [ 0.16 - 0.11 * k, 0.46 - 0.028 * k * k ** 0.4, 0, 0.05 ], [ 0.09 - 0.11 * k, 0.52 - 0.03 * k * k ** 0.4, 0, 0.012 ] ] ) ),
		limb( [ [ - 0.47, 0.18, 0, 0.06 ], [ - 0.58, 0.28, 0.02, 0.055 ], [ - 0.54, 0.43, 0.02, 0.06 ], [ - 0.42, 0.44, 0, 0.045 ], [ - 0.42, 0.36, 0, 0.02 ] ] ),
	] } };

}

export function blockOf( { stuff, wide, high, slopes, top = 0.56, sides = [], slope = [], grip, signs, hung }: Block ): Item {

	const h = wide / 2, t = h * top, crown = high + slopes, lean = Math.atan2( slopes, h - t ), S = Math.sin( lean ), C = Math.cos( lean ), out = h * S + high * C, w = slopes / S, paste = { high: 0.026 * wide, cut: true, swell: 'flat' } as const;
	const foot: Stroke[] = [ ...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].flatMap( ( [ x, y ], k ) => laid( sealOf( signs + k, { size: [ 0.36 * wide, 0.37 * wide ], wide: 0.019 * wide, look: paste } ), { at: [ x * 0.206 * wide, y * 0.208 * wide ] } ) ), { ...paste, line: [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].map( ( [ x, y ] ): Point => [ 0.445 * x * wide, 0.445 * y * wide ] ), straight: true, wide: 0.012 * wide } ];
	// ( each slope is a thin plate that lies in the block, so that a drawing can lie on it squarely )
	const plate = ( k: number ): Placed => ( { form: { kind: 'joined', of: [ { form: { kind: 'sawn', line: [ [ - h + 0.05 * h, 0 ], [ h - 0.05 * h, 0 ], [ t - 0.02 * h, w ], [ - t + 0.02 * h, w ] ], straight: true, thick: 0.08 * h }, carved: put( laid( filling( stuff, slope, [ 0.9 * ( h + t ), 0.74 * w ] ), { at: [ 0, w / 2 ] } ), 'carved', 'front' ), turn: [ lean - Math.PI / 2, 0, 0 ], at: [ 0, high - 0.036 * h * C, h - 0.036 * h * S ] } ] }, turn: [ 0, k * Math.PI / 2, 0 ] } );
	const g = grip.high, round = ( r: number ) => arc( 0, 0.02 * g, r, Math.PI * 0.94, Math.PI * 0.06, 12 ), of = grip.stuff ?? stuff, taken: Placed = grip.as === 'beast' ? { ...couching( 1.3 * g, of.up ), at: [ 0, crown - 0.03 * g, 0 ] } : grip.as === 'pearl' ? { form: { kind: 'turned', line: [ [ - 0.05 * g, 0 ], ...sharp( [ - 0.05 * g, 0.42 * g ] ), [ 0.12 * g, 0.24 * g ], [ 0.3 * g, 0.42 * g ], [ 0.58 * g, 0.5 * g ], [ 0.86 * g, 0.34 * g ], [ g, 0 ] ] }, at: [ 0, crown, 0 ], turn: [ 0, 0, Math.PI / 2 ] }
		: { form: { kind: 'sawn', line: [ ...sharp( [ - 0.85 * g, - 0.2 * g ] ), [ - 0.88 * g, 0.02 * g ], ...round( 0.85 * g ), [ 0.88 * g, 0.02 * g ], ...sharp( [ 0.85 * g, - 0.2 * g ] ) ], holes: [ arc( 0, 0.18 * g, 0.31 * g, 0, TAU, 20 ).slice( 0, - 1 ) ], thick: 0.92 * g }, carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ { line: round( 0.6 * g ), wide: 0.1 * g, high: stuff.up, swell: 'flat' as const }, ...doubled( [ { line: scroll( 0.6 * g, 0.03 * g, 0.17 * g, 0.03 * g, 2.4, - 1.4 ), wide: 0.045 * g, high: stuff.up } ] ) ] } ) ), at: [ 0, crown, 0 ], soft: 1.5 * stuff.up };
	// ( the arch is held by the middle of its bow, a beast by its back )
	const grasp = grip.as === 'arch' ? 0.7 : grip.as === 'beast' ? 0.32 : 0.6;
	const pieces: Pieces = {
		seal: { by: 'forming', of: { ...stuff.look, form: { kind: 'joined', of: [
			{ form: { kind: 'box', size: [ wide, high, wide ] }, at: [ 0, high / 2, 0 ], carved: [ { on: 'under', of: foot }, ...( [ 'front', 'back', 'far', 'near' ] as const ).flatMap( ( on ) => put( laid( filling( stuff, sides, [ 0.9 * wide, 0.72 * high ] ), { at: [ 0, 0 ] } ), 'carved', on ) ) ] },
			{ form: { kind: 'cut', planes: [ [ S, C, 0, out ], [ - S, C, 0, out ], [ 0, C, S, out ], [ 0, C, - S, out ], [ 0, 1, 0, crown ], [ 0, - 1, 0, - high + 0.001 ] ], low: [ - h, high - 0.001, - h ], high: [ h, crown, h ] } },
			...slope.length ? [ 0, 1, 2, 3 ].map( plate ) : [], ...grip.stuff ? [] : [ taken ],
		] } } },
		...grip.stuff && { grip: { by: 'forming', of: { ...grip.stuff.look, form: { kind: 'joined', of: [ taken, box( [ 0.3 * t, 0.002, 0.3 * t ], [ 0, crown, 0 ] ) ] } } } },
	};
	if ( hung && grip.as === 'arch' ) {

		// ( through the arch, over the edge of a slope and down before the block, and out over the table )
		const { dye, long = 0.05, thick = 0.0022, bead } = hung, broad = 0.004 + 0.045 * long, z = h + 1.4 * thick, ends = [ 0.3, 0.64, 1 ].map( ( k ): Vec => [ 0.35 * h + 0.42 * k * long, 0.75 * broad, z + 1.6 * broad + 0.9 * k * long ] );
		Object.assign( pieces, tassel( 'tassel', { dye, thick, wide: broad, bead, cord: [ [ 0, crown + 0.1 * g, - 0.5 * g ], [ 0, crown + 0.03 * g + thick / 2, 0 ], [ 0, crown + 0.6 * thick, 0.96 * t ], [ 0.08 * h, high + 1.2 * thick, z - 0.4 * thick ], [ 0.2 * h, 0.5 * high, z + 0.5 * broad ], [ 0.3 * h, 0.8 * broad, z + 1.3 * broad ] ], ends } ) );

	}
	return { pieces, down: [ 0, - 1, 0 ], grips: { top: { from: [ - 0.12 * g, crown + grasp * g, 0 ], to: [ 0.12 * g, crown + grasp * g, 0 ], palm: [ 0, - 1, 0 ], worn: 0.12 } }, uses: [ { as: 'set down', high: 0.0016, colour: [ 0.4, 0.04, 0.025 ], much: 0.8 } ] };

}
