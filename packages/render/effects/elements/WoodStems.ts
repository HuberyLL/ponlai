// Which stems of wood there are at a second, and what grows on each: how thick it is, when it sets out and when it dies, and
// how many of its nodes, leaves, tendrils and flowers are there just then. Where all of that is, the shaders find (woodgrows.wgsl).
import { PARTS } from '../Course.ts';
import type { Holding } from '../Held.ts';
import { lots } from '../Shape.ts';
import type { wood } from './Wood.ts';
import type { Ways } from './WoodWays.ts';

/** The most stems, nodes, tendrils and leaves there are at a time. */
export const STEMS = 1024, NODES = 32768, TENDRILS = 1024, LEAVES = 8192;
/** Numbers to a stem: those below, and what fills it up to a multiple of four. */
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
	trod: number; treads: number; rolls: number; lifts: number; opens: number; tapers: number; great: number;
}
const ORDER: readonly ( keyof Stem )[] = [ 'form', 'line', 'copy', 'own', 'sets', 'along', 'begins', 'takes', 'reaches', 'ends', 'clings', 'thick', 'round', 'turns', 'phase', 'high', 'strays', 'crook', 'lives', 'withers', 'dies', 'gap', 'first', 'begin', 'many', 'leafs', 'long', 'lies', 'ground', 'sap', 'winds', 'lags', 'trod', 'treads', 'rolls', 'lifts', 'opens', 'tapers', 'great' ];
const WHOLE = new Set<keyof Stem>( [ 'form', 'line', 'copy', 'own', 'first', 'begin', 'many', 'trod' ] );

/** One energy, and what of it does not change: how many lines its shape has and how long each is, how fast the shape leaves behind what does not cling to it, how high the ground is under it; the ways it goes, if those are not the lines, and where the first of them lies among all; and it again as what gives its light. */
export interface Rooted { form: number; one: Holding; what: typeof wood; lines: number; far: ( line: number ) => number; carried: number; ground: number; trails: Ways | null; lit: Holding }

/** Whether a shape moves on and leaves the stems behind it. */
export const isLeft = ( { what: { clings }, carried }: Pick<Rooted, 'what' | 'carried'> ): boolean => clings !== undefined && carried > 0.05;

/** The stems, one behind the other, and which of them each node is of; and each tendril, leaf and flower, two numbers to one: its stem, and which one it is on that. */
export interface Growing { stems: Float32Array<ArrayBuffer>; count: number; nodes: number[]; tendrils: number[]; leaves: number[]; flowers: number[] }

export function growing( all: readonly Rooted[], time: number ): Growing {

	const stems = new Float32Array( STEMS * STEM ), whole = new Uint32Array( stems.buffer ), grown: Growing = { stems, count: 0, nodes: [], tendrils: [], leaves: [], flowers: [] };
	for ( const root of all ) {

		const { one, what } = root, { size, begins, over } = one, ropes = Math.max( Math.round( what.ropes * ( one.of.much ?? 1 ) ), 1 );
		if ( time < begins || time > over ) continue;
		for ( let rope = 0; rope < ropes; rope ++ ) for ( let member = 0; member < what.twines + what.runners; member ++ ) for ( const stem of stemsOf( root, time, rope, ropes, member ) ) {

			if ( grown.count >= STEMS ) return grown;
			// (one that has crumbled has no nodes any more, but some of its leaves are still on their way down)
			const there = time < stem.dies + 1.7 * stem.withers && grown.nodes.length + stem.many <= NODES;
			stem.first = grown.nodes.length;
			if ( ! there ) stem.many = 0;
			ORDER.forEach( ( name, k ) => { ( WHOLE.has( name ) ? whole : stems )[ grown.count * STEM + k ] = stem[ name ]; } );
			for ( let k = 0; k < stem.many; k ++ ) grown.nodes.push( grown.count );
			// (soil flies where a great root breaks out of the ground)
			if ( there && stem.great > 0 && time < stem.begins + stem.takes + THROWN ) for ( let k = 0; k < CLODS && grown.tendrils.length < TENDRILS * 2; k ++ ) grown.tendrils.push( grown.count + FLOWER, k );
			dressed( grown, stem, what, size, there, time );
			grown.count ++;

		}

	}
	return grown;

}

/** How far the tip of a stem has come by a second (wood.wgsl `grownBy`). */
function comeBy( { begins, takes, reaches, ends }: Stem, time: number ): number {

	const part = Math.min( Math.max( ( time - begins ) / takes, 0 ), 1 );
	return reaches * ( ends > 0 ? part * ( 2 - part ) : part );

}

/** A stem of a rope: the one that is there at a second, and the one before it, that may still be falling to pieces. */
function stemsOf( root: Rooted, time: number, rope: number, ropes: number, member: number ): Stem[] {

	const { form, one, what, trails, lines, far, carried, ground } = root, { shape: { round, ways }, size, course: { comes, goes }, begins, of: { seed } } = one, { twines, runners, pitch } = what;
	const runner = member >= twines, slot = rope * ( twines + runners ) + member, slow = Math.sqrt( size ), left = isLeft( root ), withers = what.withers * slow;
	const lot = Array.from( { length: 8 }, lots( 4 + slot * 7 + form * 1013 + seed * 7919 ) ), shared = Array.from( { length: 5 }, lots( rope * 31 + form * 977 + seed * 104729 ) );
	// a few are strong, wound of many and there first; most are thin, come later and run further out
	const { great = 0 } = what, strong = rope < great, late = ! strong && ropes - great > 1 ? ( rope - great ) / ( ropes - great - 1 ) : 0, inner = runner && what.winds ? 1 : late, bulk = strong ? 1 : ( great > 0 ? 0.6 : 1 ) * ( 1 + ( what.least - 1 ) * late ** 0.6 ), strands = Math.max( Math.round( twines * bulk ), 1 );
	if ( ! runner && member >= strands ) return [];
	const bold = what.thick * size * bulk, wound = strands > 1 ? what.loose * bold * 0.85 / Math.sin( Math.PI / strands ) : 0, share = ( rope * 0.618034 + 0.5 ) % 1;
	const first = ( comes.whole > 0 ? comes.due[ Math.floor( share * PARTS ) ] : 0 ) + ( ( strong ? 0.03 : 0.12 ) * lot[ 0 ] + ( left ? 0 : what.keeps * late ** 2 ) ) * slow, dies = begins + ( goes.whole > 0 ? goes.due[ Math.floor( lot[ 1 ] * 0.6 * PARTS ) ] : 1e6 );
	const reach = what.reaches * size * ( trails ? 1 : 0.72 + 0.4 * shared[ 0 ] ) * ( runner ? 0.9 : 1 ) * ( 0.92 + 0.08 * lot[ 2 ] ), lives = what.lives * slow * ( 0.75 + 0.5 * shared[ 1 ] );
	// where the shape moves on, a stem is one with its way and goes on as long as that does; else it comes to its end, dries after a while, and another grows elsewhere
	const takes = left ? 60 : 2 * reach / ( what.runs * slow ), period = left ? Infinity : takes + lives + 0.4 * withers, last = left ? 0 : Math.max( Math.floor( ( time - begins - first ) / period ), 0 );
	return ( last > 0 ? [ last - 1, last ] : [ last ] ).flatMap( ( turn ) => {

		const sets = begins + first + ( turn > 0 ? turn * period : 0 );
		if ( time < sets || sets > dies || time > dies + 1.7 * withers + FALLS ) return [];
		const from = ( shared[ 2 ] + turn * 0.381966 ) % 1, trail = trails && trails.first.length > 0 ? ( rope + turn * ropes ) % trails.first.length : - 1, line = Math.min( Math.floor( ( ( rope * 0.618034 + seed * 0.7548 + turn * 0.236068 ) % 1 ) * lines ), lines - 1 );
		const step = trails ? trails.step * size : 1, treads = trails && trail >= 0 ? trails.many[ trail ] - 1 : 0, long = treads > 0 ? treads * step : far( line ), reaches = left ? carried * takes : round && treads === 0 ? reach : Math.min( reach, long );
		const stem: Stem = {
			form, line, copy: Math.floor( lot[ 4 ] * ( ways?.length ?? 1 ) ), own: slot + turn * 4099,
			sets: what.sets ?? ( round ? from : from * Math.max( 1 - reaches / long, 0 ) ), along: left ? 0 : 1 / step, begins: sets, takes, reaches, ends: left ? 0 : 1, clings: ( what.clings ?? 1e6 ) * slow,
			thick: bold * ( runner ? 0.22 + 0.14 * lot[ 3 ] : strong ? 0.88 + 0.12 * lot[ 3 ] : 0.75 + 0.25 * lot[ 3 ] ),
			round: runner ? wound + ( 1.3 + lot[ 5 ] ) * bold : wound, turns: 2 * Math.PI / ( pitch * size ) * ( runner ? 0.55 + 0.5 * lot[ 6 ] : 1 ), phase: 2 * Math.PI * ( runner ? lot[ 7 ] : member / strands + shared[ 4 ] ),
			high: ( what.high - ( what.deep ?? 0 ) * ( 1 - inner ) ) * size + wound, strays: what.strays * size * ( runner ? 1.4 : 0.25 + 0.5 * inner ), crook: what.crook * size * ( runner ? 0.6 : 0.7 + 0.5 * bulk ),
			lives, withers, dies, gap: Math.min( pitch / 11, 0.05 ) * size, first: 0, begin: 0, many: 0,
			leafs: what.every * size * ( runner ? 1 : 1.6 ), long: what.leaf * size * ( strong ? 2 : 1 ), lies: what.lies, ground, sap: what.sap,
			winds: ( what.winds ?? 0 ) / size * lines * ( 0.75 + 0.5 * shared[ 3 ] ) * ( runner ? 1.7 : inner ), lags: left ? ( what.lags ?? 0 ) * slow * ( 0.7 * inner + 0.3 * lot[ 6 ] ) : 0,
			trod: treads > 0 ? trails!.first[ trail ] + 1 : 0, treads, rolls: what.rolls, lifts: what.lifts * size * ( 0.5 + lot[ 7 ] ), opens: what.opens * slow, tapers: what.tapers ?? 0.8, great: strong ? 1 : 0,
		};
		// (its nodes are kept from where it has not crumbled yet)
		stem.begin = Math.max( Math.floor( comeBy( stem, time - lives - 1.3 * withers ) / stem.gap ), 0 );
		stem.many = Math.max( Math.floor( Math.max( comeBy( stem, time ) - stem.crook, 0 ) / stem.gap ) - stem.begin, 0 ) + 1 + TIP;
		return [ stem ];

	} );

}

/** Puts the leaves of a stem with those there are, and the tendrils and flowers that come beside some of them. */
function dressed( { count, tendrils, leaves, flowers }: Growing, stem: Stem, { every, bare, leafy = 1, least, blooms, tendrils: curls, thick }: typeof wood, size: number, there: boolean, time: number ): void {

	if ( every <= 0 ) return;
	const kept = Math.max( Math.floor( comeBy( stem, time - stem.lives - 0.4 * stem.withers - FALLS ) / stem.leafs ), 0 ), until = Math.floor( comeBy( stem, time ) / stem.leafs ), [ a, b ] = Array.from( { length: 2 }, lots( stem.own * 13 + stem.form ) );
	// (they stand together in some stretches, and others are bare: most of an old thick stem)
	const strong = Math.max( stem.thick / ( thick * size ) - least, 0 ), none = bare * ( 0.65 + 0.8 * strong );
	for ( let j = kept; j <= until && leaves.length < LEAVES * 2; j ++ ) {

		const x = j * stem.leafs / size;
		if ( x * size > leafy * stem.reaches ) break;
		if ( 0.5 + 0.27 * ( Math.sin( 7.3 * x + 2 * Math.PI * a ) + Math.sin( 12.1 * x + 2 * Math.PI * b ) ) < none ) continue;
		leaves.push( count, j );
		if ( blooms > 0 && ( j * 5 + stem.own * 3 ) % blooms === 0 && flowers.length < TENDRILS * 2 ) flowers.push( count + FLOWER, j );
		if ( curls > 0 && there && ( j + stem.own ) % curls === 0 && tendrils.length < TENDRILS * 2 ) tendrils.push( count, j );

	}

}
