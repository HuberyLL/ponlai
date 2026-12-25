// What hangs or climbs: ropes of strands wound round one another, and what lives on them.
//
// A strand is a stem along its own line round the rope's; the rope hangs as a slack line does and
// swings a little on its way down. What grows on a stem (`Dress`) stands out of its surface: moss,
// small leaves, perched rosettes, roots. A trunk is dressed the same way.
import { fbm2, mulberry32, type Rng } from '../../util/noise.ts';
import { type Axis, type Vec, along, axisAt, axisThrough, cross, dot, eased, gauss, mix, squareTo, turn, unit } from './Axis.ts';
import type { Bearing } from './Blade.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Member, type Span, addAny } from './Ring.ts';
import { type Cords, addStem, corded } from './Stem.ts';

export interface Dress {
	member: Member;
	/** a ring that holds the stem in its middle, not one standing on its side */
	around?: boolean;
	/** what stands by the hundred: this many different ones are grown, and repeated */
	repeat?: number;
	/** on each metre of the stem; with a `girth`, of one of that radius, metres: a thicker one bears more in proportion */
	per: number;
	girth?: number;
	/** the part of its length they grow on, from its foot */
	from?: number;
	to?: number;
	/** how far they lean from square to the stem toward its tip, radians: below 0 toward its foot */
	slant: Span;
	/** how much of the way they turn from the stem to the sky's side, 0 to 1 */
	sky?: number;
	/** how strictly they keep to the side of a leaning stem that faces up, 0 to 1 */
	top?: number;
	size: Span;
	age: Span;
	aging?: number;
	lightness?: Span;
	warmth?: Span;
	/** in stands of this many metres, over this share of the length, and how much smaller that share is on what faces down: a moss that covers a log's back runs down its sides in tongues */
	stands?: { over: number; share: number; down?: number };
	/** the side of the stem they keep to, as an angle from its face, and how strictly, 0 to 1 */
	side?: { toward: number; hold: number };
}

const UP: Vec = [ 0, 1, 0 ];
/** the slopes that what hangs is grown at lie this far apart, radians */
const SLOPE = Math.PI / 6;

/** Whether its own weight bends any part of it. */
function hangs( member: Member ): boolean {

	if ( member.kind === 'cluster' ) return member.rings.some( hangs );
	if ( member.kind === 'ring' ) return hangs( member.member );
	if ( ( member.bend?.weight ?? 0 ) !== 0 ) return true;
	return member.kind === 'shoot' && ( ( member.member !== undefined && member.count > 0 && hangs( member.member ) ) || ( typeof member.terminal === 'object' && hangs( member.terminal ) ) );

}

/** One of the few that are grown for a dress, placed once more. What its weight bends is grown at
 * several slopes, and turned only about the upright and by the rest to the nearest of them: it
 * hangs down wherever it stands. */
function repeat( mesh: GrownMesh, dress: Dress, foot: Vec, dir: Vec, bearing: Bearing, rng: Rng ): void {

	const { member } = dress, count = dress.repeat!, one = Math.floor( rng() * count ), level = hangs( member ) ? Math.round( Math.asin( Math.max( - 1, Math.min( 1, dir[ 1 ] ) ) ) / SLOPE ) : 0;
	const kind = mesh.repeats.kind( member, ( level + 3 ) * count + one, ( grown ) => {

		const own = mulberry32( Math.imul( ( level + 3 ) * 256 + one + 1, 0x9E3779B1 ) >>> 0 );
		addAny( grown, member, [ 0, 0, 0 ], [ Math.cos( level * SLOPE ), Math.sin( level * SLOPE ), 0 ], UP, {
			age: mix( dress.age[ 0 ], dress.age[ 1 ], ( ( one + 0.5 ) / count ) ** ( dress.aging ?? 1 ) ), lightness: 1, warmth: mix( dress.warmth?.[ 0 ] ?? 0, dress.warmth?.[ 1 ] ?? 0, own() ), reach: 0, phase: own(), size: 1, broad: 1,
		}, own );

	} );
	if ( ! hangs( member ) ) {

		mesh.repeats.place( foot, dir, turn( squareTo( UP, dir ), dir, gauss( rng ) * 0.5 ), bearing.size, kind, bearing.reach, bearing.lightness );
		return;

	}
	const heading = Math.abs( level ) < 3 ? Math.atan2( dir[ 2 ], dir[ 0 ] ) : rng() * 6.283, x: Vec = [ Math.cos( heading ), 0, Math.sin( heading ) ];
	const grown: Vec = [ x[ 0 ] * Math.cos( level * SLOPE ), Math.sin( level * SLOPE ), x[ 2 ] * Math.cos( level * SLOPE ) ], about = cross( grown, dir ), s = Math.hypot( ...about ), rest = Math.atan2( s, dot( grown, dir ) );
	const lean = ( v: Vec ) => s > 1e-6 ? turn( v, unit( about ), rest ) : v;
	mesh.repeats.place( foot, lean( x ), lean( UP ), bearing.size, kind, bearing.reach, bearing.lightness );

}

/** Things standing out of a stem, whose radius at a place is `radius`. */
export function dressStem( mesh: GrownMesh, axis: Axis, radius: ( u: number, angle: number ) => number, dress: Dress, reach: number, seed: number ): void {

	const from = dress.from ?? 0, to = dress.to ?? 1, widest = dress.girth ? Math.max( ...Array.from( { length: 17 }, ( _, k ) => radius( mix( from, to, k / 16 ), 0 ) ) ) : 0;
	const count = Math.round( axis.length * ( to - from ) * dress.per * ( dress.girth ? widest / dress.girth : 1 ) ), rng: Rng = mulberry32( seed ), offset = rng() * 100;
	for ( let i = 0; i < count; i ++ ) {

		const own = mulberry32( Math.floor( rng() * 4294967296 ) ), u = mix( from, to, own() );
		let a = own() * 6.283;
		if ( dress.girth && own() > radius( u, a ) / widest ) continue;
		if ( dress.side ) a = dress.side.toward + ( a - Math.PI ) * ( 1 - dress.side.hold );
		const at = axisAt( axis, u ), out = turn( at.n, at.t, a );
		if ( dress.stands && fbm2( u * axis.length / dress.stands.over + offset, a * 0.5, 2 ) * 0.9 + 0.5 + ( own() - 0.5 ) * 0.2 > dress.stands.share - ( dress.stands.down ?? 0 ) * ( 0.5 - 0.5 * out[ 1 ] ) ) continue;
		const slant = mix( dress.slant[ 0 ], dress.slant[ 1 ], own() );
		if ( dress.top && own() < dress.top * ( 0.5 - 0.5 * out[ 1 ] ) ** 0.7 ) continue;
		let dir = unit( along( [ out[ 0 ] * Math.cos( slant ), out[ 1 ] * Math.cos( slant ), out[ 2 ] * Math.cos( slant ) ], at.t, Math.sin( slant ) ) );
		if ( dress.sky ) dir = unit( along( dir, [ 0, 1, 0 ], dress.sky ) );
		const size = mix( dress.size[ 0 ], dress.size[ 1 ], own() ** 1.3 );
		if ( dress.around ) dir = at.t[ 1 ] < 0 ? [ - at.t[ 0 ], - at.t[ 1 ], - at.t[ 2 ] ] : at.t;
		const foot = dress.around ? at.p : along( at.p, out, radius( u, a ) * 0.96 ), bearing: Bearing = {
			age: mix( dress.age[ 0 ], dress.age[ 1 ], own() ** ( dress.aging ?? 1 ) ), lightness: mix( dress.lightness?.[ 0 ] ?? 1, dress.lightness?.[ 1 ] ?? 1, own() ), warmth: mix( dress.warmth?.[ 0 ] ?? 0, dress.warmth?.[ 1 ] ?? 0, own() ),
			reach: reach + u * axis.length, phase: own(), size, broad: size,
		};
		// (a leaf on a stem turns its face to the sky)
		if ( dress.repeat ) repeat( mesh, dress, foot, dir, bearing, own );
		else addAny( mesh, dress.member, foot, dir, UP, bearing, own );

	}

}

export interface Rope {
	/** strands wound together, and each one's radius, metres */
	strands: Span;
	radius: Span;
	/** turns in a metre, and how loosely they lie: 1 touching */
	turns: number;
	loose: number;
	surface: string;
	/** a strand's age: 0 green, 1 dry */
	age: Span;
	sides?: number;
	/** knots and swellings, as a share of the radius */
	knots?: number;
	/** how far a strand runs from one swelling, and from going under one, to the next, against a rope's: thick roots run on for metres (1) */
	runs?: number;
	/** how far it strays from its line within a hand's breadth, metres */
	stray?: number;
	/** it ends in a growing point: over this length it thins to one, metres */
	point?: number;
	/** the side of its surface's tile, metres (0.06) */
	tile?: number;
	/** old wood's cords, and the rows a metre that show them (26) */
	cords?: Cords;
	fine?: number;
	/** a log: both its ends are broken off, and rotted out this deep, as a share of the radius */
	log?: { hollow: number };
	dress?: Dress[];
}

/** A rope along `line`. */
export function addRope( mesh: GrownMesh, rope: Rope, line: Axis, reach: number, seed: number ): void {

	const rng = mulberry32( seed ), count = Math.round( mix( rope.strands[ 0 ], rope.strands[ 1 ], rng() ) ), steps = Math.max( 24, Math.round( line.length * ( rope.fine ?? 26 ) ) );
	const each = Array.from( { length: count }, () => mix( rope.radius[ 0 ], rope.radius[ 1 ], rng() ) ), mean = each.reduce( ( a, b ) => a + b, 0 ) / count;
	const { runs = 1, stray = 0 } = rope, whole = rng() * 100, about = count > 1 ? mean * rope.loose / Math.sin( Math.PI / Math.max( count, 2 ) ) * ( count === 2 ? 1 : 0.92 ) : 0;
	const strands = each.map( ( r, k ) => {

		const phase = k / count * 6.283 + gauss( rng ) * 0.3, o = rng() * 100, points: Vec[] = [];
		for ( let i = 0; i <= steps; i ++ ) {

			const u = i / steps, s = u * line.length, at = axisAt( line, u ), side = cross( at.t, at.n );
			// (they part and grow together again: where the way between them closes, one strand lies in the next)
			const w = s / runs, a = phase + 6.283 * rope.turns * s + 1.6 * fbm2( w * 0.9 + o, k * 7.1, 2 ), d = about * Math.max( 0.35, 1 + rope.loose * ( 0.9 * fbm2( w * 1.1 + o, 40 + k * 3.3, 3 ) + 0.7 * fbm2( w * 0.8 + whole, 90, 2 ) ) );
			points.push( along( along( at.p, at.n, d * Math.cos( a ) + ( stray && stray * fbm2( s * 7 + o, 131, 3 ) ) ), side, d * Math.sin( a ) + ( stray && stray * fbm2( s * 7 + o, 157, 3 ) ) ) );

		}
		const axis = axisThrough( eased( points, r ), line.n[ 0 ] ), age = mix( rope.age[ 0 ], rope.age[ 1 ], rng() ), own = rng(), knots = rope.knots ?? 0.12, light = 1 + 0.12 * gauss( rng );
		const thins = ( u: number ) => rope.point ? Math.max( 0.12, Math.min( 1, ( 1 - u ) * line.length / rope.point ) ) ** 0.6 : 1;
		const radius = ( u: number ) => r * ( 1 + knots * ( 1.5 * fbm2( u * line.length * 5 / runs + o, 9, 3 ) + 0.5 * fbm2( u * line.length * 21 / runs + o, 19, 2 ) ) ) * ( 1 - 0.15 * u ) * thins( u );
		const cords = rope.cords && corded( rope.cords, Math.floor( rng() * 1000 ) );
		addStem( mesh.surface( rope.surface ), axis, radius, rope.sides ?? ( r > 0.012 ? 14 : 8 ), {
			tone: ( u ) => [ Math.max( 0, Math.min( 1, age + 0.25 * fbm2( u * line.length * 3 + o, 3, 2 ) ) ), light, 0.1 * fbm2( u * 9 + o, 5, 2 ), own ],
			shape: ( a, u ) => ( 1 + knots * 0.6 * fbm2( Math.cos( a ) * 1.3 + u * line.length * 9 / runs + o, Math.sin( a ) * 1.3 + 7, 2 ) ) * ( cords ? cords( a, u * line.length ) : 1 ),
			tile: rope.tile ?? 0.06, rows: steps, loose: rope.log !== undefined, hollow: rope.log?.hollow, reach, phase: own,
		} );
		return { axis, radius };

	} );
	( rope.dress ?? [] ).forEach( ( d, k ) => strands.forEach( ( s, i ) => dressStem( mesh, s.axis, s.radius, { ...d, per: d.per / count }, reach, ( Math.imul( seed + 31 * i, 0x9E3779B1 ) ^ Math.imul( k + 3, 0x85EBCA6B ) ) >>> 0 ) ) );

}

/** What hangs from a height: ropes, bare strings, and rosettes on them. */
export interface Hanging {
	habit: 'hanging';
	/** the height it hangs from, metres */
	height: number;
	ropes: Array<{ count: Span; rope: Rope; /** how far from the middle they hang, metres */ spread: number; /** in a row of this length, metres: `spread` is how deep it is then */ along?: number; /** how many bunches that row is made of */ bunches?: number; /** how much of the height they fall through */ fall: Span; /** how far they swing on the way, metres */ swing: number; /** how far aside the foot of the leaning ones stands, metres */ aside?: number; /** or the points it runs through (a root over the ground, a vine up a trunk) */ path?: Vec[] }>;
}

/** A smooth line through points (Catmull-Rom), wavering by `swing`. */
function through( path: Vec[], swing: number, o: number ): Vec[] {

	const out: Vec[] = [], at = ( i: number ) => path[ Math.max( 0, Math.min( path.length - 1, i ) ) ];
	for ( let i = 0; i < path.length - 1; i ++ ) {

		const [ a, b, c, d ] = [ at( i - 1 ), at( i ), at( i + 1 ), at( i + 2 ) ], n = Math.max( 4, Math.round( Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ], c[ 2 ] - b[ 2 ] ) * 14 ) );
		for ( let k = i === 0 ? 0 : 1; k <= n; k ++ ) {

			const t = k / n, s = out.length * 0.07, w = ( j: number ) => 0.5 * ( 2 * b[ j ] + ( c[ j ] - a[ j ] ) * t + ( 2 * a[ j ] - 5 * b[ j ] + 4 * c[ j ] - d[ j ] ) * t * t + ( 3 * b[ j ] - a[ j ] - 3 * c[ j ] + d[ j ] ) * t * t * t );
			out.push( [ w( 0 ) + swing * fbm2( s + o, 3, 3 ), w( 1 ) + swing * fbm2( s + o, 33, 3 ), w( 2 ) + swing * fbm2( s + o, 63, 3 ) ] );

		}

	}
	return out;

}

export function growHanging( mesh: GrownMesh, plant: Hanging, seed: number ): void {

	plant.ropes.forEach( ( kind, k ) => {

		const rng = mulberry32( ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 1, 0xC2B2AE35 ) ) >>> 0 ), count = Math.round( mix( kind.count[ 0 ], kind.count[ 1 ], rng() ) );
		for ( let i = 0; i < count; i ++ ) {

			if ( kind.path ) {

				const line = through( kind.path, kind.swing, rng() * 100 ), id = Math.floor( rng() * 4294967296 ), own = mulberry32( id ^ 0x5BD1E995 ), a = own() * 6.283, r = kind.spread * Math.sqrt( own() ), kept = Math.max( 3, Math.round( line.length * Math.min( 1, mix( kind.fall[ 0 ], kind.fall[ 1 ], own() ) ) ) );
				addRope( mesh, kind.rope, axisThrough( line.slice( 0, kept ).map( ( p ): Vec => [ p[ 0 ] + r * Math.cos( a ), p[ 1 ], p[ 2 ] + r * Math.sin( a ) ] ), [ 0, 1, 0.01 ] ), 0, id );
				continue;

			}
			const a = rng() * 6.283, r = kind.spread * Math.sqrt( rng() ), x = kind.along ? kind.along * ( kind.bunches ? ( Math.floor( rng() * kind.bunches ) + 0.5 + 0.24 * gauss( rng ) ) / kind.bunches - 0.5 : rng() - 0.5 ) : r * Math.cos( a ), z = r * Math.sin( a ), fall = plant.height * mix( kind.fall[ 0 ], kind.fall[ 1 ], rng() ), o = rng() * 100, n = Math.max( 16, Math.round( fall * 10 ) );
			const lean = ( kind.aside ?? 0 ) * gauss( rng ), toward = rng() * 6.283, points: Vec[] = [];
			for ( let j = 0; j <= n; j ++ ) {

				const u = j / n, y = plant.height - fall * u, loose = Math.sin( Math.PI * Math.min( 1, u * 1.15 ) ) ** 0.7;
				points.push( [ x + lean * Math.cos( toward ) * u + kind.swing * loose * 1.7 * fbm2( y * 0.35 + o, 1, 3 ), y, z + lean * Math.sin( toward ) * u + kind.swing * loose * 1.7 * fbm2( y * 0.35 + o, 77, 3 ) ] );

			}
			addRope( mesh, kind.rope, axisThrough( points, [ 0, 0, 1 ] ), 0, Math.floor( rng() * 4294967296 ) );

		}

	} );

}
