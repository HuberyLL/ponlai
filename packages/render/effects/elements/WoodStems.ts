// Which stems of wood there are at a second, and what grows on each: how thick it is, when it sets out and when it dies, and
// how many of its nodes, leaves, tendrils and flowers are there just then. Where all of that is, the shaders find (woodgrows.wgsl).
import { PARTS } from '../Course.ts';
import type { Holding } from '../Held.ts';
import { lots } from '../Shape.ts';
import type { wood } from './Wood.ts';
import type { Ways } from './WoodWays.ts';

/** The most stems, nodes, tendrils and leaves there are at a time: where more are asked for, every shape has fewer. */
const STEMS = 4096, NODES = 131072, TENDRILS = 4096, LEAVES = 32768;
/** Numbers to a stem. */
export const STEM = 40;
/** Nodes that tell a rolled tip, and what the stem of a flower, or of a clod of soil among the tendrils, is told with (woodgrows.wgsl). */
const TIP = 20, FLOWER = 65536;
/** So long is a loose leaf on its way, seconds. */
const FALLS = 1.6;
/** So many clods of soil a great root throws up, and so long they are there after it has come to its end, seconds. */
const CLODS = 9, THROWN = 2.1;

/** What a stem is told by, in the order wood.wgsl has for it. */
interface Stem {
	form: number; line: number; copy: number; own: number;
	sets: number; along: number; begins: number; takes: number; reaches: number; ends: number; clings: number; thick: number;
	round: number; turns: number; phase: number; high: number; strays: number; crook: number; lives: number; withers: number; dies: number; gap: number;
	first: number; begin: number; many: number;
	leafs: number; long: number; lies: number; ground: number; sap: number; winds: number; lags: number;
	trod: number; treads: number; rolls: number; lifts: number; opens: number; tapers: number; great: number; part: number;
}
const ORDER: readonly ( keyof Stem )[] = [ 'form', 'line', 'copy', 'own', 'sets', 'along', 'begins', 'takes', 'reaches', 'ends', 'clings', 'thick', 'round', 'turns', 'phase', 'high', 'strays', 'crook', 'lives', 'withers', 'dies', 'gap', 'first', 'begin', 'many', 'leafs', 'long', 'lies', 'ground', 'sap', 'winds', 'lags', 'trod', 'treads', 'rolls', 'lifts', 'opens', 'tapers', 'great', 'part' ];
const WHOLE = new Set<keyof Stem>( [ 'form', 'line', 'copy', 'own', 'first', 'begin', 'many', 'trod', 'part' ] );
const AT = Object.fromEntries( ORDER.map( ( name, k ) => [ name, k ] ) ) as Record<keyof Stem, number>;

/** One energy, and what of it does not change: which of its event's shapes it is, how many lines that has and how long each is, how fast it leaves behind what does not cling to it, how high the ground is under it; the ways it goes, if those are not the lines; and it again as what gives its light. */
export interface Rooted { one: Holding; part: number; what: typeof wood; lines: number; far: ( line: number ) => number; carried: number; ground: number; trails: { points: Float32Array<ArrayBuffer>; ways: Ways } | null; lit: Holding }

/** And which one it is among all shapes just now, and where the first point of its ways lies among all of those. */
export interface Standing extends Rooted { form: number; trod: number }

/** Whether a shape moves on and leaves the stems behind it. */
export const isLeft = ( { what: { clings }, carried }: Pick<Rooted, 'what' | 'carried'> ): boolean => clings !== undefined && carried > 0.05;

/** How far the tip of a stem has come by a second (wood.wgsl `grownBy`). */
function comeBy( { begins, takes, reaches, ends }: Stem, time: number ): number {

	const part = Math.min( Math.max( ( time - begins ) / takes, 0 ), 1 );
	return reaches * ( ends > 0 ? part * ( 2 - part ) : part );

}

/** A stem that has set out, as all of it is that does not change; the same as the shader has it; and what stands on it at each place for a leaf, found when it is first asked for. */
interface Grown { stem: Stem; turn: number; told: Float32Array; leafed: Uint8Array }
const LEAF = 1, FLOWERS = 2, CURLS = 4, ENDS = 8, UNKNOWN = 255;

/** One place in a rope, where one stem grows after the other: how much of all ropes comes before it, 0 to 1; the second when the first sets out, how long it is from one to the next, and when all of them die and how long that takes; and the last few there have been. */
interface Slot { share: number; first: number; period: number; dies: number; withers: number; grows: ( turn: number, sets: number ) => Stem; kept: ( Grown | undefined )[] }

/** What is known of each energy: nothing of it hangs on the second. */
const slots = new WeakMap<Holding, readonly Slot[]>();
function slotsOf( root: Rooted ): readonly Slot[] {

	const { one, what: { ropes: many, twines, runners } } = root, known = slots.get( one ), ropes = Math.max( Math.round( many * ( one.of.much ?? 1 ) ), 1 );
	if ( known ) return known;
	const all = Array.from( { length: ropes * ( twines + runners ) }, ( _, n ) => slotOf( root, Math.floor( n / ( twines + runners ) ), ropes, n % ( twines + runners ) ) ).filter( ( slot ) => slot !== null );
	slots.set( one, all );
	return all;

}

function slotOf( root: Rooted, rope: number, ropes: number, member: number ): Slot | null {

	const { part, one, what, lines, far, carried, ground } = root, { shape: { round, ways }, size, course: { comes, goes }, begins, of: { seed } } = one, { twines, runners, pitch } = what, trails = root.trails?.ways;
	const runner = member >= twines, slot = rope * ( twines + runners ) + member, slow = Math.sqrt( size ), left = isLeft( root ), withers = what.withers * slow;
	const lot = Array.from( { length: 8 }, lots( 4 + slot * 7 + part * 1013 + seed * 7919 ) ), shared = Array.from( { length: 5 }, lots( rope * 31 + part * 977 + seed * 104729 ) );
	// a few are strong, wound of many and there first; most are thin, come later and run further out
	const { great = 0 } = what, strong = rope < great, late = ! strong && ropes - great > 1 ? ( rope - great ) / ( ropes - great - 1 ) : 0, inner = runner && what.winds ? 1 : late, bulk = strong ? 1 : ( great > 0 ? 0.6 : 1 ) * ( 1 + ( what.least - 1 ) * late ** 0.6 ), strands = Math.max( Math.round( twines * bulk ), 1 );
	if ( ! runner && member >= strands ) return null;
	const bold = what.thick * size * bulk, wound = strands > 1 ? what.loose * bold * 0.85 / Math.sin( Math.PI / strands ) : 0, share = ( rope * 0.618034 + 0.5 ) % 1;
	const first = ( comes.whole > 0 ? comes.due[ Math.floor( share * PARTS ) ] : 0 ) + ( ( strong ? 0.03 : 0.12 ) * lot[ 0 ] + ( left ? 0 : what.keeps * late ** 2 ) ) * slow, dies = begins + ( goes.whole > 0 ? goes.due[ Math.floor( lot[ 1 ] * 0.6 * PARTS ) ] : 1e6 );
	const reach = what.reaches * size * ( trails ? 1 : 0.72 + 0.4 * shared[ 0 ] ) * ( runner ? 0.9 : 1 ) * ( 0.92 + 0.08 * lot[ 2 ] ), lives = what.lives * slow * ( 0.75 + 0.5 * shared[ 1 ] );
	// where the shape moves on, a stem is one with its way and goes on as long as that does; else it comes to its end, dries after a while, and another grows elsewhere
	const takes = left ? 60 : 2 * reach / ( what.runs * slow );
	return { share: rope / ropes, first: begins + first, period: left ? Infinity : takes + lives + 0.4 * withers, dies, withers, kept: [], grows: ( turn, sets ) => {

		const from = ( shared[ 2 ] + turn * 0.381966 ) % 1, trail = trails && trails.first.length > 0 ? ( rope + turn * ropes ) % trails.first.length : - 1, line = Math.min( Math.floor( ( ( rope * 0.618034 + seed * 0.7548 + turn * 0.236068 ) % 1 ) * lines ), lines - 1 );
		const step = trails ? trails.step * size : 1, treads = trails && trail >= 0 ? trails.many[ trail ] - 1 : 0, long = treads > 0 ? treads * step : far( line ), reaches = left ? carried * takes : round && treads === 0 ? reach : Math.min( reach, long );
		return {
			form: 0, line, copy: Math.floor( lot[ 4 ] * ( ways?.length ?? 1 ) ), own: slot + turn * 4099,
			sets: what.sets ?? ( round ? from : from * Math.max( 1 - reaches / long, 0 ) ), along: left ? 0 : 1 / step, begins: sets, takes, reaches, ends: left ? 0 : 1, clings: ( what.clings ?? 1e6 ) * slow,
			thick: bold * ( runner ? 0.22 + 0.14 * lot[ 3 ] : strong ? 0.88 + 0.12 * lot[ 3 ] : 0.75 + 0.25 * lot[ 3 ] ),
			round: runner ? wound + ( 1.3 + lot[ 5 ] ) * bold : wound, turns: 2 * Math.PI / ( pitch * size ) * ( runner ? 0.55 + 0.5 * lot[ 6 ] : 1 ), phase: 2 * Math.PI * ( runner ? lot[ 7 ] : member / strands + shared[ 4 ] ),
			high: ( what.high - ( what.deep ?? 0 ) * ( 1 - inner ) ) * size + wound, strays: what.strays * size * ( runner ? 1.4 : 0.25 + 0.5 * inner ), crook: what.crook * size * ( runner ? 0.6 : 0.7 + 0.5 * bulk ),
			lives, withers, dies, gap: Math.min( pitch / 11, 0.05 ) * size, first: 0, begin: 0, many: 0,
			leafs: what.every * size * ( runner ? 1 : 1.6 ), long: what.leaf * size * ( strong ? 2 : 1 ), lies: what.lies, ground, sap: what.sap,
			winds: ( what.winds ?? 0 ) / size * lines * ( 0.75 + 0.5 * shared[ 3 ] ) * ( runner ? 1.7 : inner ), lags: left ? ( what.lags ?? 0 ) * slow * ( 0.7 * inner + 0.3 * lot[ 6 ] ) : 0,
			trod: treads > 0 ? trails!.first[ trail ] + 1 : 0, treads, rolls: what.rolls, lifts: what.lifts * size * ( 0.5 + lot[ 7 ] ), opens: what.opens * slow, tapers: what.tapers ?? 0.8, great: strong ? 1 : 0, part,
		};

	} };

}

/** The stem that grows in a place at one of its turns. */
function grownIn( slot: Slot, turn: number, sets: number ): Grown {

	const known = slot.kept[ turn % 4 ];
	if ( known?.turn === turn ) return known;
	const stem = slot.grows( turn, sets ), told = new Float32Array( STEM ), whole = new Uint32Array( told.buffer );
	ORDER.forEach( ( name, k ) => { ( WHOLE.has( name ) ? whole : told )[ k ] = stem[ name ]; } );
	return slot.kept[ turn % 4 ] = { stem, turn, told, leafed: new Uint8Array( stem.leafs > 0 ? Math.floor( stem.reaches / stem.leafs ) + 2 : 0 ).fill( UNKNOWN ) };

}

/** What stands at the `j`th place for a leaf on a stem: that, and a flower or a tendril beside some of them. */
function leafAt( { own, part, leafs, reaches, thick }: Stem, j: number, { bare, leafy = 1, least, blooms, tendrils, thick: thickest }: typeof wood, size: number ): number {

	const x = j * leafs / size, [ a, b ] = Array.from( { length: 2 }, lots( own * 13 + part ) );
	if ( x * size > leafy * reaches ) return ENDS;
	// (they stand together in some stretches, and others are bare: most of an old thick stem)
	const strong = Math.max( thick / ( thickest * size ) - least, 0 ), none = bare * ( 0.65 + 0.8 * strong );
	if ( 0.5 + 0.27 * ( Math.sin( 7.3 * x + 2 * Math.PI * a ) + Math.sin( 12.1 * x + 2 * Math.PI * b ) ) < none ) return 0;
	return LEAF + ( blooms > 0 && ( j * 5 + own * 3 ) % blooms === 0 ? FLOWERS : 0 ) + ( tendrils > 0 && ( j + own ) % tendrils === 0 ? CURLS : 0 );

}

/** Whole numbers one behind the other, in room that stays from one frame to the next. */
class Row {

	count = 0;
	private all = new Uint32Array( 1024 );

	/** Makes room for so many more, and says where they go. */
	private more( many: number ): number {

		const from = this.count, { all } = this;
		this.count += many;
		if ( this.count > all.length ) ( this.all = new Uint32Array( 2 * this.count ) ).set( all );
		return from;

	}

	fill( n: number, many: number ): void { const from = this.more( many ); this.all.fill( n, from, from + many ); }
	pair( a: number, b: number ): void { const from = this.more( 2 ); this.all[ from ] = a; this.all[ from + 1 ] = b; }
	get told(): Uint32Array<ArrayBuffer> { return this.all.subarray( 0, this.count ); }

}

/** The stems there are at a second, one behind the other, `STEM` numbers to one, and which of them each node is of; and each tendril, leaf and flower, two numbers to one: its stem, and which one it is on that. */
export class Growing {

	count = 0;
	readonly nodes = new Row();
	readonly tendrils = new Row();
	readonly leaves = new Row();
	readonly flowers = new Row();
	private stems = new Float32Array( 256 * STEM );
	private whole = new Uint32Array( this.stems.buffer );

	get told(): Float32Array<ArrayBuffer> { return this.stems.subarray( 0, this.count * STEM ); }

	/** Finds them. */
	at( all: readonly Standing[], time: number ): void {

		this.grown( all, time, 1 );
		const fits = Math.min( STEMS / this.count, NODES / this.nodes.count, 2 * TENDRILS / this.tendrils.count, 2 * LEAVES / this.leaves.count, 2 * TENDRILS / this.flowers.count );
		if ( fits < 1 ) this.grown( all, time, fits );

	}

	/** `fits`: of the ropes of each shape only so many, the strongest, if it is less than 1. */
	private grown( all: readonly Standing[], time: number, fits: number ): void {

		for ( const one of [ this, this.nodes, this.tendrils, this.leaves, this.flowers ] ) one.count = 0;
		for ( const root of all ) {

			if ( time < root.one.begins || time > root.one.over ) continue;
			for ( const slot of slotsOf( root ) ) {

				// (the one that is there, and the one before it, that may still be falling to pieces)
				const { first, period, dies, withers } = slot, last = Math.max( Math.floor( ( time - first ) / period ), 0 );
				for ( let turn = Math.max( last - 1, 0 ); turn <= last && slot.share < fits; turn ++ ) {

					const sets = first + ( turn > 0 ? turn * period : 0 );
					if ( time >= sets && sets <= dies && time <= dies + 1.7 * withers + FALLS ) this.put( grownIn( slot, turn, sets ), root, time );

				}

			}

		}

	}

	private put( { stem, told, leafed }: Grown, { form, trod, what, one: { size } }: Standing, time: number ): void {

		const { count, nodes, tendrils, leaves, flowers } = this, there = time < stem.dies + 1.7 * stem.withers, o = count * STEM;
		// (its nodes are kept from where it has not crumbled yet; one that has crumbled has none, but some of its leaves are still on their way down)
		const begin = Math.max( Math.floor( comeBy( stem, time - stem.lives - 1.3 * stem.withers ) / stem.gap ), 0 ), many = there ? Math.max( Math.floor( Math.max( comeBy( stem, time ) - stem.crook, 0 ) / stem.gap ) - begin, 0 ) + 1 + TIP : 0;
		if ( o + STEM > this.stems.length ) {

			const { stems } = this;
			( this.stems = new Float32Array( 2 * stems.length ) ).set( stems );
			this.whole = new Uint32Array( this.stems.buffer );

		}
		this.stems.set( told, o );
		this.whole[ o + AT.form ] = form;
		this.whole[ o + AT.first ] = nodes.count;
		this.whole[ o + AT.begin ] = begin;
		this.whole[ o + AT.many ] = many;
		if ( stem.trod > 0 ) this.whole[ o + AT.trod ] = trod + stem.trod;
		nodes.fill( count, many );
		// (soil flies where a great root breaks out of the ground)
		if ( there && stem.great > 0 && time < stem.begins + stem.takes + THROWN ) for ( let k = 0; k < CLODS; k ++ ) tendrils.pair( count + FLOWER, k );
		const kept = Math.max( Math.floor( comeBy( stem, time - stem.lives - 0.4 * stem.withers - FALLS ) / stem.leafs ), 0 ), until = stem.leafs > 0 ? Math.floor( comeBy( stem, time ) / stem.leafs ) : - 1;
		for ( let j = kept; j <= until; j ++ ) {

			const has = leafed[ j ] === UNKNOWN ? leafed[ j ] = leafAt( stem, j, what, size ) : leafed[ j ];
			if ( has & ENDS ) break;
			if ( has & LEAF ) leaves.pair( count, j );
			if ( has & FLOWERS ) flowers.pair( count + FLOWER, j );
			if ( has & CURLS && there ) tendrils.pair( count, j );

		}
		this.count ++;

	}

}
