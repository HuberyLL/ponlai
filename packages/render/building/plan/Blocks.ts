// What most buildings of a city are put together of, each a skeleton: storeys of walls and floors one on the
// other, frames in a grid, a skin of glass hung before floors, halls of portal frames, a pitched roof over
// walls, and what is set on a side of any of them: a balcony, a gallery, a canopy.
//
// Each takes an outline that goes round as `rectangle` does and has as many sides as one likes. `moved` turns
// and shifts what comes out, `together` joins it with the next.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { walledIn } from './Boxes.ts';
import { type Front, type Opening, gridded, parted } from './Front.ts';
import { type Corner, type Rise, heightOf, roofOver } from './Roof.ts';
import { type Floor, type Skeleton, bones, together } from './Skeleton.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** An outline drawn in by so much, or out by less than 0. */
export function insetBy( corners: readonly Corner[], by: number ): Corner[] {

	const n = corners.length, away = corners.map( ( [ x, z ], i ): Corner => { const [ u, v ] = corners[ ( i + 1 ) % n ], l = Math.hypot( u - x, v - z ); return [ - ( v - z ) / l, ( u - x ) / l ]; } );
	return corners.map( ( [ x, z ], i ): Corner => { const a = away[ ( i + n - 1 ) % n ], b = away[ i ], k = by / ( 1 + a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] ); return [ x - k * ( a[ 0 ] + b[ 0 ] ), z - k * ( a[ 1 ] + b[ 1 ] ) ]; } );

}
/** An outline whose corner `which` is rounded: `n` short sides in the place of one point. Its other sides keep their numbers up to that corner, and those after it move on by `n`. */
export function roundedAt( corners: readonly Corner[], which: number, radius: number, n = 7 ): Corner[] {

	const m = corners.length, p = corners[ which ], [ a, b ] = [ corners[ ( which + m - 1 ) % m ], corners[ ( which + 1 ) % m ] ].map( ( q ): Corner => { const l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); return [ ( q[ 0 ] - p[ 0 ] ) / l, ( q[ 1 ] - p[ 1 ] ) / l ]; } ), half = Math.acos( a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] ) / 2, back = radius / Math.tan( half ), far = radius / Math.sin( half ), l = Math.hypot( a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ] ), c: Corner = [ p[ 0 ] + ( a[ 0 ] + b[ 0 ] ) / l * far, p[ 1 ] + ( a[ 1 ] + b[ 1 ] ) / l * far ];
	const from = Math.atan2( p[ 1 ] + a[ 1 ] * back - c[ 1 ], p[ 0 ] + a[ 0 ] * back - c[ 0 ] ), to = Math.atan2( p[ 1 ] + b[ 1 ] * back - c[ 1 ], p[ 0 ] + b[ 0 ] * back - c[ 0 ] ), turn = Math.atan2( Math.sin( to - from ), Math.cos( to - from ) );
	return corners.flatMap( ( q, i ): Corner[] => i === which ? Array.from( { length: n + 1 }, ( _, k ) => { const t = from + turn * k / n; return [ c[ 0 ] + radius * Math.cos( t ), c[ 1 ] + radius * Math.sin( t ) ]; } ) : [ q ] );

}
/** A side of an outline to set things on: `put` is a place so far along it from its left end, seen from outside, so far out of it and so high. */
export interface OnSide { long: number; along: Vec; out: Vec; put: ( a: number, off: number, y: number ) => Vec; flat: ( a: number, off: number ) => Corner }
export function sideOf( corners: readonly Corner[], i: number ): OnSide {

	const [ x, z ] = corners[ i ], [ u, v ] = corners[ ( i + 1 ) % corners.length ], long = Math.hypot( u - x, v - z ), d: Corner = [ ( u - x ) / long, ( v - z ) / long ], o: Corner = [ - d[ 1 ], d[ 0 ] ], flat = ( a: number, off: number ): Corner => [ x + d[ 0 ] * a + o[ 0 ] * off, z + d[ 1 ] * a + o[ 1 ] * off ];
	return { long, along: [ d[ 0 ], 0, d[ 1 ] ], out: [ o[ 0 ], 0, o[ 1 ] ], flat, put: ( a, off, y ) => { const p = flat( a, off ); return [ p[ 0 ], y, p[ 1 ] ]; } };

}
/** What stands in an opening of a side by itself, for a wall that is not made by `walledIn`: `off` how far before the side's face. */
export function frontIn( side: OnSide, { at, wide, foot, head, across = [ 1 ], up = [ 1 ], as, of }: Opening, y: number, off: number ): Front {

	const lines = ( all: number, shares: readonly number[] ) => { let t = 0; const whole = sum( shares ); return [ 0, ...shares.map( ( v ) => ( t += v / whole * all ) ) ]; };
	return gridded( side.put( at - wide / 2, off, y + foot ), side.put( at + wide / 2, off, y + foot ), side.out, lines( wide, across ), lines( head - foot, up ), ( i, j ) => typeof as === 'string' ? as : as[ j % as.length ][ i % as[ j % as.length ].length ], of );

}
/** Steps up to a door from in front of it: they reach `high` at a distance `off` from the side. */
export function stepsTo( side: OnSide, { at, wide, high, off = 0, rise = 0.165, tread = 0.3, of = 'entry' }: { at: number; wide: number; high: number; off?: number; rise?: number; tread?: number; of?: string } ): Skeleton {

	const count = Math.max( 1, Math.round( high / rise ) );
	return bones( { flights: [ { from: side.put( at, off + ( count - 1 ) * tread + ( count === 1 ? 0.01 : 0 ), 0 ), to: side.put( at, off, high ), wide, count, open: false, of } ] } );

}
const oblongAt = ( s: OnSide, a0: number, a1: number, o0: number, o1: number ): Corner[] => [ s.flat( a0, o1 ), s.flat( a1, o1 ), s.flat( a1, o0 ), s.flat( a0, o0 ) ];

// ---- storeys

/** One storey: how high from floor to floor, what each side opens to, sides without a wall, what its walls are called. */
export interface Storey { high: number; open?: ReadonlyArray<readonly Opening[] | undefined>; none?: readonly number[]; of?: string | ReadonlyArray<string | undefined>; /** its outline if it is not the building's */ corners?: readonly Corner[]; floor?: string }
export interface BlockPlan {
	corners: readonly Corner[];
	storeys: readonly Storey[];
	/** the walls; the floors between the storeys, and which way they carry */
	thick: number;
	slab?: number;
	way?: Vec;
	/** what is left out of every floor but the lowest: stairs, lifts, a court ( `through`: the lowest and the roof as well ) */
	holes?: readonly Corner[][];
	through?: boolean;
	/** a flat roof: how high its parapet stands, how thick that is; none for `false` */
	roof?: { parapet?: number; thick?: number; lies?: number; of?: string } | false;
	foot?: number;
	/** a floor at its foot; on by itself */
	ground?: boolean;
}
/** Storeys one on the other. */
export function blockOf( { corners, storeys, thick, slab = 0.2, way = [ 1, 0, 0 ], holes = [], through = false, roof = {}, foot = 0, ground = true }: BlockPlan ): Skeleton {

	const all: Skeleton[] = [], floors: Floor[] = [];
	let y = foot;
	storeys.forEach( ( { high, open, none, of, corners: own = corners, floor }, k ) => {

		all.push( walledIn( own, y, high, thick, { open, none, of } ) );
		if ( k || ground ) floors.push( { as: 'floor', corners: insetBy( own, thick ), holes: k || through ? holes.map( ( h ) => [ ...h ] ) : [], top: y, thick: slab, way, of: floor ?? ( k ? undefined : 'ground' ) } );
		y += high;

	} );
	const last = storeys[ storeys.length - 1 ].corners ?? corners;
	if ( roof ) {

		const { parapet = 0, thick: wide = Math.min( thick, 0.2 ), lies = 0, of } = roof;
		floors.push( { as: 'roof', corners: insetBy( last, parapet ? wide : 0 ), holes: through ? holes.map( ( h ) => [ ...h ] ) : [], top: y + lies, thick: slab, way, of } );
		if ( parapet ) all.push( walledIn( last, y, parapet, wide, { of: 'parapet' } ) );

	}
	return together( ...all, bones( { floors } ) );

}

// ---- what is set on a side

export interface BalconyPlan {
	/** its middle along the side, how wide, how far out, how high its floor lies, how thick that is */
	at: number;
	wide: number;
	deep: number;
	top: number;
	thick?: number;
	/** how high its rail is; which of its sides have one ( left, front, right ) */
	rail?: number;
	sides?: readonly ( 'left' | 'front' | 'right' )[];
	as?: 'rail' | 'parapet';
	of?: string;
	/** closed in: so high up to the next floor, breast walls so high and over them a front in each side, divided by lines no further apart than `most` */
	closed?: { high: number; breast: number; most: number; thick?: number; up?: readonly number[]; as: string | ( ( col: number, row: number ) => string ) };
}
/** A balcony, a gallery along a whole side, a landing before a door, a canopy ( without a rail ): what stands out of a side. */
export function balconyOn( side: OnSide, { at, wide, deep, top, thick = 0.12, rail, sides = [ 'left', 'front', 'right' ], as = 'rail', of = 'balcony', closed }: BalconyPlan ): Skeleton {

	const a0 = at - wide / 2, a1 = at + wide / 2, out = bones( { floors: [ { as: 'floor', corners: oblongAt( side, a0, a1, 0, deep ), holes: [], top, thick, way: side.out, of } ] } ), e = 0.05;
	if ( rail ) {

		const line: Vec[] = [ ...sides.includes( 'left' ) ? [ side.put( a0 + e, 0, top ) ] : [], ...sides.includes( 'front' ) ? [ side.put( a0 + ( sides.includes( 'left' ) ? e : 0 ), deep - e, top ), side.put( a1 - ( sides.includes( 'right' ) ? e : 0 ), deep - e, top ) ] : [], ...sides.includes( 'right' ) ? [ side.put( a1 - e, 0, top ) ] : [] ];
		if ( sides.includes( 'front' ) ) out.rails.push( { as, line, high: rail, of } );

	}
	if ( ! closed ) return out;
	const { high, breast, most, thick: w = 0.1, up, as: name } = closed, box = oblongAt( side, a0, a1, 0, deep );
	const open = ( long: number ): Opening[] => { const across = parted( long - 2 * w, most ), n = across.length - 1, rows = up ?? [ 1 ]; return [ { at: long / 2, wide: long - 2 * w, foot: breast, head: high - 0.001, across: across.slice( 1 ).map( ( v, i ) => v - across[ i ] ), up: rows, as: rows.map( ( _, j ) => Array.from( { length: n }, ( _1, i ) => typeof name === 'string' ? name : name( i, j ) ) ), back: 0.03, of } ]; };
	return together( out, walledIn( box, top, high, w, { none: [ 2 ], open: [ open( wide ), open( deep ), undefined, open( deep ) ], of } ) );

}

export interface LoggiaPlan {
	/** how far apart its fins stand; from floor to floor, the lowest first; how far out it stands before the side */
	bays: readonly number[];
	storeys: readonly number[];
	deep: number;
	foot: number;
	from?: number;
	/** how thick its floors and its fins are */
	slab?: number;
	fin?: number;
	/** how high its rail is, and of what sort */
	rail?: number;
	railed?: 'rail' | 'parapet';
	/** what closes each cell behind: its lines and names; nothing if not said */
	back?: ( col: number, row: number, wide: number, high: number ) => { across: number[]; up: number[]; as: ( i: number, j: number ) => string } | null;
	/** fins and floors that are left out: a floor `but` where a room is two storeys high */
	but?: ( col: number, row: number ) => boolean;
	of?: string;
}
/** A side of cells one deep: fins and floors that shade what stands behind them, or the balconies of a whole block cast in one with it. */
export function loggiasOn( side: OnSide, { bays, storeys, deep, foot, from = 0, slab = 0.16, fin = 0.16, rail, railed = 'rail', back, but, of = 'loggia' }: LoggiaPlan ): Skeleton {

	const out = bones(), at = bays.reduce<number[]>( ( t, b ) => [ ...t, t[ t.length - 1 ] + b ], [ from ] );
	let y = foot;
	storeys.forEach( ( high, r ) => {

		at.forEach( ( a ) => { const p = side.put( a, 0, y ), q = side.put( a, deep, y ); out.walls.push( { as: 'wall', from: p, to: q, thick: fin, out: side.along, head: [ [ 0, high ], [ deep, high ] ], of } ); } );
		bays.forEach( ( _, c ) => {

			const a0 = at[ c ] + fin / 2, a1 = at[ c + 1 ] - fin / 2;
			if ( ! but?.( c, r ) ) {

				out.floors.push( { as: 'floor', corners: oblongAt( side, a0, a1, 0, deep - 0.01 ), holes: [], top: y, thick: slab, way: side.along, of } );
				if ( rail ) out.rails.push( { as: railed, line: [ side.put( a0, deep - 0.05, y ), side.put( a1, deep - 0.05, y ) ], high: rail, of } );

			}
			const f = back?.( c, r, a1 - a0, high - slab );
			if ( f ) out.fronts.push( gridded( side.put( a0, 0.02, y ), side.put( a1, 0.02, y ), side.out, f.across, f.up, f.as, of ) );
			if ( r === storeys.length - 1 ) out.floors.push( { as: 'floor', corners: oblongAt( side, a0, a1, 0, deep - 0.01 ), holes: [], top: y + high, thick: slab, way: side.along, of } );

		} );
		y += high;

	} );
	return out;

}

// ---- a side written down

/** A kind of bay: how wide it is, what it opens to on each storey, and what hangs out before it: that is asked for once for each run of like bays. */
export interface FrontBay { wide: number; open?: ( storey: number ) => Omit<Opening, 'at'> | null | undefined; out?: ( run: BayRun ) => Skeleton | null | undefined }
/** Like bays side by side: where the first begins, how wide each is, and the storeys behind them. */
export interface BayRun { side: OnSide; from: number; bays: number[]; foot: number; storeys: readonly number[]; /** the middle of each */ at: number[]; /** each storey's floor */ tops: number[] }
/** A side as a row of letters, from left to right as it is seen, each letter a kind of bay: what it opens to storey by storey, and all that hangs out of it. The bays are drawn out or in alike until they fill the side. */
export function inRow( side: OnSide, row: string, kinds: Readonly<Record<string, FrontBay>>, foot: number, storeys: readonly number[] ): { open: Opening[][]; out: Skeleton } {

	const of = [ ...row ].map( ( c ) => { const k = kinds[ c ]; if ( ! k ) throw new Error( `no bay is called ${ c }` ); return k; } ), k = side.long / rowWide( row, kinds ), bays = of.map( ( b ) => b.wide * k ), from = [ 0, ...bays ].map( ( _, i ) => sum( bays.slice( 0, i ) ) ), tops = storeys.map( ( _, i ) => foot + sum( storeys.slice( 0, i ) ) ), out: Skeleton[] = [];
	for ( let i = 0; i < of.length; ) {

		let j = i; while ( j < of.length && of[ j ] === of[ i ] ) j ++;
		const run = bays.slice( i, j ), hung = of[ i ].out?.( { side, from: from[ i ], bays: run, foot, storeys, at: run.map( ( b, m ) => from[ i + m ] + b / 2 ), tops } );
		if ( hung ) out.push( hung );
		i = j;

	}
	return { open: storeys.map( ( _, storey ) => of.flatMap( ( b, i ): Opening[] => { const o = b.open?.( storey ); return o ? [ { ...o, at: from[ i ] + bays[ i ] / 2 } ] : []; } ) ), out: together( ...out ) };

}
export const rowWide = ( row: string, kinds: Readonly<Record<string, FrontBay>> ): number => sum( [ ...row ].map( ( c ) => kinds[ c ]?.wide ?? 0 ) );

// ---- a frame in a grid

export interface GridPlan {
	/** how far apart its lines of posts stand along x and along z */
	across: readonly number[];
	deep: readonly number[];
	/** from floor to floor, the lowest first */
	storeys: readonly number[];
	/** half of a post's sides, or the radius of a round one */
	post: { radius: number; wide?: readonly [ number, number ]; /** no posts there: by their lines */ but?: ( i: number, j: number ) => boolean };
	/** beams from post to post, under the slab: along x and along z, if not the same */
	beam?: { high: number; wide: number; ways?: 'both' | 'across' | 'deep' };
	/** the floors: how thick, how far they reach out past the outer posts' axes: front, right, back, left */
	slab?: number;
	out?: number | readonly [ number, number, number, number ];
	holes?: readonly Corner[][];
	/** the lowest floor as well; the uppermost is a roof */
	ground?: boolean;
	foot?: number;
	way?: Vec;
}
const lines = ( of: readonly number[] ) => of.reduce<number[]>( ( out, l ) => [ ...out, out[ out.length - 1 ] + l ], [ - sum( of ) / 2 ] );
/** The outline of a grid's floors. */
export const gridOutline = ( { across, deep, out = 0 }: Pick<GridPlan, 'across' | 'deep' | 'out'> ): Corner[] => { const [ f, r, b, l ] = typeof out === 'number' ? [ out, out, out, out ] : out, x = sum( across ) / 2, z = sum( deep ) / 2; return [ [ - x - l, z + f ], [ x + r, z + f ], [ x + r, - z - b ], [ - x - l, - z - b ] ]; };
export function gridOf( plan: GridPlan ): Skeleton {

	const { across, deep, storeys, post, beam, slab = 0, holes = [], ground = true, foot = 0, way = [ 1, 0, 0 ] } = plan, out = bones(), xs = lines( across ), zs = lines( deep ).reverse(), corners = gridOutline( plan ), there = ( i: number, j: number ) => ! post.but?.( i, j );
	let y = foot;
	if ( ground && slab ) out.floors.push( { as: 'floor', corners, holes: [], top: y, thick: slab, way, of: 'ground' } );
	storeys.forEach( ( high, k ) => {

		const top = y + high, under = top - slab, head = under - ( beam?.high ?? 0 );
		xs.forEach( ( x, i ) => zs.forEach( ( z, j ) => { if ( there( i, j ) ) out.posts.push( { foot: [ x, y, z ], head: [ x, under, z ], radius: post.radius, corner: ( i === 0 || i === xs.length - 1 ) && ( j === 0 || j === zs.length - 1 ), wide: post.wide, way: [ 1, 0, 0 ] } ); } ) );
		if ( beam ) {

			const { ways = 'both' } = beam, e: readonly [ number, number ] = post.wide ?? [ post.radius, post.radius ], run = ( line: readonly number[], is: ( k: number ) => boolean, half: number, put: ( a: number, b: number ) => void ) => { let last = - 1; line.forEach( ( v, k ) => { if ( ! is( k ) ) return; if ( last >= 0 ) put( Math.min( line[ last ], v ) + half, Math.max( line[ last ], v ) - half ); last = k; } ); };
			if ( ways !== 'deep' ) zs.forEach( ( z, j ) => run( xs, ( i ) => there( i, j ), e[ 0 ], ( a, b ) => out.bars.push( { as: 'beam', from: [ a, head + beam.high / 2, z ], to: [ b, head + beam.high / 2, z ], high: beam.high, wide: beam.wide } ) ) );
			if ( ways !== 'across' ) xs.forEach( ( x, i ) => run( zs, ( j ) => there( i, j ), e[ 1 ], ( a, b ) => out.bars.push( { as: 'beam', from: [ x, head + beam.high / 2, b ], to: [ x, head + beam.high / 2, a ], high: beam.high, wide: beam.wide } ) ) );

		}
		if ( slab ) out.floors.push( { as: k === storeys.length - 1 ? 'roof' : 'floor', corners, holes: k === storeys.length - 1 ? [] : holes.map( ( h ) => [ ...h ] ), top, thick: slab, way } );
		y = top;

	} );
	return out;

}

// ---- a skin hung before floors

/** Fronts round an outline: `up` where its level lines are, from its foot; `bay` how far apart its upright ones may be, or where they are on each side; `off` how far before the outline it hangs. */
export function curtained( corners: readonly Corner[], foot: number, up: number[], bay: number | ( ( side: number, long: number ) => number[] ), as: ( col: number, row: number, side: number, cols: number ) => string, { none = [], off = 0, of }: { none?: readonly number[]; off?: number; of?: string } = {} ): Skeleton {

	const line = insetBy( corners, - off ), fronts: Front[] = [];
	line.forEach( ( _, i ) => { if ( none.includes( i ) ) return; const s = sideOf( line, i ), across = typeof bay === 'number' ? parted( s.long, bay ) : bay( i, s.long ); fronts.push( gridded( s.put( 0, 0, foot ), s.put( s.long, 0, foot ), s.out, across, up, ( c, r ) => as( c, r, i, across.length - 1 ), of ) ); } );
	return bones( { fronts } );

}

// ---- pitched roofs

export interface PitchPlan {
	/** the outline its walls' outer faces stand on ( a rectangle ), the height of the walls' heads, how steep, metres up for each metre in */
	corners: readonly Corner[];
	foot: number;
	/** ( two for gables whose sides are not alike: the first side's and the third's ) */
	pitch: number | readonly [ number, number ];
	/** it bows: each side begins steep and ends level, as high as `pitch` says of its depth, in so many flat strips */
	bow?: number;
	/** it goes in only so far from the walls' faces and leaves off there */
	rim?: number;
	/** how far it hangs out at the eaves, and past the gables */
	eave?: number;
	over?: number;
	as?: 'gables' | 'hips' | 'lean' | 'half';
	/** how thick everything on the rafters is, how thick these are */
	thick?: number;
	rafter?: number;
	/** the gable walls' thickness, none for 0; what they are called; what they open to */
	gable?: number;
	of?: string;
	open?: ReadonlyArray<readonly Opening[] | undefined>;
	/** purlins no further apart than this, metres up the slope: how high and wide */
	purlins?: { apart: number; high: number; wide: number };
}
/** An arc of a circle that begins at 0 and is level after `d`, `high` up ( no higher than it is deep ): the places where its strips meet. */
function bowed( d: number, high: number, strips: number ): Array<readonly [ number, number ]> {

	const h = Math.min( high, d ), r = ( d * d + h * h ) / ( 2 * h ), all = Math.asin( d / r );
	return Array.from( { length: strips }, ( _, k ) => { const a = all * ( 1 - ( k + 1 ) / strips ); return [ d - r * Math.sin( a ), h - r + r * Math.cos( a ) ] as const; } );

}
/** A roof of straight sides over a rectangle, whose first side is an eave, and the gables under it. A lean-to rises from the first side to the third. */
export function pitchedOver( { corners, foot, pitch: pitched, eave = 0.4, over = 0.2, as = 'gables', thick = 0.08, rafter = 0.12, gable = 0, of, open = [], purlins, bow = 0, rim }: PitchPlan ): Skeleton {

	const [ a, b, c ] = corners, wide = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), deep = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ), [ pitch, back ] = typeof pitched === 'number' ? [ pitched, pitched ] : pitched, far = as === 'lean' ? deep : as === 'hips' ? Math.min( wide, deep ) / 2 : pitch === back ? deep / 2 : deep * back / ( pitch + back ), in_ = Math.min( rim ?? far, far ), riseOf = ( p: number, d: number ): Rise => { const line = bow ? bowed( d, d * p, bow ) : [ [ d, d * p ] ] as const; return [ [ - eave, - eave * line[ 0 ][ 1 ] / line[ 0 ][ 0 ] ], [ 0, 0 ], ...line ]; }, rise = riseOf( pitch, in_ ), out = bones();
	const sides = roofOver( corners, foot, rise, as === 'hips' ? { as } : as === 'half' ? { as, upto: 0.55 * far, over } : { as, over }, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } ), n = purlins ? Math.max( 1, Math.ceil( far * Math.hypot( 1, pitch ) / purlins.apart - 1e-6 ) ) : 0, depths = bow && n ? [ ...new Set( Array.from( { length: n + 1 }, ( _, k ) => rise[ 1 + Math.round( bow * k / n ) ][ 0 ] ) ) ] : Array.from( { length: n + ( n ? 1 : 0 ) }, ( _, k ) => far * k / n );
	if ( pitch !== back ) { sides[ 0 ].top = far; Object.assign( sides[ 1 ], { rise: riseOf( back, deep - far ), top: deep - far } ); }
	if ( in_ < far ) for ( const side of sides ) side.top = in_;
	// ( here the walls end at the rafters' upper edge, and only what lies on these is above: a roof counts its rafters into its thickness, and there are none in it )
	out.roofs.push( { sides, closing: as, purlins: depths, rafter: 0, thick } );
	if ( gable && as !== 'hips' ) {

		const upTo = as === 'half' ? 0.55 * far : far, walls = walledIn( corners, foot, 1, gable, { none: [ 0, 2 ], of } );
		for ( const [ k, wall ] of walls.walls.entries() ) {

			// ( without walls beside it here it goes from face to face )
			const up = ( d: number ) => bow ? heightOf( rise )( d ) : pitch * d, bends = bow ? rise.map( ( [ d ] ) => d ).filter( ( d ) => d > 0 && d < upTo ) : [], at = ( s: number ) => pitch === back ? up( Math.min( upTo, as === 'lean' ? k === 0 ? s : deep - s : Math.min( s, deep - s ) ) ) : Math.min( pitch * ( k ? deep - s : s ), back * ( k ? s : deep - s ) ), peaks = as === 'lean' ? [ 0, ...bends.map( ( d ) => k === 0 ? d : deep - d ), deep ].sort( ( p, q ) => p - q ) : pitch === back ? [ 0, ...bends, upTo, deep - upTo, ...bends.map( ( d ) => deep - d ).reverse(), deep ] : [ 0, k ? deep - far : far, deep ];
			out.walls.push( { ...wall, as: 'gable', head: peaks.filter( ( s, i ) => ! i || s - peaks[ i - 1 ] > 1e-3 ).map( ( s ) => [ s, at( s ) ] as const ), holes: ( open[ k ? 3 : 1 ] ?? [] ).map( ( { at: m, wide: w, foot: f, head: h } ) => ( { at: m, wide: w, foot: f, head: h } ) ) } );
			out.fronts.push( ...( open[ k ? 3 : 1 ] ?? [] ).filter( ( o ) => o.as !== 'open' ).map( ( o ) => frontIn( sideOf( corners, k ? 3 : 1 ), o, foot, - ( o.back ?? 0.1 ) ) ) );

		}

	}
	// ( under a bow each lies where two strips meet, so low that its outer edge does not come through the steeper one )
	const under = ( d: number ) => { const i = rise.findIndex( ( q ) => q[ 0 ] >= d - 1e-6 ), [ a, b ] = [ rise[ i - 1 ], rise[ i ] ], p = ( b[ 1 ] - a[ 1 ] ) / ( b[ 0 ] - a[ 0 ] ); return a[ 1 ] + p * ( d - a[ 0 ] - ( purlins?.wide ?? 0 ) / 2 ); };
	if ( purlins && pitch === back ) for ( const side of sides ) for ( const d of depths ) {

		const k = Math.hypot( 1, pitch ), o: Vec = [ - side.along[ 2 ], 0, side.along[ 0 ] ], m = Math.min( d, far - 0.12 ), y = bow ? under( m ) - rafter - purlins.high / 2 : d * pitch - ( rafter + purlins.high / 2 ) / k, end = side.ends[ 0 ], reach = 'hip' in end ? side.half - m * end.hip : side.half + end.over - 0.05, at = ( t: number ): Vec => [ side.at[ 0 ] + side.along[ 0 ] * t - o[ 0 ] * m, side.at[ 1 ] + y - ( bow ? 0 : ( d - m ) * pitch ), side.at[ 2 ] + side.along[ 2 ] * t - o[ 2 ] * m ];
		if ( reach > 0.1 ) out.bars.push( { as: 'purlin', from: at( - reach ), to: at( reach ), high: purlins.high, wide: purlins.wide } );

	}
	return out;

}

// ---- a hall of portal frames

export interface PortalPlan {
	/** how far apart the frames stand, how wide they span, how high to the eave, metres up for each metre in */
	bays: readonly number[];
	span: number;
	eave: number;
	pitch: number;
	/** the frames' steel: how high and how wide */
	frame: { high: number; wide: number };
	/** rails round the walls and up the roof, no further apart than so */
	rails: { apart: number; high: number; wide: number };
	/** the sheets' walls: what each side opens to, how high a base of another wall goes under them */
	open?: ReadonlyArray<readonly Opening[] | undefined>;
	base?: number;
	over?: number;
}
/** Portal frames across, purlins and rails from frame to frame, walls and a roof outside these. The long sides look to the front and the back, or, with `turned`, the gable does. */
export function portalsOf( { bays, span, eave, pitch, frame, rails: r, open, base = 0, over = 0.12 }: PortalPlan ): Skeleton {

	const out = bones(), xs = lines( bays ), half = span / 2, inner = half - frame.high / 2, off = half + r.high, long = sum( bays ), ridge = eave + half * pitch, k = Math.hypot( 1, pitch );
	for ( const x of xs ) {

		const top = eave - frame.high * 0.5 * k + ( half - inner ) * pitch, up = ridge - frame.high * 0.5 * k;
		for ( const s of [ 1, - 1 ] ) {

			out.posts.push( { foot: [ x, 0, s * inner ], head: [ x, top + frame.high * 0.3, s * inner ], radius: frame.high / 2, corner: x === xs[ 0 ] || x === xs[ xs.length - 1 ], wide: [ frame.wide / 2, frame.high / 2 ], way: [ 1, 0, 0 ], of: 'frame' } );
			out.bars.push( { as: 'beam', from: [ x, top, s * inner ], to: [ x, up, 0 ], high: frame.high, wide: frame.wide, of: 'frame' } );

		}

	}
	const n = Math.max( 1, Math.ceil( ( eave - base ) / r.apart ) );
	for ( const s of [ 1, - 1 ] ) for ( let j = base ? 0 : 1; j <= n; j ++ ) for ( let i = 0; i + 1 < xs.length; i ++ ) out.bars.push( { as: 'tie', from: [ xs[ i ], base + ( eave - base ) * j / n - r.high, s * ( half + r.high / 2 ) ], to: [ xs[ i + 1 ], base + ( eave - base ) * j / n - r.high, s * ( half + r.high / 2 ) ], high: r.wide, wide: r.high, of: 'rail' } );
	const corners: Corner[] = [ [ - long / 2 - r.high, off ], [ long / 2 + r.high, off ], [ long / 2 + r.high, - off ], [ - long / 2 - r.high, - off ] ], sheet = 0.03, roof = pitchedOver( { corners, foot: eave + r.high * k - r.high * pitch, pitch, eave: 0.12, over, thick: 0.03, rafter: 0, purlins: { apart: r.apart, high: r.high, wide: r.wide }, gable: sheet, of: 'sheet' } );
	const high = eave + r.high * k - r.high * pitch;
	// ( a gate goes through the base as well as the sheets, and is one front for both )
	const cut = ( low: number, top: number ) => open?.map( ( side ) => side?.filter( ( o ) => o.foot < top - 0.01 && o.head > low + 0.01 ).map( ( o ) => ( { at: o.at, wide: o.wide, as: 'open', foot: Math.max( 0, o.foot - low ), head: Math.min( o.head, top ) - low } ) ) );
	out.fronts.push( ...( open ?? [] ).flatMap( ( side, i ) => ( side ?? [] ).filter( ( o ) => o.as !== 'open' ).map( ( o ) => frontIn( sideOf( corners, i ), o, 0, - ( o.back ?? - 0.02 ) ) ) ) );
	return together( out, base ? walledIn( corners, 0, base, 0.2, { of: 'base', open: cut( 0, base ) } ) : bones(), walledIn( corners, base, high - base, sheet, { of: 'sheet', open: cut( base, high ) } ), roof );

}
