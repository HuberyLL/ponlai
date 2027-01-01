// A branched tree from causes, not from its looks.
//
// Its limbs grow to where there is light left (space colonisation, Runions et al. 2007: the free
// light is points strewn in the crown, each pulls the nearest bud and is used up when a twig comes
// near); a limb is as thick as all it bears (the pipe rule, Shinozaki et al. 1964); leaves stand on
// the outer twigs only, and those that others shade are dropped. The crown is many unequal domes, as
// every limb makes its own: where the main limbs are given (`limbs`), they are drawn first, out from
// the stem's head, turning where they fork, and a dome stands on the end of each.
import { fbm2, mulberry32, seedOf, type Rng } from '../../util/noise.ts';
import { type Vec, GOLDEN, along, axisThrough, gauss, mix, squareTo, turn, unit, vary } from './Axis.ts';
import { GrownMesh } from './GrownMesh.ts';
import { placeOneOf } from './Repeat.ts';
import type { Span } from './Ring.ts';
import { type Roots, growRoots } from './Roots.ts';
import { type Shoot, addShoot } from './Shoot.ts';
import { type Cords, addStem, corded } from './Stem.ts';
import { type Dress, dressStem } from './Vine.ts';

export interface Branched {
	habit: 'branched';
	/** metres: the crown's top, and the first fork */
	height: number;
	fork: number;
	/** the stems from one foot, and how far they lean apart, radians */
	stems?: number;
	apart?: number;
	/** one that wind, snow or a cliff has bent: how far its stem leans, how far it swings from one side to the other on its way up (radians), and how often; its crown stands over its head, not over its foot */
	crook?: { lean: number; swing: number; turns: number };
	crown: {
		radius: number;
		/** from its top to its lowest leaves, metres */
		depth: number;
		/** its domes, and each one's radius as a share of the crown's */
		lobes: number;
		lobe: Span;
		/** a dome's height against its radius */
		flat: number;
		/** how unevenly high the domes stand, metres */
		uneven: number;
	};
	/** the main limbs, drawn before the light takes over (without: the domes are strewn, and the light draws them all) */
	limbs?: {
		/** off each stem's head */
		count: number;
		/** they stand at the same angle from one to the next, as roads do at a crossing, not at a leaf's golden one, and are about as long as each other */
		even?: boolean;
		/** from the upright, radians: the steepest's and the flattest's */
		angle: Span;
		/** metres of a main limb before it forks */
		bare: number;
		/** metres between two forks, on a main limb and on the finest */
		every: Span;
		/** the longest a side limb grows, as a share of the crown's radius (its own side limbs: half of that) */
		side: number;
		/** at a fork: how far the side limb turns away, and how far the limb itself turns to the other side, radians */
		fork: number;
		turn: number;
		/** how many times a side limb's side limbs may fork again */
		orders: number;
		/** how strongly it turns up, as a share of its direction in a metre: under the crown more, where there is no light */
		rise: number;
	};
	/** points of light in a dome */
	light: number;
	/** metres a bud grows at a time */
	step: number;
	/** how strongly a limb keeps its direction, wavers, and turns up */
	keep: number;
	waver: number;
	rise: number;
	/** the finest twig's radius, metres, and the pipe rule's power */
	twig: number;
	pipe: number;
	/** where it forks, over how many metres its thickness passes from the one to the other (0: at once) */
	ease?: number;
	surface: string;
	/** the side of the bark's tile, metres (0.35), and how long the swellings along the wood are (0.6): both for a common tree's thickness, and as much more on a stem of metres, or it is woven all over and stands in rings */
	tile?: number;
	swells?: number;
	/** the age of old and of young wood (Surface.ts) */
	age: Span;
	flare: { by: number; over: number; roots: number };
	/** the bark's own shape on the stems and the great limbs: its ridges, how many on a metre of the girth, and the metres from one vertex to the next */
	relief?: Omit<Cords, 'count'> & { across: number; fine: number };
	/** the leafy twigs: how many different ones, and where a limb is thin enough to bear them, metres */
	spray: { shoot: Shoot; variants: number; /** what hangs from them hangs straight down, whichever way they point: each of the variants is grown at every slope */ plumb?: boolean; size: Span; below: number; /** share of the places used, and how many stand on each (1) */ share: number; per?: number; /** how far they turn to the outside and to the sky */ out: number; sky: number; age: Span; /** how much one tree and one twig differ in warmth, against what leaves do (1): a pale flower turned as far would be of another colour */ hue?: number };
	/** how many sprays over one it takes to shade it off */
	shade: number;
	/** the height under which none stands, metres: 0.8 of the fork by itself; a spruce, whose stem goes to its very top, has its lowest far below that */
	clear?: number;
	dress?: Dress[];
	/** what its foot stands on, over the ground */
	roots?: Roots[];
}

/** steps of wood that one leafy twig feeds */
const FEEDS = 8;

interface Dome { c: Vec; r: number }
/** `over`: where the crown's middle stands, off the foot */
interface Skeleton { p: Vec[]; parent: number[]; domes: Dome[]; over: readonly [ number, number ] }

/** `bends`: what its stem's bends are drawn from, another for every kind: trees of one seed do not all lean alike. */
function colonise( plant: Branched, rng: Rng, bends: Rng ): Skeleton {

	const { crown, step, limbs, crook } = plant, light: Vec[] = [], domes: Dome[] = [], size = () => crown.radius * mix( crown.lobe[ 0 ], crown.lobe[ 1 ], rng() );
	const lit = ( { c, r }: Dome ) => {

		for ( let i = 0; i < plant.light; i ++ ) {

			const q = unit( [ gauss( rng ), gauss( rng ), gauss( rng ) ] ), s = r * mix( 0.55, 1, rng() ) ** 0.6;
			if ( q[ 1 ] < - 0.1 ) continue;
			light.push( [ c[ 0 ] + q[ 0 ] * s, c[ 1 ] + q[ 1 ] * s * crown.flat, c[ 2 ] + q[ 2 ] * s ] );

		}

	};
	const p: Vec[] = [ [ 0, 0, 0 ] ], parent = [ - 1 ];
	const grow = ( from: number, d: Vec ) => {

		p.push( along( p[ from ], d, step ) );
		parent.push( from );
		return p.length - 1;

	};
	let head = 0, cx = 0, cz = 0;
	if ( crook ) {

		// (it leans most at its foot and rights itself, as wood grows to the sky; the swings go across the lean and along it, out of step)
		const way = bends() * 6.283, first = bends() * 6.283, second = bends() * 6.283, c = Math.cos( way ), s = Math.sin( way );
		while ( p[ head ][ 1 ] < plant.fork ) {

			const t = p.length * step / plant.fork, turn = t * crook.turns * 6.283, a = crook.lean * ( 1.25 - 0.5 * t ) + crook.swing * 0.6 * Math.sin( turn + first ), b = crook.swing * Math.sin( turn * 0.8 + second );
			head = grow( head, unit( [ Math.sin( a ) * c - Math.sin( b ) * s, Math.max( 0.25, Math.cos( a ) * Math.cos( b ) ), Math.sin( a ) * s + Math.sin( b ) * c ] ) );

		}
		cx = p[ head ][ 0 ];
		cz = p[ head ][ 2 ];

	}
	if ( ! limbs ) for ( let k = 0; k < crown.lobes; k ++ ) {

		const a = k * GOLDEN + gauss( rng ) * 0.3, d = crown.radius * Math.sqrt( ( k + 0.3 ) / crown.lobes ) * 0.8, r = size();
		domes.push( { c: [ cx + d * Math.cos( a ), plant.height - r * crown.flat - ( crown.depth - r * crown.flat * 1.5 ) * ( d / crown.radius ) ** 1.8 + gauss( rng ) * crown.uneven, cz + d * Math.sin( a ) ], r } );
		lit( domes[ k ] );

	}
	/** a limb out to the crown's edge, with its side limbs; `room` is how much of the crown it may fill */
	const limb = ( from: number, toward: Vec, order: number, room: number ) => {

		const { bare, every, side: reach, fork, turn: bend, orders, rise } = limbs!, gap = mix( every[ 0 ], every[ 1 ], order / Math.max( 1, orders ) ), base = plant.height - crown.depth;
		let d = toward, at = from, run = order === 0 ? - bare * vary( rng, 0.25 ) : 0, next = gap * vary( rng, 0.3 ), side = rng() < 0.5 ? 1 : - 1, long = 0;
		for ( ;; ) {

			const [ x, y, z ] = p[ at ], out = Math.hypot( x - cx, z - cz ) / crown.radius, up = Math.max( 0, y - base ) / crown.depth;
			if ( out * out + up * up > room || long > crown.radius * ( order === 0 ? 1.6 : reach / order ) ) break;
			d = unit( [ d[ 0 ] + gauss( rng ) * plant.waver * 0.3, d[ 1 ] + gauss( rng ) * plant.waver * 0.3 + rise * step * ( 1 + 6 * Math.max( 0, 1 - y / base ) ), d[ 2 ] + gauss( rng ) * plant.waver * 0.3 ] );
			// (one that comes down to the ground, in the shade of all the others, grows no further and makes no dome: it bears no leaf, and dies)
			if ( y < 0.04 * plant.height && d[ 1 ] < 0.1 ) return;
			at = grow( at, d );
			run += step;
			long += step;
			if ( run < next || order >= orders ) continue;
			// (most forks lie flat, as a tree fills the light over it)
			const about = squareTo( [ gauss( rng ) * 0.45, 1, gauss( rng ) * 0.45 ], d );
			limb( at, turn( d, about, - side * fork * vary( rng, 0.25 ) ), order + 1, room * vary( rng, 0.12 ) );
			d = turn( d, about, side * bend * vary( rng, 0.4 ) );
			side = - side;
			run = 0;
			next = gap * vary( rng, 0.3 );

		}
		const r = size();
		domes.push( { c: along( along( p[ at ], d, r * 0.3 ), [ 0, 1, 0 ], r * crown.flat * 0.2 + gauss( rng ) * crown.uneven * 0.3 ), r } );
		lit( domes[ domes.length - 1 ] );

	};
	const stems = plant.stems ?? 1, spin = rng() * 6.283;
	for ( let k = 0; k < stems; k ++ ) {

		const a = spin + k / stems * 6.283 + gauss( rng ) * 0.25, lean = stems > 1 ? ( plant.apart ?? 0.4 ) * vary( rng, 0.2 ) : 0;
		let from = head, d = unit( [ Math.sin( lean ) * Math.cos( a ) + gauss( rng ) * 0.05, Math.cos( lean ), Math.sin( lean ) * Math.sin( a ) + gauss( rng ) * 0.05 ] );
		while ( p[ from ][ 1 ] < plant.fork * ( stems > 1 ? 0.75 + 0.2 * k : 1 ) ) {

			d = unit( [ d[ 0 ] + gauss( rng ) * 0.06, d[ 1 ] + 0.04, d[ 2 ] + gauss( rng ) * 0.06 ] );
			from = grow( from, d );

		}
		if ( limbs ) for ( let j = 0; j < limbs.count; j ++ ) {

			// (a stem that leans has its limbs on the side it leans to)
			const share = ( j + 0.5 ) / limbs.count, tilt = mix( limbs.angle[ 0 ], limbs.angle[ 1 ], share ) * vary( rng, 0.12 ), round = stems > 1 ? a + ( ( j * 0.618 % 1 ) - 0.5 ) * ( 9.4 / stems + 1.2 ) : a + j * ( limbs.even ? 6.283 / limbs.count : GOLDEN );
			limb( from, [ Math.sin( tilt ) * Math.cos( round ), Math.cos( tilt ), Math.sin( tilt ) * Math.sin( round ) ], 0, mix( limbs.even ? 0.85 : 0.4, 1.1, rng() ) );

		}

	}
	const near = new Float64Array( light.length ).fill( 1e9 ), who = new Int32Array( light.length ), used = new Uint8Array( light.length );
	const lx = Float64Array.from( light, ( l ) => l[ 0 ] ), ly = Float64Array.from( light, ( l ) => l[ 1 ] ), lz = Float64Array.from( light, ( l ) => l[ 2 ] );
	let fresh = p.map( ( _, i ) => i );
	const kill = step * 1.9;
	for ( let round = 0; round < 400 && fresh.length > 0; round ++ ) {

		for ( const k of fresh ) {

			const [ x, y, z ] = p[ k ];
			for ( let i = 0; i < light.length; i ++ ) {

				const dx = lx[ i ] - x, dy = ly[ i ] - y, dz = lz[ i ] - z, d = dx * dx + dy * dy + dz * dz;
				if ( d < near[ i ] ) {

					near[ i ] = d;
					who[ i ] = k;

				}

			}

		}
		for ( let i = 0; i < light.length; i ++ ) if ( near[ i ] < kill * kill ) used[ i ] = 1;
		const pull = new Map<number, Vec>();
		for ( let i = 0; i < light.length; i ++ ) {

			if ( used[ i ] ) continue;
			const l = light[ i ], k = who[ i ], q = p[ k ], d = Math.sqrt( near[ i ] ), v = pull.get( k ) ?? [ 0, 0, 0 ];
			pull.set( k, [ v[ 0 ] + ( l[ 0 ] - q[ 0 ] ) / d, v[ 1 ] + ( l[ 1 ] - q[ 1 ] ) / d, v[ 2 ] + ( l[ 2 ] - q[ 2 ] ) / d ] );

		}
		fresh = [];
		for ( const [ k, v ] of pull ) {

			const back = parent[ k ] >= 0 ? unit( along( p[ k ], p[ parent[ k ] ], - 1 ) ) : [ 0, 1, 0 ] as Vec, w = unit( v );
			const d = unit( [ w[ 0 ] + back[ 0 ] * plant.keep + gauss( rng ) * plant.waver, w[ 1 ] + back[ 1 ] * plant.keep + gauss( rng ) * plant.waver + plant.rise, w[ 2 ] + back[ 2 ] * plant.keep + gauss( rng ) * plant.waver ] );
			const q = along( p[ k ], d, step );
			let clear = true;
			for ( let i = 0; i < p.length && clear; i ++ ) if ( ( p[ i ][ 0 ] - q[ 0 ] ) ** 2 + ( p[ i ][ 1 ] - q[ 1 ] ) ** 2 + ( p[ i ][ 2 ] - q[ 2 ] ) ** 2 < ( step * 0.45 ) ** 2 ) clear = false;
			if ( ! clear ) continue;
			p.push( q );
			parent.push( k );
			fresh.push( p.length - 1 );

		}

	}
	return { p, parent, domes, over: [ cx, cz ] };

}

export function growTree( mesh: GrownMesh, plant: Branched & { name: string }, seed: number ): void {

	const rng = mulberry32( seed ), { p, parent, domes, over } = colonise( plant, rng, mulberry32( ( Math.imul( seed, 0x9E3779B1 ) ^ seedOf( plant.name ) ) >>> 0 ) ), n = p.length, kids: number[][] = p.map( () => [] );
	for ( let i = 1; i < n; i ++ ) kids[ parent[ i ] ].push( i );
	// the pipe rule: a limb's cross-section carries all its living twigs'
	const area = new Float64Array( n ), radius = new Float64Array( n ), alive = new Uint8Array( n ).fill( 1 );
	const thicken = () => {

		area.fill( 0 );
		for ( let i = n - 1; i >= 0; i -- ) {

			if ( ! alive[ i ] ) continue;
			if ( area[ i ] === 0 ) area[ i ] = plant.twig ** plant.pipe;
			if ( i > 0 ) area[ parent[ i ] ] += area[ i ];
			radius[ i ] = area[ i ] ** ( 1 / plant.pipe );

		}

	};
	thicken();
	// wood has no corners: each node moves toward the middle of its bearer and its thickest limb
	for ( let round = 0; round < ( plant.limbs ? 2 : 5 ); round ++ ) {

		const q = p.map( ( v ) => [ ...v ] as Vec );
		for ( let i = 1; i < n; i ++ ) if ( kids[ i ].length > 0 ) {

			const next = kids[ i ].reduce( ( a, b ) => radius[ b ] > radius[ a ] ? b : a ), a = p[ parent[ i ] ], b = p[ next ];
			for ( let k = 0; k < 3; k ++ ) q[ i ][ k ] = ( a[ k ] + 2 * p[ i ][ k ] + b[ k ] ) / 4;

		}
		for ( let i = 0; i < n; i ++ ) p[ i ] = q[ i ];

	}
	// the leafy twigs: on every tip and along the thin wood, out and to the sky
	// (one tree is greener, browner or paler than the next)
	const { spray } = plant, kinds: number[] = [], lightness = vary( rng, 0.16 ), hue = spray.hue ?? 1, warmth = gauss( rng ) * 0.55 * hue, older = gauss( rng ) * 0.05;
	if ( ! spray.plumb ) for ( let k = 0; k < spray.variants; k ++ ) {

		const kind = new GrownMesh(), own = mulberry32( ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 11, 0x27D4EB2F ) ) >>> 0 );
		addShoot( kind, spray.shoot, [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], { age: mix( spray.age[ 0 ], spray.age[ 1 ], own() ) + older, lightness: lightness * vary( own, 0.12 ), warmth: warmth + gauss( own ) * 0.3 * hue, reach: 0, phase: own(), size: 1, broad: 1 }, own );
		kinds.push( mesh.repeats.add( kind ) );

	}
	const places: Array<{ on: number; at: Vec; dir: Vec; face: Vec; size: number; reach: number }> = [], middle: Vec = [ over[ 0 ], plant.height - plant.crown.depth * 1.05, over[ 1 ] ], far = new Float64Array( n );
	for ( let i = 1; i < n; i ++ ) {

		const q = p[ parent[ i ] ];
		far[ i ] = far[ parent[ i ] ] + Math.hypot( p[ i ][ 0 ] - q[ 0 ], p[ i ][ 1 ] - q[ 1 ], p[ i ][ 2 ] - q[ 2 ] );
		if ( radius[ i ] > spray.below || p[ i ][ 1 ] < ( plant.clear ?? plant.fork * 0.8 ) ) continue;
		if ( kids[ i ].length > 0 && rng() > spray.share ) continue;
		// (away from the middle of its own dome, or of the crown)
		let own = middle;
		if ( plant.limbs ) {

			let near = 1e9;
			for ( const { c, r } of domes ) {

				const far = Math.hypot( p[ i ][ 0 ] - c[ 0 ], ( p[ i ][ 1 ] - c[ 1 ] ) / plant.crown.flat, p[ i ][ 2 ] - c[ 2 ] ) / r;
				if ( far >= near ) continue;
				near = far;
				own = [ c[ 0 ], c[ 1 ] - r * plant.crown.flat * 0.6, c[ 2 ] ];

			}

		}
		const d = unit( along( p[ i ], p[ parent[ i ] ], - 1 ) ), out = unit( along( p[ i ], own, - 1 ) );
		for ( let k = 0; k < ( spray.per ?? 1 ); k ++ ) {

			const dir = unit( [ d[ 0 ] + out[ 0 ] * spray.out + gauss( rng ) * 0.55, d[ 1 ] + out[ 1 ] * spray.out + gauss( rng ) * 0.4, d[ 2 ] + out[ 2 ] * spray.out + gauss( rng ) * 0.55 ] );
			const face = squareTo( [ out[ 0 ] * 0.55 + gauss( rng ) * 0.22, spray.sky, out[ 2 ] * 0.55 + gauss( rng ) * 0.22 ], dir );
			places.push( { on: i, at: p[ i ], dir, face, size: mix( spray.size[ 0 ], spray.size[ 1 ], rng() ), reach: far[ i ] } );

		}

	}
	// how many stand over each: counted by the columns of a grid, the widening cone of those above it
	const cell = 0.4, columns = new Map<number, number[]>(), column = ( x: number, z: number ) => ( Math.floor( x / cell ) + 512 ) * 1024 + Math.floor( z / cell ) + 512;
	for ( const b of places ) {

		const k = column( b.at[ 0 ], b.at[ 2 ] ), list = columns.get( k );
		if ( list ) list.push( b.at[ 1 ] );
		else columns.set( k, [ b.at[ 1 ] ] );

	}
	const living: Array<{ a: typeof places[ number ]; kind: number; tone: number }> = [], leaves = new Float64Array( n ), fed = new Float64Array( n );
	for ( const a of places ) {

		let over = 0;
		for ( let i = - 2; i <= 2; i ++ ) for ( let j = - 2; j <= 2; j ++ ) for ( const y of columns.get( column( a.at[ 0 ] + i * cell, a.at[ 2 ] + j * cell ) ) ?? [] ) if ( y - a.at[ 1 ] > 0.25 + 0.5 * cell * Math.hypot( i, j ) ) over ++;
		if ( rng() > Math.exp( - Math.max( 0, over - plant.shade ) / plant.shade ) ) continue;
		living.push( spray.plumb ? { a, kind: 0, tone: vary( rng, 0.1 ) } : { a, kind: kinds[ Math.floor( rng() * spray.variants ) ], tone: vary( rng, 0.1 ) } );
		leaves[ a.on ] ++;

	}
	// each limb lives by its own leaves: one with too few for the wood it has to feed dies back to its fork, with what is on it
	for ( let i = n - 1; i > 0; i -- ) {

		fed[ i ] ++;
		if ( leaves[ i ] > 0 && kids[ parent[ i ] ].length > 1 && fed[ i ] > FEEDS * leaves[ i ] ) leaves[ i ] = 0;
		if ( leaves[ i ] === 0 ) {

			alive[ i ] = 0;
			continue;

		}
		leaves[ parent[ i ] ] += leaves[ i ];
		fed[ parent[ i ] ] += fed[ i ];

	}
	for ( let i = 1; i < n; i ++ ) alive[ i ] &= alive[ parent[ i ] ];
	for ( const { a, kind, tone } of living ) {

		if ( ! alive[ a.on ] ) continue;
		if ( spray.plumb ) placeOneOf( mesh, spray.shoot, { count: spray.variants, age: spray.age }, a.at, a.dir, { size: a.size, broad: 1, reach: a.reach, phase: 0, age: 0, warmth: 0, lightness: lightness * tone }, rng );
		else mesh.repeats.place( a.at, a.dir, a.face, a.size, kind, a.reach, tone );

	}
	// of a few of the dead a stub still stands
	const stubs: number[] = [];
	for ( let i = 1; i < n; i ++ ) if ( ! alive[ i ] && alive[ parent[ i ] ] && rng() < 0.12 ) stubs.push( i );
	for ( const foot of stubs ) for ( let i: number | undefined = foot, k = Math.ceil( 0.3 / plant.step ); i !== undefined && k > 0; i = kids[ i ][ 0 ], k -- ) alive[ i ] = 1;
	for ( let i = 0; i < n; i ++ ) kids[ i ] = kids[ i ].filter( ( k ) => alive[ k ] );
	thicken();

	( plant.roots ?? [] ).forEach( ( q, k ) => growRoots( mesh, q, ( h ) => {

		// (its first stem, node by node up from the foot)
		let i = 0;
		while ( p[ i ][ 1 ] < h && kids[ i ].length > 0 ) i = kids[ i ].reduce( ( a, b ) => radius[ b ] > radius[ a ] ? b : a );
		return { p: p[ i ], r: radius[ i ] };

	}, ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 31, 0x27D4EB2F ) ) >>> 0 ) );
	const wood = mesh.surface( plant.surface ), stack: Array<[ number, number ]> = [ [ 0, - 1 ] ], o = rng() * 100, limbs = plant.dress ?? [];
	let limb = 0;
	while ( stack.length > 0 ) {

		const [ start, before ] = stack.pop()!, line = before >= 0 ? [ before, start ] : [ start ];
		let i = start;
		while ( kids[ i ].length > 0 ) {

			const by = [ ...kids[ i ] ].sort( ( a, b ) => radius[ b ] - radius[ a ] );
			for ( const k of by.slice( 1 ) ) stack.push( [ k, i ] );
			i = by[ 0 ];
			line.push( i );

		}
		if ( line.length < 2 ) continue;
		const points = line.map( ( k ) => p[ k ] ), r = line.map( ( k ) => radius[ k ] );
		// a side limb comes out of its bearer's middle with a collar
		if ( before >= 0 ) r[ 0 ] = Math.min( radius[ before ] * 0.9, r[ 1 ] * 1.7 );
		else points[ 0 ] = [ points[ 0 ][ 0 ], - 0.25, points[ 0 ][ 2 ] ];
		if ( plant.ease ) {

			const reach = Math.ceil( plant.ease / plant.step ), own = [ ...r ];
			for ( let k = 0; k < r.length; k ++ ) {

				let sum = 0, all = 0;
				for ( let j = Math.max( 0, k - reach ); j <= Math.min( r.length - 1, k + reach ); j ++ ) {

					const w = 1 + reach - Math.abs( j - k );
					sum += w * own[ j ];
					all += w;

				}
				r[ k ] = sum / all;

			}

		}
		const axis = axisThrough( points, [ 0.31, 0.2, 0.93 ] ), steps = axis.steps, foot = before < 0;
		const at = ( u: number ) => {

			const x = Math.min( u * steps, steps - 1e-6 ), k = Math.floor( x );
			return mix( r[ k ], r[ k + 1 ], x - k );

		};
		const great = r[ 1 ] > 0.09, { flare, relief } = plant, girth = 2 * Math.PI * r[ 1 ], ridges = great && relief ? corded( { ...relief, count: Math.max( 3, Math.round( girth * relief.across ) ), depth: relief.depth / r[ 1 ] }, seed + limb ) : null;
		const sides = ridges ? Math.round( girth / relief!.fine ) : great ? 30 : r[ 1 ] > 0.03 ? 14 : r[ 1 ] > 0.012 ? 8 : 5, spin = rng() * 6.283;
		const shape = ( a: number, u: number ) => {

			const big = at( u );
			let k = 1 + ( big > 0.02 ? 0.13 * fbm2( Math.cos( a ) * 1.1 + u * axis.length * ( plant.swells ? 1 / plant.swells : 1.6 ) + o + limb, Math.sin( a ) * 1.1 + limb * 3.7, 3 ) : 0 );
			if ( foot ) {

				const h = Math.max( 0, points[ 0 ][ 1 ] + u * axis.length ), lobe = Math.max( - 0.3, Math.cos( a * flare.roots + spin ) + 0.5 * Math.cos( a * ( flare.roots + 2 ) + 2 * spin ) );
				k *= 1 + Math.exp( - h / flare.over ) * ( flare.by * 0.35 + flare.by * 0.7 * Math.max( 0, lobe ) ) + 0.05 * lobe * Math.exp( - h / ( flare.over * 6 ) );

			}
			// (it smooths out where the limb grows thin)
			return ridges ? k * mix( 1, ridges( a, u * axis.length ), Math.min( 1, big / 0.06 ) ) : k;

		};
		const own = rng();
		addStem( wood, axis, at, sides, { tone: ( u ) => [ mix( plant.age[ 1 ], plant.age[ 0 ], Math.min( 1, at( u ) / 0.05 ) ), 1, 0, own ], shape, tile: plant.tile ?? 0.35, rows: ridges ? Math.round( axis.length / relief!.fine ) : steps * ( r[ 1 ] > 0.03 ? 3 : 1 ), reach: points[ 0 ][ 1 ], phase: own } );
		if ( r[ 1 ] > 0.02 ) limbs.forEach( ( d, k ) => dressStem( mesh, axis, ( u, a ) => at( u ) * shape( a, u ), d, 0, ( Math.imul( seed + limb * 131, 0x9E3779B1 ) ^ Math.imul( k + 5, 0x85EBCA6B ) ) >>> 0 ) );
		limb ++;

	}

}
