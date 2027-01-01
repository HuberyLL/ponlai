// A part without a grain in any form (Form.ts): what was turned, moulded, pressed or carved, with its
// drawing on it: a tile's end, the drum under a column, a panel of a balustrade, a painted beam.
//
// Its edges lose chips like a block's. Where they run nobody has written down, for they come out of the
// form; they are found on a coarse net of it as it was before anything was carved on it, where the pieces
// round a point look different ways.
import { mulberry32, noise3, smoothstep, type Rng } from '../util/noise.ts';
import { type Vec, cross, gauss, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Chips, type Scoop, scoopAt, scooped } from './Chips.ts';
import { type Flakes, scarred, struck } from './Flaked.ts';
import { type Carving, type Form, type Lying, lieOf } from './Form.ts';
import { type Body, netOf, trusted } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';
import { touched } from './Touch.ts';
import { type Weathered, coursed, shutIn } from './Weathered.ts';

export interface Carved extends Face {
	form: Form;
	carved?: readonly Carving[];
	/** how far an edge between two of its faces is rounded, metres */
	edge: number;
	/** no two came out alike: waves of this length shift its face so far, metres */
	warped?: { length: number; high: number };
	/** what its edges have lost */
	chips?: Chips;
	/** what was struck off it, for a stone that was made so */
	flakes?: Flakes;
	/** only so far from its cutting edge has it been ground ( a form with an edge, Form.ts ), metres: beyond that it is as it was struck or forged, which its `torn` says. `fades`: over how many metres the one goes over into the other, `ragged`: how far that line wanders */
	ground?: { wide: number; fades: number; ragged: number };
	/** the length over which it is worn here and fresh there, metres */
	wears: number;
	/** how much sooner than elsewhere its coats go at its foot: so much at the very end where x is least, fading out over so many metres */
	foot?: { more: number; high: number };
	/** what a carving as large as a house has besides ( Weathered.ts ) */
	weathered?: Weathered;
}

/** What a form has answered already: one drawing serves every part cut from it. */
const known = new WeakMap<Form, { carved: Carved[ 'carved' ]; edge: number; fine: number; lies: Lying; edges: Edges | null }>();

interface Edges { at: Float64Array; way: Float64Array; long: number }

/** Where a form has edges: points along them, the way each looks out, and how long they are in all, metres. */
function edgesOf( lies: Lying, fine: number ): Edges {

	// (longer steps than the net's own do for its edges, but not where the part is grown so coarse that they would pass through it: a tile is as thick as a finger)
	const thin = Math.min( ...lies.low.map( ( v, k ) => lies.high[ k ] - v ) ), cell = Math.min( Math.max( 0.0025, 3 * fine ), Math.max( fine, Math.min( 0.006, thin / 2 ) ) ), { points, faces } = netOf( lies.far, lies.low, lies.high, cell ), count = points.length / 3, way = new Float64Array( points.length ), mid = new Float64Array( points.length ), all = new Float64Array( count ), met = new Uint8Array( count );
	for ( let f = 0; f < faces.length; f += 4 ) {

		const [ a, b, c, d ] = faces.subarray( f, f + 4 ), of = ( p: number, q: number ): Vec => [ points[ q * 3 ] - points[ p * 3 ], points[ q * 3 + 1 ] - points[ p * 3 + 1 ], points[ q * 3 + 2 ] - points[ p * 3 + 2 ] ], n = cross( of( a, c ), of( b, d ) ), area = Math.hypot( ...n );
		for ( const p of [ a, b, c, d ] ) {

			all[ p ] += area;
			met[ p ] ++;
			for ( let k = 0; k < 3; k ++ ) {

				way[ p * 3 + k ] += n[ k ];
				mid[ p * 3 + k ] += ( points[ a * 3 + k ] + points[ b * 3 + k ] + points[ c * 3 + k ] + points[ d * 3 + k ] ) / 4;

			}

		}

	}
	const at: number[] = [], out: number[] = [];
	for ( let p = 0; p < count; p ++ ) {

		// (there the pieces round a point look different ways, and it stands out of what they lie on)
		const l = Math.hypot( way[ p * 3 ], way[ p * 3 + 1 ], way[ p * 3 + 2 ] );
		if ( l > 0.9 * all[ p ] || l === 0 ) continue;
		let up = 0;
		for ( let k = 0; k < 3; k ++ ) up += ( points[ p * 3 + k ] - mid[ p * 3 + k ] / met[ p ] ) * way[ p * 3 + k ] / l;
		if ( up < 0.08 * cell ) continue;
		for ( let k = 0; k < 3; k ++ ) {

			at.push( points[ p * 3 + k ] );
			out.push( way[ p * 3 + k ] / l );

		}

	}
	// (an edge is found about two cells wide)
	return { at: Float64Array.from( at ), way: Float64Array.from( out ), long: at.length / 3 * cell / 2 };

}

/** Places on a form's rim, where it looks neither to one of its broad faces nor to the other, and the way each looks. */
function rimOf( lies: Lying ): { at: number[]; way: number[] } {

	const size = lies.low.map( ( v, a ) => lies.high[ a ] - v ), thin = size.indexOf( Math.min( ...size ) ), { points, normals } = netOf( lies.far, lies.low, lies.high, Math.min( 0.0025, size[ thin ] / 5 ) ), at: number[] = [], way: number[] = [];
	for ( let p = 0; p < points.length; p += 3 ) if ( Math.abs( normals[ p + thin ] ) < 0.5 ) for ( let k = 0; k < 3; k ++ ) {

		at.push( points[ p + k ] );
		way.push( normals[ p + k ] );

	}
	return { at, way };

}

function chipsOf( { per, deep, long }: Chips, { at, way, long: all }: Edges, rng: Rng ): Scoop[] {

	const out: Scoop[] = [], count = at.length / 3;
	if ( count > 0 ) for ( let left = all * per * vary( rng, 0.4 ); left > rng(); left -- ) {

		const p = 3 * Math.floor( rng() * count ), d = mix( deep[ 0 ], deep[ 1 ], rng() ** 4 ), w = unit( [ way[ p ] + 0.5 * gauss( rng ), way[ p + 1 ] + 0.5 * gauss( rng ), way[ p + 2 ] + 0.5 * gauss( rng ) ] );
		out.push( scoopAt( [ at[ p ], at[ p + 1 ], at[ p + 2 ] ], w, d, d * mix( long[ 0 ], long[ 1 ], rng() ), rng ) );

	}
	return out;

}

export function growCarved( mesh: GrownMesh, n: Carved, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200;
	let has = known.get( n.form );
	if ( ! has || has.carved !== n.carved || has.edge !== n.edge || has.fine !== n.fine ) known.set( n.form, has = { carved: n.carved, edge: n.edge, fine: n.fine, lies: lieOf( n.form, n.carved, n.edge, n.fine ), edges: null } );
	const { lies } = has, { warped } = n, chipped = n.chips && n.chips.per > 0 ? scooped( chipsOf( n.chips, has.edges ??= edgesOf( lieOf( n.form, undefined, n.edge, n.fine, true ), n.fine ), rng ), lies.low, lies.high, trusted( n.fine ) ) : null;
	const { ground, flakes } = n, struckOff = flakes ? scarred( struck( flakes, rimOf( lies ), lies.far, lies.low, lies.high, rng ), flakes.ripples ?? 0, lies.low, lies.high, trusted( n.fine ) ) : null;
	/** How far beyond the ground part of it a place lies, 0 to 1. */
	const rough = ( x: number, y: number, z: number ): number => ground && lies.edge ? smoothstep( - ground.fades, ground.fades, lies.edge( x, y, z ) - ground.wide + ground.ragged * ( noise3( x / 0.012 + own, y / 0.012, z / 0.02 ) + 0.5 * noise3( x / 0.004, y / 0.004 + own, z / 0.01 ) ) ) : 1;
	const scars = ( x: number, y: number, z: number ): number => {

		const d = struckOff!( x, y, z );
		// (what was struck off near the edge has been ground away again)
		return d > - trusted( n.fine ) && ground ? d - 0.003 * ( 1 - rough( x, y, z ) ) : d;

	};
	const q: Vec = [ 0, 0, 0 ], unwarped = ( x: number, y: number, z: number ) => {

		q[ 0 ] = x;
		q[ 1 ] = y;
		q[ 2 ] = z;
		if ( ! warped ) return;
		const { length: l, high: h } = warped, a = x / l + own, b = y / l, c = z / l;
		q[ 0 ] += h * noise3( a, b, c );
		q[ 1 ] += h * noise3( a + 31.7, b, c + 7.3 );
		q[ 2 ] += h * noise3( a, b + 17.9, c + 43.1 );

	};
	const { weathered } = n, courses = weathered?.courses ? coursed( weathered.courses, own ) : null, near = trusted( n.fine ) + ( weathered?.courses?.deep ?? 0 );
	const body: Body = ( x, y, z ) => {

		unwarped( x, y, z );
		let d = lies.far( q[ 0 ], q[ 1 ], q[ 2 ] );
		if ( courses && Math.abs( d ) < near ) d += courses.cut( q[ 0 ], q[ 1 ], q[ 2 ], lies.far );
		if ( struckOff ) d = Math.max( d, scars( q[ 0 ], q[ 1 ], q[ 2 ] ) );
		return chipped ? Math.max( d, chipped( q[ 0 ], q[ 1 ], q[ 2 ] ) ) : d;

	};
	const room = 0.003 + 1.2 * ( warped?.high ?? 0 ), foot = lies.low[ 0 ], { round, paint } = lies, first = weathered ? mesh.surface( n.surface ).count : 0;
	growSolid( mesh, n, {
		round, half: lies.high.map( ( h, a ) => ( h - lies.low[ a ] ) / 2 ) as Vec, net: netOf( body, lies.low.map( ( v ) => v - room ) as Vec, lies.high.map( ( v ) => v + room ) as Vec, n.fine ),
		at: ( x, y, z, look, to ) => {

			unwarped( x, y, z );
			lies.at( q[ 0 ], q[ 1 ], q[ 2 ], look, to );
			to[ 6 ] = chipped ? smoothstep( - 0.0002, 0.0006, chipped( q[ 0 ], q[ 1 ], q[ 2 ] ) - lies.far( q[ 0 ], q[ 1 ], q[ 2 ] ) ) : 0;
			if ( ground ) to[ 6 ] = Math.max( to[ 6 ], rough( q[ 0 ], q[ 1 ], q[ 2 ] ) );
			else if ( struckOff ) to[ 6 ] = Math.max( to[ 6 ], smoothstep( - 0.0002, 0.0003, scars( q[ 0 ], q[ 1 ], q[ 2 ] ) - lies.far( q[ 0 ], q[ 1 ], q[ 2 ] ) ) );
			to[ 7 ] = smoothstep( - 0.35, 0.5, noise3( x / n.wears + own, y / n.wears, z / n.wears - own ) );

		},
		paint: paint && ( ( x, y, z, look, to ) => {

			unwarped( x, y, z );
			paint( q[ 0 ], q[ 1 ], q[ 2 ], look, to );

		} ),
		bare: n.foot && ( ( x ) => n.foot!.more * smoothstep( n.foot!.high, 0, x - foot ) ),
	}, seed );
	if ( weathered ) touched( mesh, n.surface, ( p ) => {

		const { settled } = weathered, light = courses ? courses.tone( p.x, p.y, p.z ) * ( 1 - 0.55 * Math.min( 1, courses.cut( p.x, p.y, p.z, lies.far ) / weathered.courses!.deep ) ) : 1, dirt = settled ? settled.most * smoothstep( 0.12, 0.75, shutIn( body, settled.reach, p.x, p.y, p.z, p.nx, p.ny, p.nz ) ) : 0;
		p.r = mix( p.r * light, settled?.colour[ 0 ] ?? 0, dirt );
		p.g = mix( p.g * light, settled?.colour[ 1 ] ?? 0, dirt );
		p.b = mix( p.b * light, settled?.colour[ 2 ] ?? 0, dirt );

	}, first );

}
