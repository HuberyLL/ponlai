// How parts are laid beside, over and into one another, whatever the age: planes to lay them on, walls in
// courses, floors, boards side by side.
import { type MasonryBlock as Block, type StructureBuild as Build, type Cane, type Carved, type Culm, type Laid, type Point, type Structure, type ThinSheet, type Timber, type BuildingVec as Vec, growBlock, growCane, growCarved, growCulm, growDrawn, growLeaned, growSheet, growTimber, oblongSection } from '../../../packages/render/building.ts';

/** Something small enough to judge by itself, put up from one table of numbers: a part, or a piece of a structure. */
export type Sample<Numbers> = ( build: Build, numbers: Numbers, seed: number ) => void;

export const X: Vec = [ 1, 0, 0 ], Y: Vec = [ 0, 1, 0 ], Z: Vec = [ 0, 0, 1 ];
/** As far as `far` to either side, by chance. */
export const jog = ( s: Structure, far: number ) => far * ( s.rng() - 0.5 ) * 2;
/** How high above the foot of its wall an opening leaves the wall whole again. */
export const headOf = ( { head, rise = 0 }: { head: number; rise?: number } ) => head + 0.75 * rise;
/** `a` + `b` * k + `c` * l */
export const from = ( a: Readonly<Vec>, b: Readonly<Vec>, k: number, c: Readonly<Vec> = X, l = 0 ): Vec => [ a[ 0 ] + b[ 0 ] * k + c[ 0 ] * l, a[ 1 ] + b[ 1 ] * k + c[ 1 ] * l, a[ 2 ] + b[ 2 ] * k + c[ 2 ] * l ];

const COARSER = new WeakMap<object, Map<number, object>>();
/** The numbers of a part for a structure that is seen from further away: its mesh is laid in larger cells, everything else stays. */
export function seenBy<T extends { fine: number | readonly [ number, number ] }>( s: Structure, n: T ): T {

	const k = s.bearing.coarse ?? 1;
	if ( k === 1 ) return n;
	let all = COARSER.get( n );
	if ( ! all ) COARSER.set( n, all = new Map() );
	let out = all.get( k ) as T | undefined;
	// ( a board has to be thicker than a cell, or its mesh finds nothing of it )
	const { size } = n as { size?: Readonly<Vec> }, thin = size ? Math.min( size[ 1 ], size[ 2 ] ) : Infinity, across = ( f: number ) => f * k > 0.95 * thin ? Math.max( f, 0.5 * thin ) : f * k;
	if ( ! out ) all.set( k, out = { ...n, fine: typeof n.fine === 'number' ? n.fine * k : n.fine.map( ( f, i ) => i ? across( f ) : f * k ) } );
	return out;

}
const CUTS = new WeakMap<Carved, Map<number, Carved>>();
/** A part cut off square, so far from where it begins: the last one of a row that ends at a hip or under a ridge. */
export function cutTo( n: Carved, long: number ): Carved {

	const at = Math.round( long * 50 ) / 50, whole = n.form.kind === 'joined' ? n.form : { kind: 'joined' as const, of: [ { form: n.form } ] };
	let all = CUTS.get( n );
	if ( ! all ) CUTS.set( n, all = new Map() );
	let out = all.get( at );
	if ( ! out ) all.set( at, out = { ...n, form: { ...whole, of: [ ...whole.of, { form: { kind: 'box', size: [ 1, 1, 1 ] }, at: [ at + 0.5, 0, 0 ], less: true, soft: 0.001 } ] } } );
	return out;

}

const MITRES = new WeakMap<Carved, Map<string, Carved>>();
/** What of a moulded part lies between two places along it: cut square, or slantwise where what it runs along turns there. `start` and `end`: the tangent of half that turn, more than 0 where the part's face is outside. */
export function mitred( n: Carved, a: number, b: number, start = 0, end = 0 ): Carved {

	const key = [ a, b, start, end ].map( ( v ) => v.toFixed( 3 ) ).join( ' ' ), whole = n.form.kind === 'joined' ? n.form : { kind: 'joined' as const, of: [ { form: n.form, carved: n.carved } ] };
	let all = MITRES.get( n );
	if ( ! all ) MITRES.set( n, all = new Map() );
	let out = all.get( key );
	const off = ( at: number, e: 1 | - 1, slant: number ) => { const t = Math.atan( slant ); return { form: { kind: 'box' as const, size: [ 4, 4, 4 ] as Vec }, at: [ at + e * 2 * Math.cos( t ), 0, - 2 * Math.sin( t ) ] as Vec, turn: [ 0, e * t, 0 ] as Vec, less: true, soft: 0.001 }; };
	if ( ! out ) all.set( key, out = { ...n, carved: n.form.kind === 'joined' ? n.carved : undefined, form: { ...whole, of: [ ...whole.of, off( a, - 1, start ), off( b, 1, end ) ] } } );
	return out;

}
export interface Moulded { /** how long a part is as it is drawn */ long: number; /** how much larger than drawn they are laid */ size?: number; closed?: boolean; joint?: number; variants?: number; /** how far the furthest of them stands out of the line, or goes into the wall behind it */ reach?: number }
/** Moulded parts end to end along a line, course over course from its foot up, each course with a mitre at every turn: a plinth, a cornice. The line is where their own face lies, walked with their front on the hand of its way × up. Gives how high they stand. */
export function moulded( s: Structure, name: string, line: readonly Vec[], courses: ReadonlyArray<{ part: Carved; high: number }>, { long: drawn, size = 1, closed = false, joint = 0.0015, variants = 2, reach: far = 0.14 }: Moulded ): number {

	const n = line.length, m = closed ? n : n - 1, long = drawn * size, reach = far * size, legs = Array.from( { length: m }, ( _, i ) => { const [ p, q ] = [ line[ i ], line[ ( i + 1 ) % n ] ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 2 ] - p[ 2 ] ); return { p, l, way: [ ( q[ 0 ] - p[ 0 ] ) / l, 0, ( q[ 2 ] - p[ 2 ] ) / l ] as Vec }; } );
	const turn = ( a?: typeof legs[ 0 ], b?: typeof legs[ 0 ] ) => a && b ? - Math.tan( Math.atan2( a.way[ 0 ] * b.way[ 2 ] - a.way[ 2 ] * b.way[ 0 ], a.way[ 0 ] * b.way[ 0 ] + a.way[ 2 ] * b.way[ 2 ] ) / 2 ) : 0;
	legs.forEach( ( { p, l, way }, i ) => {

		// (a part beside a corner has to reach past it: less of its length is left for the side)
		const start = turn( i || closed ? legs[ ( i + m - 1 ) % m ] : undefined, legs[ i ] ), end = turn( legs[ i ], i < m - 1 || closed ? legs[ ( i + 1 ) % m ] : undefined ), lost = [ start, end ].map( ( t ) => reach * Math.abs( t ) );
		let most = [ long - lost[ 0 ] - lost[ 1 ] ];
		while ( most.reduce( ( t, v ) => t + v, 0 ) < l - 0.004 ) most = most.length < 2 ? [ long - lost[ 0 ], long - lost[ 1 ] ] : [ most[ 0 ], long, ...most.slice( 1 ) ];
		const share = l / most.reduce( ( t, v ) => t + v, 0 );
		let y = 0, u = 0;
		for ( const [ k, { part, high } ] of courses.entries() ) {

			u = 0;
			for ( const [ j, cap ] of most.entries() ) {

				const each = cap * share, a = j ? 0 : start, b = j < most.length - 1 ? 0 : end, plain = ! a && ! b, whole = plain && Math.abs( each - long ) < 0.006, cut = ( v: number ) => Math.round( v / size * 1000 ) / 1000;
				// (what of the part is taken: beside a corner enough is left beyond it for the slant)
				const [ low, top ] = [ - long / 2 + ( a ? lost[ 0 ] : 0 ), long / 2 - ( b ? lost[ 1 ] : 0 ) - each ], lo = plain ? - each / 2 : a && b ? ( low + top ) / 2 : a ? low : top;
				s.place( carved( s, `${ name } ${ k }`, whole ? part : mitred( part, cut( lo + ( j ? joint / 2 : 0 ) ), cut( lo + each - ( j < most.length - 1 ? joint / 2 : 0 ) ), a, b ), plain ? variants : 1 ), from( from( p, way, u - lo ), Y, y + 0.0003 * k ), way, Y, { size, older: jog( s, 0.12 ) } );
				u += each;

			}
			y += high * size;

		}

	} );
	return size * courses.reduce( ( t, c ) => t + c.high, 0 );

}

/** One of `variants` of a carved part, of a block, of a sheet, or of a piece of timber `long` metres long. */
/** Whether a piece of this size is too thin for cells so wide: from so far away it is a plain bar with its colours. */
export const tooThin = ( s: Structure, { fine }: { fine: number }, size: Readonly<Vec> ) => ( s.bearing.coarse ?? 1 ) > 1 && fine * ( s.bearing.coarse ?? 1 ) > 0.95 * Math.min( ...size );
export const plain = ( s: Structure, name: string, n: Pick<Carved, 'surface' | 'skin' | 'layers'>, [ l, high, thick ]: Readonly<Vec>, variants: number ) => {

	const k = s.bearing.coarse ?? 1, look: ThinSheet = { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [], surface: n.surface, skin: n.skin, layers: n.layers, fine: Math.max( 0.02 * k, 0.25 * Math.max( high, thick ) ), along: Math.max( 0.03 * k, l / 40 ) };
	return s.kind( `plain ${ name }`, [ l, high, thick, k ], variants, ( mesh, own ) => growDrawn( mesh, look, oblongSection( - thick / 2, thick / 2, - high / 2, high / 2 ), { from: [ - l / 2, 0, 0 ], to: [ l / 2, 0, 0 ], a: Z, b: Y }, own, Math.min( 0.001, 0.1 * Math.min( high, thick ) ) ), look );

};
/** (`thin`: how thick it is where it is thinnest, if its outline does not say) */
export const carved = ( s: Structure, name: string, whole: Carved, variants: number, thin = Infinity ) => { const { form } = whole; if ( form.kind === 'box' && tooThin( s, whole, form.size ) ) return plain( s, name, whole, form.size, variants ); const seen = seenBy( s, whole ), least = Math.min( thin, form.kind === 'sawn' ? form.thick : Infinity ) / 2.1, n = seen !== whole && ( seen.fine as number ) > least ? { ...seen, fine: least } : seen; return s.kind( name, [], variants, ( mesh, own ) => growCarved( mesh, n, own ), n ); };
/** A carved part that climbs along its length by so much for each metre, what is upright in it staying so. */
export const leaned = ( s: Structure, name: string, whole: Carved, climb: number, variants: number ) => { if ( Math.abs( climb ) < 1e-3 ) return carved( s, name, whole, variants ); const n = seenBy( s, whole ); return s.kind( name, [ climb ], variants, ( mesh, own ) => growLeaned( mesh, climb, ( level ) => growCarved( level, n, own ) ), n ); };
/** (one of which little is left keeps a mesh as fine as it needs, from however far away it is seen: a part is thicker than two steps of its mesh) */
export const block = ( s: Structure, name: string, whole: Block, variants: number ) => { if ( tooThin( s, whole, whole.size ) ) return plain( s, name, whole, whole.size, variants ); const seen = seenBy( s, whole ), least = Math.min( ...whole.size ) / 2.1, n = seen !== whole && seen.fine > least ? { ...seen, fine: least } : seen; return s.kind( name, [ ...n.size ], variants, ( mesh, own ) => growBlock( mesh, n, own ), n ); };
/** A block cut to an outline ( about its middle, along and up as the block lies ) and so thick across it: what is left of it beside an arch, or a stone of the arch itself. */
export const cutBlock = ( s: Structure, name: string, { size: _size, differ: _differ, askew: _askew, bowed: _bowed, twisted: _twisted, sides: _sides, faces: _faces, holes: _holes, chips: { corners: _corners, corner: _corner, broken: _broken, ...chips }, edge, wears, ...face }: Block, line: readonly Point[], thick: number, variants: number ) => {

	const tidy = line.map( ( [ x, y ] ): Point => [ Math.round( 200 * x ) / 200, Math.round( 200 * y ) / 200 ] ), least = Math.min( thick, ...[ 0, 1 ].map( ( k ) => Math.max( ...tidy.map( ( p ) => p[ k ] ) ) - Math.min( ...tidy.map( ( p ) => p[ k ] ) ) ) ) / 2.1, seen = seenBy( s, { ...face, chips, edge: ( edge[ 0 ] + edge[ 1 ] ) / 2, wears: wears || 0.05, form: { kind: 'sawn', straight: true, line: tidy, thick } } as Carved ), n = ( s.bearing.coarse ?? 1 ) > 1 && ( seen.fine as number ) > least ? { ...seen, fine: least } : seen;
	return s.kind( name, [], variants, ( mesh, own ) => growCarved( mesh, n, own ), n );

};
/** Timber with a coat on it: its form and what is carved on it are the timber's, everything else is the coat's. A list of materials changes a whole house's wood by giving its timbers one. `culm`: it is no timber at all but a cane as thick as the thinner way through it. */
export interface CoatedTimber extends Timber { coat?: Omit<Carved, 'form'>; culm?: Culm }
/** What a list may do to its wood: lay a coat on it, take another wood, or have it cut from stone, whose face stands here as a coat does; or use canes in its place. */
export type Finish = Omit<Carved, 'form'> | Pick<Timber, 'wood' | 'end'> | { culm: Culm };
export const treated = <T extends Timber>( n: T, finish: Finish ): T => ( 'wood' in finish || 'culm' in finish ? { ...n, ...finish } : coatedIn( n, finish ) );
export const coatedIn = <T extends Timber>( n: T, coat: Omit<Carved, 'form'> ): T => ( { ...n, coat } );
export const timber = ( s: Structure, name: string, one: CoatedTimber, variants: number, long = one.size[ 0 ] ) => {

	const { coat, culm, form } = one;
	if ( culm ) { const at = form?.kind === 'turned' ? form.line.map( ( [ x ] ) => x ) : [ 0, long ], n = seenBy( s, culm ), piece = { long: Math.max( ...at ) - Math.min( ...at ), radius: form?.kind === 'turned' ? Math.max( ...form.line.map( ( [ , r ] ) => r ) ) : Math.min( one.size[ 1 ], one.size[ 2 ] ) / 2 }; return s.kind( name, [ piece.long, piece.radius ], variants, ( mesh, own ) => growCulm( mesh, n, piece, own ), n ); }
	if ( coat ) return carved( s, name, { ...coat, form: one.form ?? { kind: 'box', size: [ long, one.size[ 1 ], one.size[ 2 ] ] }, carved: one.carved }, variants );
	const n = seenBy( s, one ), whole: Timber = { ...n, size: [ long, n.size[ 1 ], n.size[ 2 ] ] };
	return s.kind( name, whole.size, variants, ( mesh, own ) => growTimber( mesh, whole, own ), n );

};
/** A board whose ends are sawn aslant: `x0`, `x1` where they lie along its middle, from the end of its `long`; `k0`, `k1` how far on for each metre across it. */
export const aslant = ( s: Structure, name: string, one: CoatedTimber, long: number, x0: number, x1: number, k0: number, k1: number ) => {

	const { coat, culm, size: [ , t, w ] } = one, size: Vec = [ long, t, w ], cut = [ long, x0, x1, k0, k1 ].map( ( v ) => Math.round( v * 1000 ) / 1000 );
	return s.kind( `${ name } aslant`, [ t, w, ...cut ], 1, ( mesh, own ) => {

		if ( coat ) growCarved( mesh, { ...coat, form: { kind: 'box', size } }, own );
		else if ( culm ) growCulm( mesh, seenBy( s, culm ), { long, radius: Math.min( t, w ) / 2 }, own );
		else growTimber( mesh, { ...seenBy( s, one ), size }, own );
		// ( what lies beyond the cut is pushed back onto it )
		for ( const { position, count } of mesh.surfaces.values() ) for ( let i = 0; i < count; i ++ ) { const x = position.get( 3 * i ) + long / 2, z = - position.get( 3 * i + 2 ); position.slice( 3 * i, 3 * i + 1 )[ 0 ] = Math.max( x0 + k0 * z, Math.min( x1 + k1 * z, x ) ) - long / 2; }

	}, one );

};
export const sheet = ( s: Structure, name: string, n: ThinSheet, variants: number, size: readonly [ number, number ], laid: Laid, hole?: ( u: number, v: number ) => number ) => s.kind( name, [ ...size ], variants, ( mesh, own ) => growSheet( mesh, n, size, laid, own, hole ) );

/** A plane to lay things on: a place of it, the way along it, the way up it and the way out of it. */
export interface Plane { at: Vec; along: Vec; up: Vec; out: Vec }
/** Upright, its face toward z; flat on the ground, up being away from who looks; the slope of a roof that rises away. */
export const standing = ( at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: Y, out: Z } );
export const lying = ( at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: [ 0, 0, - 1 ], out: Y } );
export const sloping = ( pitch: number, at: Vec = [ 0, 0, 0 ] ): Plane => ( { at, along: X, up: [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], out: [ 0, Math.cos( pitch ), Math.sin( pitch ) ] } );
/** A direction on a plane, and a place: so far along it, up it and out of it. */
export const way = ( p: Plane, a: number, b: number, c = 0 ): Vec => [ 0, 1, 2 ].map( ( k ) => a * p.along[ k ] + b * p.up[ k ] + c * p.out[ k ] ) as Vec;
export const spot = ( p: Plane, a: number, b: number, c = 0 ): Vec => from( p.at, way( p, a, b, c ), 1 );

export interface Bond {
	wide: number;
	high: number;
	/** the joint between two in a course, and between two courses, metres */
	joint: number;
	bed?: number;
	/** how a course goes: all lengthwise, each the half ( or `shift` ) of one further than the course below; lengthwise and endwise by turns; a course of each by turns; all in line */
	as?: 'running' | 'flemish' | 'english' | 'stack';
	shift?: number;
	/** how far one lies off its place: along, out of the face, and turned */
	loose?: readonly [ number, number, number ];
	variants?: number;
	older?: number;
}

/** A wall of blocks in courses, or a floor of them: its lower edge at the plane's place, its middle there along it, the blocks' faces in the plane. */
export function laidInCourses( s: Structure, p: Plane, name: string, n: Block, { wide, high, joint, bed = joint, as = 'running', shift = 0.5, loose = [ 0.0015, 0.0012, 0.006 ], variants = 16, older = 0.15 }: Bond, skip?: ( a: number, b: number, row: number, long: number ) => boolean ): void {

	const [ long, tall, deep ] = n.size;
	for ( let row = 0, b = bed / 2; b + tall < high + 0.5 * tall; row ++, b += tall + bed ) {

		const odd = row % 2 === 1;
		let end = as === 'english' && odd, a = - wide / 2 - ( as === 'running' && odd ? shift * ( long + joint ) : as === 'flemish' && odd ? ( long + deep ) / 2 + joint : end ? 0.25 * ( long + joint ) : 0 );
		for ( ; a < wide / 2; ) {

			const l = end ? deep : long, mid = a + l / 2;
			if ( mid > - wide / 2 && mid < wide / 2 && ! skip?.( mid, b + tall / 2, row, l ) ) {

				const at = spot( p, mid + jog( s, loose[ 0 ] ), b + tall / 2 + jog( s, 0.5 * loose[ 0 ] ), - ( end ? long : deep ) / 2 + jog( s, loose[ 1 ] ) ), t = jog( s, loose[ 2 ] ), sign = s.rng() < 0.5 ? 1 : - 1, up = way( p, jog( s, 0.3 * loose[ 2 ] ), s.rng() < 0.6 ? 1 : - 1, jog( s, loose[ 2 ] ) );
				s.place( block( s, name, n, variants ), at, end ? way( p, t, 0, sign ) : way( p, sign, 0.4 * t, t ), up, { older: jog( s, older ) } );

			}
			a += l + joint;
			if ( as === 'flemish' ) end = ! end;

		}

	}

}

/** What fills the joints: one bed as broad as all of it, its face `back` metres behind that of the blocks. */
export function bedded( s: Structure, p: Plane, n: Block, wide: number, high: number, back: number ): void {

	const deep = n.size[ 2 ];
	s.place( block( s, 'bed', { ...n, size: [ wide, high, deep ] }, 1 ), spot( p, 0, high / 2, - back - deep / 2 ), p.along, p.up );

}

/** Boards side by side, standing in the plane from its lower edge: each of its own breadth between the two. */
export function boarded( s: Structure, p: Plane, name: string, n: Timber, { wide, long, gap = 0.003, breadth, loose = 0.002, older = 0.12 }: { wide: number; long: number; gap?: number; breadth?: readonly [ number, number ]; loose?: number; older?: number } ): void {

	for ( let a = - wide / 2; a < wide / 2 - 0.02; ) {

		const broad = Math.min( breadth ? breadth[ 0 ] + ( breadth[ 1 ] - breadth[ 0 ] ) * Math.round( 8 * s.rng() ) / 8 : n.size[ 2 ], wide / 2 - a );
		s.place( timber( s, name, { ...n, size: [ long, n.size[ 1 ], broad ] }, 1000 ), spot( p, a + broad / 2, long / 2, jog( s, loose ) ), way( p, jog( s, 0.002 ), s.rng() < 0.5 ? 1 : - 1 ), way( p, jog( s, 0.006 ), 0, 1 ), { older: jog( s, older ) } );
		a += broad + gap;

	}

}

/** Rods woven round upright stakes, each going before one stake and behind the next: the lath under daub, a hurdle. The stakes stand in the plane; `rod` is how thick one is and how thick another, metres of radius. */
export function woven( s: Structure, p: Plane, n: Cane, { wide, high, apart, stake, rod, short = 0, variants = 1000 }: { wide: number; high: number; apart: number; stake: number; rod: readonly [ number, number ]; short?: number; variants?: number } ): void {

	const count = Math.max( 2, Math.round( wide / apart ) + 1 ), step = wide / ( count - 1 ), post = { ...n, radius: [ 0.92 * stake, 1.08 * stake ] as const }, thin = { ...n, radius: rod };
	for ( let i = 0; i < count; i ++ ) {

		const line = [ 0, 0.3, 0.62, 1 ].map( ( t ): Vec => [ ( t - 0.5 ) * high, 0.006 * Math.sin( 9 * t + i ), 0.005 * Math.cos( 7 * t + 2 * i ) ] );
		s.place( s.kind( 'stake', [ high, i % 4 ], variants, ( mesh, own ) => growCane( mesh, post, line, stake, own ) ), spot( p, i * step - wide / 2, high / 2 ), way( p, 0, 1 ), way( p, 0, 0, 1 ), { older: jog( s, 0.1 ) } );

	}
	for ( let k = 0, b = rod[ 1 ]; b < high - rod[ 0 ]; k ++ ) {

		const r = rod[ 0 ] + ( rod[ 1 ] - rod[ 0 ] ) * Math.round( 3 * s.rng() ) / 3, out = 0.92 * ( stake + r ), l = wide + 0.05 - short * s.rng(), m = Math.max( 8, Math.round( l / step * 4 ) );
		// (between two stakes it goes over from one side to the other)
		const own = Math.floor( s.rng() * 5 ), line = Array.from( { length: m + 1 }, ( _, i ): Vec => { const x = ( i / m - 0.5 ) * l, t = ( x + wide / 2 ) / step; return [ x, 0.0022 * Math.sin( 23 * x + 3 * own ), out * Math.tanh( 1.6 * Math.cos( Math.PI * ( t + k ) ) ) / 0.92 ]; } );
		s.place( s.kind( 'rod', [ k % 2, own, r, l ], variants, ( mesh, seed ) => growCane( mesh, thin, line, r, seed ) ), spot( p, jog( s, 0.01 ), b ), way( p, 1, jog( s, 0.006 ) ), way( p, 0, 1 ), { older: jog( s, 0.15 ) } );
		b += 1.9 * r + 0.0015 + 0.002 * s.rng();

	}

}

/** A stick of a lattice or a bar of a window: from where to where. */
export type Line = readonly [ Point, Point ];

/** A frame with a lattice in it, its middle at the plane's place. */
export function framed( s: Structure, p: Plane, w: number, h: number, lines: readonly Line[], { stile, stick }: { stile: Timber; stick: Timber }, inner = 0.8 ): void {

	const b = stile.size[ 1 ], d = stile.size[ 2 ];
	for ( const e of [ 1, - 1 ] ) {

		s.place( timber( s, 'stile', stile, 3, 2 * ( h + b ) + 0.03 ), spot( p, e * ( w + b / 2 ), 0, - d / 2 ), way( p, 0, 1 ), way( p, - e, 0 ), { older: jog( s, 0.08 ) } );
		s.place( timber( s, 'rail', stile, 3, 2 * w ), spot( p, 0, e * ( h + b / 2 ), - d / 2 + 0.0004 ), way( p, 1, 0 ), way( p, 0, - e ), { older: jog( s, 0.08 ) } );

	}
	sticks( s, p, lines, stick, inner * d );

}
/** The sticks of a lattice alone, each from one of its two places to the other; no two quite flush. */
export function sticks( s: Structure, p: Plane, lines: readonly Line[], stick: Timber, deep: number ): void {

	const t = stick.size[ 1 ];
	lines.forEach( ( [ a, b ], k ) => {

		const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), u = ( b[ 0 ] - a[ 0 ] ) / l, v = ( b[ 1 ] - a[ 1 ] ) / l, long = Math.round( ( l + 0.6 * t ) * 400 ) / 400;
		// (no two quite flush: a hair further in or out where they cross)
		s.place( timber( s, 'stick', stick, 3, long ), spot( p, ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, - deep / 2 - 0.004 + 0.0007 * ( k % 3 ) + jog( s, 0.0004 ) ), way( p, u, v ), way( p, - v, u, jog( s, 0.01 ) ), { older: jog( s, 0.12 ) } );

	} );

}
