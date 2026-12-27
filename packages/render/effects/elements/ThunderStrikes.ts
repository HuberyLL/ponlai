// When what discharges, and how brightly: plain numbers for each second, without a GPU (Thunder.ts draws them).
//
// One discharge is an event of a fifth of a second. It feels its way out from its root; where it has arrived, all it
// carries runs through its trunk at once, which goes white; then the same way is taken again two to four times, weaker each
// time, for the air there is still hot. That air drifts, so each of these lies a little beside the one before. What is
// left glows on for a moment, and the next one goes another way.
//
// There are four kinds: one that runs over the shape, one that leaps off it, through the air to another part of it or to
// the ground, webs that creep on its skin, and brushes at its tips. Each has a few slots; a slot is one event after another,
// told by its number alone. The slots of a kind take turns, so that at any moment something of each kind is there.
import type { Vec } from '../../light/Directions.ts';
import { lots } from '../Shape.ts';
import { muchOf, standsAt, type Holding } from '../Held.ts';
import type { Discharged } from './Thunder.ts';
import { above, branched, over, type Cloud, type Growth, type Tree } from './ThunderTrees.ts';

/** Where a stroke goes: over the shape itself; to another knot of it; to a place in the world; or so far off it, along the way off it there, the way it runs and the way across. */
export const OVER = 0, TO_KNOT = 1, TO_PLACE = 2, AWAY = 3;
/** One stroke as it is just now: `front`: how far it has felt its way, over its own length; `trunk` and `limbs`: how hot they are; `glow`: what glows on after it; `apart`: how far it has broken up; `count`: how many of its tree's stretches are bright enough to be seen. */
export interface Stroke { of: number; count: number; form: number; copy: number; tree: Tree; air: boolean; second: number; seed: number; goes: number; knot: number; to: Vec; long: number; bow: number; lift: number; front: number; trunk: number; limbs: number; glow: number; apart: number; lies: Vec; age: number; wide: number; white: number }

/** Numbers to a stroke (thunder.wgsl `Stroke`), and stretches to a block of work. */
export const STROKE = 32, BLOCK = 16;

/** What a shape's discharges can take: the knots over it, all trees that have grown there, by kind, and the knots that others leap off, each far from those before it; and how much room there is on it, over that on a ball in a hand, no less than 1. */
export interface Ways { cloud: Cloud; strikes: Grown; ferns: Grown; tips: number[]; room: number }
/** And those of the open air. */
export interface Air { cloud: Cloud; leaps: Grown; brushes: Grown }
/** So many trees of a kind, of which each turn has the next. One grows when it is first asked for, always the same whenever that is: no picture has to wait for all of them. */
export type Grown = ( turn: number ) => Tree;
function grown( many: number, grow: ( n: number ) => Tree ): Grown {

	const all: Tree[] = [];
	return ( turn ) => all[ turn % many ] ??= grow( turn % many );

}
/** How many of each kind there are, and the most stretches of those of the open air and of those of one shape. */
const TREES = { leaps: 14, brushes: 14, strikes: 20, ferns: 40 };

/** How each kind grows. */
const STRIKES: Growth = { many: 330, keeps: 3, drawn: 1.2, straight: 4, crowded: 2 }, FERNS: Growth = { many: 260, keeps: 2, drawn: 0.5, straight: 2, crowded: 3 };
const LEAPS: Growth = { many: 420, keeps: 3, drawn: 0.7, straight: 4, crowded: 2, toward: [ 0, 1, 0 ], until: 1 }, BRUSHES: Growth = { many: 520, keeps: 1, drawn: 0.6, straight: 3, crowded: 3, toward: [ 0, 1, 0 ], until: 1 };
export const OF_AIR = TREES.leaps * LEAPS.many + TREES.brushes * BRUSHES.many, OF_A_SHAPE = TREES.strikes * STRIKES.many + TREES.ferns * FERNS.many;

/** The trees of the open air, the same for all. */
export function airs( list: number[] ): Air {

	const cloud = above( 0.6, 0.04, 9000, 3 );
	return { cloud, leaps: grown( TREES.leaps, ( n ) => branched( cloud, 0, LEAPS, lots( 100 + n ), list ) ), brushes: grown( TREES.brushes, ( n ) => branched( cloud, 0, BRUSHES, lots( 200 + n ), list ) ) };

}

/** Knots of a cloud, each as far as may be from those just before it, and rather where the shape is sharp: whichever few come one after another are spread over all of it. */
function spread( { count, at, sharp }: Cloud, many: number, keen: number, lot: () => number ): number[] {

	const out: number[] = [];
	for ( let i = 0; i < many; i ++ ) {

		let best = 0, well = - 1;
		for ( let k = 0; k < 40; k ++ ) {

			const n = Math.min( Math.floor( lot() * count ), count - 1 ), apart = out.slice( - 10 ).reduce( ( least, m ) => Math.min( least, Math.hypot( at[ n * 3 ] - at[ m * 3 ], at[ n * 3 + 1 ] - at[ m * 3 + 1 ], at[ n * 3 + 2 ] - at[ m * 3 + 2 ] ) ), 1e3 ), good = apart * ( 1 + keen * sharp[ n ] );
			if ( good > well ) { well = good; best = n; }

		}
		out.push( best );

	}
	return out;

}

/** Those of a shape: two of three are drawn along with its lines and one against them. */
export function waysOver( shape: Holding[ 'shape' ], knots: number, list: number[] ): Ways {

	// (what is small is seen from near by)
	const rough = over( shape, knots, 7000 ), gap = knots * Math.min( Math.max( Math.sqrt( rough.count / 1200 ), 0.5 ), 1 ), cloud = gap < knots ? over( shape, gap, 7000 ) : rough, lot = lots( 31 );
	const grow = ( how: Growth, many: number, own: number ) => {

		const roots = spread( cloud, many, 1, lot );
		return grown( many, ( n ) => branched( cloud, roots[ n ], n % 3 === 2 ? { ...how, drawn: - how.drawn } : how, lots( own + n ), list ) );

	};
	return { cloud, strikes: grow( STRIKES, TREES.strikes, 300 ), ferns: grow( FERNS, TREES.ferns, 400 ), tips: spread( cloud, 96, 3, lot ), room: Math.max( cloud.count * gap * gap / 0.2, 1 ) };

}

/** A number of its own for each event. */
const hashed = ( ...all: readonly number[] ): number => all.reduce( ( h, v ) => { h = Math.imul( h ^ ( v | 0 ), 0x5bd1e995 ); return h ^ ( h >>> 15 ); }, 0x2545f491 ) >>> 0;

/** Where a knot of a shape is at a second, and which way is off it there (shape.wgsl `spotOf`, but for what lies between two moments). */
export function knotAt( one: Holding, { told }: Cloud, knot: number, copy: number, time: number ): { at: Vec; off: Vec } {

	const { shape: { at, off, long, moments = 1, each = 1 }, begins } = one, lines = at.length / 3 / long / moments, since = time - begins, moment = Math.min( Math.max( Math.round( since / each ), 0 ), moments - 1 );
	const line = told[ knot * 4 ], p = ( ( moment * lines + line ) * long + Math.round( told[ knot * 4 + 1 ] * ( long - 1 ) ) ) * 3, m = standsAt( one, copy, since );
	const turned = ( q: ArrayLike<number>, w: number ) => [ 0, 4, 8 ].map( ( r ) => m[ r ] * q[ p ] + m[ r + 1 ] * q[ p + 1 ] + m[ r + 2 ] * q[ p + 2 ] + w * m[ r + 3 ] ) as unknown as Vec, way = turned( off, 0 ), far = Math.max( Math.hypot( ...way ), 1e-9 );
	return { at: turned( at, 1 ), off: way.map( ( v ) => v / far ) as unknown as Vec };

}

/** What is left on the average of something that dies away, `long` the time the frame is open round `age`. */
const fades = ( age: number, long: number, lasts: number ) => { const a = Math.max( age - long / 2, 0 ), b = Math.max( age + long / 2, a + 1e-5 ); return age + long / 2 <= 0 ? 0 : lasts * ( Math.exp( - a / lasts ) - Math.exp( - b / lasts ) ) / Math.max( long, b - a ); };

/** How long it feels its way, how long until a third is left of a stroke's flash, of what still flows after it and of its afterglow, and how long after that nothing is seen, seconds. */
const FEELS = 0.05, FLASH = 0.016, FLOWS = 0.05, GLOWS = 0.09, OUT = 0.36;
/** What is fainter than this, over a trunk when it strikes, is not seen. */
const SEEN = 0.0015;

/** All strokes of one energy that are seen while a frame is open round a second. `ground`: how high it is somewhere. */
export function strokesAt( one: Holding, of: number, form: number, ways: Ways, air: Air, time: number, long: number, ground: ( x: number, z: number ) => number ): Stroke[] {

	const { held: { what }, shape, of: { seed }, begins, size, much: whole } = one, own = what as unknown as Discharged, copies = shape.ways?.length ?? 1, out: Stroke[] = [], { cloud } = ways, root = Math.sqrt( size );
	const { room, tips } = ways, kinds = [ [ own.strikes * room ** 0.45, 0.5 ], [ own.leaps * room ** 0.4, 0.42 ], [ own.ferns * room ** 0.6, 0.5 ], [ own.brushes * room ** 0.6, 0.3 ] ] as const;
	kinds.forEach( ( [ slots, each_ ], kind ) => {

		const each = each_ * own.each * root, many = Math.round( slots * Math.min( Math.sqrt( whole ), 2 ) );
		for ( let slot = 0; slot < many; slot ++ ) {

			const phase = ( slot + 0.7 * lots( hashed( seed, kind, slot ) )() ) / Math.max( many, 1 ), now = Math.floor( ( time - begins ) / each + phase );
			for ( let turn = now - Math.ceil( OUT / each_ ); turn <= now; turn ++ ) {

				const id = hashed( seed, kind, slot, turn ), lot = lots( id ), start = begins + ( turn - phase + 0.25 * lot() ) * each;
				if ( time + long / 2 < start || start < begins ) continue;
				// (only as many as there is of it by then)
				const there = muchOf( one, start );
				if ( ( slot * 0.618034 + 0.2 ) % 1 >= there * 1.2 ) continue;
				// (those that strike one after another take places far apart: `spread`)
				const copy = Math.min( Math.floor( lot() * copies ), copies - 1 ), turns = turn * many + slot + ( seed & 1023 ), strong = ( 0.45 + 0.55 * lot() ) * Math.min( there, 1 ) ** 0.5 * ( kind < 2 ? 1 : own.faint );
				let stroke: Omit<Stroke, 'count' | 'front' | 'trunk' | 'limbs' | 'glow' | 'apart' | 'lies' | 'age' | 'second'>;
				const base = { of, form, copy, seed: id, bow: 0, lift: 0, to: [ 0, 0, 0 ] as Vec };
				if ( kind === 0 || kind === 2 ) {

					const tree = ( kind ? ways.ferns : ways.strikes )( turns );
					stroke = { ...base, tree, air: false, goes: OVER, knot: tree.root, long: tree.long, lift: kind ? 0 : own.lifts * lot() ** 2, wide: kind ? 0.5 : 1, white: kind ? 0.25 : 1 };

				} else {

					const any = () => Math.min( Math.floor( lot() * cloud.count ), cloud.count - 1 );
					const knot = tips[ turns % tips.length ], from = knotAt( one, cloud, knot, copy, start ), far = ( kind === 3 ? own.tall : own.far ) * size * ( 0.4 + 0.6 * lot() );
					// (to where another part of it faces this one, or to the ground if that is near; else it ends in the air)
					let goes = AWAY, to: Vec = [ 0.5 + 0.8 * lot(), ( 2 * lot() - 1 ) * 0.9, ( 2 * lot() - 1 ) * 0.9 ];
					if ( kind === 1 ) {

						const high = from.at[ 1 ] - ground( from.at[ 0 ], from.at[ 2 ] );
						if ( high > 0.08 && high < 1.5 * own.far * size && lot() < 0.45 ) {

							const a = 2 * Math.PI * lot(), aside = 0.45 * high * lot() + 0.1, x = from.at[ 0 ] + Math.cos( a ) * aside + 0.3 * high * from.off[ 0 ], z = from.at[ 2 ] + Math.sin( a ) * aside + 0.3 * high * from.off[ 2 ];
							goes = TO_PLACE;
							to = [ x, ground( x, z ), z ];

						} else for ( let k = 0; k < 24 && goes === AWAY; k ++ ) {

							const other = any(), there = knotAt( one, cloud, other, copy, start ), way = there.at.map( ( v, a ) => v - from.at[ a ] ), d = Math.hypot( ...way ), faces = ( off: Vec, s: number ) => s * ( off[ 0 ] * way[ 0 ] + off[ 1 ] * way[ 1 ] + off[ 2 ] * way[ 2 ] ) / Math.max( d, 1e-6 );
							if ( d > 0.45 * own.far * size && d < 1.2 * own.far * size && faces( from.off, 1 ) > - 0.25 && faces( there.off, - 1 ) > - 0.25 ) { goes = TO_KNOT; to = [ other, d, 0 ]; }

						}

					} else to = [ 1, ( 2 * lot() - 1 ) * 0.5, ( 2 * lot() - 1 ) * 0.5 ];
					if ( goes === AWAY ) { const d = Math.hypot( ...to ) / far; to = to.map( ( v ) => v / d ) as unknown as Vec; }
					stroke = { ...base, tree: ( kind === 1 ? air.leaps : air.brushes )( turns ), air: true, goes, knot, to, long: 1, bow: goes === TO_KNOT ? 0.12 + 0.25 * lot() : goes === TO_PLACE ? 0.1 * lot() : 0, wide: kind === 3 ? 0.35 : goes === AWAY ? 0.7 : 1, white: goes === AWAY ? ( kind === 3 ? 0 : 0.35 ) : 1 };

				}
				const feels = FEELS * root * ( 0.6 + 0.8 * lot() ), again = 2 + Math.floor( 3 * lot() ), blown: Vec = [ lot() - 0.5, lot() - 0.3, lot() - 0.5 ], struck = [ { at: start + feels, strength: strong } ];
				for ( let k = 0; k < again; k ++ ) struck.push( { at: struck[ k ].at + ( 0.03 + 0.035 * lot() ) * root, strength: struck[ k ].strength * ( 0.5 + 0.35 * lot() ) } );
				// All of it takes the one way there was when it struck, wherever the shape goes meanwhile: only the air it has made hot is carried off.
				// What shines is the last it did; of those before only what glows on is left
				const last = struck.filter( ( { at } ) => at - long / 2 < time ).length - 1, adds = ( lasts: number ) => struck.reduce( ( sum, { at, strength } ) => sum + strength * fades( time - at, long, lasts * root ), 0 );
				const flash = adds( FLASH ), flows = adds( FLOWS ), before = Math.min( Math.max( 1 + ( time + long / 2 - struck[ 0 ].at ) / feels, 0 ), 1 ), feeling = time < struck[ 0 ].at ? 0.12 * before : 0;
				for ( let k = Math.max( last, 0 ); k >= 0; k -- ) {

					const { at, strength } = struck[ k ], age = Math.max( time - at, 0 ), now = k === Math.max( last, 0 ), limbs = now ? 0.6 * flash + 0.4 * flows + feeling : 0;
					const trunk = now ? stroke.white * ( 0.8 * flash + 0.2 * flows + feeling ) + ( 1 - stroke.white ) * limbs * 0.6 : 0, glow = strength * fades( time - at, long, GLOWS * root );
					const most = Math.max( trunk, limbs, own.glows * glow );
					if ( age > OUT * root || most < SEEN ) continue;
					// (the hairs that are too thin and faint to be seen are left out)
					const { tree } = stroke, thins = tree.thins[ Math.min( Math.floor( - Math.log2( SEEN / most ) / ( own.hairs + 0.45 ) ), tree.thins.length - 1 ) ], count = Math.min( Math.ceil( thins / BLOCK ) * BLOCK, tree.count );
					out.push( { ...stroke, count, second: struck[ 0 ].at, front: before, trunk, limbs, glow, apart: Math.min( age / ( OUT * root ), 1 ), lies: blown.map( ( v ) => v * ( at - struck[ 0 ].at ) ) as unknown as Vec, age, wide: stroke.wide * ( 0.7 + 0.3 * strength / strong ) } );

				}

			}

		}

	} );
	return out;

}

/** Writes strokes down as the shaders read them, `from` being the first knot of the shape that an energy is on, and the blocks of stretches they are made of: which stroke, from which stretch on, and past which block the same stretches lie as they were when the same stroke went before (0: nowhere). As many as there is room for; those that come first are the ones that matter most. */
export function writtenDown( strokes: readonly Stroke[], energies: readonly { what: Discharged; from: number }[], air: Cloud, blocks: number ): { numbers: Float32Array; work: Uint32Array } {

	const numbers = new Float32Array( strokes.length * STROKE ), whole = new Uint32Array( numbers.buffer ), work: number[] = [];
	strokes.forEach( ( s, i ) => {

		const { count, tree: { first } } = s, o = i * STROKE, { what: { wide, drifts }, from } = energies[ s.of ], own = Math.ceil( count / BLOCK ), next = strokes[ i + 1 ];
		if ( work.length / 4 + own > blocks ) return;
		const older = next?.seed === s.seed && work.length / 4 + own + Math.ceil( next.count / BLOCK ) <= blocks ? next.count : 0;
		whole.set( [ s.form, s.copy, first + count, s.goes ], o );
		numbers.set( [ s.second, s.long, s.front * s.tree.long, s.lift ], o + 4 );
		whole.set( [ from + s.knot, s.goes === TO_KNOT ? from + s.to[ 0 ] : 0, s.seed, s.of ], o + 8 );
		numbers.set( [ ...( s.goes === TO_KNOT ? [ 0, 0, 0 ] : s.to ), s.bow ], o + 12 );
		numbers.set( [ s.trunk, s.limbs, s.glow, s.white ], o + 16 );
		numbers.set( [ ...s.lies.map( ( v ) => v * drifts ), wide * s.wide ], o + 20 );
		numbers.set( [ s.apart, s.age, s.tree.long, s.tree.reach ], o + 24 );
		numbers.set( air.at.subarray( s.tree.tip * 3, s.tree.tip * 3 + 3 ), o + 28 );
		whole[ o + 31 ] = s.air ? 0 : from;
		for ( let k = 0; k < count; k += BLOCK ) work.push( i, first + k, k < older ? work.length / 4 + own : 0, 0 );

	} );
	return { numbers, work: Uint32Array.from( work ) };

}
