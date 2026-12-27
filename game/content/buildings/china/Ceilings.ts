// What one sees overhead in a hall of old China: painted fields between bars, and the well over the throne or
// the god, ring over ring of small brackets up to a gilt dragon that lets a pearl hang from its mouth.
//
// Where all of it lies the skeleton says ( packages/render/building/plan/Ceilings.ts ); the brackets of a well
// are laid with those of the eaves ( Brackets.ts ).
import type { Carved, Point, Structure, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { Ceiling } from '../../../../packages/render/building.ts';
import { type CoatedTimber, type Finish, X, Y, Z, carved, jog, timber, treated } from '../Laying.ts';
import { CAST, METAL } from '../Making.ts';
import type { SetKit } from './Brackets.ts';
import { dragon } from './Dragon.ts';
import { COATED, PAINTINGS, VERMILION, lacquered } from './Paints.ts';
import { PIECE, of } from './Woods.ts';

/** `fields`: two that take turns, as large as they are drawn; `edge`: what is left between the last bar and the beam, the boards behind a well's brackets and over its corners; `ring`: the beams its brackets stand on. */
export interface CeilingKit { fields: readonly [ Carved, Carved ]; bar: Carved; /** from bar to bar as they are drawn */ step: number; edge: CoatedTimber; ring: CoatedTimber; crown: Carved; pearl?: Carved; /** the brackets of a well, if not as the eaves' */ sets?: SetKit }

const DOWN: Vec = [ 0, - 1, 0 ], tidy = ( v: number, by = 100 ) => Math.round( v * by ) / by;

/** Lays what hangs over a room. `lies`: how high the board is that a set of its brackets stands on, a share of how far that reaches. */
export function ceiled( s: Structure, { along, back, high, step, panes }: Ceiling, { fields, bar, step: drawn, edge, ring, crown, pearl }: CeilingKit ): void {

	const size = step / drawn, bars = 0.075 * size;
	const plank = ( name: string, n: CoatedTimber, at: Vec, way: Vec, up: Vec, long: number, thick: number, wide: number ) => long > 0.02 && wide > 0.004 && s.place( timber( s, name, { ...n, size: [ 1, thick, tidy( wide, 200 ) ] }, 2, tidy( long, 50 ) ), at, way, up, { older: jog( s, 0.08 ) } );
	for ( const { middle: [ x, z ], half, count, well } of panes ) {

		const put = ( a: number, b: number, y: number ): Vec => [ x + along[ 0 ] * a + back[ 0 ] * b, y, z + along[ 2 ] * a + back[ 2 ] * b ], [ n, m ] = count, w = ( n * step + bars ) / 2, d = ( m * step + bars ) / 2, hole = well ? well.taken * step / 2 : 0;
		const open = ( a: number, b: number ) => Math.abs( a ) < hole - 0.01 && Math.abs( b ) < hole - 0.01;
		for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) {

			const a = ( i - ( n - 1 ) / 2 ) * step, b = ( j - ( m - 1 ) / 2 ) * step;
			if ( ! open( a, b ) ) s.place( carved( s, `field ${ ( i + j ) % 2 }`, fields[ ( i + j ) % 2 ], 3 ), put( a, b, high + 0.085 * size + jog( s, 0.001 ) ), along, Y, { size, older: jog( s, 0.1 ) } );

		}
		for ( let i = 0; i <= n; i ++ ) for ( let j = 0; j < m; j ++ ) { const a = ( i - n / 2 ) * step, b = ( j - ( m - 1 ) / 2 ) * step; if ( ! open( a, b ) ) s.place( carved( s, 'bar', bar, 6 ), put( a, b, high + 0.0373 * size ), back, Y, { size, older: jog( s, 0.1 ) } ); }
		for ( let i = 0; i < n; i ++ ) for ( let j = 0; j <= m; j ++ ) { const a = ( i - ( n - 1 ) / 2 ) * step, b = ( j - m / 2 ) * step; if ( ! open( a, b ) ) s.place( carved( s, 'bar', bar, 6 ), put( a, b, high + 0.0378 * size ), along, Y, { size, older: jog( s, 0.1 ) } ); }
		// (what the fields leave free is shut with a board on every side)
		for ( const e of [ - 1, 1 ] ) {

			plank( 'edge board', edge, put( e * ( w + half[ 0 ] ) / 2, 0, high + 0.05 ), back, Y, 2 * half[ 1 ], 0.03, half[ 0 ] - w + 0.02 );
			plank( 'edge board', edge, put( 0, e * ( d + half[ 1 ] ) / 2, high + 0.05 ), along, Y, 2 * w, 0.03, half[ 1 ] - d + 0.02 );

		}
		if ( ! well ) continue;
		const { tiers, crown: r, top } = well.is, turn = Math.atan2( along[ 2 ], along[ 0 ] ), out = ( a: number, far: number, y: number ): Vec => [ x + Math.cos( a ) * far, y, z + Math.sin( a ) * far ];
		tiers.forEach( ( { sides, half: h, foot, high: tall, reach }, k ) => {

			const below = k ? tiers[ k - 1 ] : null, beam = foot - ( below ? below.foot + below.high : high ), side = 2 * h * Math.tan( Math.PI / sides );
			for ( let i = 0; i < sides; i ++ ) {

				const a = turn + 2 * Math.PI * i / sides, way: Vec = [ - Math.sin( a ), 0, Math.cos( a ) ], face: Vec = [ - Math.cos( a ), 0, - Math.sin( a ) ];
				plank( 'ring beam', ring, out( a, h + 0.01, foot - beam / 2 ), way, Y, side + 0.06 * Math.tan( Math.PI / sides ), tidy( beam, 1000 ), 0.12 );
				plank( 'board under the sets', ring, out( a, h, foot + reach / 12 ), way, Y, side, tidy( reach / 6 / ( tiers[ k ].steps / 2 ), 1000 ), tidy( reach / 3.4, 1000 ) );
				plank( 'back board', edge, out( a, h + 0.045, foot + tall / 2 ), way, face, side + 0.09 * Math.tan( Math.PI / sides ), 0.02, tall );
				plank( 'board over the sets', edge, out( a, h - reach / 2 + 0.02, foot + tall + 0.011 + 0.0015 * ( i % 2 ) ), way, Y, side + 0.1 * Math.tan( Math.PI / sides ), 0.02, reach + 0.06 );
				// (a ring with more sides leaves the corners of the one below open over its brackets)
				if ( ! below || i >= below.sides || below.sides >= sides || sides % below.sides || sides > 12 ) continue;
				const R = h / Math.cos( Math.PI / below.sides ), c = turn + 2 * Math.PI * ( i + 0.5 ) / below.sides, deep = R - h + 0.06, wide = deep * Math.tan( Math.PI / 2 - Math.PI / below.sides ), line: Point[] = [ [ - wide, - deep / 2 ], [ wide, - deep / 2 ], [ 0, deep / 2 ] ];
				const board: Timber = { ...edge, form: { kind: 'sawn', thick: 0.025, line: line.flatMap( ( p ) => [ p, p ] ) } };
				// (its point lies in the corner, its broad side toward the middle)
				s.place( timber( s, `corner board ${ tidy( deep ) }`, board, 2 ), out( c, h - 0.05 + deep / 2, foot - beam + 0.01 ), [ Math.sin( c ), 0, - Math.cos( c ) ], [ Math.cos( c ), 0, Math.sin( c ) ], { older: jog( s, 0.08 ) } );

			}
			// (between a ring with corners and a round one lies a flat board with a round hole)
			if ( below && sides > 12 && below.sides <= 12 ) { const far = ( below.half - below.reach ) / Math.cos( Math.PI / below.sides ) + 0.03, t = 0.02; s.place( timber( s, 'round board', { ...edge, form: { kind: 'turned', line: [ [ 0, h - 0.03 ], [ 0, far ], [ t, far ], [ t, h - 0.03 ], [ 0, h - 0.03 ] ].flatMap( ( [ u, v ] ): Point[] => [ [ u, v ], [ u, v ] ] ) } }, 1 ), [ x, foot - beam - 0.004, z ], Y, X ); }

		} );
		s.place( carved( s, 'crown', crown, 1 ), [ x, top + 0.03, z ], X, Z, { size: tidy( r + 0.05 ) } );
		if ( pearl ) s.place( carved( s, 'pearl', pearl, 1 ), [ x, top - 0.16 * r, z ], DOWN, X, { size: r } );

	}

}

const BLUE = lacquered( [ [ 0.012, 0.03, 0.1 ], [ 0.01, 0.025, 0.085 ], [ 0.015, 0.036, 0.12 ] ], { gesso: 0, lacquer: 0.02, dull: 0.35, rough: 0.4 } );
const around = ( r: number, n: number ): Point[] => Array.from( { length: n }, ( _, k ): Point => [ r * Math.cos( 2 * Math.PI * k / n ), r * Math.sin( 2 * Math.PI * k / n ) ] );
/** A round board one metre from the middle to its edge: a dragon coiled on it, its head in the middle, clouds of the same gold round it. */
const CROWN: Carved = {
	...CAST, fine: 0.004, form: { kind: 'sawn', thick: 0.05, line: around( 1, 64 ) },
	carved: [ { on: 'front', of: [
		{ line: around( 0.94, 48 ).concat( around( 0.94, 48 ).slice( 0, 1 ) ), wide: 0.05, high: 0.03 }, { line: around( 0.86, 48 ).concat( around( 0.86, 48 ).slice( 0, 1 ) ), wide: 0.018, high: 0.018 },
		...dragon( Array.from( { length: 26 }, ( _, k ): Point => { const t = k / 25, a = 0.6 + 1.62 * 2 * Math.PI * t, r = 0.17 + 0.53 * t ** 0.8; return [ r * Math.cos( a ), r * Math.sin( a ) ]; } ), { thick: 0.078, high: 0.06, head: 4.4, claws: 5, back: 1, scales: true, legs: [ [ 0.22, 1, 0.75 ], [ 0.36, - 1, 0.75 ], [ 0.6, 1, 0.7 ], [ 0.72, - 1, 0.65 ] ] } ),
	] } ],
};
/** What hangs from its mouth: a ball of dark glass on a stem. Drawn for a board of one metre. */
const PEARL: Carved = { ...CAST, fine: 0.002, form: { kind: 'turned', line: [ [ - 0.1, 0.012 ], [ - 0.1, 0.012 ], [ 0.02, 0.012 ], [ 0.02, 0.012 ], [ 0.026, 0.05 ], [ 0.05, 0.085 ], [ 0.09, 0.105 ], [ 0.13, 0.1 ], [ 0.17, 0.07 ], [ 0.19, 0.03 ], [ 0.194, 0 ] ] } };

const { ceiling } = PAINTINGS, board = ( finish: Finish ): CoatedTimber => treated( { ...PIECE, size: [ 1, 0.03, 0.2 ] } as Timber, finish );
const square = ( size: Vec, finish: Finish ): Carved => { const n = { ...COATED, form: { kind: 'box', size } } as Carved; return 'layers' in finish || 'surface' in finish ? { ...n, ...finish } as Carved : n; };
export const CEILINGS = {
	materials: { ...PAINTINGS.materials, gilt: METAL.gilt },
	/** painted: dragons and lotuses by turns on green, wells in red and blue */
	painted: { fields: [ ceiling.dragon, ceiling.lotus ], bar: ceiling.bar, step: 0.575, edge: board( { ...COATED, layers: BLUE } ), ring: board( { ...COATED, layers: lacquered( VERMILION, { gesso: 0, lacquer: 0.02, dull: 0.3, rough: 0.35 } ) } ), crown: CROWN, pearl: PEARL, sets: { style: 'palace', arm: of( 'gilt' ), block: of( 'gilt' ) } } as CeilingKit,
	/** one colour all over, the boards and the bars */
	plain: ( finish: Finish ): CeilingKit => { const field = square( [ 0.5, 0.02, 0.5 ], finish ); return { fields: [ field, field ], bar: square( [ 0.575, 0.075, 0.075 ], finish ), step: 0.575, edge: board( finish ), ring: board( finish ), crown: CROWN }; },
};
