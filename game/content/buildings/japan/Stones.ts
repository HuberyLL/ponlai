// The dry stone of Japan: the foot of a castle, whose face runs out below in one bow and whose corners are long
// stones laid turn about; the lantern before a shrine or in a garden.
//
// A skeleton tells a rampart as rings of ground, one on the other ( rampart, Castles.ts ). Here they are read
// again as one bowed face: its courses are as high as the stones happen to be and lean as it leans there, and only
// where a corner is square do the long stones lie, first along the one side and then along the other.
import { type MasonryBlock as Block, type Carved, type Placed, type Point, type Structure, type MadeVec as Vec, growCarved, seedOf } from '../../../../packages/render/making.ts';
import type { Corner, Spot, Skeleton } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { Y, block, from, jog, seenBy } from '../Laying.ts';
import { type Fitted, fittedOn } from '../Fitted.ts';
import { type Rough, roughStone } from '../Rubble.ts';
import { STONES } from '../china/Stones.ts';

export interface RampartKit {
	stone: Rough;
	/** the lengths a stone may have and the heights a course may have, metres, one named twice twice as often */
	long: readonly number[];
	high: readonly number[];
	/** what is seen in the open joints, how far behind the stones' faces it lies; what lies on top round whatever stands there */
	bed: Block;
	top: Block;
	/** a stone of a corner, hewn truer than the others: how long it is along the one side and along the other */
	corner: Rough;
	arms: readonly [ number, number ];
	/** the later way: stones of any shape cut to one another, in place of rough ones in courses */
	fitted?: Fitted;
}

type Ground = Skeleton[ 'grounds' ][ number ];
const unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, round = ( v: number, by: number ) => Math.round( v / by ) * by;

/** The rings that lie on one another, the lowest first. */
function feetOf( grounds: readonly Ground[] ): Ground[][] {

	const out: Ground[][] = [];
	for ( const g of grounds ) { const last = out.at( - 1 )?.at( - 1 ); if ( last && Math.abs( last.foot + last.high - g.foot ) < 1e-6 && last.corners.length === g.corners.length ) out[ out.length - 1 ].push( g ); else out.push( [ g ] ); }
	return out;

}

/** Lays stones cut to one another up the faces of a foot that runs out below. `at`: where a corner is, so high. Two sides that meet square have the same bow, so what one of them says of a corner's stones is true of the other. */
function bowedFaces( s: Structure, n: number, foot: number, head: number, at: ( i: number, y: number ) => Corner, skin: Fitted ): void {

	const steps = Math.max( 4, Math.ceil( ( head - foot ) / 0.25 ) ), ring = Array.from( { length: n }, ( _, i ) => at( i, foot ) ), way = ring.map( ( a, i ): Vec => { const b = ring[ ( i + 1 ) % n ]; return unit( [ b[ 0 ] - a[ 0 ], 0, b[ 1 ] - a[ 1 ] ] ); } );
	for ( let i = 0; i < n; i ++ ) {

		// (the bow as short straight pieces: how far up its curve each begins, and where)
		const next = ( i + 1 ) % n, along = way[ i ], out: Vec = [ - along[ 2 ], 0, along[ 0 ] ], a = ring[ i ], put = ( [ x, z ]: Corner ) => [ ( x - a[ 0 ] ) * along[ 0 ] + ( z - a[ 1 ] ) * along[ 2 ], ( x - a[ 0 ] ) * out[ 0 ] + ( z - a[ 1 ] ) * out[ 2 ] ], long = put( ring[ next ] )[ 0 ];
		const rows: Array<{ b: number; y: number; back: number; ends: readonly [ number, number ] }> = [];
		for ( let k = 0; k <= steps; k ++ ) { const y = foot + ( head - foot ) * k / steps, p = put( at( i, y ) ), last = rows.at( - 1 ); rows.push( { b: last ? last.b + Math.hypot( y - last.y, p[ 1 ] - last.back ) : 0, y, back: p[ 1 ], ends: [ p[ 0 ], put( at( next, y ) )[ 0 ] ] } ); }
		const top = rows[ steps ], rowAt = ( b: number ) => { let k = 0; while ( k < steps - 1 && rows[ k + 1 ].b < b ) k ++; return { p: rows[ k ], q: rows[ k + 1 ], t: ( b - rows[ k ].b ) / ( rows[ k + 1 ].b - rows[ k ].b ) }; };
		const plane = ( _: number, b: number ) => { const { p, q, t } = rowAt( b ), l = q.b - p.b, up: Vec = [ out[ 0 ] * ( q.back - p.back ) / l, ( q.y - p.y ) / l, out[ 2 ] * ( q.back - p.back ) / l ], y = p.y + ( q.y - p.y ) * t, back = p.back + ( q.back - p.back ) * t; return { at: [ a[ 0 ] + out[ 0 ] * back - up[ 0 ] * b, y - up[ 1 ] * b, a[ 1 ] + out[ 2 ] * back - up[ 2 ] * b ] as Vec, along, up, out: [ out[ 0 ] * up[ 1 ], - ( up[ 0 ] * out[ 0 ] + up[ 2 ] * out[ 2 ] ), out[ 2 ] * up[ 1 ] ] as Vec }; }, ends = ( b: number ) => { const { p, q, t } = rowAt( b ); return [ p.ends[ 0 ] + ( q.ends[ 0 ] - p.ends[ 0 ] ) * t, p.ends[ 1 ] + ( q.ends[ 1 ] - p.ends[ 1 ] ) * t ] as const; };
		const square = ( k: number ) => { const p = way[ ( k + n - 1 ) % n ], q = way[ k ]; return Math.abs( p[ 0 ] * q[ 0 ] + p[ 2 ] * q[ 2 ] ) < 0.15; }, quoin = ( k: number, first: boolean ) => square( k ) ? { seed: seedOf( `rampart ${ ring[ k ].map( ( v ) => Math.round( v * 50 ) ).join( ' ' ) }` ), first } : undefined, corners: Spot[] = [ [ 0, 0 ], [ long, 0 ], [ top.ends[ 1 ], top.b ], [ top.ends[ 0 ], top.b ] ];
		fittedOn( s, { ...plane( 0, 0 ), area: { corners, holes: [] }, quoins: [ quoin( i, true ), quoin( next, false ) ] }, skin, { plane, ends } );

	}

}

export function ramparts( s: Structure, grounds: readonly Ground[], { stone, long, high, bed, top, corner, arms, fitted }: RampartKit ): void {

	const pick = ( of: readonly number[] ) => of[ Math.floor( s.rng() * of.length ) ];
	// (`a`, `b`: how far its left and its right end draw in from its foot to its head)
	const rude = ( name: string, stone: Rough, w: number, h: number, deep: number, count: number, a = 0, b = 0 ) => { const of = seenBy( s, { fine: stone.stone.fine, deep, stone } ), line: Point[] = [ [ - w / 2 - a / 2, - h / 2 ], [ w / 2 + b / 2, - h / 2 ], [ w / 2 - b / 2, h / 2 ], [ - w / 2 + a / 2, h / 2 ] ]; return s.kind( name, [ w, h, a, b ], count, ( mesh, own ) => growCarved( mesh, { ...roughStone( stone, line, deep, own ), fine: of.fine }, own ), of ); };
	for ( const rings of feetOf( grounds ) ) {

		const n = rings[ 0 ].corners.length, foot = rings[ 0 ].foot, head = rings.at( - 1 )!.foot + rings.at( - 1 )!.high, mid = rings.map( ( r ) => r.foot + r.high / 2 );
		/** Where a corner is, so high. */
		const at = ( i: number, y: number ): Corner => {

			if ( rings.length < 2 ) return rings[ 0 ].corners[ i ];
			let k = 0;
			while ( k < rings.length - 2 && mid[ k + 1 ] < y ) k ++;
			const t = ( y - mid[ k ] ) / ( mid[ k + 1 ] - mid[ k ] ), [ a, b ] = [ rings[ k ].corners[ i ], rings[ k + 1 ].corners[ i ] ];
			return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ];

		};
		if ( fitted ) bowedFaces( s, n, foot, head, at, fitted );
		else for ( let y = foot, k = 0; y < head - 0.02; k ++ ) {

			let h = pick( high );
			if ( head - y - h < 0.26 ) h = round( head - y, 0.02 );
			const ring = Array.from( { length: n }, ( _, i ) => at( i, y + h / 2 ) ), way = ring.map( ( a, i ): Vec => { const b = ring[ ( i + 1 ) % n ]; return unit( [ b[ 0 ] - a[ 0 ], 0, b[ 1 ] - a[ 1 ] ] ); } ), outOf = ( i: number ): Vec => [ - way[ i ][ 2 ], 0, way[ i ][ 0 ] ];
			// (how much a face draws in for each metre up, here)
			const leans = ring.map( ( _, i ) => { const [ a, b ] = [ at( i, y ), at( i, y + h ) ], o = outOf( i ); return ( ( a[ 0 ] - b[ 0 ] ) * o[ 0 ] + ( a[ 1 ] - b[ 1 ] ) * o[ 2 ] ) / h; } );
			const square = ring.map( ( _, i ) => { const [ p, q ] = [ way[ ( i + n - 1 ) % n ], way[ i ] ]; return Math.abs( p[ 0 ] * q[ 0 ] + p[ 2 ] * q[ 2 ] ) < 0.15; } ), size = [ 0, 1 ].map( ( e ) => round( arms[ e ] * Math.min( 1, h / 0.5 + 0.1 ), 0.05 ) );
			for ( let i = 0; i < n; i ++ ) {

				const a = ring[ i ], b = ring[ ( i + 1 ) % n ], along = way[ i ], o = outOf( i ), m = leans[ i ], up = unit( [ - o[ 0 ] * m, 1, - o[ 2 ] * m ] ), out = unit( [ o[ 0 ], m, o[ 2 ] ] ), l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), base: Vec = [ a[ 0 ], y + h / 2, a[ 1 ] ], next = ( i + 1 ) % n, lies = l > 2 * size[ 0 ] + 0.3 && square[ i ];
				// (at a corner the faces of two sides meet. The long stone of this course goes to the very edge, and the short one of the other side stops a finger's breadth before it, against the long one's end)
				if ( lies ) for ( const e of [ 0, 1 ] ) {

					const far = ( k + e ) % 2 === 0, p = far ? size[ 0 ] : size[ 1 ] - 0.012, x = far ? p / 2 : p / 2 + 0.012, slant = round( h * leans[ e ? next : ( i + n - 1 ) % n ], 0.01 );
					if ( e && ! square[ next ] ) continue;
					s.place( rude( e ? 'corner stone of the right' : 'corner stone', corner, p, h, 0.34, 3, e ? 0 : slant, e ? slant : 0 ), from( from( base, along, e ? l - x : x ), out, - 0.17 + jog( s, 0.004 ) ), along, up, { older: jog( s, 0.2 ) } );

				}
				const begin = lies ? k % 2 ? size[ 1 ] : size[ 0 ] : 0, end = l - ( lies && square[ next ] ? k % 2 ? size[ 0 ] : size[ 1 ] : 0 );
				for ( let x = begin; x < end - 0.03; ) {

					let w = pick( long );
					if ( end - x - w < 0.3 ) w = round( end - x, 0.05 );
					if ( w < 0.05 ) break;
					// (now and then two flat ones take the place of one)
					const parts = h > 0.4 && w < 0.7 && s.rng() < 0.22 ? [ 0.45, 0.55 ] : [ 1 ];
					let v = - h / 2;
					for ( const t of parts ) {

						const deep = 0.34, tall = round( h * t, 0.02 );
						s.place( rude( 'rampart stone', stone, round( w - 0.008, 0.05 ), tall, deep, 4 ), from( from( from( base, along, x + w / 2 ), up, v + h * t / 2 ), out, - deep / 2 + jog( s, 0.016 ) ), [ along[ 0 ] + jog( s, 0.03 ) * up[ 0 ], along[ 1 ] + jog( s, 0.035 ), along[ 2 ] + jog( s, 0.03 ) * up[ 2 ] ], up, { older: jog( s, 0.3 ) } );
						v += h * t;

					}
					x += w;

				}
				// (it stops short of a corner, where the other side's stones are: it stands upright and they lean)
				const inset = lies ? 0.32 : 0, run = l - 2 * inset, pieces = Math.max( 1, Math.round( run / 1.8 ) ), piece = Math.ceil( run / pieces * 20 ) / 20;
				for ( let j = 0; j < pieces; j ++ ) s.place( block( s, 'rampart bed', { ...bed, size: [ piece, round( h + 0.04, 0.02 ), 0.16 ] }, 1 ), from( from( base, along, inset + ( j + 0.5 ) * run / pieces ), out, - 0.08 - 0.075 ), along, up );

			}
			y += h;

		}
		// (over all of it, under what stands there: beaten earth, or the slabs of a pier)
		const last = Array.from( { length: n }, ( _, i ) => at( i, head ) );
		if ( n === 4 ) { const [ a, b, , d ] = last, wide = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), side = Math.hypot( d[ 0 ] - a[ 0 ], d[ 1 ] - a[ 1 ] ), c = [ ( b[ 0 ] + d[ 0 ] ) / 2, ( b[ 1 ] + d[ 1 ] ) / 2 ], along: Vec = unit( [ b[ 0 ] - a[ 0 ], 0, b[ 1 ] - a[ 1 ] ] ); s.place( block( s, 'rampart head', { ...top, size: [ round( wide - 0.5, 0.05 ), 0.1, round( side - 0.5, 0.05 ) ] }, 1 ), [ c[ 0 ], head - 0.075, c[ 1 ] ], along, Y ); }

	}

}

const { form: _cheek, ...HEWN } = STONES.cheek, ring = ( x: number, r: number, h: number ): Point[] => [ [ x, r ], [ x, r ], [ x + 0.5 * h, 1.05 * r ], [ x + h, r ], [ x + h, r ] ];
/** A lantern of stone, taller than a man: a foot with petals, a round post with a ring about its middle, a table, a chamber for the light, a roof whose six corners curl, a jewel. It stands on x = 0 and goes up along x. */
const LANTERN: Carved = ( () => {

	const hexagon = ( r: number, curl = 0 ): Point[] => Array.from( { length: 6 }, ( _, i ) => i * Math.PI / 3 ).flatMap( ( t ): Point[] => { const p = ( u: number, k: number ): Point => [ r * k * Math.cos( u ), r * k * Math.sin( u ) ]; return curl ? [ p( t - 0.12, 0.98 ), p( t, 1 + curl ), p( t + 0.12, 0.98 ), p( t + Math.PI / 6, 0.87 ) ] : [ p( t, 1 ), p( t, 1 ) ]; } ), plate = ( x: number, r: number, thick: number, more: Partial<Placed> = {}, curl = 0 ): Placed => ( { form: { kind: 'sawn', thick, line: hexagon( r, curl ) }, at: [ x + thick / 2, 0, 0 ], turn: [ 0, Math.PI / 2, 0 ], ...more } );
	return { ...HEWN, chips: { per: 2, deep: [ 0.002, 0.014 ], long: [ 3, 8 ] }, edge: 0.006, fine: 0.0052, form: { kind: 'joined', soft: 0.008, of: [
		plate( 0, 0.33, 0.13 ), { form: { kind: 'turned', line: [ [ 0.13, 0 ], [ 0.13, 0.27 ], [ 0.17, 0.26 ], [ 0.23, 0.17 ], [ 0.25, 0.16 ], [ 0.25, 0 ] ] } },
		{ form: { kind: 'turned', straight: true, line: [ [ 0.2, 0 ], ...ring( 0.24, 0.15, 0.05 ), [ 0.3, 0.115 ], [ 0.58, 0.115 ], ...ring( 0.59, 0.135, 0.07 ), [ 0.67, 0.115 ], [ 0.95, 0.115 ], ...ring( 0.96, 0.145, 0.05 ), [ 1.02, 0 ] ] } },
		{ form: { kind: 'turned', line: [ [ 1, 0 ], [ 1, 0.14 ], [ 1.04, 0.19 ], [ 1.09, 0.27 ], [ 1.1, 0 ] ] } }, plate( 1.08, 0.31, 0.09 ),
		// (the chamber, open before and behind)
		plate( 1.17, 0.2, 0.3 ), { form: { kind: 'box', size: [ 0.2, 0.17, 0.8 ] }, at: [ 1.32, 0, 0 ], less: true, soft: 0.004 },
		// (the roof: plate on plate, each smaller, run together to one slope)
		...[ [ 1.46, 0.41, 0.06, 0.16 ], [ 1.51, 0.31, 0.05, 0.1 ], [ 1.55, 0.22, 0.05, 0.05 ], [ 1.59, 0.14, 0.05, 0 ] ].map( ( [ x, r, t, c ] ) => plate( x, r, t, { soft: 0.05 }, c ) ),
		{ form: { kind: 'turned', line: [ [ 1.63, 0 ], [ 1.63, 0.07 ], [ 1.66, 0.075 ], [ 1.68, 0.045 ], [ 1.7, 0.05 ], [ 1.75, 0.075 ], [ 1.8, 0.06 ], [ 1.85, 0.012 ], [ 1.87, 0 ] ] } },
	] } };

} )();

const EARTH: Block[ 'skin' ] = { ...COMMON.mortar.skin, beds: [ [ 0.05, 0.046, 0.04 ], [ 0.036, 0.034, 0.03 ] ] };
/** Stones as the mountain gave them, knocked to fit: grey, a few brown with iron. */
const FITTED: Rough = { stone: { ...HEWN, chips: { per: 5, deep: [ 0.003, 0.02 ], long: [ 3, 8 ] }, fine: 0.004 }, colours: [ [ [ 0.215, 0.205, 0.188 ], [ 0.27, 0.255, 0.23 ] ], [ [ 0.165, 0.16, 0.15 ], [ 0.205, 0.2, 0.186 ] ], [ [ 0.25, 0.22, 0.175 ], [ 0.205, 0.178, 0.14 ] ], [ [ 0.135, 0.132, 0.13 ], [ 0.175, 0.172, 0.168 ] ], [ [ 0.215, 0.205, 0.188 ], [ 0.27, 0.255, 0.23 ] ] ], knocked: [ 0.075, 0.11 ], round: 0.035, breaks: 1.6, leans: [ 0.06, 0.24 ] };
/** The same, washed pale by a river. */
const WASHED: Rough = { ...FITTED, colours: [ [ [ 0.4, 0.37, 0.32 ], [ 0.47, 0.44, 0.385 ] ], [ [ 0.34, 0.325, 0.3 ], [ 0.41, 0.395, 0.365 ] ], [ [ 0.44, 0.385, 0.3 ], [ 0.38, 0.33, 0.255 ] ], [ [ 0.27, 0.26, 0.245 ], [ 0.33, 0.32, 0.3 ] ] ] };
/** What is laid up of such stones, without mortar: larger ones on the corners, whose edges are hewn true. */
const laidUp = ( stone: Rough ): RampartKit => ( {
	stone, long: [ 0.4, 0.5, 0.6, 0.6, 0.75, 0.95 ], high: [ 0.36, 0.42, 0.48, 0.54 ], arms: [ 1.35, 0.7 ], corner: { ...stone, knocked: [ 0.012, 0.03 ], round: 0.018, breaks: 0.5, leans: [ 0.04, 0.14 ] },
	bed: { ...COMMON.mortar, skin: EARTH }, top: { ...COMMON.mortar, skin: { ...EARTH, beds: [ [ 0.3, 0.26, 0.2 ], [ 0.25, 0.215, 0.165 ] ] } },
} );
/** One to step on: flat, no side of it straight. */
const FLAT = { long: 0.8, thick: 0.26, of: { ...HEWN, chips: undefined, edge: 0.03, fine: 0.006, skin: { ...HEWN.skin, beds: FITTED.colours[ 0 ] }, form: { kind: 'sawn', thick: 0.26, line: [ [ 0.4, 0.02 ], [ 0.33, 0.2 ], [ 0.14, 0.29 ], [ - 0.1, 0.27 ], [ - 0.31, 0.21 ], [ - 0.4, 0.03 ], [ - 0.35, - 0.17 ], [ - 0.16, - 0.28 ], [ 0.08, - 0.25 ], [ 0.29, - 0.2 ] ] } } as Carved };
/** The stones of a later castle: each cut to the ones beside it, so that hardly a crack is left, its face still swelling as the mountain made it. */
const CUT: Fitted = { as: 'fitted', name: 'cut rampart stone', block: { ...COMMON.dressed, surface: HEWN.surface, skin: HEWN.skin, face: HEWN.face, torn: HEWN.torn, marks: HEWN.marks, fresh: HEWN.fresh, fine: 0.012 }, tones: FITTED.colours, thick: 0.5, joint: 0.01, edge: 0.03, swells: 0.1, round: 0.06, proud: 0.02, older: 0.3, arms: [ 1.7, 0.8 ], plan: { size: [ 0.82, 0.6 ], mixed: 0.62, corners: 0.8, heavier: 0.5 } };
export const JAPAN_STONES = { materials: { ...STONES.materials, ...COMMON.materials }, rampart: laidUp( FITTED ), cutRampart: { ...laidUp( FITTED ), fitted: CUT }, pier: laidUp( WASHED ), flat: FLAT, lantern: LANTERN } as const;
