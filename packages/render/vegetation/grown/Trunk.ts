// One stem with rings of leaves on it: a tree fern, a palm, a dragon tree.
import { fbm2, mulberry32, smoothstep } from '../../util/noise.ts';
import { type Bend, UP, axisAt, gauss, growAxis, mix, unit, vary } from './Axis.ts';
import { Fused } from './Fused.ts';
import type { GrownMesh, Tone } from './GrownMesh.ts';
import type { Source } from './Joined.ts';
import { type Ring, type Span, addRing } from './Ring.ts';
import { type Roots, growRoots } from './Roots.ts';
import { addStem } from './Stem.ts';
import { tiled, tiledCells } from './Tiled.ts';
import { type Dress, dressStem } from './Vine.ts';

export interface Trunk {
	habit: 'trunk';
	height: Span;
	/** its radius at the foot and under the crown, metres */
	radius: Span;
	surface: string;
	sides: number;
	/** rows a metre (as many as its scales or its scars need) */
	fine?: number;
	/** the side of its surface's tile, metres (0.18) */
	tile?: number;
	bend: Bend;
	/** how far it leans at the foot, radians */
	lean?: number;
	/** the scars its fallen leaves left: how far apart, metres, how deep, as a share of the radius, and how much older the stem
	 * is in the band over each; `uneven`: how unlike one is to the next in all three, 0 to 1 */
	scars?: { every: number; depth: number; stain?: number; uneven?: number };
	/** how it swells under the crown, as a share of the radius, and how far down that reaches, metres */
	swell?: { by: number; over: number };
	/** its swellings, as a share of the radius, and their size, metres */
	lumps?: { height: number; over: number };
	/** scales like cobbles, small ones packed round large ones: the size of either, metres, how much of the stem the large
	 * ones take, 0 to 1, and how far they stand out, as a share of their size */
	cobbles?: { small: number; large: number; share: number; depth: number };
	/** the foot's flare, as a share of the radius, and how far up it reaches, metres */
	flare?: { by: number; over: number };
	/** its age at the foot and under the crown: 0 green, 1 dead wood */
	age: Span;
	dress?: Dress[];
	/** what it stands on, over the ground */
	roots?: Roots[];
	/** its `grown` roots and limbs share one skin with it: how wide the hollow in the angle between two is filled, as a share of the thinner one's radius */
	hollow?: number;
	/** the crown's rings, and how far from the foot each stands, as a share of the height (1 without) */
	rings: Array<Ring & { at?: number }>;
}

/** A stem's scales at an angle and a distance along it, metres: how far they stand out, metres, and how much older the stem is there. */
function cobbled( { small, large, share, depth }: NonNullable<Trunk[ 'cobbles' ]>, radius: number, seed: number ): ( angle: number, s: number ) => [ number, number ] {

	const round = 2 * Math.PI * radius, across = Math.max( 4, Math.round( round / large ) ), many = Math.max( 9, Math.round( round / small ) ), cell: number[] = [];
	return ( angle, s ) => {

		const t = angle / ( 2 * Math.PI ), waver = tiled( t * many, s / small, many, seed + 5 );
		tiledCells( t * across, s / large * 0.92, across, 4096, seed, cell );
		// a large one where its cell's number says so: an uneven round, a little wider than high, its edge steep and its face flat
		const [ , , id, dx, dy ] = cell, wide = 0.27 + 0.2 * ( ( id * 7.13 ) % 1 ), d = Math.max( 0, Math.hypot( dx * ( 0.8 + 0.4 * ( ( id * 3.7 ) % 1 ) ), dy ) / wide + 0.12 * waver );
		if ( id < share && d < 1 ) return [ large * depth * wide * 1.6 * ( 1 - d ** 3.2 ) ** 0.5, 0.3 * ( ( id * 13.7 ) % 1 - 0.5 ) + 0.5 * smoothstep( 0.86, 1, d ) ];
		const beside = id < share ? smoothstep( 1, 1.16, d ) : 1;
		tiledCells( t * many + 0.25 * waver, s / small + 0.2 * waver, many, 4096, seed + 1, cell );
		const gap = cell[ 1 ] - cell[ 0 ], up = smoothstep( 0.04, 0.42, gap ) * beside;
		return [ small * depth * ( up * ( 0.7 + 0.6 * cell[ 2 ] ) - 0.25 * ( 1 - beside ) ), 0.34 * ( cell[ 2 ] - 0.5 ) + 0.5 * ( 1 - smoothstep( 0.03, 0.26, gap * beside ) ) ];

	};

}

export function growTrunk( mesh: GrownMesh, plant: Trunk, seed: number ): void {

	const rng = mulberry32( seed ), height = mix( plant.height[ 0 ], plant.height[ 1 ], rng() ), o = rng() * 100, lean = ( plant.lean ?? 0 ) * gauss( rng ), a0 = rng() * 6.283;
	const steps = Math.max( 24, Math.round( height * 40 ) ), axis = growAxis( [ 0, - 0.05, 0 ], unit( [ Math.sin( lean ) * Math.cos( a0 ), Math.cos( lean ), Math.sin( lean ) * Math.sin( a0 ) ] ), [ 1, 0, 0 ], height + 0.05, steps, plant.bend, rng );
	const scale = vary( rng, 0.08 ), { lumps, flare, scars, swell } = plant, scales = plant.cobbles && cobbled( plant.cobbles, scale * mix( plant.radius[ 0 ], plant.radius[ 1 ], 0.4 ), seed );
	const radius = ( u: number ) => {

		const s = u * axis.length;
		let r = scale * mix( plant.radius[ 0 ], plant.radius[ 1 ], u ** 0.8 );
		if ( flare ) r *= 1 + flare.by * Math.exp( - ( ( s / flare.over ) ** 1.3 ) );
		if ( swell ) r *= 1 + swell.by * Math.exp( - ( ( Math.max( 0, axis.length - s - 0.3 * swell.over ) / swell.over ) ** 2 ) );
		// (it ends in a round head, where the young leaves stand)
		const head = Math.max( 0, 1 - ( axis.length - s ) / r );
		return r * Math.sqrt( Math.max( 0, 1 - head * head ) );

	};
	// a scar runs round the stem a little askew; the stem stands out over it and is cut in under it
	const wild = scars?.uneven ?? 0, ring = ( s: number, a: number ) => {

		const skew = 1 + 2.5 * wild * Math.sin( Math.floor( s / scars!.every ) * 2.4 + o );
		return ( s + 0.006 * skew * Math.cos( a + o ) + 0.004 * wild * fbm2( Math.cos( a ) * 2 + o, Math.sin( a ) * 2 + s * 9, 2 ) + ( 0.5 + 0.45 * wild ) * scars!.every * fbm2( s * ( 0.9 + 1.4 * wild ) + o, 3, 2 ) ) / scars!.every;

	}, past = ( s: number, a: number ) => { const q = ring( s, a ); return q - Math.floor( q ); };
	/** how strong the scar at `s` is, against the usual one */
	const strong = ( s: number ) => 1 - wild * ( 0.5 + 0.5 * Math.sin( Math.floor( ring( s, 0 ) ) * 7.31 + o ) );
	const lumpy = ( a: number, s: number ) => lumps ? lumps.height * 1.6 * fbm2( Math.cos( a ) * plant.radius[ 0 ] / lumps.over + o, s / lumps.over + Math.sin( a ) * plant.radius[ 0 ] / lumps.over, 3 ) : 0;
	const shape = ( a: number, u: number ) => {

		const s = u * axis.length;
		let k = 1;
		if ( scars ) {

			const f = past( s, a );
			k += scars.depth * strong( s ) * ( ( f < 0.035 ? f / 0.035 : 1 - ( f - 0.035 ) / 0.965 ) ** 2.2 - 0.3 );

		}
		if ( scales ) k += scales( a, s )[ 0 ] / Math.max( radius( u ), 0.02 );
		return k + lumpy( a, s );

	};
	const tone = ( u: number ): Tone => {

		// (under the crown it is clothed in what its youngest leaves shed)
		const s = u * axis.length, band = ( scars?.stain ? scars.stain * strong( s ) * Math.exp( - past( s, o ) / 0.09 ) : 0 ) + ( swell ? 0.38 * Math.exp( - ( ( ( axis.length - s ) / swell.over ) ** 2 ) ) : 0 );
		return [ Math.max( 0, Math.min( 1, mix( plant.age[ 0 ], plant.age[ 1 ], u ) + 0.16 * fbm2( s * 4 + o, 11, 3 ) + band ) ), 1, 0, 0.5 ];

	};
	/** the roots under it and the crown on it */
	const bear = () => {

		( plant.roots ?? [] ).forEach( ( q, k ) => growRoots( mesh, q, ( h ) => ( { p: axisAt( axis, h / axis.length ).p, r: radius( h / axis.length ) } ), ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 31, 0x27D4EB2F ) ) >>> 0 ) );
		plant.rings.forEach( ( ring, k ) => {

			const at = axisAt( axis, ring.at ?? 1 );
			addRing( mesh, ring, at.p, unit( [ at.t[ 0 ] + UP[ 0 ] * 0.5, at.t[ 1 ] + UP[ 1 ] * 0.5, at.t[ 2 ] + UP[ 2 ] * 0.5 ] ), scale, height * ( ring.at ?? 1 ), ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 1, 0xC2B2AE35 ) ) >>> 0 );

		} );

	};
	const source: Source | undefined = plant.hollow === undefined ? undefined : { skin: new Fused( plant.hollow ), scales: plant.cobbles && ( ( r, own ) => cobbled( plant.cobbles!, r, own ) ), age: ( h ) => tone( Math.max( 0, Math.min( 1, h / axis.length ) ) )[ 0 ], later: [] };
	const pieces = Math.ceil( axis.length / 0.1 ), body = source?.skin.add( Array.from( { length: pieces + 1 }, ( _, i ) => axisAt( axis, i / pieces ).p ), ( i ) => radius( i / pieces ) );
	if ( source ) {

		mesh.source = source;
		bear();
		mesh.source = undefined;

	}
	const skin = addStem( mesh.surface( plant.surface ), axis, radius, plant.sides, {
		tone,
		...( source ? { fused: { skin: source.skin, body: body! }, relief: ( a, u, own ) => radius( u ) * lumpy( a, u * axis.length ) * smoothstep( 0.5, 1, own ) + ( scales ? scales( a, u * axis.length )[ 0 ] : 0 ) } : { shape } ),
		stain: scales && ( ( a, u ) => scales( a, u * axis.length )[ 1 ] ), tile: plant.tile ?? 0.18, rows: Math.round( axis.length * ( plant.fine ?? ( plant.cobbles ? 7 / plant.cobbles.small : scars ? 260 : 60 ) ) ), reach: 0, phase: 0,
	} );
	( plant.dress ?? [] ).forEach( ( d, k ) => dressStem( mesh, axis, skin, d, 0, ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 5, 0x85EBCA6B ) ) >>> 0 ) );
	if ( source ) source.later.forEach( ( write ) => write() );
	else bear();

}
