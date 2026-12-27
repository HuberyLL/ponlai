// The ways that a discharge takes, grown once for each shape and then lit for a moment at a time (ThunderStrikes.ts).
//
// Air breaks down where the field is strongest, and that is before the tips of what has broken down already: so a
// discharge grows as a tree, never as a net, and the same law makes a stroke with a few limbs, a brush of a hundred hairs
// or a fern of frost, by how strongly it keeps to the best place (Niemeyer, Pietronero and Wiesmann, Fractal Dimension of
// Dielectric Breakdown, 1984). The field is summed up from what has grown so far, a charge at each knot, instead of being
// solved for on a grid (Kim, Sewall, Sud and Lin, Fast Simulation of Laplacian Growth, 2007).
//
// It grows over a cloud of knots strewn evenly: over a shape's own lines, so that it creeps over whatever the shape is and
// goes where that goes; or through the open air, for what leaps. What flows in from all its hairs runs together in its
// limbs and in its trunk, as in a river: so each stretch knows what part of all it carries.
import { lots, type Shape } from '../Shape.ts';

/** Knots strewn evenly, and those round each. `told`: what the shaders read of one, four numbers: a place in the open air, or which line of a shape it is on and how far along (then `at` is where that is at rest). */
export interface Cloud { count: number; at: Float32Array; off: Float32Array | null; along: Float32Array | null; told: Float32Array; near: Int32Array; gap: number; /** how sharp the shape is there: 0 flat, 1 a tip */ sharp: Float32Array }
/** Of all stretches those that are one tree's: the largest first, so that a part of them is the same tree with fewer hairs. `thins`: how many of them carry at least a half of all, a quarter, and so on, the trunk's own counted always. `long`: how far it is to its farthest tip along it, and `reach`: how far off that is, metres. */
export interface Tree { root: number; tip: number; first: number; count: number; thins: readonly number[]; long: number; reach: number; /** the knots of its trunk, from its root on */ way: readonly number[] }

/** How one grows: how many stretches, how strongly it keeps to the best place (a whole number), how much rather it goes one way (`toward`: that way; without, the way the shape's lines go, or against it if below 0), how straight it goes on, how many of a knot's neighbours may be its own, and how far off its root it has done, metres. */
export interface Growth { many: number; keeps: number; drawn: number; straight: number; toward?: readonly [ number, number, number ]; crowded: number; until?: number }

/** Neighbours a knot knows of. */
const NEAR = 14;
/** Numbers to a stretch: from which knot to which, a number of its own, whether the trunk; what part of the whole it carries at either end; how far from the root either end is, metres. */
export const STRETCH = 8;

/** How far one knot is from another. (Written out: it is asked for some hundred thousand times.) */
function apart( at: Float32Array, n: number, m: number ): number {

	const x = at[ n * 3 ] - at[ m * 3 ], y = at[ n * 3 + 1 ] - at[ m * 3 + 1 ], z = at[ n * 3 + 2 ] - at[ m * 3 + 2 ];
	return Math.sqrt( x * x + y * y + z * z );

}

const cellsOf = ( gap: number ) => ( x: number, y: number, z: number ): number => ( Math.imul( Math.floor( x / gap ), 73856093 ) ^ Math.imul( Math.floor( y / gap ), 19349663 ) ^ Math.imul( Math.floor( z / gap ), 83492791 ) ) | 0;

/** Keeps of places that come one after another those that have none within `gap`, and finds the neighbours of each. */
function strewn( gap: number, most: number, tries: number, next: () => { at: readonly number[]; off?: readonly number[]; along?: readonly number[]; told: readonly number[] } ): Cloud {

	const cell = cellsOf( gap ), own = new Map<number, number[]>(), at: number[] = [], off: number[] = [], along: number[] = [], told: number[] = [];
	/** calls for all knots in the cells round a place */
	const round = ( [ x, y, z ]: readonly number[], far: number, call: ( n: number ) => boolean | void ): boolean => {

		for ( let i = - far; i <= far; i ++ ) for ( let j = - far; j <= far; j ++ ) for ( let k = - far; k <= far; k ++ ) for ( const n of own.get( cell( x + i * gap, y + j * gap, z + k * gap ) ) ?? [] ) if ( call( n ) ) return true;
		return false;

	};
	const from = ( n: number, p: readonly number[] ) => Math.sqrt( ( at[ n * 3 ] - p[ 0 ] ) ** 2 + ( at[ n * 3 + 1 ] - p[ 1 ] ) ** 2 + ( at[ n * 3 + 2 ] - p[ 2 ] ) ** 2 );
	for ( let t = 0; t < tries && at.length < most * 3; t ++ ) {

		const one = next();
		if ( round( one.at, 1, ( n ) => from( n, one.at ) < gap ) ) continue;
		const key = cell( ...one.at as [ number, number, number ] ), there = own.get( key );
		if ( there ) there.push( at.length / 3 ); else own.set( key, [ at.length / 3 ] );
		at.push( ...one.at );
		told.push( ...one.told );
		if ( one.off ) off.push( ...one.off );
		if ( one.along ) along.push( ...one.along );

	}
	const count = at.length / 3, near = new Int32Array( count * NEAR ).fill( - 1 ), sharp = new Float32Array( count );
	for ( let n = 0; n < count; n ++ ) {

		const p = at.slice( n * 3, n * 3 + 3 ), found: [ number, number ][] = [], seen = new Set<number>();
		round( p, 2, ( m ) => {

			if ( m === n || seen.has( m ) ) return;
			seen.add( m );
			const far = from( m, p );
			// (not through what is thin to its other side)
			if ( far < 2 * gap && ! ( off.length && off[ n * 3 ] * off[ m * 3 ] + off[ n * 3 + 1 ] * off[ m * 3 + 1 ] + off[ n * 3 + 2 ] * off[ m * 3 + 2 ] < - 0.3 ) ) found.push( [ far, m ] );

		} );
		found.sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] );
		found.slice( 0, NEAR ).forEach( ( [ , m ], k ) => { near[ n * NEAR + k ] = m; } );
		// (how far all its neighbours lie to one side of it)
		const all = Math.max( Math.min( found.length, NEAR ), 1 ), aside = [ 0, 1, 2 ].map( ( a ) => found.slice( 0, NEAR ).reduce( ( sum, [ far, m ] ) => sum + ( at[ m * 3 + a ] - p[ a ] ) / far, 0 ) / all );
		sharp[ n ] = Math.min( 1, Math.hypot( ...aside ) * 1.4 );

	}
	return { count, at: Float32Array.from( at ), off: off.length ? Float32Array.from( off ) : null, along: along.length ? Float32Array.from( along ) : null, told: Float32Array.from( told ), near, gap, sharp };

}

/** Knots over a shape's skin, a few fingers apart: wherever its lines are, as it is halfway through its moments, but for what lies inside, with more of it farther out. */
export function over( { at, off, long, moments = 1 }: Shape, gap: number, most: number ): Cloud {

	const lot = lots( 17 ), lines = at.length / 3 / long / moments, moment = ( moments >> 1 ) * lines * long;
	const all = strewn( gap, most, 12 * most, () => {

		const line = Math.min( Math.floor( lot() * lines ), lines - 1 ), along = lot(), x = along * ( long - 1 ), i = Math.min( Math.floor( x ), long - 2 ), t = x - i, a = ( moment + line * long + i ) * 3, mix = ( of: Float32Array ) => [ 0, 1, 2 ].map( ( k ) => of[ a + k ] + ( of[ a + 3 + k ] - of[ a + k ] ) * t );
		const goes = [ 0, 1, 2 ].map( ( k ) => at[ a + 3 + k ] - at[ a + k ] ), far = Math.max( Math.hypot( ...goes ), 1e-9 );
		return { at: mix( at ), off: mix( off ), along: goes.map( ( v ) => v / far ), told: [ line, along, 0, 0 ] };

	} );
	const of = ( list: Float32Array, n: number, many = 3 ) => Array.from( list.subarray( n * many, n * many + many ) ), outside: number[] = [];
	for ( let n = 0; n < all.count; n ++ ) {

		const p = of( all.at, n ), way = of( all.off!, n );
		let out = 0;
		for ( let k = 0; k < NEAR; k ++ ) {

			const m = all.near[ n * NEAR + k ];
			if ( m < 0 ) continue;
			const goes = of( all.at, m ).map( ( v, a ) => v - p[ a ] );
			if ( goes[ 0 ] * way[ 0 ] + goes[ 1 ] * way[ 1 ] + goes[ 2 ] * way[ 2 ] > 0.6 * Math.hypot( ...goes ) ) out ++;

		}
		if ( out < 2 ) outside.push( n );

	}
	const kept = new Set( outside ), seen = new Set<number>(), whole: number[] = [];
	for ( const n of outside ) {

		// (bits that hang on nothing are no part of it: a discharge there would hang in the air)
		if ( seen.has( n ) ) continue;
		const own = [ n ];
		seen.add( n );
		for ( let i = 0; i < own.length; i ++ ) for ( const m of all.near.subarray( own[ i ] * NEAR, own[ i ] * NEAR + NEAR ) ) if ( m >= 0 && kept.has( m ) && ! seen.has( m ) ) { seen.add( m ); own.push( m ); }
		if ( own.length > Math.min( 40, 0.1 * outside.length ) ) whole.push( ...own );

	}
	let k = 0;
	const cloud = strewn( gap, most, whole.length, () => { const n = whole[ k ++ ]; return { at: of( all.at, n ), off: of( all.off!, n ), along: of( all.along!, n ), told: of( all.told, n, 4 ) }; } );
	// (lines that lie side by side now and draw apart at another moment, as those of two feathers do, are not one skin)
	const { told, near } = cloud, between = ( now: number, one: number, other: number, i: number ) => apart( at, ( now * lines + one ) * long + i, ( now * lines + other ) * long + i ), often = moments > 1 ? [ 0.12, 0.3, 0.7, 0.88 ].map( ( part ) => Math.floor( part * moments ) ) : [];
	for ( let i = 0; i < near.length; i ++ ) if ( near[ i ] >= 0 ) {

		const n = Math.floor( i / NEAR ) * 4, one = told[ n ], other = told[ near[ i ] * 4 ], where = Math.round( told[ n + 1 ] * ( long - 1 ) );
		if ( one !== other && often.some( ( now ) => Math.abs( between( now, one, other, where ) - between( moments >> 1, one, other, where ) ) > 4 * gap ) ) near[ i ] = - 1;

	}
	return cloud;

}

/** Knots in the open air, for what leaps from 0 up to about 1: far more room than it needs, so that nothing but its own field bends it. `slim`: how wide that is, over how high. */
export function above( slim: number, gap: number, most: number, seed: number ): Cloud {

	const lot = lots( seed );
	let first = true;
	return strewn( gap, most, 6 * most, () => {

		const y = 1.3 * Math.cbrt( lot() ) - 0.02, far = ( 0.05 + slim * Math.max( y, 0 ) ) * Math.sqrt( lot() ), a = 2 * Math.PI * lot(), at = first ? [ 0, 0, 0 ] : [ Math.cos( a ) * far, y, Math.sin( a ) * far ];
		first = false;
		return { at, told: [ ...at, 0 ] };

	} );

}

/** Grows one tree over a cloud from a knot on, and adds its stretches to a list. */
export function branched( cloud: Cloud, root: number, { many, keeps, drawn, straight, toward, crowded, until = Infinity }: Growth, lot: () => number, list: number[] ): Tree {

	const { at, along, near, gap } = cloud, grown = [ root ], parent = new Map<number, number>( [ [ root, - 1 ] ] ), edge: number[] = [], field: number[] = [], luck: number[] = [], odds: number[] = [], beside = new Map<number, number>(), where = new Map<number, number>();
	const far = ( n: number, m: number ) => apart( at, n, m );
	/** the way from one knot to another against one that is told, from - 1 to 1 */
	const with_ = ( n: number, m: number, x: number, y: number, z: number ) => ( ( at[ m * 3 ] - at[ n * 3 ] ) * x + ( at[ m * 3 + 1 ] - at[ n * 3 + 1 ] ) * y + ( at[ m * 3 + 2 ] - at[ n * 3 + 2 ] ) * z ) / Math.max( far( n, m ), 1e-9 );
	/** what the charge at one knot leaves of the field at another */
	const leaves = ( n: number, m: number ) => 1 - 0.5 * gap / Math.max( far( n, m ), 0.5 * gap );
	const drop = ( i: number ) => {

		where.delete( edge[ i ] );
		for ( const list of [ edge, field, luck ] ) { const last = list.pop()!; if ( i < list.length ) list[ i ] = last; }
		if ( i < edge.length ) where.set( edge[ i ], i );

	};
	const joins = ( n: number ) => {

		for ( let i = 0; i < edge.length; i ++ ) field[ i ] += leaves( n, edge[ i ] );
		for ( let k = 0; k < NEAR; k ++ ) {

			const m = near[ n * NEAR + k ];
			if ( m < 0 || parent.has( m ) ) continue;
			const by = ( beside.get( m ) ?? 0 ) + 1, i = where.get( m );
			beside.set( m, by );
			if ( by > crowded ) { if ( i !== undefined ) drop( i ); continue; }
			if ( i !== undefined ) continue;
			const [ x, y, z ] = toward ?? ( along ? [ along[ m * 3 ], along[ m * 3 + 1 ], along[ m * 3 + 2 ] ] : [ 0, 1, 0 ] ), p = parent.get( n )!, d = p < 0 ? 1 : 1 / Math.max( far( p, n ), 1e-9 );
			// (it goes on rather the way it came: long straight parts and now and then a sharp turn, and limbs that leave at a narrow angle)
			const on = p < 0 ? 1 : 0.5 + 0.5 * with_( n, m, ( at[ n * 3 ] - at[ p * 3 ] ) * d, ( at[ n * 3 + 1 ] - at[ p * 3 + 1 ] ) * d, ( at[ n * 3 + 2 ] - at[ p * 3 + 2 ] ) * d );
			where.set( m, edge.length );
			edge.push( m );
			luck.push( ( 0.25 + 1.5 * lot() ) * Math.max( 1 + drawn * with_( root, m, x, y, z ), 0.02 ) ** 3 * Math.max( on, 0.05 ) ** straight );
			// (what has grown long ago is far off, where the field is smooth: a few of its charges stand for all)
			const step = Math.ceil( grown.length / 48 );
			let sum = 0, asked = 0;
			for ( let g = grown.length - 1; g >= 0; g -= step, asked ++ ) sum += leaves( grown[ g ], m );
			field.push( sum * grown.length / asked );

		}

	};
	joins( root );
	while ( grown.length <= many && edge.length > 0 && far( grown[ grown.length - 1 ], root ) < until ) {

		let low = Infinity, high = - Infinity, i = 0;
		for ( const v of field ) { if ( v < low ) low = v; if ( v > high ) high = v; }
		const wide = 1 / Math.max( high - low, 1e-9 );
		let sum = 0;
		for ( let k = 0; k < edge.length; k ++ ) {

			const good = ( field[ k ] - low ) * wide + 1e-3;
			let by = luck[ k ];
			for ( let times = 0; times < keeps; times ++ ) by *= good;
			odds[ k ] = sum += by;

		}
		const pick = lot() * sum;
		while ( i < edge.length - 1 && odds[ i ] < pick ) i ++;
		// (it goes on from the neighbour from which it has to bend least)
		const m = edge[ i ];
		let best = - 1, well = - Infinity;
		for ( let k = 0; k < NEAR; k ++ ) {

			const n = near[ m * NEAR + k ];
			if ( n < 0 || ! parent.has( n ) ) continue;
			const p = parent.get( n )!, d = p < 0 ? 1 : Math.max( far( p, n ), 1e-9 ), good = ( p < 0 ? 1 : with_( n, m, ( at[ n * 3 ] - at[ p * 3 ] ) / d, ( at[ n * 3 + 1 ] - at[ p * 3 + 1 ] ) / d, ( at[ n * 3 + 2 ] - at[ p * 3 + 2 ] ) / d ) ) - 0.5 * far( n, m ) / gap;
			if ( good > well ) { well = good; best = n; }

		}
		drop( i );
		if ( best < 0 ) continue;
		parent.set( m, best );
		grown.push( m );
		joins( m );

	}
	return told( cloud, grown, parent, lot, list );

}

/** Writes down what has grown: from its tips back, what each stretch carries, and from its root on, how far it is there. */
function told( { at }: Cloud, grown: readonly number[], parent: ReadonlyMap<number, number>, lot: () => number, list: number[] ): Tree {

	const [ root, ...others ] = grown, all = grown.length, carries = new Map( grown.map( ( n ) => [ n, 1 ] ) ), long = new Map( [ [ root, 0 ] ] ), trunk = new Set<number>(), heir = new Map<number, number>();
	const far = ( n: number, m: number ) => apart( at, n, m );
	for ( const n of [ ...others ].reverse() ) { const p = parent.get( n )!; carries.set( p, carries.get( p )! + carries.get( n )! ); }
	let tip = root;
	for ( const n of others ) {

		const p = parent.get( n )!;
		long.set( n, long.get( p )! + far( n, p ) );
		if ( far( n, root ) > far( tip, root ) ) tip = n;

	}
	const way = [ root ];
	for ( let n = tip; n !== root; n = parent.get( n )! ) { trunk.add( n ); way.splice( 1, 0, n ); }
	// (the largest limb goes on as wide as what it comes from; the others begin as narrow as they are)
	for ( const n of others ) { const p = parent.get( n )!, h = heir.get( p ); if ( h === undefined || trunk.has( n ) || ( ! trunk.has( h ) && carries.get( n )! > carries.get( h )! ) ) heir.set( p, n ); }
	const first = list.length / STRETCH;
	for ( const n of others.sort( ( a, b ) => Number( trunk.has( b ) ) - Number( trunk.has( a ) ) || carries.get( b )! - carries.get( a )! || a - b ) ) {

		const p = parent.get( n )!, own = carries.get( n )! / all;
		list.push( p, n, Math.floor( lot() * 65536 ), trunk.has( n ) ? 1 : 0, heir.get( p ) === n ? carries.get( p )! / all : own, own, long.get( p )!, long.get( n )! );

	}
	const thins = Array.from( { length: 10 }, ( _, k ) => others.filter( ( n ) => trunk.has( n ) || carries.get( n )! / all >= 0.5 ** ( k + 1 ) ).length );
	return { root, tip, first, count: others.length, thins, long: Math.max( ...long.values() ), reach: far( root, tip ), way };

}

/** The easiest ways from a knot to all others, `hard` telling how hard it is to pass one: how far it is to each that way, and from which one comes to it; the last that is come to, and how many are. */
function easiest( { count, at, near, gap }: Cloud, from: number, hard: ( n: number ) => number ): { long: Float32Array; by: Int32Array; last: number; met: number } {

	// (sorted roughly, by a third of a gap: what comes a little too late is put right when it does)
	const long = new Float32Array( count ).fill( Infinity ), by = new Int32Array( count ).fill( - 1 ), shelves: number[][] = [ [ from ] ], done = new Uint8Array( count );
	let last = from, met = 0;
	long[ from ] = 0;
	for ( let shelf = 0; shelf < shelves.length; shelf ++ ) for ( const n of shelves[ shelf ] ?? [] ) {

		if ( done[ n ] ) continue;
		done[ n ] = 1;
		met ++;
		last = n;
		for ( let k = 0; k < NEAR; k ++ ) {

			const m = near[ n * NEAR + k ];
			if ( m < 0 || done[ m ] ) continue;
			const way = long[ n ] + apart( at, n, m ) * hard( m );
			if ( way >= long[ m ] ) continue;
			long[ m ] = way;
			by[ m ] = n;
			( shelves[ Math.max( Math.floor( 3 * way / gap ), shelf ) ] ??= [] ).push( m );

		}

	}
	return { long, by, last, met };

}

const back = ( by: Int32Array, to: number ): number[] => { const way = [ to ]; while ( by[ way[ way.length - 1 ] ] >= 0 ) way.push( by[ way[ way.length - 1 ] ] ); return way.reverse(); };

/** The two knots of a cloud that are farthest from each other over it, the first where its lines begin. */
export function ends( cloud: Cloud ): [ number, number ] {

	const { count, along, at } = cloud, even = () => 1;
	let most = easiest( cloud, 0, even );
	for ( const n of [ count >> 2, count >> 1, 3 * count >> 2 ] ) { const other = easiest( cloud, n, even ); if ( other.met > most.met ) most = other; }
	const a = most.last, { last: b, by } = easiest( cloud, a, even ), way = back( by, b );
	const goes = along ? way.slice( 1 ).reduce( ( sum, n, i ) => sum + [ 0, 1, 2 ].reduce( ( s, k ) => s + along[ n * 3 + k ] * ( at[ n * 3 + k ] - at[ way[ i ] * 3 + k ] ), 0 ), 0 ) : 1;
	return goes < 0 ? [ b, a ] : [ a, b ];

}

/** One arc from one end of a cloud to the other: the easiest way where it is by chance hard or easy to pass each knot, so that it is as crooked as a discharge and yet goes where the shape goes. Where the shape closes on itself it comes back the other way. */
export function spined( cloud: Cloud, [ a, b ]: readonly [ number, number ], lot: () => number, list: number[] ): Tree {

	const { count, at } = cloud, hard = Float32Array.from( { length: count }, () => 0.3 + 3 * lot() ** 3 ), there = easiest( cloud, a, ( n ) => hard[ n ] ), out = back( there.by, b ), far = out.map( () => 0 );
	for ( let i = 1; i < out.length; i ++ ) far[ i ] = far[ i - 1 ] + apart( at, out[ i - 1 ], out[ i ] );
	const all = far[ out.length - 1 ], posts = out.filter( ( _, i ) => i % 3 === 0 && Math.abs( far[ i ] / all - 0.5 ) < 0.28 ), shut = Uint8Array.from( { length: count }, ( _, n ) => posts.some( ( p ) => apart( at, n, p ) < 0.14 * all ) ? 1 : 0 );
	const home = easiest( cloud, b, ( n ) => hard[ n ] * ( shut[ n ] ? 40 : 1 ) ), way = home.long[ a ] < 3 * there.long[ b ] ? [ ...out, ...back( home.by, a ).slice( 1 ) ] : out, first = list.length / STRETCH;
	let long = 0;
	for ( let i = 1; i < way.length; i ++ ) {

		const far = apart( at, way[ i - 1 ], way[ i ] );
		list.push( way[ i - 1 ], way[ i ], Math.floor( lot() * 65536 ), 1, 1, 1, long, long + far );
		long += far;

	}
	return { root: a, tip: b, first, count: way.length - 1, thins: [ way.length - 1 ], long, reach: apart( at, a, b ), way };

}
