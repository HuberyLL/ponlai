// A coral that spreads in sheets: a table on its stalk, an elkhorn's broad palms.
//
// A sheet is made of rays that part and flow together (Rays.ts), so its rim ends in blunt fingers and
// its under side shows the way it grew. It may carry a lawn of branchlets on its upper side.
import { type Rng, mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony, addPart } from './Colony.ts';
import { type Cup, addCup } from './Cups.ts';
import { type Dress, dress, fallOf, putOn } from './Dress.ts';
import { Field } from './Field.ts';
import { type Spread, linesOf, spreadRays } from './Rays.ts';
import { ageAt } from './Thicket.ts';

/** The short branches that stand on a sheet. */
export interface Lawn {
	/** how many different ones, how close, and their size */
	kinds: number;
	room: number;
	/** metres: how long, and how thick at the foot and at the tip */
	length: number;
	radius: readonly [ number, number ];
	/** how far those at the rim lean out over it, radians */
	lean: number;
	/** the share that forks */
	forked: number;
	cup: Cup;
	/** cups on one, round it and along it */
	cups: readonly [ number, number ];
}

export interface Plate {
	form: 'plate';
	surface: string;
	cell: number;
	blend: number;
	/** how many sheets, each how wide ( its middle to its rim, metres ) */
	sheets: Span;
	reach: Span;
	spread: Spread;
	/** a ray's radius at the rim and full grown, and over what length it gets there, metres */
	radius: { rim: number; grown: number; over: number };
	/** its outline: how many lobes round a full circle, and how deep the bays between them, 0 to 1 */
	lobes: readonly { count: number; depth: number }[];
	/** how high the rim stands over the middle, as a share of its reach, and how that rise gathers toward the rim ( 1 a cone, 2 a dish ) */
	rise: Span;
	curl: number;
	/** its waves: how many round it, and how high, as a share of its reach */
	wave: { count: number; height: number };
	/** where a sheet starts: metres over the ground, how far out from the middle, and how far each next one stands over the last */
	stand: { up: Span; out: number; apart: number };
	/** it grows out from a wall behind it: every sheet looks along x, within so many radians */
	wall?: number;
	/** sheets stand round the middle, each facing out: an elkhorn's palms; how steeply they rise, radians */
	palms?: { tilt: Span; cup: number };
	/** a stalk under each: its radius at the foot and under the sheet */
	stalk: readonly [ number, number ];
	pale: number;
	alive: number;
	/** the share of its upper side that has died and grown over, and how far across such a place is, metres */
	dead: { share: number; over: number };
	lumps?: readonly { over: number; high: number }[];
	dress?: Dress[];
	lawn?: Lawn;
}

/** A branchlet with its cups, along x. */
function addBranchlet( mesh: GrownMesh, lawn: Lawn, surface: string, rng: Rng ): void {

	const field = new Field( lawn.radius[ 1 ] / 3.2, lawn.radius[ 1 ] * 0.35 ), long = lawn.length * vary( rng, 0.25 ), [ thick, thin ] = lawn.radius, lines: { points: Vec[]; radii: number[] }[] = [], ends: { p: Vec; d: Vec }[] = [];
	const limb = ( from: Vec, d: Vec, length: number, r0: number, r1: number ) => {

		const points = [ from ], radii = [ r0 ], steps = 5;
		let way = d;
		for ( let i = 1; i <= steps; i ++ ) {

			way = unit( [ way[ 0 ] + 0.18, way[ 1 ] + 0.12 * gauss( rng ), way[ 2 ] + 0.12 * gauss( rng ) ] );
			points.push( along( points[ i - 1 ], way, length / steps ) );
			radii.push( mix( r0, r1, i / steps ) );

		}
		lines.push( { points, radii } );
		ends.push( { p: points[ steps ], d: way } );

	};
	limb( [ - 0.25 * long, 0, 0 ], [ 1, 0.1 * gauss( rng ), 0.1 * gauss( rng ) ], 1.25 * long, thick, thin );
	if ( rng() < lawn.forked ) {

		const q = lines[ 0 ].points[ 2 ], a = rng() * 6.283;
		limb( q, unit( [ 1, 0.9 * Math.cos( a ), 0.9 * Math.sin( a ) ] ), 0.62 * long, thick * 0.8, thin );

	}
	for ( const l of lines ) field.limb( { ...l, ages: l.points.map( ( _, i ) => 0.5 - 0.42 * ( i / 5 ) ** 1.5 ) } );
	const hull = field.hull();
	hull.write( mesh.surface( surface ), { own: 0 } );
	const cup = lawn.cup, [ round, rows ] = lawn.cups;
	for ( const { points, radii } of lines ) for ( let i = 0; i < rows; i ++ ) for ( let j = 0; j < round; j ++ ) {

		const u = 0.24 + 0.74 * ( i + 0.5 * ( j % 2 ) + 0.2 * rng() ) / rows, at = Math.min( 4.999, u * 5 ), k = Math.floor( at ), f = at - k, a = ( j + 0.5 * ( i % 2 ) + 0.3 * rng() ) / round * 6.283;
		const t = unit( along( points[ k + 1 ], points[ k ], - 1 ) ), n = squareTo( [ 0, 1, 0 ], t ), b = cross( t, n ), away = unit( along( [ n[ 0 ] * Math.cos( a ), n[ 1 ] * Math.cos( a ), n[ 2 ] * Math.cos( a ) ], b, Math.sin( a ) ) );
		const p = along( along( points[ k ], along( points[ k + 1 ], points[ k ], - 1 ), f ), away, mix( radii[ k ], radii[ k + 1 ], f ) * 0.9 ), x = unit( along( away, t, 0.9 ) ), y = squareTo( along( t, away, - 0.4 ), x );
		const one = new GrownMesh();
		addCup( one, cup, rng );
		addPart( mesh, one, p, x, y, vary( rng, 0.15 ), - 0.42 * u ** 1.5 );

	}

}

export function growPlate( t: Plate, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), field = new Field( t.cell, t.blend ), count = Math.round( mix( t.sheets[ 0 ], t.sheets[ 1 ], rng() ) ), spin = rng() * 6.283, n = own * 80;
	let up = mix( t.stand.up[ 0 ], t.stand.up[ 1 ], rng() );
	for ( let s = 0; s < count; s ++ ) {

		const reach = mix( t.reach[ 0 ], t.reach[ 1 ], rng() ) * ( t.palms ? 1 : 1 - 0.18 * s ), phase = t.lobes.map( () => rng() * 6.283 ), jag = rng() * 50, a = t.wall === undefined ? spin + s * 2.39996 + 0.4 * gauss( rng ) : t.wall * gauss( rng ), light = vary( rng, 0.07 );
		const rim = ( q: number ) => reach * ( 1 - t.lobes.reduce( ( sum, l, k ) => sum + l.depth * ( 0.5 - 0.5 * Math.cos( l.count * q + phase[ k ] + 0.8 * Math.sin( q * 1.7 + phase[ k ] ) ) ), 0 ) ) * ( 1 + 0.07 * noise3( q * 7 + jag, jag, 0 ) );
		const tilt = t.palms ? mix( t.palms.tilt[ 0 ], t.palms.tilt[ 1 ], rng() ) : 0, out: Vec = [ Math.cos( a ), 0, Math.sin( a ) ];
		// (the sheet's own frame: out along it, across it, and off its face)
		const u: Vec = t.palms ? unit( [ out[ 0 ] * Math.cos( tilt ), Math.sin( tilt ), out[ 2 ] * Math.cos( tilt ) ] ) : out, v = unit( [ - out[ 2 ], 0.12 * gauss( rng ), out[ 0 ] ] ), w = unit( cross( v, u ) );
		const lean: Vec = t.palms ? [ 0, 0, 0 ] : [ 0.09 * gauss( rng ), 0, 0.09 * gauss( rng ) ], foot: Vec = along( [ 0, up, 0 ], out, t.stand.out * ( 0.4 + 0.6 * rng() ) * ( s > 0 || t.palms ? 1 : 0.2 ) ), rise = mix( t.rise[ 0 ], t.rise[ 1 ], rng() ), waves = [ rng() * 6.283, rng() * 6.283 ];
		const bent = ( r: number, q: number ): Vec => {

			const k = r / reach, x = r * Math.cos( q ), y = r * Math.sin( q );
			const h = reach * ( rise * k ** t.curl + t.wave.height * k * k * ( Math.sin( t.wave.count * q + waves[ 0 ] ) + 0.5 * Math.sin( 2.3 * t.wave.count * q + waves[ 1 ] ) ) ) + ( t.palms ? t.palms.cup * y * y / reach : 0 ) + x * lean[ 0 ] + y * lean[ 2 ];
			return along( along( along( foot, u, x ), v, y ), w, w[ 1 ] < 0 ? - h : h );

		};
		const knots = spreadRays( t.spread, rim, rng );
		for ( const line of linesOf( knots ) ) {

			const points = line.map( ( k ) => bent( knots[ k ].r, knots[ k ].a ) ), left = line.map( ( k ) => knots[ k ].left );
			field.limb( { points, radii: left.map( ( q ) => mix( t.radius.rim, t.radius.grown, 1 - Math.exp( - q / t.radius.over ) ) * vary( rng, 0.04 ) ), ages: left, lightness: light } );

		}
		// its stalk, from the ground or from the stalk before
		const root: Vec = t.wall !== undefined ? [ - 0.22 * reach, up - 0.12 * reach, foot[ 2 ] ] : t.palms ? [ foot[ 0 ] * 0.35, - 0.05, foot[ 2 ] * 0.35 ] : [ foot[ 0 ] * 0.5, - 0.08, foot[ 2 ] * 0.5 ], top = bent( t.spread.start * ( t.palms ? 1.2 : 0 ), 0 ), bend = along( [ mix( root[ 0 ], top[ 0 ], 0.4 ), mix( root[ 1 ], top[ 1 ], 0.55 ), mix( root[ 2 ], top[ 2 ], 0.4 ) ], out, - 0.02 );
		field.limb( { points: [ root, bend, top ], radii: [ t.stalk[ 0 ], ( t.stalk[ 0 ] + t.stalk[ 1 ] ) / 2, t.stalk[ 1 ] ], ages: t.wall !== undefined ? [ t.alive * 0.4, t.alive * 0.4, t.alive * 0.3 ] : [ t.alive * 1.4, t.alive * 1.2, t.palms ? t.alive * 0.8 : t.alive * 1.1 ], lightness: 0.9 } );
		up += t.palms ? 0.05 * rng() : t.stand.apart * vary( rng, 0.25 );

	}
	const hull = field.hull().smooth( 1 ), left = Float32Array.from( hull.age ), way = fallOf( hull, left ), { position: p, age, light, normals } = hull;
	for ( let i = 0; i < age.length; i ++ ) {

		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], o = t.dead.over;
		// (old places in the middle of the upper side die first; the under side is shaded, dull and older)
		const patch = noise3( x / o + n, y / o, z / o ) + 0.5 * noise3( x / o * 2.7, y / o * 2.7 + n, z / o * 2.7 ) + 0.25 * noise3( x / o * 8, y / o * 8, z / o * 8 + n ), gone = t.dead.share > 0 && patch > 0.75 - 1.3 * t.dead.share && left[ i ] > 2.2 * t.pale;
		age[ i ] = gone ? 0.93 : ageAt( left[ i ], t.pale, t.alive, t.alive * 0.3 * noise3( x * 12, y * 12 + n, z * 12 ) );
		light[ i ] *= ( 1 + 0.1 * noise3( x * 30, y * 30 + n, z * 30 ) ) * ( normals[ i * 3 + 1 ] < - 0.2 ? 0.8 : 1 );

	}
	for ( const { over: o, high } of t.lumps ?? [] ) hull.lift( ( _, x, y, z ) => high * noise3( x / o + n, y / o, z / o ) );
	hull.write( colony.mesh.surface( t.surface ), { own } );
	for ( const d of t.dress ?? [] ) dress( colony, hull, way, d, own, rng );
	if ( t.lawn ) {

		const lawn = t.lawn, kinds = colony.kindsOf( lawn, lawn.kinds, ( mesh ) => addBranchlet( mesh, lawn, t.surface, rng ) ), facing = hull.normals;
		const spots = hull.strew( rng, lawn.room, ( i ) => age[ i ] < 0.8 && ( facing[ i * 3 + 1 ] > 0.35 || ( left[ i ] < 2.5 * lawn.room && facing[ i * 3 + 1 ] > - 0.35 ) ) ? lawn.room : 0 );
		// (short in the middle's shade of its neighbours, low at the very rim, which has only begun)
		putOn( colony, kinds, spots, way, ( s ) => lawn.lean * Math.exp( - left[ s.at ] / ( 2.5 * lawn.room ) ), ( s ) => Math.min( 1, 0.72 + left[ s.at ] / ( 9 * lawn.room ) ) * vary( rng, 0.16 ) * ( 0.82 + 0.3 * noise3( s.p[ 0 ] * 9 + n, s.p[ 2 ] * 9, 0 ) ), own, rng, false );

	}
	return colony;

}
