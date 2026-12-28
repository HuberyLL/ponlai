// When what discharges, and how brightly: plain numbers for each second, without a GPU (Thunder.ts draws them).
//
// One discharge is an event of a fifth of a second. It feels its way out from its root; where it has arrived, all it
// carries runs through its trunk at once, which goes white; then the same way is taken again two to four times, weaker each
// time, for the air there is still hot. That air drifts, so each of these lies a little beside the one before. What is
// left glows on for a moment, and the next one goes another way.
//
// There are four kinds: one that runs over the shape, one that leaps off it, through the air to another part of it or to
// the ground, webs that creep on its skin, and brushes at its tips. Each has a few slots; a slot is one event after another,
// told by its number alone. The slots of a kind take turns, so that at any moment something of each kind is there. And arcs
// go all along the shape and along its ribs that are never out: by them the shape is told at any moment.
import type { Vec } from '../../light/Directions.ts';
import { lots } from '../Shape.ts';
import { shareOf } from '../Drawer.ts';
import { muchOf, standsAt, type Holding } from '../Held.ts';
import type { Discharged } from './Thunder.ts';
import { above, boned, bonesOf, branched, coursed, framed, over, type Bone, type Cloud, type Course, type Frame, type Growing, type Growth, type Takes, type Tree } from './ThunderTrees.ts';

/** Where a stroke goes: over the shape itself; to another knot of it; to a place in the world; or so far off it, along the way off it there, the way it runs and the way across. */
export const OVER = 0, TO_KNOT = 1, TO_PLACE = 2, AWAY = 3;
/** One stroke as it is just now: `front`: how far it has felt its way, over its own length; `trunk` and `limbs`: how hot they are; `surge`: how far along its trunk something as hot as its limbs would be just now runs, metres; `glow`: what glows on after it; `apart`: how far it has broken up; `count`: how many of its tree's stretches are bright enough to be seen. */
export interface Stroke { of: number; count: number; form: number; copy: number; tree: Tree; air: boolean; second: number; surge: number; seed: number; goes: number; knot: number; to: Vec; bow: number; lift: number; front: number; trunk: number; limbs: number; glow: number; apart: number; lies: Vec; age: number; wide: number; white: number }

/** Numbers to a stroke (thunder.wgsl `Stroke`), and stretches to a block of work. */
export const STROKE = 32, BLOCK = 16;

/** So many of a kind that grow, of which each turn has the next. One is there when it is first asked for, always the same whenever that is; `tend` grows it a little before that, so that no picture has to wait for it. */
export class Grove<T> {

	private readonly all: ( T | null )[];
	private readonly under: ( Growing<T> | null )[];

	constructor( readonly many: number, private readonly grow: ( n: number ) => Growing<T> ) {

		this.all = new Array<T | null>( many ).fill( null );
		this.under = new Array<Growing<T> | null>( many ).fill( null );

	}

	/** Whether the one of a turn is there. */
	has( turn: number ): boolean { return this.all[ turn % this.many ] !== null; }

	/** The one of a turn. */
	of( turn: number ): T {

		const n = turn % this.many;
		while ( ! this.tend( n ) );
		return this.all[ n ]!;

	}

	/** Grows the one of a turn for another that needs it, with the same stops. */
	*until( turn: number ): Growing<void> { while ( ! this.tend( turn ) ) yield; }

	/** Grows the one of a turn on to its next stop, and says whether it is there. */
	tend( turn: number ): boolean {

		const n = turn % this.many;
		if ( this.all[ n ] !== null ) return true;
		const next = ( this.under[ n ] ??= this.grow( n ) ).next();
		if ( ! next.done ) return false;
		this.all[ n ] = next.value;
		this.under[ n ] = null;
		return true;

	}

}

/** What a shape's discharges can take: the knots over it, all trees that have grown there, by kind, the knots where one may begin, and those that others leap off, each far from those before it; and how much room there is on it, over that on a ball in a hand, no less than 1. */
export interface Ways { cloud: Cloud; /** what arcs tell it, where those go that go all along its parts, and all of them, each turn others */ frame: Grove<Frame>; courses: Grove<Course>; bones: Grove<Bone[]>; strikes: Grove<Tree>; ferns: Grove<Tree>; skin: readonly number[]; tips: readonly number[]; room: number }
/** And those of the open air. */
export interface Air { cloud: Cloud; leaps: Grove<Tree>; brushes: Grove<Tree> }

/** How many of each kind there are, and the most stretches of the arcs that tell a shape. */
const TREES = { leaps: 14, brushes: 14, bones: 8, strikes: 20, ferns: 40 }, MOST_LONG = 2000;
/** How each kind grows. */
const STRIKES: Growth = { many: 330, keeps: 3, drawn: 1.2, straight: 4, crowded: 2 }, FERNS: Growth = { many: 260, keeps: 2, drawn: 0.5, straight: 2, crowded: 3 };
const LEAPS: Growth = { many: 420, keeps: 3, drawn: 0.7, straight: 4, crowded: 2, toward: [ 0, 1, 0 ], until: 1 }, BRUSHES: Growth = { many: 520, keeps: 1, drawn: 0.6, straight: 3, crowded: 3, toward: [ 0, 1, 0 ], until: 1 };
/** The most stretches of all those of the open air and of those of one shape. Each tree has a place of its own among them, whenever it grows. */
export const OF_AIR = TREES.leaps * LEAPS.many + TREES.brushes * BRUSHES.many, OF_A_SHAPE = TREES.bones * MOST_LONG + TREES.strikes * STRIKES.many + TREES.ferns * FERNS.many;

/** The trees of the open air, the same for all. */
export function airs( takes: Takes ): Air {

	const cloud = above( 0.6, 0.04, 9000, 3 ), grove = ( many: number, how: Growth, own: number, first: number ) => new Grove( many, ( n ) => branched( cloud, 0, how, lots( own + n ), first + n * how.many, takes ) );
	return { cloud, leaps: grove( TREES.leaps, LEAPS, 100, 0 ), brushes: grove( TREES.brushes, BRUSHES, 200, TREES.leaps * LEAPS.many ) };

}

/** Some of a cloud's knots, each as far as may be from those just before it, and rather where the shape is sharp: whichever few come one after another are spread over all of it. */
function spread( { at, sharp }: Cloud, from: ArrayLike<number>, many: number, keen: number, lot: () => number ): number[] {

	const out: number[] = [];
	for ( let i = 0; i < many; i ++ ) {

		let best = 0, well = - 1;
		for ( let k = 0; k < 40; k ++ ) {

			const n = from[ Math.min( Math.floor( lot() * from.length ), from.length - 1 ) ];
			let least = 1e6;
			for ( let j = Math.max( i - 10, 0 ); j < i; j ++ ) { const m = out[ j ], x = at[ n * 3 ] - at[ m * 3 ], y = at[ n * 3 + 1 ] - at[ m * 3 + 1 ], z = at[ n * 3 + 2 ] - at[ m * 3 + 2 ]; least = Math.min( least, x * x + y * y + z * z ); }
			const good = Math.sqrt( least ) * ( 1 + keen * sharp[ n ] );
			if ( good > well ) { well = good; best = n; }

		}
		out.push( best );

	}
	return out;

}

/** Those of a shape: two of three are drawn along with its lines and one against them. `first`: where its stretches begin among all. */
export function waysOver( shape: Holding[ 'shape' ], { knots, strays }: Discharged, first: number, takes: Takes ): Ways {

	// (what is small is seen from near by)
	const cloud = over( shape, knots, 7000, ( count ) => knots * Math.min( Math.max( Math.sqrt( count / 1200 ), 0.5 ), 1 ) ), { count, gap } = cloud, along = cloud.along!, off = cloud.off!, lot = lots( 31 ), skin: number[] = [];
	// (where a line goes the way that is off the shape it has left it: there nothing begins)
	for ( let n = 0; n < count; n ++ ) if ( along[ n * 3 ] * off[ n * 3 ] + along[ n * 3 + 1 ] * off[ n * 3 + 1 ] + along[ n * 3 + 2 ] * off[ n * 3 + 2 ] < 0.6 ) skin.push( n );
	const grove = ( many: number, how: Growth, own: number, first: number ) => {

		const roots = spread( cloud, skin, many, 1, lot );
		return new Grove( many, ( n ) => branched( cloud, roots[ n ], n % 3 === 2 ? { ...how, drawn: - how.drawn } : how, lots( own + n ), first + n * how.many, takes ) );

	};
	const frame = new Grove( 1, () => framed( cloud ) ), strikes = first + TREES.bones * MOST_LONG, ferns = strikes + TREES.strikes * STRIKES.many;
	const courses = new Grove( TREES.bones, function* ( n ): Growing<Course> { yield* frame.until( 0 ); return yield* coursed( cloud, frame.of( 0 ), strays, lots( 500 + n ) ); } );
	const bones = new Grove( TREES.bones, function* ( n ): Growing<Bone[]> { yield* courses.until( n ); return yield* boned( cloud, frame.of( 0 ), courses.of( n ), first + n * MOST_LONG, MOST_LONG, takes ); } );
	return { cloud, frame, courses, bones, strikes: grove( TREES.strikes, STRIKES, 300, strikes ), ferns: grove( TREES.ferns, FERNS, 400, ferns ), skin, tips: spread( cloud, skin, 96, 3, lot ), room: Math.max( count * gap * gap / 0.2, 1 ) };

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

/** How long what ends in the air takes to draw back, seconds. */
const BACK = 0.09;
/** How long it feels its way, how long until a third is left of a stroke's flash, of what still flows after it and of its afterglow, and how long after that nothing is seen, seconds. */
const FEELS = 0.05, FLASH = 0.016, FLOWS = 0.05, GLOWS = 0.09, OUT = 0.36;
/** How long an arc that tells a shape keeps to one way, how often it is struck anew where the shape is by then, how long what runs along it takes, and how bright one along a rib is, over one along the whole. */
const KEEPS = 0.55, ANEW = 0.05, RUNS = 0.16, RIB = 0.24;
/** What is fainter than this, over a trunk when it strikes, is not seen. */
const SEEN = 0.0015;
/** While one great arc is young no other strikes where it is: how long that is, seconds. */
const YOUNG = 0.2;
/** What stands no higher than this is on the ground, metres. */
const LOW = 0.1;
/** The kinds, in the order their slots are told in; those before the webs are great. */
const STRIKE = 0, FERN = 2, BRUSH = 3, BONE = 4;

/** One discharge: when it begins, and all of it that does not change while it goes on. */
interface Struck { kind: number; start: number; strong: number; at: Vec[]; stroke: Omit<Stroke, 'of' | 'form' | 'count' | 'front' | 'trunk' | 'limbs' | 'glow' | 'apart' | 'lies' | 'age' | 'second' | 'surge'>; lot: () => number }
/** The same with its beat: how long it feels its way, when it strikes and strikes again and how strongly, over how strong it is, and where the air it leaves behind is blown; and whether another has struck where it does just before. */
interface Strike extends Struck { feels: number; times: { at: number; strength: number }[]; blown: Vec; beside?: boolean }

/** What has been found of the discharges of an energy: each is told by its number alone, and is asked for again in every frame while it goes on. */
const found = new WeakMap<Holding, Map<number, Strike | null>>();
/** So many are kept. */
const KEPT = 2000;

/** Where the arcs that tell a shape and another of the same event come nearest to each other: from which knot to which of whom. */
interface Link { from: number; to: number; other: { one: Holding; ways: Ways } }
const linked = new WeakMap<Holding, Link[]>();
/** So far off the next shape may be, and so near that the two are one anyhow, metres. */
const NEXT = 0.6, ONE = 0.03;
/** From each shape to those after it. */
function linksOf( one: Holding, ways: Ways, others: readonly { one: Holding; ways: Ways }[] ): Link[] {

	const known = others.length > 0 ? linked.get( one ) : [];
	if ( known ) return known;
	const second = one.begins + 1, out: Link[] = [], told = ( of: { one: Holding; ways: Ways } ) => of.ways.courses.of( 0 ).along.flat().map( ( n ) => ( { n, at: knotAt( of.one, of.ways.cloud, n, 0, second ).at } ) ), mine = told( { one, ways } );
	for ( const other of others ) {

		let best: Link | null = null, least = NEXT * one.size;
		for ( const { n: to, at } of told( other ) ) for ( const { n: from, at: own } of mine ) {

			// (whatever is farther along one axis alone is not looked at any closer)
			const x = own[ 0 ] - at[ 0 ], y = own[ 1 ] - at[ 1 ], z = own[ 2 ] - at[ 2 ];
			if ( x > least || - x > least || y > least || - y > least || z > least || - z > least ) continue;
			const d = Math.hypot( x, y, z );
			if ( d < least ) { least = d; best = { from, to, other }; }

		}
		if ( best && least > ONE * one.size ) out.push( best );

	}
	linked.set( one, out );
	return out;

}

/** One event of a slot, the `turn`th: its own number, the chance it goes by from there on, and when it begins. */
function eventOf( { of: { seed }, begins }: Holding, kind: number, slot: number, turn: number, { many, each }: { many: number; each: number } ): { id: number; lot: () => number; start: number } {

	const phase = ( slot + 0.7 * lots( hashed( seed, kind, slot ) )() ) / many, id = hashed( seed, kind, slot, turn ), lot = lots( id );
	return { id, lot, start: begins + ( turn - phase + 0.25 * lot() ) * each };

}

/** Whether a slot has anything at a second: only as many do as there is of the energy by then. */
const isThere = ( one: Holding, slot: number, second: number ) => second >= one.begins && ( slot * 0.618034 + 0.2 ) % 1 < muchOf( one, second ) * 1.2;

/** How many slots each kind has on a shape, how long a slot has for one event, seconds, and how many events back one may still be seen or keep others off. */
function kindsOf( { held: { what }, size, much }: Holding, { room }: Ways ): { many: number; each: number; before: number }[] {

	const own = what as unknown as Discharged, kinds = [ [ own.strikes * room ** 0.45, 0.5 ], [ own.leaps * room ** 0.4, 0.42 ], [ own.ferns * room ** 0.6, 0.5 ], [ own.brushes * room ** 0.6, 0.3 ] ];
	return kinds.map( ( [ slots, each ] ) => ( { many: Math.round( slots * Math.min( Math.sqrt( much ), 2 ) ), each: each * own.each * Math.sqrt( size ), before: Math.ceil( ( OUT + YOUNG ) / each ) } ) );

}

/** The arcs that tell an energy's shape, the `k`th of its bones each: how long one keeps to a way, seconds, and how much of that is over when the energy begins. Each has a beat of its own, so that they never go out together. */
function beatsOf( { held: { what }, size }: Holding, ways: Ways ): { k: number; rib: number; keeps: number; late: number }[] {

	const own = what as unknown as Discharged;
	return own.spine > 0 ? bonesOf( ways.frame.of( 0 ) ).map( ( rib, k ) => ( { k, rib, keeps: KEEPS * own.each * Math.sqrt( size ) * ( 0.8 + 0.4 * ( k * 0.7548 % 1 ) ), late: k * 0.618034 % 1 } ) ).filter( ( { rib } ) => rib <= own.ribs ) : [];

}

/** How much light the arcs that tell an energy's shape give on the whole, over a trunk's when it strikes, a metre of it: they are never out. */
export function lastingOf( one: Holding, ways: Ways ): number {

	const { held: { what }, shape, of: { seed } } = one, beats = beatsOf( one, ways ), bones = beats.length > 0 ? ways.bones.of( seed & 1023 ) : [];
	return 0.6 * ( what as unknown as Discharged ).spine * ( shape.ways?.length ?? 1 ) * beats.reduce( ( sum, { k, rib } ) => sum + ( rib ? RIB : 1 ) * bones[ k ].tree.long, 0 );

}

/** So many times as many events are looked at to find when each of what grows is first needed. */
const LOOKS = 4;
/** Something that an energy comes to: which of what grows, and at what second first. */
export interface Need { at: number; grove: Pick<Grove<unknown>, 'has' | 'of' | 'tend'>; turn: number }
/** All that an energy comes to, each once, the first first. */
export function needsOf( one: Holding, ways: Ways, air: Air, others: readonly { one: Holding; ways: Ways }[] ): Need[] {

	const { of: { seed }, begins, size } = one, out: Need[] = [], turned = seed & 1023, beats = beatsOf( one, ways );
	if ( beats.length > 0 ) {

		for ( let n = 0; n < ways.bones.many; n ++ ) out.push( { at: begins + Math.min( ...beats.map( ( { keeps, late } ) => Math.max( n - late, 0 ) * keeps ) ), grove: ways.bones, turn: turned + n } );
		for ( const { from } of linksOf( one, ways, others ) ) for ( let n = 0; n < air.leaps.many; n ++ ) out.push( { at: begins + 8 * ANEW * Math.sqrt( size ) * n, grove: air.leaps, turn: from + n } );

	}
	kindsOf( one, ways ).forEach( ( { many, each }, kind ) => {

		const grove = [ ways.strikes, air.leaps, ways.ferns, air.brushes ][ kind ];
		// (all slots by turns, until each that grows has had its own, and a turn more: what goes in one may begin before the last of the turn
		// before. There are some that nothing comes to)
		const starts = new Map<number, number>();
		for ( let turn = 0, more = 1; many > 0 && more >= 0 && turn * many < LOOKS * grove.many + 2 * many; turn ++ ) {

			if ( starts.size === grove.many ) more --;
			for ( let slot = 0; slot < many; slot ++ ) {

				const n = ( turn * many + slot + turned ) % grove.many, { start } = eventOf( one, kind, slot, turn, { many, each } );
				if ( start < ( starts.get( n ) ?? Infinity ) && isThere( one, slot, start ) ) starts.set( n, start );

			}

		}
		for ( const [ turn, at ] of starts ) out.push( { at, grove, turn } );

	} );
	return out.sort( ( a, b ) => a.at - b.at );

}

/** All strokes of one energy that are seen while a frame is open round a second, those that matter most first. `ground`: how high it is somewhere; `others`: the shapes of the same event that discharge too and come after this one. */
export function strokesAt( one: Holding, of: number, form: number, ways: Ways, air: Air, time: number, long: number, ground: ( x: number, z: number ) => number, others: readonly { one: Holding; ways: Ways }[] = [] ): Stroke[] {

	const { held: { what }, shape, of: { seed }, begins, size } = one, own = what as unknown as Discharged, copies = shape.ways?.length ?? 1, { cloud, room, tips } = ways, root = Math.sqrt( size ), out: Stroke[] = [];
	const base = { bow: 0, lift: 0, to: [ 0, 0, 0 ] as Vec }, kinds = kindsOf( one, ways ), pick = <T>( all: ArrayLike<T>, lot: number ): T => all[ Math.min( Math.floor( lot * all.length ), all.length - 1 ) ];
	/** the arcs that tell it, and which of all each is at a turn */
	const bones = beatsOf( one, ways ).map( ( { k, ...beat } ) => ( { ...beat, is: ( turn: number ) => ways.bones.of( turn + ( seed & 1023 ) )[ k ].tree } ) );
	const boneAt = ( { keeps, late, is }: typeof bones[ number ], second: number ) => is( Math.max( Math.floor( ( second - begins ) / keeps + late ), 0 ) );

	/** a discharge of a kind, the `turn`th at one of its places; null where there is none */
	const struck = ( kind: number, slot: number, turn: number, many: number, start: number, id: number, lot: () => number ): Struck | null => {

		if ( ! isThere( one, slot, start ) ) return null;
		// (those that strike one after another take places far apart: `spread`)
		const copy = Math.min( Math.floor( lot() * copies ), copies - 1 ), turns = turn * many + slot + ( seed & 1023 ), strong = ( 0.45 + 0.55 * lot() ) * Math.min( muchOf( one, start ), 1 ) ** 0.5 * ( kind < FERN ? 1 : own.faint ), stands = ( n: number ) => knotAt( one, cloud, n, copy, start );
		if ( kind === STRIKE || kind === FERN ) {

			const web = kind === FERN, tree = ( web ? ways.ferns : ways.strikes ).of( turns );
			return { kind, start, strong, lot, at: web ? [] : [ 0.05, 0.3, 0.5, 0.7, 0.95 ].map( ( x ) => stands( pick( tree.way, x ) ).at ), stroke: { ...base, copy, seed: id, tree, air: false, goes: OVER, knot: tree.root, lift: web ? 0 : own.lifts * lot() ** 2, wide: web ? 0.5 : 1, white: web ? 0.25 : 1 } };

		}
		// (where arcs tell the shape the others grow from those. Some dart out over an edge that lies ahead, and back; if any do, what leaps far leaves at the end)
		const brush = kind === BRUSH, bone = brush || bones.length === 0 ? null : pick( bones, lot() ), darts = bone !== null && lot() < own.darts, leaves = bone !== null && own.darts > 0 && ! darts, { way } = bone ? boneAt( leaves ? bones[ 0 ] : bone, start ) : { way: tips };
		const ribbed = brush ? bones.filter( ( { rib } ) => rib > 0 ) : [], end = ribbed.length ? boneAt( ribbed[ turns % ribbed.length ], start ).way : null;
		const step = bone ? leaves ? way.length - 1 : Math.floor( lot() * way.length ) : turns % tips.length, knot = end ? end[ end.length - 1 ] : way[ step ], from = stands( knot ), far = ( brush || darts ? own.tall : own.far ) * size * ( 0.4 + 0.6 * lot() ), aside = brush ? 0.5 : 0.9;
		if ( darts ) {

			const i = Math.min( step, way.length - 4 ), [ p, q ] = [ way[ Math.max( i, 0 ) ], way[ Math.max( i, 0 ) + 3 ] ?? knot ].map( ( n ) => stands( n ).at ), ahead = q.map( ( v, a ) => v - p[ a ] ), long = Math.max( Math.hypot( ...ahead ), 1e-6 );
			let best = - 1, to: Vec | null = null;
			for ( let k = 0; k < 60; k ++ ) {

				const n = pick( ways.skin, lot() ), goes = stands( n ).at.map( ( v, a ) => v - from.at[ a ] ), d = Math.hypot( ...goes ), leans = ( goes[ 0 ] * ahead[ 0 ] + goes[ 1 ] * ahead[ 1 ] + goes[ 2 ] * ahead[ 2 ] ) / Math.max( d * long, 1e-9 ), good = cloud.sharp[ n ] + 1 - 2 * Math.abs( leans - 0.6 );
				if ( d > 0.3 * far && d < 1.1 * far && leans > 0.3 && leans < 0.9 && good > best ) { best = good; to = goes.map( ( v, a ) => from.at[ a ] + v * far / d ) as unknown as Vec; }

			}
			return to && { kind, start, strong, lot, at: [], stroke: { ...base, copy, seed: id, tree: air.leaps.of( turns ), air: true, goes: TO_PLACE, knot, to, bow: 0.1 * lot(), wide: 0.6, white: 0.7 } };

		}
		// (to where another part of it faces this one, or to the ground if that is near; else it ends in the air)
		let goes = AWAY, to: Vec = leaves ? [ 0.6 * lot() - 0.3, 1, 0.6 * lot() - 0.3 ] : [ end ? 0.3 : brush ? 1 : 0.5 + 0.8 * lot(), ( end ? 1.4 : 0 ) + ( 2 * lot() - 1 ) * aside, ( 2 * lot() - 1 ) * aside ];
		const high = from.at[ 1 ] - ground( from.at[ 0 ], from.at[ 2 ] );
		if ( ! brush && ! leaves && high > 0.08 && high < 1.5 * own.far * size && lot() < 0.45 ) {

			const a = 2 * Math.PI * lot(), off = 0.45 * high * lot() + 0.1, x = from.at[ 0 ] + Math.cos( a ) * off + 0.3 * high * from.off[ 0 ], z = from.at[ 2 ] + Math.sin( a ) * off + 0.3 * high * from.off[ 2 ];
			goes = TO_PLACE;
			to = [ x, ground( x, z ), z ];

		} else if ( ! brush && ! leaves && high < LOW * size && lot() < 0.5 ) {

			// (on the ground it creeps over that; back the way the shape has come, if it moves)
			const before = knotAt( one, cloud, knot, copy, start - 0.03 ).at, [ x, , z ] = from.at.map( ( v, a ) => before[ a ] - v ), a = Math.hypot( x, z ) > 0.003 ? Math.atan2( z, x ) + 2 * ( lot() - 0.5 ) : 2 * Math.PI * lot(), px = from.at[ 0 ] + Math.cos( a ) * far, pz = from.at[ 2 ] + Math.sin( a ) * far;
			return { kind, start, strong, lot, at: [], stroke: { ...base, copy, seed: id, tree: air.leaps.of( turns ), air: true, goes: TO_PLACE, knot, to: [ px, ground( px, pz ) + 0.01, pz ], lift: 1, wide: 0.5, white: 0.12 } };

		} else if ( ! brush && ! leaves ) for ( let k = 0; k < 24 && goes === AWAY; k ++ ) {

			const n = pick( ways.skin, lot() ), other = stands( n ), way = other.at.map( ( v, a ) => v - from.at[ a ] ), d = Math.hypot( ...way ), faces = ( off: Vec, s: number ) => s * ( off[ 0 ] * way[ 0 ] + off[ 1 ] * way[ 1 ] + off[ 2 ] * way[ 2 ] ) / Math.max( d, 1e-6 );
			if ( d > 0.45 * own.far * size && d < 1.2 * own.far * size && faces( from.off, 1 ) > - 0.25 && faces( other.off, - 1 ) > - 0.25 ) { goes = TO_KNOT; to = [ n, d, 0 ]; }

		}
		if ( goes === AWAY ) { const d = Math.hypot( ...to ) / far; to = to.map( ( v ) => v / d ) as unknown as Vec; }
		return { kind, start, strong, lot, at: brush ? [] : [ from.at ], stroke: { ...base, copy, seed: id, tree: ( brush ? air.brushes : air.leaps ).of( turns ), air: true, goes, knot, to, bow: goes === TO_KNOT ? own.bows * ( 0.5 + lot() ) : goes === TO_PLACE ? 0.1 * lot() : 0, wide: brush ? 0.35 : goes === AWAY ? 0.7 : 1, white: goes === AWAY ? ( brush ? 0 : 0.35 ) : 1 } };

	};
	/** the same with its beat, found once */
	const known = found.get( one ) ?? new Map<number, Strike | null>(), beaten = ( kind: number, slot: number, turn: number, many: number, start: number, id: number, lot: () => number ): Strike | null => {

		const key = ( ( turn + 1024 ) * 4096 + slot ) * 8 + kind, had = known.get( key );
		if ( had !== undefined ) return had;
		const hit = struck( kind, slot, turn, many, start, id, lot );
		let now: Strike | null = null;
		if ( hit ) {

			const feels = FEELS * root * ( 0.6 + 0.8 * lot() ), again = 2 + Math.floor( 3 * lot() ), blown: Vec = [ lot() - 0.5, lot() - 0.3, lot() - 0.5 ], times = [ { at: start + feels, strength: 1 } ];
			for ( let k = 0; k < again; k ++ ) times.push( { at: times[ k ].at + ( 0.03 + 0.035 * lot() ) * root, strength: times[ k ].strength * ( 0.5 + 0.35 * lot() ) } );
			now = { ...hit, feels, times, blown };

		}
		for ( const oldest of known.size >= KEPT ? known.keys() : [] ) { known.delete( oldest ); break; }
		known.set( key, now );
		return now;

	};
	found.set( one, known );
	/** how bright the brightest of one is just now: 0 where nothing of it is to be seen */
	const shows = ( { trunk, limbs, glow, age }: Pick<Stroke, 'trunk' | 'limbs' | 'glow' | 'age'> ): number => { const most = Math.max( trunk, limbs, own.glows * glow ); return age > OUT * root || most < SEEN ? 0 : most; };
	/** adds one as it is just now, if there is anything of it to be seen */
	const put = ( stroke: Strike[ 'stroke' ], now: Omit<Stroke, keyof Strike[ 'stroke' ] | 'of' | 'form' | 'count' | 'apart'> ) => {

		const { tree } = stroke, most = shows( now );
		if ( most === 0 ) return;
		// (the hairs that are too thin and faint to be seen are left out)
		const thins = tree.thins[ Math.min( Math.floor( - Math.log2( SEEN / most ) / ( own.hairs + 0.45 ) ), tree.thins.length - 1 ) ];
		out.push( { of, form, ...stroke, ...now, count: Math.min( Math.ceil( thins / BLOCK ) * BLOCK, tree.count ), apart: Math.min( now.age / ( OUT * root ), 1 ) } );

	};

	// The arcs that tell the shape are never out: each keeps to one way for a while, is struck anew again and again where that is
	// by then, and light runs along it. What it leaves behind where it was glows on.
	for ( const [ k, { rib, keeps, late, is } ] of bones.entries() ) for ( let copy = 0; copy < copies; copy ++ ) for ( let turn = Math.max( Math.floor( ( time - begins ) / keeps + late ) - 1, 0 ); ( turn - late ) * keeps <= time + long / 2 - begins; turn ++ ) {

		const id = hashed( seed, BONE + k, copy, turn ), lot = lots( id ), start = begins + Math.max( turn - late, 0 ) * keeps, runs = RUNS * root, over = begins + ( turn + 1 - late ) * keeps + runs, tree = is( turn ), before = Math.min( Math.max( ( time + long / 2 - start ) / runs, 0 ), 1 ), share = rib ? RIB : 1;
		const times: number[] = [ start ], again = start + runs + Math.max( over - start - 2 * runs, 0 ) * lot(), surge = ( time < again ? ( time - start ) / runs : ( time - again ) / runs ) * tree.long, blown: Vec = [ lot() - 0.5, lot() - 0.3, lot() - 0.5 ];
		while ( times[ times.length - 1 ] < Math.min( time + long / 2, over ) ) times.push( times[ times.length - 1 ] + ANEW * root * ( 0.7 + 0.6 * lot() ) );
		times.pop();
		for ( let k = times.length - 1; k >= Math.max( times.length - ( rib ? 3 : 5 ), 0 ); k -- ) {

			const at = times[ k ], age = Math.max( time - at, 0 ), there = Math.min( muchOf( one, Math.min( at, over ) ), 1 ) ** 0.5 * share, now = k === times.length - 1, gone = now ? fades( Math.max( time - over, 0 ), long, FLOWS * root ) : 0;
			put( { ...base, copy, seed: id, tree, air: false, goes: OVER, knot: tree.root, wide: rib ? 0.5 : 0.8, white: rib ? 0.35 : 1 }, {
				second: at, front: before, surge, trunk: own.spine * there * gone * ( 0.7 + 0.5 * fades( time - at, long, FLASH * root ) ), limbs: now ? there * 0.8 * gone : 0, glow: 0.35 * there * fades( time - at, long, GLOWS * root ), age, lies: blown.map( ( v ) => v * age * 0.5 ) as unknown as Vec,
			} );

		}

	}

	// (and from it to the next one where the two are nearest, so that a bird is one from its beak to its tail)
	if ( own.spine > 0 ) for ( const { from, to, other } of linksOf( one, ways, others ) ) for ( let copy = 0; copy < copies; copy ++ ) {

		const each = ANEW * root, now = Math.max( Math.floor( ( time + long / 2 - begins ) / each ), 0 );
		for ( let turn = now; turn >= Math.max( now - 3, 0 ); turn -- ) {

			const at = begins + turn * each, id = hashed( seed, 77, from, Math.floor( turn / 8 ) ), there = Math.min( muchOf( one, at ), 1 ) ** 0.5, last = turn === now, age = Math.max( time - at, 0 );
			put( { ...base, copy, seed: id, tree: air.leaps.of( Math.floor( turn / 8 ) + from ), air: true, goes: TO_PLACE, knot: from, to: knotAt( other.one, other.ways.cloud, to, copy, at ).at, wide: 0.8, white: 1 }, {
				second: at, front: 1, surge: - 1e3, trunk: last ? own.spine * there : 0, limbs: last ? own.spine * there * 0.5 : 0, glow: 0.35 * there * fades( time - at, long, GLOWS * root ), age, lies: [ 0, 0, 0 ],
			} );

		}

	}

	const all: Strike[] = [];
	kinds.forEach( ( { many, each, before }, kind ) => {

		for ( let slot = 0; slot < many; slot ++ ) {

			const phase = ( slot + 0.7 * lots( hashed( seed, kind, slot ) )() ) / many, now = Math.floor( ( time - begins ) / each + phase );
			for ( let turn = now - before; turn <= now; turn ++ ) {

				const { id, lot, start } = eventOf( one, kind, slot, turn, { many, each } ), hit = time + long / 2 < start ? null : beaten( kind, slot, turn, many, start, id, lot );
				if ( hit ) all.push( hit );

			}

		}

	} );
	const apart = 0.22 * Math.sqrt( room * 0.2 ) * size, isBeside = ( { start, at: places, stroke: { copy } }: Strike ): boolean => kinds.slice( 0, FERN ).some( ( { many, each }, kind ) => {

		for ( let slot = 0; slot < many; slot ++ ) {

			const last = Math.ceil( ( start - begins ) / each ) + 1;
			for ( let turn = last - Math.ceil( YOUNG * root / each ) - 2; turn <= last; turn ++ ) {

				const own = eventOf( one, kind, slot, turn, { many, each } ), other = own.start < start && own.start > start - YOUNG * root ? beaten( kind, slot, turn, many, own.start, own.id, own.lot ) : null;
				if ( other?.stroke.copy === copy && other.at.some( ( p ) => places.some( ( q ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) < apart ) ) ) return true;

			}

		}
		return false;

	} );
	for ( const hit of all ) {

		// (what has gone out is no work)
		if ( time - hit.times[ hit.times.length - 1 ].at > OUT * root ) continue;
		// (one that strikes where another has just struck is no more than a hair)
		const { kind, stroke, feels, times: beats, blown } = hit, beside = hit.beside ??= kind < FERN && isBeside( hit ), strong = hit.strong * ( beside ? own.faint : 1 );
		const times = beats.map( ( { at, strength } ) => ( { at, strength: strength * strong } ) );
		// All of it takes the one way there was when it struck, wherever the shape goes meanwhile: only the air it has made hot is carried off.
		// What shines is the last it did; of those before only what glows on is left
		const second = times[ 0 ].at, last = Math.max( times.filter( ( { at } ) => at - long / 2 < time ).length - 1, 0 ), adds = ( lasts: number ) => times.reduce( ( sum, { at, strength } ) => sum + strength * fades( time - at, long, lasts * root ), 0 );
		// (what has arrived nowhere draws back once it has done)
		const draws = stroke.white < 1 && kind < FERN ? Math.min( Math.max( ( time - times[ times.length - 1 ].at ) / ( BACK * root ), 0 ), 1 ) : 0, front = Math.min( Math.max( 1 + ( time + long / 2 - second ) / feels, 0 ), 1 ), flash = adds( FLASH ), flows = adds( FLOWS ), feeling = time < second ? 0.12 * front * strong : 0, limbs = 0.6 * flash + 0.4 * flows + feeling, { white } = stroke;
		for ( let k = last; k >= 0; k -- ) {

			const { at, strength } = times[ k ], now = k === last ? 1 : 0, bright = { trunk: now * ( white * ( 0.8 * flash + 0.2 * flows + feeling ) + ( 1 - white ) * limbs * 0.6 ), limbs: now * limbs, glow: strength * fades( time - at, long, GLOWS * root ), age: Math.max( time - at, 0 ) };
			if ( shows( bright ) > 0 ) put( { ...stroke, wide: stroke.wide * ( 0.7 + 0.3 * strength / strong ) * ( beside ? 0.5 : 1 ) }, { ...bright, second, front: now ? front * ( 1 - draws ) : front, surge: - 1e3, lies: blown.map( ( v ) => v * ( at - second ) ) as unknown as Vec } );

		}

	}
	return out;

}

/** Writes strokes down as the shaders read them, `from` being the first knot of the shape that an energy is on, and the blocks of stretches they are made of: which stroke, from which stretch on, and past which block the same stretches lie as they were when the same stroke went before (0: nowhere). Where there is no room for all of them, each energy has fewer: those that come first are the ones that matter most. */
export function writtenDown( each: readonly ( readonly Stroke[] )[], energies: readonly { what: Discharged; from: number }[], air: Cloud, blocks: number ): { numbers: Float32Array; work: Uint32Array } {

	const asked = each.map( ( own ) => own.reduce( ( sum, { count } ) => sum + Math.ceil( count / BLOCK ), 0 ) ), fits = shareOf( asked, blocks );
	const strokes = each.flatMap( ( own, i ) => { let left = Math.floor( asked[ i ] * fits ); return own.filter( ( { count } ) => ( left -= Math.ceil( count / BLOCK ) ) >= 0 ); } );

	// (of the ways one stroke has taken: 255 the last, 0 the first)
	const late = strokes.map( ( { seed }, i ) => { let before = 0, after = 0; while ( strokes[ i - before - 1 ]?.seed === seed ) before ++; while ( strokes[ i + after + 1 ]?.seed === seed ) after ++; return Math.round( 255 * after / Math.max( before + after, 1 ) ); } );
	const numbers = new Float32Array( strokes.length * STROKE ), whole = new Uint32Array( numbers.buffer ), work: number[] = [];
	strokes.forEach( ( s, i ) => {

		const { count, tree: { first } } = s, o = i * STROKE, { what: { wide, drifts }, from } = energies[ s.of ], own = Math.ceil( count / BLOCK ), next = strokes[ i + 1 ];
		const older = next?.seed === s.seed ? next.count : 0;
		whole.set( [ s.form, s.copy, first + count, s.goes ], o );
		numbers.set( [ s.second, s.surge, s.front * s.tree.long, s.lift ], o + 4 );
		whole.set( [ from + s.knot, s.goes === TO_KNOT ? from + s.to[ 0 ] : 0, s.seed, s.of ], o + 8 );
		numbers.set( [ ...( s.goes === TO_KNOT ? [ 0, 0, 0 ] : s.to ), s.bow ], o + 12 );
		numbers.set( [ s.trunk, s.limbs, s.glow, s.white ], o + 16 );
		numbers.set( [ ...s.lies.map( ( v ) => v * drifts ), wide * s.wide ], o + 20 );
		numbers.set( [ s.apart, s.age, s.tree.long, s.tree.reach ], o + 24 );
		numbers.set( air.at.subarray( s.tree.tip * 3, s.tree.tip * 3 + 3 ), o + 28 );
		whole[ o + 31 ] = s.air ? 0 : from;
		for ( let k = 0; k < count; k += BLOCK ) work.push( i, first + k, k < older ? work.length / 4 + own : 0, late[ i ] );

	} );
	return { numbers, work: Uint32Array.from( work ) };

}
