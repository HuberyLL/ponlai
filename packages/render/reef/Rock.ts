// The rock of a reef, and the living layer that hides it.
//
// The rock is what old corals have left: heads grown into one another, shelves that stand out from
// a wall, holes between them. No part of it is bare. Crusts have settled all over it and grown until
// they met; between them stands a down of algae; and on both, in clumps and by how much light
// reaches them, sit cups, tubes, daisies and other small things.
import { type Rng, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony, LIKE_SKIN, addPart, whole } from './Colony.ts';
import { type Shape, growCoral } from './Coral.ts';
import { type Dress, dress, putOn } from './Dress.ts';
import { Field } from './Field.ts';
import { Hull, type Spot } from './Hull.ts';
import { type Settled, mosaic } from './Mosaic.ts';
import { edgeOf, openness } from './Shade.ts';
import { type Small, addSmall } from './Small.ts';
import { type Tuft, addTuft } from './Turf.ts';

/**
 * A body to grow over: its distance at a point, metres, below 0 inside, within a box. `own`: the point in
 * the frame of the part of it that lies nearest, for what has a grain: along that, across it, through
 * it, and how far round the part it lies on its skin, metres. `seen`: false where nobody will ever look,
 * a cut or a back. `skin`, for a place too large to be as fine all over as the rock's own numbers ask:
 * the grid its body is cut out on, and the one that each part of it is to look as if cut out on, the
 * rock's own near who looks and wider further off.
 */
export interface Form { low: Vec; high: Vec; distance( x: number, y: number, z: number ): number; own?( x: number, y: number, z: number ): readonly [ number, number, number, number ]; seen?( x: number, y: number, z: number ): boolean; skin?: { cell: number; fine( x: number, y: number, z: number ): number } }

/** how long the longest edges of a skin are against the grid it was cut out on */
const EDGE = 1.6;

/** What light a thing lives in: how open to the water above, 0 in a hole to 1 on a crest; it is half as common at either end. */
export type Light = readonly [ number, number ];

/** A living crust. */
export interface Crust {
	surface: string;
	/** how common it is against the others */
	weight: number;
	radius: Span;
	light: Light;
	/** metres: how thick it grows, and over what width its margin rounds off */
	thick: number;
	lip: number;
	/** how wide its pale margin is, metres */
	pale: number;
	/** two of it that meet are one, with no seam: a film of paint, not a cushion */
	flows?: boolean;
	/** the share of it that the down has broken through, in spots of a centimetre or two */
	broken?: number;
	lumps?: readonly { over: number; high: number }[];
	/** holes it breathes through, or warts: how far apart, how wide and how high ( below 0 sunk ), metres */
	dots?: { room: number; wide: number; high: number };
	dress?: Dress[];
}

/** A young coral, grown as the large ones are; its surfaces have names of their own. */
export interface Young { form: 'young'; coral: Shape }

export interface Sitting {
	small: Small | Young;
	kinds: number;
	/** metres from one to the next within a clump, how far across a clump is, and what share of the rock the clumps take */
	room: number;
	clump: number;
	share: number;
	light: Light;
	size: Span;
	/** how far it turns from the way the rock faces to straight up, 0 to 1 */
	up: number;
	/** it grows out from what is steep, its front away from the rock */
	out?: boolean;
	/** only over a crust, or only over the down between */
	on?: 'crust' | 'down';
}

export interface Rock {
	/** the surface under the down */
	surface: string;
	cell: number;
	blend: number;
	/** how far its skin is out of its form's, metres */
	uneven: number;
	/** old heads: how far apart, how big, and how flat */
	heads?: { room: number; radius: Span; flat: Span };
	/** shelves that stand out from what is steep: how far apart, how wide, how thick */
	shelves?: { room: number; radius: Span; thick: Span };
	holes?: { room: number; radius: Span };
	/**
	 * its relief: over how many metres, how high, and how sharply creased, 0 to 1; or `pits`: hollows with
	 * steep sides, over this share of it; or `split`: cracks that run along the grain, so wide against what lies between them.
	 * `along`: so many times as long along the form's grain as across it. `inner`: only where the shell has gone.
	 */
	relief: readonly { over: number; high: number; crease: number; pits?: number; split?: number; along?: number; inner?: boolean }[];
	/** a hard shell over what is spongy, as a bone has: how thick it is, metres, and from what share of a flat side it has broken away; at ends and edges far more of it has gone */
	shell?: { thick: number; gone: number };
	/** crusts: how close they settle, how ragged they are, and how often a place stays free of them, against their weights */
	settle: number;
	ragged: number;
	free: number;
	crusts: Crust[];
	/** the down: its tufts, how close they stand, and what share of the rock between the crusts they leave bare, 0 if not said */
	down: { tufts: ( Tuft & { weight: number } )[]; kinds: number; room: number; bare?: number };
	sitting: Sitting[];
}

/** 1 within a light's bounds, falling to 0 a fifth beyond them. */
export const likes = ( [ low, high ]: Light, open: number ) => smoothstep( low - 0.2, low + 0.05, open ) * ( 1 - smoothstep( high - 0.05, high + 0.2, open ) );

/** The bare rock: the form, and what old corals have added to it. */
function growBody( t: Rock, form: Form, rng: Rng, n: number ): Hull {

	const { skin } = form, field = new Field( skin?.cell ?? t.cell, t.blend );
	field.body( form.low, form.high, ( x, y, z ) => form.distance( x, y, z ) - t.uneven * ( noise3( x * 3.1 + n, y * 3.1, z * 3.1 ) + 0.6 * noise3( x * 7.3, y * 7.3 + n, z * 7.3 ) ), 0.02 + t.uneven );
	const lump = ( at: Vec, half: Vec, x: Vec, y: Vec, knob: number ) => {

		const z = cross( x, y ), r = Math.max( ...half ) * 1.25, least = Math.min( ...half ), q = rng() * 90;
		field.body( [ at[ 0 ] - r, at[ 1 ] - r, at[ 2 ] - r ], [ at[ 0 ] + r, at[ 1 ] + r, at[ 2 ] + r ], ( px, py, pz ) => {

			const dx = px - at[ 0 ], dy = py - at[ 1 ], dz = pz - at[ 2 ], a = ( dx * x[ 0 ] + dy * x[ 1 ] + dz * x[ 2 ] ) / half[ 0 ], b = ( dx * y[ 0 ] + dy * y[ 1 ] + dz * y[ 2 ] ) / half[ 1 ], c = ( dx * z[ 0 ] + dy * z[ 1 ] + dz * z[ 2 ] ) / half[ 2 ];
			const k = Math.sqrt( a * a + b * b + c * c ), g = Math.hypot( a / half[ 0 ], b / half[ 1 ], c / half[ 2 ] ) || 1e-6;
			return ( k < 0.2 ? - least * ( 1 - k ) : k * ( k - 1 ) / g ) - knob * least * noise3( px / least * 1.1 + q, py / least * 1.1, pz / least * 1.1 );

		}, least * knob );

	};
	const { heads, shelves, holes } = t, rough = new Field( Math.max( 0.03, t.cell * 3 ), 0.02 );
	if ( heads || shelves || holes ) rough.body( form.low, form.high, form.distance, 0.02 );
	const first = rough.hull();
	if ( heads ) for ( const s of first.strew( rng, heads.room ) ) {

		const r = heads.radius[ 0 ] + ( heads.radius[ 1 ] - heads.radius[ 0 ] ) * rng() ** 2, up = unit( along( s.n, [ 0, 1, 0 ], 0.5 ) ), x = squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], up ), flat = mix( heads.flat[ 0 ], heads.flat[ 1 ], rng() );
		lump( along( s.p, s.n, r * ( 0.1 - 0.35 * rng() ) ), [ r * vary( rng, 0.18 ), r * flat, r * vary( rng, 0.18 ) ], x, up, 0.32 );

	}
	const normals = first.normals;
	if ( shelves ) for ( const s of first.strew( rng, shelves.room, ( i ) => Math.abs( normals[ i * 3 + 1 ] ) < 0.55 ? shelves.room : 0 ) ) {

		const r = mix( shelves.radius[ 0 ], shelves.radius[ 1 ], rng() ), out = squareTo( s.n, [ 0, 1, 0 ] ), x = unit( [ out[ 0 ], 0.12 * gauss( rng ) - 0.08, out[ 2 ] ] ), y = squareTo( [ 0.1 * gauss( rng ), 1, 0.1 * gauss( rng ) ], x );
		lump( along( s.p, out, r * 0.3 ), [ r, mix( shelves.thick[ 0 ], shelves.thick[ 1 ], rng() ), r * vary( rng, 0.25 ) ], x, y, 0.4 );

	}
	if ( holes ) for ( const s of first.strew( rng, holes.room, ( i ) => normals[ i * 3 + 1 ] < 0.75 ? holes.room : 0 ) ) {

		const r = holes.radius[ 0 ] + ( holes.radius[ 1 ] - holes.radius[ 0 ] ) * rng() ** 1.6;
		let p = along( s.p, s.n, r * 0.25 );
		// (a hole runs in and winds: a few bites one behind another)
		for ( let k = 0; k < 3; k ++ ) {

			field.hole( p, r * ( 1 - 0.18 * k ) * vary( rng, 0.12 ) );
			p = [ p[ 0 ] - s.n[ 0 ] * r * 0.9 + 0.35 * r * gauss( rng ), p[ 1 ] - s.n[ 1 ] * r * 0.9 + 0.25 * r * gauss( rng ), p[ 2 ] - s.n[ 2 ] * r * 0.9 + 0.35 * r * gauss( rng ) ];

		}

	}
	const cutOut = field.hull().smooth( 1 ), hull = skin ? cutOut.finer( ( x, y, z ) => EDGE * skin.fine( x, y, z ) ).hull.smooth( 1 ) : cutOut, { own } = form;
	// (what has parts of its own has edges and seams finer than the grid: its skin, now fine enough, is laid on the form once more)
	if ( own && skin ) for ( let k = 0; k < 2; k ++ ) hull.lift( ( _, x, y, z ) => - 0.9 * Math.max( - skin.cell, Math.min( skin.cell, form.distance( x, y, z ) ) ) );
	const { count, age, light } = hull, inner = new Float32Array( t.shell ? count : 0 );
	if ( t.shell ) {

		const { thick, gone } = t.shell, least = 0.6 * edgeOf( gone ), facing = hull.normals, r = 0.035;
		hull.lift( ( i, x, y, z ) => {

			// (how far it bulges there: 0 on a flat side, near 1 on a corner)
			const out: Vec = [ facing[ i * 3 ], facing[ i * 3 + 1 ], facing[ i * 3 + 2 ] ], a = squareTo( [ 0.36, 0.48, 0.8 ], out ), b = cross( out, a );
			let bulge = 0;
			for ( const q of [ - r, r ] ) bulge += ( form.distance( x + q * a[ 0 ], y + q * a[ 1 ], z + q * a[ 2 ] ) + form.distance( x + q * b[ 0 ], y + q * b[ 1 ], z + q * b[ 2 ] ) ) / ( 4 * r );
			const v = 0.55 * noise3( x / 0.09 + n, y / 0.09, z / 0.09 ) + 0.25 * noise3( x / 0.024, y / 0.024 + n, z / 0.024 ) + 0.09 * noise3( x / 0.007, y / 0.007, z / 0.007 + n );
			inner[ i ] = smoothstep( 0, 0.035, v + 1.4 * ( Math.max( 0, bulge ) - 0.06 ) - least );
			return - thick * inner[ i ];

		} );
		for ( let i = 0; i < count; i ++ ) age[ i ] += 0.16 * inner[ i ];

	}
	// (where each point lies along its part and how fine the skin is there: asked once, for the relief moves nothing by more than a few millimetres)
	const frame = new Float32Array( own ? count * 4 : 0 ), fine = new Float32Array( own && skin ? count : 0 ), { position: p } = hull;
	if ( own ) for ( let i = 0; i < count; i ++ ) {

		frame.set( own( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] ), i * 4 );
		if ( skin ) fine[ i ] = skin.fine( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] );

	}
	for ( const { over: o, high, crease, pits, split, along: far = 1, inner: within } of t.relief ) {

		const edge = pits ? edgeOf( pits ) : 0, dark = new Float32Array( own ? count : 0 );
		hull.lift( ( i, x, y, z ) => {

			// (no finer than the skin is there)
			const here = ( own && skin ? 1 - smoothstep( 0.35, 0.8, fine[ i ] / o ) : 1 ) * ( t.shell ? within ? inner[ i ] : 1 - inner[ i ] : 1 );
			if ( here === 0 ) return 0;
			const a = own ? frame[ i * 4 ] : x, b = own ? frame[ i * 4 + 1 ] : y, c = own ? frame[ i * 4 + 2 ] : z;
			if ( split ) {

				// (each has a line of its own round the part, wanders a little and opens only here and there; where the skin is too coarse for it, it is as much fainter as it is wider)
				const s = frame[ i * 4 + 3 ] / o + 0.8 * noise3( a / ( 3 * o * far ) + n, frame[ i * 4 + 3 ] / ( 6 * o ), 0.5 ) + 0.12 * noise3( a / ( 1.5 * o ), 3.3, n ), line = Math.round( s ), off = s - line + 0.3 * noise3( line * 7.7, n, 1.5 ), wide = Math.max( split, skin ? 0.8 * fine[ i ] / o : 0 );
				const q = here * split / wide * Math.exp( - ( ( off / wide ) ** 2 ) ) * smoothstep( 0.08, 0.34, noise3( a / ( o * far ) + line * 5.3, line * 3.7, n ) );
				dark[ i ] = q;
				return - high * q;

			}
			const v = noise3( a / ( o * far ) + n, b / o, c / o );
			if ( ! pits ) return here * high * mix( v, 0.45 - 1.6 * Math.abs( v ), crease );
			const q = here * smoothstep( edge - 0.03, edge + mix( 0.3, 0.1, crease ), v );
			if ( own ) dark[ i ] = q;
			return - high * q;

		} );
		// (what lies in them is old and dark)
		for ( let i = 0; i < dark.length; i ++ ) {

			age[ i ] += ( within ? 0.34 : 0.42 ) * dark[ i ];
			light[ i ] *= 1 - 0.3 * dark[ i ];

		}

	}
	return hull;

}

export interface Grown {
	colony: Colony;
	/** the rock's own skin, for what is to stand on it, and how open to the light each of its points is */
	hull: Hull;
	open: Float32Array;
}

/**
 * `shows`: whether a place can be seen at all, or lies under the sand. `stand`: called once the rock is
 * grown, before anything small settles on it; returns 1 for each point of the skin that a coral's foot covers.
 */
export function growRock( t: Rock, form: Form, shows: ( x: number, y: number, z: number ) => boolean, seed: number, stand?: ( hull: Hull, open: Float32Array ) => Uint8Array ): Grown {

	const colony = new Colony(), rng = mulberry32( seed ), n = rng() * 80, body = growBody( t, form, rng, n ), coarse = body.part( ( i ) => shows( body.position[ i * 3 ], body.position[ i * 3 + 1 ], body.position[ i * 3 + 2 ] ) ).hull, { skin } = form, sky = openness( coarse, Math.max( 0.025, t.cell * 2.5 ), 1.1 ), fine = skin ? coarse.finer( ( x, y, z ) => EDGE / 2 * skin.fine( x, y, z ), sky ) : coarse.refined( sky ), hull = fine.hull.smooth( 1 ), open = fine.carried[ 0 ], own = rng();
	const { position: p, normals, age, light, count } = hull;
	// the crusts settle: which of them, the light says, and what has settled nearby
	const settled: Settled[] = [];
	for ( const s of hull.strew( rng, t.settle ) ) {

		const weights = t.crusts.map( ( c, k ) => c.weight * likes( c.light, open[ s.at ] ) * Math.exp( 3.2 * noise3( s.p[ 0 ] * 2.6 + k * 9.1 + n, s.p[ 1 ] * 2.6, s.p[ 2 ] * 2.6 ) ) ), free = t.free * Math.exp( 1.5 * noise3( s.p[ 0 ] * 3.4 - n, s.p[ 1 ] * 3.4, s.p[ 2 ] * 3.4 ) );
		let pick = rng() * ( weights.reduce( ( a, b ) => a + b, 0 ) + free ), kind = - 1;
		for ( let k = 0; k < weights.length && kind < 0; k ++ ) {

			if ( pick < weights[ k ] ) kind = k;
			pick -= weights[ k ];

		}
		if ( kind >= 0 ) settled.push( { p: s.p, n: s.n, radius: mix( t.crusts[ kind ].radius[ 0 ], t.crusts[ kind ].radius[ 1 ], rng() ** 1.5 ), kind, own: rng() } );

	}
	const { which, margin } = mosaic( hull, settled, t.ragged, ( k ) => t.crusts[ k ].flows === true );
	for ( let i = 0; i < count; i ++ ) {

		const broken = which[ i ] < 0 ? 0 : t.crusts[ settled[ which[ i ] ].kind ].broken ?? 0;
		if ( broken === 0 ) continue;
		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], v = 0.88 * noise3( x * 55 + n, y * 55, z * 55 ) + 0.42 * noise3( x * 130, y * 130 + n, z * 130 ) + 0.3 * noise3( x * 14, y * 14, z * 14 + n );
		margin[ i ] = Math.min( margin[ i ], 0.016 * ( v - edgeOf( 1 - broken ) ) );

	}
	const kindOf = ( i: number ) => which[ i ] < 0 || margin[ i ] <= 0 ? - 1 : settled[ which[ i ] ].kind;
	// the rock under the down: darker in its hollows, paler where dust settles
	for ( let i = 0; i < count; i ++ ) {

		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], up = normals[ i * 3 + 1 ];
		age[ i ] = Math.max( 0, Math.min( 1, 0.05 + age[ i ] + 0.3 * noise3( x * 11 + n, y * 11, z * 11 ) + 0.18 * noise3( x * 45, y * 45 + n, z * 45 ) - 0.22 * smoothstep( 0.55, 0.95, up ) * open[ i ] ) );
		light[ i ] *= 1 + 0.16 * noise3( x * 60, y * 60, z * 60 + n );

	}
	hull.write( colony.mesh.surface( t.surface ), { own, warmth: ( i ) => 1.2 * noise3( p[ i * 3 ] * 5 + n, p[ i * 3 + 1 ] * 5, p[ i * 3 + 2 ] * 5 ), uv: form.own && ( ( i ) => {

		const [ a, , , round ] = form.own!( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] );
		return [ a, round ];

	} ) } );
	t.crusts.forEach( ( c, k ) => {

		const { hull: part, from } = hull.part( ( i ) => which[ i ] >= 0 && settled[ which[ i ] ].kind === k && margin[ i ] > - 0.004 );
		if ( part.count === 0 ) return;
		const lone = new Hull( part.position, part.index, part.age, part.light ), q = part.position, of = ( i: number ) => settled[ which[ from[ i ] ] ] ?? settled[ 0 ];
		// (the last triangles reach out of the patch: there it dips under the skin)
		const single = ( i: number, x: number, y: number, z: number ) => c.flows ? Math.max( 0, Math.min( 1, 0.5 + 1.1 * noise3( x * 9 + k * 7, y * 9, z * 9 ) ) ) : of( i ).own, shift = ( i: number ) => c.flows ? k * 3.1 : of( i ).own * 40;
		const deep = Float32Array.from( from, ( i ) => which[ i ] >= 0 && settled[ which[ i ] ].kind === k ? Math.max( - c.lip, margin[ i ] ) : - c.lip );
		lone.lift( ( i, x, y, z ) => {

			const m = deep[ i ] / c.lip, on = m >= 1 ? 1 : m <= 0 ? m : Math.sqrt( 1 - ( 1 - m ) ** 2 );
			let h = c.thick * ( 0.7 + 0.6 * single( i, x, y, z ) ) * Math.min( 1, on );
			for ( const { over: o, high } of c.lumps ?? [] ) h += high * Math.max( 0, Math.min( 1, m ) ) * ( 0.4 + noise3( x / o + shift( i ), y / o, z / o ) );
			return h;

		} );
		for ( let i = 0; i < part.count; i ++ ) {

			const x = q[ i * 3 ], y = q[ i * 3 + 1 ], z = q[ i * 3 + 2 ], one = single( i, x, y, z ), n = shift( i );
			lone.age[ i ] = Math.max( 0, 0.5 * ( 1 - Math.exp( - Math.max( 0, deep[ i ] ) / c.pale ) ) + 0.16 * noise3( x * 22 + n, y * 22, z * 22 ) + 0.13 * noise3( x * 70, y * 70 + n, z * 70 ) + 0.25 * ( one - 0.4 ) );
			lone.light[ i ] = 0.84 + 0.3 * one + 0.12 * noise3( x * 50, y * 50, z * 50 );

		}
		if ( c.dots ) {

			const { room, wide, high } = c.dots, spots = lone.strew( rng, room, ( i ) => deep[ i ] > wide ? room : 0 ), grid = new Map<number, Vec[]>(), key = ( a: number, b: number, d: number ) => ( ( a + 1024 ) * 2048 + b + 1024 ) * 2048 + d + 1024;
			for ( const s of spots ) {

				const at = key( Math.floor( s.p[ 0 ] / room ), Math.floor( s.p[ 1 ] / room ), Math.floor( s.p[ 2 ] / room ) );
				grid.set( at, [ ...grid.get( at ) ?? [], s.p ] );

			}
			const away = new Float32Array( lone.count ).fill( 9 );
			for ( let i = 0; i < lone.count; i ++ ) {

				const x = lone.position[ i * 3 ], y = lone.position[ i * 3 + 1 ], z = lone.position[ i * 3 + 2 ], a = Math.floor( x / room ), b = Math.floor( y / room ), d = Math.floor( z / room );
				for ( let da = - 1; da <= 1; da ++ ) for ( let db = - 1; db <= 1; db ++ ) for ( let dd = - 1; dd <= 1; dd ++ ) for ( const o of grid.get( key( a + da, b + db, d + dd ) ) ?? [] ) away[ i ] = Math.min( away[ i ], Math.hypot( o[ 0 ] - x, o[ 1 ] - y, o[ 2 ] - z ) );

			}
			lone.lift( ( i ) => high * Math.exp( - ( ( away[ i ] / wide ) ** 2 ) ) + ( high < 0 ? - 0.6 * high * Math.exp( - ( ( ( away[ i ] - 1.5 * wide ) / ( 0.6 * wide ) ) ** 2 ) ) : 0 ) );
			for ( let i = 0; i < lone.count; i ++ ) if ( high < 0 ) lone.light[ i ] *= 1 - 0.75 * Math.exp( - ( ( away[ i ] / wide ) ** 2 ) );
			else lone.age[ i ] = Math.max( 0, lone.age[ i ] - 0.3 * Math.exp( - ( ( away[ i ] / wide ) ** 2 ) ) );

		}
		lone.write( colony.mesh.surface( c.surface ), { own: k / Math.max( 1, t.crusts.length ), warmth: ( i ) => 1.6 * ( single( i, q[ i * 3 ], q[ i * 3 + 1 ], q[ i * 3 + 2 ] ) - 0.5 ) } );
		for ( const d of c.dress ?? [] ) dress( colony, lone, null, d, own, rng );

	} );
	// the down between them, shorter in the shade and where much feeds on it
	const tufts = t.down.tufts.map( ( tuft ) => colony.kindsOf( tuft, t.down.kinds, ( mesh ) => addTuft( mesh, tuft, rng ) ) ), whole = t.down.tufts.reduce( ( sum, q ) => sum + q.weight, 0 );
	// (where the skin is coarser than its own numbers ask, for nobody comes near, they stand as much further apart and are as much larger)
	const wider = ( i: number ) => skin ? Math.max( 1, Math.min( 3, skin.fine( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] ) / t.cell ) ) : 1;
	const least = t.down.bare ? edgeOf( t.down.bare ) : 9, free = ( i: number ) => ( kindOf( i ) < 0 || margin[ i ] < 0.001 ) && noise3( p[ i * 3 ] * 4.4 - n, p[ i * 3 + 1 ] * 4.4, p[ i * 3 + 2 ] * 4.4 ) + 0.3 * noise3( p[ i * 3 ] * 21, p[ i * 3 + 1 ] * 21 + n, p[ i * 3 + 2 ] * 21 ) < least;
	const downy = hull.strew( rng, t.down.room, ( i ) => free( i ) ? t.down.room * wider( i ) : 0 ), by: Spot[][] = tufts.map( () => [] );
	for ( const s of downy ) {

		// (each sort in patches of its own)
		let most = - 9, best = 0;
		t.down.tufts.forEach( ( q, k ) => {

			const v = Math.log( q.weight / whole ) + 3 * noise3( s.p[ 0 ] * 7 + k * 5.7 + n, s.p[ 1 ] * 7, s.p[ 2 ] * 7 ) + 0.5 * gauss( rng );
			if ( v > most ) {

				most = v;
				best = k;

			}

		} );
		by[ best ].push( s );

	}
	by.forEach( ( spots, k ) => putOn( colony, tufts[ k ], spots, null, 0, ( s ) => mix( 0.45, 1.1, smoothstep( 0.05, 0.6, open[ s.at ] ) ) * ( 0.85 + 0.5 * noise3( s.p[ 0 ] * 9, s.p[ 1 ] * 9 + n, s.p[ 2 ] * 9 ) ) * vary( rng, 0.2 ) * wider( s.at ), own, rng, true ) );
	const taken = stand?.( hull, open );
	for ( const sitting of t.sitting ) sit( colony, hull, open, taken, ( i ) => kindOf( i ) >= 0, sitting, own, rng );
	return { colony, hull, open };

}

/** Small things settle on a skin, in clumps, where the light suits them. */
export function sit( colony: Colony, hull: Hull, open: Float32Array, taken: Uint8Array | undefined, crusted: ( at: number ) => boolean, { small, kinds, room, clump, share, light, size, up, out, on }: Sitting, own: number, rng: Rng ): Spot[] {

	const numbers = colony.kindsOf( small, kinds, ( mesh ) => {

		if ( small.form !== 'young' ) addSmall( mesh, small, rng );
		// (a coral grows up along y, what sits on a rock stands along x)
		else addPart( mesh, whole( growCoral( small.coral, Math.floor( rng() * 1e9 ) ) ), [ 0, 0, 0 ], [ 0, - 1, 0 ], [ 1, 0, 0 ], 1 );

	} ), n = rng() * 90, { position: p, normals: facing } = hull, edge = edgeOf( share );
	const spots = hull.strew( rng, room, ( i ) => {

		if ( taken?.[ i ] || likes( light, open[ i ] ) < 0.5 || ( out && Math.abs( facing[ i * 3 + 1 ] ) > 0.6 ) || ( on && ( on === 'crust' ) !== crusted( i ) ) ) return 0;
		return noise3( p[ i * 3 ] / clump + n, p[ i * 3 + 1 ] / clump, p[ i * 3 + 2 ] / clump ) + 0.35 * noise3( p[ i * 3 ] / clump * 2.7, p[ i * 3 + 1 ] / clump * 2.7 + n, p[ i * 3 + 2 ] / clump * 2.7 ) > edge ? room : 0;

	} );
	for ( const s of spots ) {

		const x = unit( [ s.n[ 0 ] * ( 1 - up ) + 0.16 * gauss( rng ), s.n[ 1 ] * ( 1 - up ) + up + 0.1 * gauss( rng ), s.n[ 2 ] * ( 1 - up ) + 0.16 * gauss( rng ) ] ), y = squareTo( out ? [ - s.n[ 0 ] + 0.2 * gauss( rng ), 0, - s.n[ 2 ] + 0.2 * gauss( rng ) ] : [ gauss( rng ), gauss( rng ), gauss( rng ) ], x );
		colony.place( s.p, x, y, mix( size[ 0 ], size[ 1 ], rng() ** 1.6 ), numbers[ Math.floor( rng() * numbers.length ) ], [ LIKE_SKIN + 0.07 * gauss( rng ), vary( rng, 0.08 ), 0.35 * gauss( rng ), own ], 0, rng() );

	}
	return spots;

}
