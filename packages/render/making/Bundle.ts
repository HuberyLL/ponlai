// A bundle of dry grass: hundreds of blades and stalks, tied near their butts, no two alike.
//
// The bundle has one form all its blades share: the section it fills at each place along it, round
// where the cord holds it and spreading to its tips. A blade keeps its own place in that section
// from butt to tip and strays a little from it, so the blades lie beside one another as they do in
// the hand and seldom cut through each other. What strays far is what shows on the outline: blades
// that broke, bent over or slipped out.
//
// A bundle on a roof is the same thing pressed flat, lying on the ones below it.
import { mulberry32, noise3, type Rng, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, turn, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, type SurfaceMesh, type Tone, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type LaidRope, layRope } from './Rope.ts';

export interface Bundle {
	/** the names of its surfaces */
	blade: string;
	stalk: string;
	/** how many of each */
	blades: number;
	stalks: number;
	/** metres: how long they are and how wide, and the radius of a stalk */
	length: Span;
	width: Span;
	stalkRadius: Span;
	/** how far the butts lie from one another along it, metres */
	butts: number;
	/** where the cord holds it, metres from the butts, and the half width and the half height of the section there */
	tie: number;
	held: Span;
	/** the same at the butts, and at the tips of the longest */
	foot: Span;
	tips: Span;
	/** how far down it hangs at its tips, metres; a bundle that lies on others leans on them instead */
	hangs: number;
	/** how far a blade strays from its place, a share of the section, and how many of them stray wide */
	loose: number;
	stray: number;
	/** the share of blades with a sharp bend in them, and the share broken off short */
	bent: number;
	broken: number;
	/** how old they are, 0 (cut this year) to 1, from one to the next and from butt to tip */
	age: Span;
	tipAge: number;
	/** how unlike in tone two blades are */
	motley: number;
	/** the share of blades whose thin tips have rotted off: they end blunt, a good way short of their length */
	worn?: number;
	/** how much further its undermost blades reach than its uppermost, metres: on a roof they have rotted off, or were beaten up, along the slope, so each shows no more than its own end */
	bevel?: number;
	/** how far the sun and the rain have got at it, 0 to 1: what lies outermost toward its tips has gone grey, what is under it has kept its colour */
	seen?: number;
	/** the locks its blades gather in toward their tips, as rain combs them: how many, and how far they are drawn together, 0 to 1 */
	locks?: { count: number; drawn: number };
	/** it lies on others: what is bent in it bends aside over them or stands up a little, and cannot hang down */
	lies?: boolean;
	/** cut off across at this place along it, metres from the butts, by a hand with a blade: roughly even */
	cut?: number;
	/** its butts bent back under it round a lath of this radius, metres: how a tuft is hung on a roof */
	over?: { lath: number; back: number };
	/** the cord round it, and how many turns; none where the roof's own ties hold it */
	cord?: { rope: LaidRope; turns: number };
	/** cells along a blade, and across it (even) */
	rows: number;
	columns: number;
	/** paintings side by side on the blades' sheet */
	tiles: number;
}

const clamp = ( x: number ) => Math.max( 0, Math.min( 1, x ) );

export function growBundle( mesh: GrownMesh, bundle: Bundle, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, { tie, held, foot, tips } = bundle, longest = bundle.length[ 1 ] + bundle.butts;
	/** the half width and the half height of the section at a place along it */
	const section = ( s: number ): [ number, number ] => {

		// (the cord draws it in within a hand's breadth; from there it opens slowly, faster toward the tips)
		const [ to, u ] = s < tie ? [ foot, smoothstep( 0, 1, ( tie - s ) / tie ) ] : [ tips, ( ( s - tie ) / ( longest - tie ) ) ** 0.8 ];
		return [ mix( held[ 0 ], to[ 0 ], u ), mix( held[ 1 ], to[ 1 ], u ) ];

	};
	const middle = ( s: number ): Vec => [ s, - bundle.hangs * Math.max( 0, ( s - tie ) / ( longest - tie ) ) ** 2, 0 ];
	const total = bundle.blades + bundle.stalks, locks = Array.from( { length: bundle.locks?.count ?? 0 }, ( _, k ) => ( { y: 0.5 * ( rng() - 0.35 ), z: ( ( k + 0.15 + 0.7 * rng() ) / bundle.locks!.count * 2 - 1 ) * 0.95, from: 0.25 + 0.4 * rng() } ) );
	for ( let i = 0; i < total; i ++ ) {

		const by = mulberry32( Math.floor( rng() * 4294967296 ) ), stalk = i % Math.max( 1, Math.round( total / Math.max( 1, bundle.stalks ) ) ) === 0 && bundle.stalks > 0;
		// (evenly over the section: a golden cut of the turn on from the one before)
		const r = Math.sqrt( ( i + 0.5 ) / total ), a = i * 2.399963 + 0.4 * gauss( by ), wide = by() < bundle.stray, loose = bundle.loose * ( wide ? bundle.lies ? 2 : 3.2 : 1 );
		const from = bundle.butts * by() ** 1.5 * ( by() < 0.12 ? 2 : 1 ), length = mix( bundle.length[ 0 ], bundle.length[ 1 ], by() ) * ( by() < bundle.broken ? 0.35 + 0.5 * by() : 1 ), n = bundle.rows;
		// (where a blade was cut or its tip has rotted off, what is left of it is as broad there as it was; a few were missed by the blade and hang over)
		const missed = by() < 0.03 ? 0.01 + 0.06 * by() : 0, cut = bundle.cut === undefined ? Infinity : bundle.cut + 0.0035 * gauss( by ) + 0.008 * noise3( a * 0.6, r * 3, own ) + missed;
		const slope = bundle.bevel === undefined ? Infinity : bundle.length[ 0 ] - bundle.bevel * ( 0.5 + 0.5 * r * Math.cos( a ) ) + 0.016 * gauss( by ) + ( wide ? 0.06 * by() : 0 );
		const left = Math.min( by() < ( bundle.worn ?? 0 ) ? 0.74 + 0.22 * by() ** 0.7 : 1, Math.max( 0.05, ( Math.min( cut, slope ) - from ) / length ) ), run = length * left;
		if ( from > cut - 0.02 ) continue;
		const drift: [ number, number ] = [ gauss( by ) * loose, gauss( by ) * loose ], o = own + i * 3.17, kink = by() < bundle.bent ? bundle.lies ? 0.78 + 0.19 * by() : 0.45 + 0.5 * by() : 2, points: Vec[] = [];
		const home = r * Math.sin( a ) + 0.18 * gauss( by ), lock = wide ? undefined : locks.reduce<typeof locks[ number ] | undefined>( ( best, k ) => ! best || Math.abs( k.z - home ) < Math.abs( best.z - home ) ? k : best, undefined );
		for ( let k = 0; k <= n; k ++ ) {

			const s = from + run * k / n, [ w, h ] = section( Math.min( s, longest ) ), free = smoothstep( 0.02, 0.5, Math.abs( s - tie ) );
			let y = r * Math.cos( a ) + free * ( drift[ 0 ] + 0.6 * loose * noise3( s * 3.1, o, 1.7 ) ), z = r * Math.sin( a ) + free * ( drift[ 1 ] + 0.9 * loose * noise3( s * 2.7, o, 9.3 ) );
			if ( lock ) {

				const drawn = bundle.locks!.drawn * smoothstep( lock.from, 1, s / longest );
				y = mix( y, lock.y + 0.35 * y, drawn );
				z = mix( z, lock.z + 0.22 * ( z - lock.z ), drawn );

			}
			const m = middle( s );
			points.push( [ m[ 0 ], m[ 1 ] + h * y, m[ 2 ] + w * z ] );

		}
		bow( points, by, bundle, wide );
		if ( kink < 1 && ( bundle.cut === undefined || wide ) ) fold( points, Math.max( 1, Math.round( kink * n ) ), by, bundle.lies );
		if ( bundle.over ) hook( points, bundle.over, by );
		const age = mix( bundle.age[ 0 ], bundle.age[ 1 ], by() ), tone: Tone = [ age, vary( by, 0.22 * bundle.motley ), 0.4 * bundle.motley * Math.max( - 1.1, Math.min( 2.4, gauss( by ) ) ), by() ];
		// (what lies outermost has had the sun and the rain, for as far as the next course leaves it bare)
		const bare = ( bundle.seen ?? 0 ) * ( wide ? 1 : smoothstep( - 0.5, 0.75, r * Math.cos( a ) ) ), weather = bundle.seen === undefined ? undefined : ( u: number ): Tone => {

			const e = bare * smoothstep( 0.42, 0.14, run * ( 1 - u ) );
			return [ clamp( tone[ 0 ] + 0.1 * e ), tone[ 1 ] * ( 0.9 + 0.2 * e ), tone[ 2 ] + 0.5 - 1.15 * e, tone[ 3 ] ];

		};
		if ( stalk ) addStalk( mesh.surface( bundle.stalk ), points, mix( bundle.stalkRadius[ 0 ], bundle.stalkRadius[ 1 ], by() ), tone, left, weather );
		else addStraw( mesh.surface( bundle.blade ), points, 0.5 * mix( bundle.width[ 0 ], bundle.width[ 1 ], by() ** 1.3 ), bundle, tone, by, left, weather );

	}
	if ( bundle.cord ) {

		const { rope, turns } = bundle.cord, d = rope.thick, line: Vec[] = [], [ w, h ] = section( tie ), steps = 40 * turns, squeeze = 0.97;
		for ( let k = 0; k <= steps; k ++ ) {

			const t = k / steps, a = t * turns * 6.2832 + 0.7, x = tie + ( t - 0.5 ) * turns * d * 1.02 + 0.12 * d * noise3( a * 0.4, own, 2.2 );
			line.push( [ x, ( h * squeeze + 0.35 * d ) * Math.cos( a ), ( w * squeeze + 0.35 * d ) * Math.sin( a ) ] );

		}
		// (its two ends come out from under the turns and stand off)
		const end = ( at: Vec, way: Vec, out: number ) => Array.from( { length: 12 }, ( _, k ): Vec => { const t = ( k + 1 ) / 12; return [ at[ 0 ] + way[ 0 ] * t * 0.09, at[ 1 ] + way[ 1 ] * t * 0.09 + out * 0.02 * Math.sin( 3 * t ), at[ 2 ] + way[ 2 ] * t * 0.09 ]; } );
		const [ a, b ] = [ line[ 0 ], line[ 1 ] ], [ c, e ] = [ line[ steps - 1 ], line[ steps ] ];
		line.unshift( ...end( a, unit( [ a[ 0 ] - b[ 0 ] - 0.004, a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ] ), 1 ).reverse() );
		line.push( ...end( e, unit( [ e[ 0 ] - c[ 0 ] + 0.004, e[ 1 ] - c[ 1 ], e[ 2 ] - c[ 2 ] ] ), 1 ) );
		layRope( mesh, rope, line, Math.floor( rng() * 4294967296 ) );

	}

}

/** A blade's own slow curve, which it grew with. */
function bow( points: Vec[], rng: Rng, bundle: Bundle, wide: boolean ): void {

	const n = points.length - 1, a = rng() * 6.2832, far = ( wide ? 0.13 : 0.035 ) * vary( rng, 0.5 ) * Math.min( 1, bundle.tips[ 1 ] / 0.05 );
	const start = Math.round( bundle.tie / bundle.length[ 1 ] * n );
	for ( let k = start; k <= n; k ++ ) {

		const u = ( ( k - start ) / Math.max( 1, n - start ) ) ** 2;
		points[ k ] = [ points[ k ][ 0 ] - 0.3 * far * u, points[ k ][ 1 ] + far * u * Math.cos( a ), points[ k ][ 2 ] + far * u * Math.sin( a ) ];

	}

}

/** Bends it sharply at a point: what lies beyond hangs in another direction, or lies aside over what is under it. */
function fold( points: Vec[], at: number, rng: Rng, lies = false ): void {

	const p = points[ at ], before = points[ Math.max( 0, at - 1 ) ], t = unit( [ p[ 0 ] - before[ 0 ], p[ 1 ] - before[ 1 ], p[ 2 ] - before[ 2 ] ] );
	// (what broke hangs down more often than it stands up)
	const about = lies ? unit( along( turn( squareTo( [ 0, 1, 0 ], t ), t, rng() < 0.5 ? 0 : Math.PI ), squareTo( [ 0, 0, 1 ], t ), 0.5 * rng() * ( rng() < 0.5 ? 1 : 0.2 ) ) ) : turn( squareTo( [ 0, 0, 1 ], t ), t, Math.PI + 1.1 * gauss( rng ) ), angle = lies ? 0.15 + 0.7 * rng() ** 2 : 0.3 + 1.1 * rng() ** 2;
	for ( let k = at + 1; k < points.length; k ++ ) {

		const q = points[ k ], d = turn( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ], about, angle );
		points[ k ] = [ p[ 0 ] + d[ 0 ], p[ 1 ] + d[ 1 ], p[ 2 ] + d[ 2 ] ];

	}

}

/** Puts the butts round a lath that lies across the bundle's foot: they go over it and back beneath. */
function hook( points: Vec[], { lath, back }: { lath: number; back: number }, rng: Rng ): void {

	const [ x, y, z ] = points[ 0 ], r = lath + 0.35 * Math.max( 0, y ) + 0.002, turns = 7, end = back * vary( rng, 0.25 ), way = 0.2 * gauss( rng ), before: Vec[] = [];
	for ( let k = 1; k <= turns; k ++ ) {

		const a = k / turns * Math.PI;
		before.unshift( [ x - r * Math.sin( a ), y - r + r * Math.cos( a ), z + 0.1 * way * r * k / turns ] );

	}
	for ( let k = 1; k <= 3; k ++ ) before.unshift( [ x + end * k / 3, y - 2 * r - 0.004 * rng() * k, z + way * end * k / 3 ] );
	points.unshift( ...before );

}

/** A dry blade along a line: folded at its rib, rolled in here and there, turning over once or twice on its way, narrowing to a thread; `left` is the share of it that was not cut off. */
export function addStraw( out: SurfaceMesh, points: Vec[], half: number, { columns, tiles, tipAge }: { columns: number; tiles: number; tipAge: number }, tone: Readonly<Tone>, rng: Rng, left = 1, weather?: ( u: number ) => Tone ): void {

	const n = points.length - 1, first = out.count, grid: Vec[] = [], tile = Math.floor( rng() * tiles ), rolled = 0.5 + 1.1 * rng(), o = rng() * 100, turns = gauss( rng ) * 1.5, spin = rng() * 6.2832;
	let face: Vec = turn( squareTo( [ 0, 1, 0 ], unit( [ points[ 1 ][ 0 ] - points[ 0 ][ 0 ], points[ 1 ][ 1 ] - points[ 0 ][ 1 ], points[ 1 ][ 2 ] - points[ 0 ][ 2 ] ] ) ), [ 1, 0, 0 ], spin );
	for ( let k = 0; k <= n; k ++ ) {

		const u = k / n * left, a = points[ Math.max( 0, k - 1 ) ], b = points[ Math.min( n, k + 1 ) ], t = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] );
		face = turn( squareTo( face, t ), t, turns / n + 0.5 / n * noise3( u * 5, o, 3.3 ) );
		const side = cross( t, face ), w = half * ( 0.62 + 0.38 * smoothstep( 0, 0.12, u ) ) * Math.min( 1, ( ( 1 - u ) * 2.6 + 0.04 ) ** 0.75 ), fold = rolled * ( 0.75 + 0.7 * noise3( u * 4, o, 7.7 ) ), torn = k === n && left < 1 ? 1.8 * w : 0;
		for ( let j = 0; j <= columns; j ++ ) {

			const s = j / columns * 2 - 1, q = Math.abs( s ), bend = fold * q;
			grid.push( along( along( along( points[ k ], side, w * s * Math.cos( 0.8 * bend ) ), face, w * q * Math.sin( bend ) ), t, torn * ( rng() - 0.4 ) ) );

		}

	}
	const normals = gridNormals( grid, n, columns ), m = columns + 1;
	for ( let i = 0; i < grid.length; i ++ ) {

		const u = Math.floor( i / m ) / n * left, own = weather?.( u / left ) ?? tone;
		out.vertex( grid[ i ], normals[ i ], ( tile + 0.02 + 0.96 * ( i % m ) / columns ) / tiles, u + o, [ clamp( own[ 0 ] + tipAge * u ** 3 - 0.05 * ( 1 - u ) ), own[ 1 ], own[ 2 ], own[ 3 ] ], grid[ i ][ 0 ], u, tone[ 3 ] );

	}
	out.grid( first, n, columns );

}

/** A stalk: round and hollow, a joint swollen here and there, thin toward its tip; `left` is the share of it that was not cut off. */
export function addStalk( out: SurfaceMesh, points: Vec[], radius: number, tone: Readonly<Tone>, left = 1, weather: ( u: number ) => Readonly<Tone> = () => tone, sides = 6 ): void {

	const n = points.length - 1, first = out.count, grid: Vec[] = [], m = sides + 1;
	let face: Vec = [ 0, 1, 0 ];
	for ( let k = 0; k <= n; k ++ ) {

		const a = points[ Math.max( 0, k - 1 ) ], b = points[ Math.min( n, k + 1 ) ], t = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), r = radius * mix( 1, 0.45, k / n * left );
		face = squareTo( face, t );
		const side = cross( t, face );
		for ( let j = 0; j <= sides; j ++ ) {

			const q = ( j % sides ) / sides * 6.2832;
			grid.push( along( along( points[ k ], face, r * Math.cos( q ) ), side, r * Math.sin( q ) ) );

		}

	}
	const normals = gridNormals( grid, n, sides, true );
	for ( let i = 0; i < grid.length; i ++ ) out.vertex( grid[ i ], normals[ i ], ( i % m ) / sides, Math.floor( i / m ) / n * 6 + tone[ 3 ], [ ...weather( Math.floor( i / m ) / n ) ] as Tone, grid[ i ][ 0 ], Math.floor( i / m ) / n, tone[ 3 ] );
	out.grid( first, n, sides );
	// (cut through at both ends: a pale rim round a dark hole)
	for ( const e of left < 1 ? [ 0, 1 ] as const : [ 0 ] as const ) {

		const c = out.count, p = points[ e * n ], q = points[ e ? n - 1 : 1 ], back = unit( [ p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ] ), own = weather( e );
		out.vertex( p, back, 0.5, 0.5, [ 0.95, own[ 1 ], own[ 2 ], own[ 3 ] ], p[ 0 ], e, tone[ 3 ] );
		for ( let j = 0; j <= sides; j ++ ) out.vertex( grid[ e * n * m + j ], back, 0.5, 0.5, [ Math.max( 0, own[ 0 ] - 0.2 ), own[ 1 ] * 1.05, own[ 2 ], own[ 3 ] ], p[ 0 ], e, tone[ 3 ] );
		for ( let j = 0; j < sides; j ++ ) if ( e ) out.index.push( c, c + 1 + j, c + 2 + j );
		else out.index.push( c, c + 2 + j, c + 1 + j );

	}

}
