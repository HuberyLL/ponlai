// How a medieval roof is covered, whatever its shape: the sides come from the skeleton
// ( render/building/plan/Roof.ts ), with their hips, valleys, verges and round ones.
//
// Three ways of laying. Flat pieces lie in courses, two or three deep, each course with its lower end on the
// last: tiles, slates of stone, shingles; squared stones that lie flush climb a spire in the same way. Hollow
// tiles run in rows from the eave to the ridge. Straw hangs in tufts from every lath and is cut off along the
// eave. What closes the edges is told apart: a ridge and hips, boards along a gable and an eave.
import { type MasonryBlock as Block, type Bundle, type Cane, type Carved, type Form, type Log, type Point, type Structure, type Timber, type MadeVec as Vec, growBundle, growCane } from '../../../../packages/render/making.ts';
import { type Roof, type Side, type Thatch, acrossOf, heightOf, lapped, levelsOn, onSide, raftersOf, reachAt, risesOf, strung, tipOf, upTo } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { type CoatedTimber, type Plane, Y, block, carved, cutBlock, from, jog, plain as bar, spot, timber, tooThin, way } from '../Laying.ts';
import { sharp } from '../Making.ts';
import { type PitchedKit, pitched } from '../Pitched.ts';
import { stem } from '../RoundWood.ts';
import { EUROPE_ROOFS } from './Roofs.ts';
import { clipped } from './Stones.ts';

/** One of the flat pieces: a tile of clay with a nib, a slab of stone, a cleft or sawn board. */
export type Scale = { tile: Omit<Carved, 'form'>; camber: number } | { stone: Block } | { wood: Timber };
export interface Scales {
	as: 'scales';
	name: string;
	piece: Scale;
	/** the courses from the eave to the ridge, spread over whatever the roof is long: how long a piece is, how broad, how thick, how much of it the next course leaves bare */
	courses: ReadonlyArray<readonly [ long: number, broad: number, thick: number, shown: number ]>;
	/** the breadths there are, as shares; one alone: every joint lies over the middle of the piece below */
	breadths?: readonly number[];
	gap: number;
	/** they lie in the roof's plane and do not lap */
	flush?: boolean;
	/** how far the first course hangs over */
	hangs?: number;
	variants?: number;
	loose?: number;
	/** split so thin that the steps of its mesh must stay under its own thickness, from however far the roof is seen */
	split?: boolean;
}
/** Hollow tiles in pairs, one on its back and one over two of them. */
export interface Hollow { as: 'hollow'; nun: Omit<Carved, 'form'>; monk: Omit<Carved, 'form'>; fill: Omit<Carved, 'form'>; pair: { long: number; shown: number; apart: number; nun: { low: number; high: number; arc: number }; monk: { low: number; high: number }; thick: number; lifted: number } }
export interface Straw { as: 'straw'; of: Thatch; ridge: Thatch; hazel: Cane; /** how far down the ridge's own band comes */ band: number; /** how high over the rafters it lies, a share of the straw's thickness: less where the tufts are long, since the straw thins out within a tuft's length of the ridge */ high?: number; /** pairs of sticks that cross over the ridge and weigh it down: how long, how far apart */ riders?: { of: Log; long: number; apart: number } }
/** Sods cut from a meadow, laid like stones on their backs or their bellies, and what goes on growing on them: so many tufts to a metre each way, one wetter place greener than the next. */
export interface Turf { as: 'turf'; sods: Scales; grass: Bundle; apart: number }
/** What covers a crest: two wings to the roof's own pitch, or a round back; `leg`: how broad a wing is, or its radius. */
export interface Crest { look: Omit<Carved, 'form'>; round?: boolean; long: number; leg: number; thick: number; /** the lime it is bedded in */ bed?: Omit<Carved, 'form'> }
export interface RoofKit {
	cover: Scales | Hollow | Straw | Turf | { as: 'skin'; kit: PitchedKit };
	rafter?: { wood: CoatedTimber; apart: number; wide: number };
	/** a lath under every course: where one looks up at the roof from within */
	lath?: Timber;
	crest?: Crest;
	hip?: Crest;
	/** a board along a gable's edge, along the eave: how high and how thick */
	verge?: CoatedTimber;
	/** what the boards of a gable end in where they cross over the ridge, how high it is as it is drawn, and how high here */
	heads?: { of: CoatedTimber; drawn: number; high: number };
	eave?: CoatedTimber;
}

const step = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];

/** A side by the way up its slope: how long that is, how far in one is after so many metres of it, and back. */
function slopeOf( side: Side ): { long: number; inAt: ( s: number ) => number; upAt: ( d: number ) => number } {

	const n = 80, tip = tipOf( side ), high = heightOf( side.rise ), d = Array.from( { length: n + 1 }, ( _, i ) => tip + ( side.top - tip ) * i / n ), run = [ 0 ];
	for ( let i = 1; i <= n; i ++ ) run.push( run[ i - 1 ] + Math.hypot( d[ i ] - d[ i - 1 ], high( d[ i ] ) - high( d[ i - 1 ] ) ) );
	const read = ( from: readonly number[], to: readonly number[], v: number ) => { let i = 0; while ( i < n - 1 && from[ i + 1 ] < v ) i ++; const t = ( v - from[ i ] ) / Math.max( 1e-9, from[ i + 1 ] - from[ i ] ); return to[ i ] + ( to[ i + 1 ] - to[ i ] ) * ( v > from[ n ] ? 1 : t ); };
	return { long: run[ n ], inAt: ( s ) => read( run, d, s ), upAt: ( v ) => read( d, run, v ) };

}
/** How far in a side changes its slope: a rafter ends there and another begins. */
const bendsOf = ( { rise, top }: Side ): number[] => { const lean = rise.slice( 1 ).map( ( b, i ) => ( b[ 1 ] - rise[ i ][ 1 ] ) / ( b[ 0 ] - rise[ i ][ 0 ] ) ); return rise.slice( 1, - 1 ).filter( ( b, i ) => b[ 0 ] < top - 0.2 && Math.abs( Math.atan( lean[ i + 1 ] ) - Math.atan( lean[ i ] ) ) > 0.05 ).map( ( b ) => b[ 0 ] ); };
/** Whether a side goes on past its gable: where it ends against a wall there is no board. */
const reaches = ( end: Side[ 'ends' ][ number ] ): boolean => 'over' in end && end.over > 0.02;
/** The plane that touches a side at a place, `off` over the rafters' bed. */
function planeOn( side: Side, a: number, d: number, off: number ): Plane {

	const e = 0.01, along = unit( less( onSide( side, a + e, d, off ), onSide( side, a - e, d, off ) ) ), up = unit( less( onSide( side, a, d + e, off ), onSide( side, a, d - e, off ) ) );
	return { at: onSide( side, a, d, off ), along, up, out: unit( cross( along, up ) ) };

}

/** A flat tile seen from its side: bowed along its length by the fire, a nib under its upper end that hangs on the lath. */
const flatForm = ( long: number, wide: number, t: number, camber: number ): Form => {

	const bend = ( x: number ) => camber * ( 1 - ( 2 * x / long - 1 ) ** 2 ), at = [ 0.25, 0.5, 0.75 ].map( ( k ) => k * long );
	return { kind: 'sawn', thick: wide, line: [ [ 0, 0 ], [ 0, 0 ], ...at.map( ( x ): Point => [ x, bend( x ) ] ), ...sharp( [ long - 0.03, bend( long - 0.03 ) ], [ long - 0.026, - 0.012 ], [ long - 0.006, - 0.012 ], [ long, bend( long ) ], [ long, bend( long ) + t ] ), ...at.map( ( x ): Point => [ x, bend( x ) + t ] ).reverse(), [ 0, t ], [ 0, t ] ] };

};
/** Puts a piece with the middle of its lower end's under side at a place of a plane, `x` up the roof. */
function put( s: Structure, { name, piece, variants = 12, split }: Pick<Scales, 'name' | 'piece' | 'variants' | 'split'>, [ l, thick, w ]: Vec, whole: boolean, at: Vec, x: Vec, y: Vec, older: number ): void {

	const count = whole ? variants : 2, mid = ( by: number ): Vec => [ 0, 1, 2 ].map( ( e ) => at[ e ] + x[ e ] * l / 2 + y[ e ] * by ) as Vec;
	if ( 'tile' in piece ) { if ( tooThin( s, piece.tile, [ l, thick, w ] ) ) s.place( bar( s, name, piece.tile, [ l, thick, w ], count ), mid( thick / 2 ), x, y, { older } ); else s.place( carved( s, name, { ...piece.tile, form: flatForm( l, w, thick, piece.camber ) }, count, thick ), at, x, y, { older } ); }
	else if ( 'stone' in piece ) s.place( block( s, name, { ...piece.stone, size: [ l, thick, w ] }, count ), mid( thick / 2 ), x, y, { older } );
	else s.place( timber( s, name, { ...piece.wood, size: [ l, thick, w ], ...split && { fine: [ Math.min( piece.wood.fine[ 0 ], l / 3 / ( s.bearing.coarse ?? 1 ) ), Math.min( piece.wood.fine[ 1 ], thick / 3 / ( s.bearing.coarse ?? 1 ) ) ] as const } }, count ), mid( thick / 2 ), x, y, { older } );

}

/** The joints across one span of a course. */
function jointsOf( s: Structure, side: Side, from: number, to: number, wide: number, odd: boolean, breadths: readonly number[] ): number[] {

	const out = [ from ], verge = ( which: 0 | 1, a: number ) => 'over' in side.ends[ which ] && Math.abs( Math.abs( a ) - side.half - ( side.ends[ which ] as { over: number } ).over ) < 0.02;
	if ( breadths.length === 1 ) {

		const phase = ( verge( 0, from ) ? from : 0 ) + ( odd ? wide / 2 : 0 );
		for ( let i = Math.ceil( ( from - phase ) / wide + 1e-6 ); phase + i * wide < to - 1e-6; i ++ ) out.push( phase + i * wide );

	} else for ( let a = from + wide * breadths[ 0 ] * ( 0.35 + 0.65 * s.rng() ); a < to - 1e-6; a += wide * breadths[ Math.floor( breadths.length * s.rng() ) ] ) out.push( a );
	out.push( to );
	// (a sliver goes with its neighbour)
	if ( out.length > 3 && out[ 1 ] - out[ 0 ] < 0.36 * wide ) out.splice( 1, 1 );
	if ( out.length > 3 && out[ out.length - 1 ] - out[ out.length - 2 ] < 0.36 * wide ) out.splice( out.length - 2, 1 );
	return out;

}

function scaled( s: Structure, side: Side, kit: Scales, off: number, lath?: Timber ): void {

	const { courses, breadths = [ 1 ], gap, flush = false, hangs = flush ? 0 : 0.03, loose = 1 } = kit, { long: all, inAt, upAt } = slopeOf( side ), bed = off + ( lath?.size[ 1 ] ?? 0.022 );
	let b = - hangs, high = flush ? 0 : courses[ 0 ][ 2 ] * courses[ 0 ][ 0 ] / courses[ 0 ][ 3 ];
	for ( let k = 0; b < all - 0.02; k ++ ) for ( const under of k || flush ? [ false ] : [ true, false ] ) {

		const [ long, broad, thick, shown ] = courses[ Math.min( courses.length - 1, Math.floor( Math.max( 0, b ) / all * courses.length ) ) ], l0 = Math.min( under ? 0.6 * long : long, all - b ), low = under ? high - thick - 0.001 : high, lean = flush ? 0 : low / Math.max( long * ( under ? 0.6 : 1 ), 0.05 ), seen = Math.min( shown, all - b ), d = inAt( Math.max( 0.001, b + seen / 2 ) ), share = side.round ? Math.max( 0.02, 1 - d / side.round ) : 1;
		for ( const [ part, [ from, to ] ] of acrossOf( side, d ).entries() ) {

			// (where a side runs out into a point nothing as broad as a hand finds room)
			if ( ! flush && ! side.round && to - from < 0.08 ) continue;
			let joints: number[];
			if ( side.round ) { const n = Math.max( 5, Math.round( 2 * side.half * share / ( broad + gap ) ) ); joints = Array.from( { length: n + 1 }, ( _, i ) => - side.half + 2 * side.half * ( i + ( k % 2 ? 0.5 : 0 ) + ( breadths.length > 1 && i && i < n ? jog( s, 0.18 ) : 0 ) ) / n ); }
			else joints = jointsOf( s, side, from, to, broad + gap, Boolean( k % 2 ) !== under, breadths );
			for ( let i = 1; i < joints.length; i ++ ) {

				const [ a0, a1 ] = [ joints[ i - 1 ], joints[ i ] ], w = ( a1 - a0 ) * share - gap, mid = ( a0 + a1 ) / 2;
				if ( w < 0.02 ) continue;
				if ( flush && ! side.round && 'stone' in kit.piece ) {

					// (squared stones are cut to a hip, from its place at their foot to that at their head)
					const [ low, top ] = [ b, b + l0 ].map( ( v ) => acrossOf( side, inAt( v ) )[ part ] ?? [ mid, mid ] ), l = l0 - gap, x0 = ( i > 1 ? a0 : Math.min( low[ 0 ], top[ 0 ] ) ) - mid + gap / 2, x1 = ( i < joints.length - 1 ? a1 : Math.max( low[ 1 ], top[ 1 ] ) ) - mid - gap / 2, [ m, n ] = [ 0, 1 ].map( ( e ) => ( top[ e ] - low[ e ] ) / l0 );
					const line = clipped( clipped( [ [ x0, - l / 2 ], [ x1, - l / 2 ], [ x1, l / 2 ], [ x0, l / 2 ] ], [ - 1, m ], mid - low[ 0 ] - ( m * l0 + gap ) / 2 ), [ 1, - n ], low[ 1 ] - mid + ( n * l0 - gap ) / 2 ), wide = line.map( ( p ) => p[ 0 ] );
					if ( line.length < 3 || Math.max( ...wide ) - Math.min( ...wide ) < 0.03 ) continue;
					if ( line.length !== 4 || line.some( ( p ) => Math.min( Math.abs( p[ 0 ] - x0 ), Math.abs( p[ 0 ] - x1 ) ) > 0.004 ) ) { const p = planeOn( side, mid, d, bed ); s.place( cutBlock( s, `${ kit.name } cut`, kit.piece.stone, line, thick, 1 ), spot( p, 0, b + l0 / 2 - Math.max( 0.001, b + seen / 2 ), thick / 2 + jog( s, 0.0015 ) ), p.along, p.up, { older: jog( s, 0.24 ) } ); continue; }

				}
				// (near a hip its head would stand out over the other side: it is cut shorter)
				let l = l0;
				if ( ! side.round && ! flush ) { const edge = Math.abs( a0 ) > Math.abs( a1 ) ? a0 : a1, room = upAt( upTo( side, edge ) ) - b; if ( room < l - 0.01 ) l = Math.max( Math.min( l, seen + 0.012 ), room + 0.03 ); }
				const whole = Math.abs( l - long ) < 0.002 && ( breadths.length > 1 || Math.abs( w - broad ) < 0.004 ), p = planeOn( side, mid, d, bed ), foot = spot( p, 0, Math.max( b, - hangs ) - Math.max( 0.001, b + seen / 2 ) + ( flush ? 0 : jog( s, 0.0045 * loose ) ), low + ( flush ? jog( s, 0.0015 ) : 0.0006 * s.rng() ) ), t = lean + ( flush ? 0 : jog( s, 0.006 * loose ) );
				put( s, kit, [ whole ? long : step( l, 0.02 ) - ( flush ? gap : 0 ), thick, Math.abs( w - broad ) < 0.004 ? broad : step( w, 0.01 ) ], whole, foot, way( p, jog( s, 0.008 * loose ), Math.cos( t ), - Math.sin( t ) ), way( p, jog( s, 0.009 * loose ), 0, 1 ), jog( s, 0.24 ) );

			}

		}
		if ( lath && ! flush && b + l0 < all - 0.03 ) for ( const line of levelsOn( side, inAt( b + l0 - 0.03 ), off + lath.size[ 1 ] / 2 ) ) strung( s, line, Y, [ { unit: ( piece ) => timber( s, 'lath', lath, 3, step( piece, 0.05 ) ), long: 1.6, over: 0, from: 0.02, to: 0.02 } ] );
		if ( under ) continue;
		b += shown;
		// (each course lies on the top of the last)
		if ( ! flush ) high = high - lean * shown + thick + 0.001;

	}

}

function hollowed( s: Structure, side: Side, { nun, monk, fill, pair }: Hollow, off: number ): void {

	const { long, shown, apart, thick, lifted } = pair, bent = ( { low, high }: { low: number; high: number }, l: number, arc: number ): Form => { const top = low + ( high - low ) * l / long; return { kind: 'turned', arc, straight: true, line: [ [ 0, low ], [ l, top ], [ l, top - thick ], [ 0, low - thick ] ] }; }, cut = ( l: number | null ) => l === null ? long : Math.max( 0.06, step( l, 0.04 ) );
	const loose = [ 0.007, 0.004, 0.0015, 0.013, 0.025, 0.21 ] as const;
	// (a shell so thin needs cells well under its own thickness, however far away the roof is seen from; and its broken edges are looked for in cells three times as wide, which find an edge anywhere on it and break holes through it: seen from so far it has none)
	const coarse = s.bearing.coarse ?? 1, fine = thick / 2.5 / coarse, seen = ( of: Omit<Carved, 'form'> ): Omit<Carved, 'form'> => ( { ...of, fine: Math.min( of.fine, fine ), chips: 3 * of.fine * coarse > 0.6 * thick ? undefined : of.chips } );
	lapped( s, side, { apart, bed: off, gutter: 0.05, middle: 0.5, laps: [
		{ unit: ( l ) => carved( s, 'nun', { ...seen( nun ), form: bent( pair.nun, cut( l ), pair.nun.arc ) }, l === null ? 7 : 2 ), long, shown, beside: 0.5, hangs: 0.06, over: pair.nun.high + 0.002, turned: true, loose },
		{ unit: ( l ) => carved( s, 'monk', { ...seen( monk ), form: bent( pair.monk, cut( l ), Math.PI ) }, l === null ? 9 : 2 ), long, shown, hangs: 0.03, over: lifted, loose },
		{ unit: () => carved( s, 'fill', { ...fill, form: { kind: 'turned', arc: Math.PI, line: [ [ 0, 0.082 ], [ 0.05, 0.08 ], [ 0.05, 0.004 ], [ 0, 0.004 ] ] } }, 4 ), long: 0.05, shown: 1, hangs: 0.012, over: lifted, count: 1, loose: [ 0.003, 0.002, 0, 0, 0, 0.1 ] },
	] } );

}

/** Tufts of straw on a side from so far up its slope, `high` over the rafters' bed; the lowest are cut off along a line `reach` below the first lath. */
function strewn( s: Structure, side: Side, of: Thatch, off: number, from = 0, sinks = 0 ): void {

	const { long: all, inAt } = slopeOf( side ), whole = of.tuft.length[ 1 ], lean = Math.asin( Math.min( 0.6, of.thick / whole ) ), courses = Math.floor( ( all - from - of.reach + sinks ) / of.laths + 0.3 ), own = s.rng() * 100, cuts = 0.08, apart = of.apart;
	for ( let k = 0; k <= courses; k ++ ) {

		const b = Math.min( all - 0.01, from + of.reach + k * of.laths ), d = inAt( b ), share = side.round ? Math.max( 0.03, 1 - d / side.round ) : 1;
		for ( const [ a0, a1 ] of acrossOf( side, d ) ) for ( let a = a0 + ( k % 2 ? 0.5 : 0.1 ) * apart / share, n = 0; a < a1 && n < 4000; a += apart / share, n ++ ) {

			const u = a + jog( s, 0.3 * apart ), hung = b - from + of.strays * ( jog( s, 1 ) + 1.6 * noise3( u * 2.3, k * 0.7, own ) ), left = hung / Math.cos( lean ), cut = left < whole ? Math.max( cuts, step( left, cuts ) ) : undefined;
			const p = planeOn( side, Math.max( a0 + 0.02, Math.min( a1 - 0.02, u ) ), d, off ), turn = of.askew * ( jog( s, 1.4 ) + 1.2 * noise3( u * 3, b * 3, own + 27 ) ), hangs = of.tuft.hangs * ( cut === undefined ? 1 : cut / whole ), up = cut === undefined ? 0 : 0.75 * ( cut - left ) * Math.cos( lean );
			const kind = s.kind( 'tuft', cut === undefined ? [ whole ] : [ whole, tidy( cut ) ], cut === undefined ? 8 : 2, ( mesh, seed ) => growBundle( mesh, { ...of.tuft, hangs, ...cut === undefined ? {} : { cut } }, seed ), of.tuft );
			s.place( kind, spot( p, 0, up, 0.02 + of.uneven * ( noise3( u * 1.7, b * 1.4, own + 7 ) + 0.4 * noise3( u * 6, b * 3, own + 17 ) ) ), way( p, turn, - Math.cos( lean ), Math.sin( lean ) + jog( s, 0.02 ) ), way( p, jog( s, 0.12 ), Math.sin( lean ), Math.cos( lean ) ), { step: 2 + k, older: of.aged * ( jog( s, 1 ) + 1.5 * noise3( u * 1.4, b * 1.1, own + 37 ) ) } );

		}

	}

}
/**
 * How high over the rafters' bed the straw of a side ends, at any place ( a, d ) of it, for what lies on it. A tuft
 * runs straight from its head on the laths down and out to its butts, and the highest of those that pass over a
 * place is its surface: it swells where the roof grows steeper below, and thins out toward the ridge and the
 * hips, where there are no more heads above.
 */
export function strawTop( side: Side, { of, ridge, band, high = 0.8 }: Straw, rafter: number ): ( a: number, d: number ) => number {

	const { long: all, upAt } = slopeOf( side ), rise = heightOf( side.rise ), pitch = ( d: number, e = 0.01 ) => Math.atan( ( rise( d + e ) - rise( d - e ) ) / ( 2 * e ) ), second = rafter + high * of.thick / Math.cos( pitch( side.top - 0.05, 0.05 ) );
	const over = ( { thick, tuft }: Thatch, bed: number, d: number, last: number ): number => {

		const whole = tuft.length[ 1 ], lean = Math.asin( Math.min( 0.6, thick / whole ) ), n = 24;
		let most = - Infinity;
		// (how far out it reaches goes by its own pitch, not by the way down the roof, which may bend)
		for ( let i = 0; i <= n; i ++ ) { const h = Math.min( last, d + whole * i / n ), p = pitch( h ); if ( h - d <= whole * Math.cos( p - lean ) ) most = Math.max( most, rise( h ) + bed + ( 0.02 + tuft.held[ 0 ] ) / Math.cos( p ) - ( h - d ) * Math.tan( p - lean ) ); }
		return most - rise( d );

	};
	return ( a, d ) => {

		// (the last head over this place: at the ridge, or where the hip comes to it)
		let last = side.top;
		if ( Math.abs( a ) > reachAt( side, a < 0 ? 0 : 1, last ) ) { let low = d; for ( let k = 0; k < 24; k ++ ) { const m = ( low + last ) / 2; if ( Math.abs( a ) > reachAt( side, a < 0 ? 0 : 1, m ) ) last = m; else low = m; } }
		return Math.max( over( of, rafter, d, last ), upAt( d ) > all - band ? over( ridge, second, d, last ) : 0 );

	};

}
/** Grass on a side, thicker where it is wet, bent down the slope by its own weight. */
function grown( s: Structure, side: Side, { grass, apart }: Turf, off: number ): void {

	const { long, inAt } = slopeOf( side ), own = s.rng() * 100;
	for ( let b = - 0.02; b < long; b += apart ) for ( const [ a0, a1 ] of acrossOf( side, inAt( Math.max( 0, b ) ) ) ) for ( let a = a0 + apart * s.rng(); a < a1; a += apart * ( 0.5 + s.rng() ) ) {

		const wet = 0.5 + 0.7 * noise3( a * 0.7, b * 0.9, own ), p = planeOn( side, a, inAt( Math.max( 0.01, Math.min( long - 0.01, b + jog( s, 0.5 * apart ) ) ) ), off );
		if ( s.rng() > 0.55 + 0.6 * wet ) continue;
		s.place( s.kind( 'tuft', [], 10, ( mesh, seed ) => growBundle( mesh, grass, seed ), grass ), spot( p, 0, 0, - 0.015 ), way( p, jog( s, 0.5 ), - 0.35 + jog( s, 0.45 ), 1 ), way( p, jog( s, 0.6 ), 1 ), { size: 0.6 + 0.7 * Math.max( 0, wet ) * ( 0.6 + 0.6 * s.rng() ), older: 0.35 * ( 0.5 - wet ) + jog( s, 0.18 ) } );

	}

}
/** A rod of hazel along a line. */
function rodded( s: Structure, hazel: Cane, line: readonly Vec[], r: number ): void {

	if ( Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => line[ line.length - 1 ][ k ] - line[ 0 ][ k ] ) ) < 0.15 ) return;
	strung( s, line, Y, [ { unit: ( long ) => { const l = step( long, 0.1 ); return s.kind( 'ligger', [ l, r ], 5, ( mesh, own ) => growCane( mesh, hazel, Array.from( { length: Math.max( 4, Math.round( l / 0.06 ) ) + 1 }, ( _, k, all = Math.max( 4, Math.round( l / 0.06 ) ) ): Vec => [ ( k / all - 0.5 ) * ( l + 0.06 ), 0.004 * noise3( k * 0.4, own % 91, 2.2 ), 0.006 * noise3( k * 0.3, own % 83, 7.1 ) ] ), r, own ), hazel ); }, long: 1.6, over: 0, loose: [ 0.01, 0.006, 0.002, 0.006, 1, 0.15 ] } ] );

}

/** Pieces end to end over an edge where two sides meet, each sloping away by `p` radians: their sides lie on what covers those. */
function crested( s: Structure, name: string, { look, round = false, long, leg, thick, bed }: Crest, line: readonly Vec[], p: number ): void {

	if ( line.length < 2 ) return;
	const c = Math.cos( p ), d = Math.sin( p ), t = thick, half = Math.min( 1.3, Math.PI / 2 - 0.25 * p );
	// (a round one is wide enough, or sits as deep, that the edge below does not come through)
	const sunk = round ? Math.max( - leg * Math.sin( half ) * d / c - leg * Math.cos( half ), - leg + thick + 0.012 ) : 0.006;
	const form: Form = round
		? { kind: 'turned', arc: 2 * half, straight: true, line: [ [ - long / 2, leg ], [ long / 2, leg ], [ long / 2, leg - t ], [ - long / 2, leg - t ] ] }
		: { kind: 'run', long, line: sharp( [ - leg * c - t * d, - leg * d + t * c ], [ 0, t / c ], [ leg * c + t * d, - leg * d + t * c ], [ leg * c, - leg * d ], [ 0, 0 ], [ - leg * c, - leg * d ] ) };
	const one = ( l: number, whole: Form ): Form => whole.kind === 'run' ? { ...whole, long: l } : whole.kind === 'turned' ? { ...whole, line: whole.line.map( ( [ x, y ] ): Point => [ Math.sign( x ) * l / 2, y ] ) } : whole;
	strung( s, line, Y, [
		{ unit: ( l ) => carved( s, name, { ...look, form: one( Math.max( 0.05, step( l - 0.006, 0.01 ) ), form ) }, 6 ), long, over: sunk, loose: [ 0.002, 0.003, 0.003, 0.008, 0.012, 0.2 ] },
		// (lime under its edges)
		...bed ? ( [ - 1, 1 ] as const ).map( ( e ) => { const w = round ? leg * Math.sin( half ) : leg * c, h = round ? sunk + leg * Math.cos( half ) : - leg * d; return { unit: ( l: number ) => carved( s, `${ name } bed`, { ...bed, form: { kind: 'run', long: step( l + 0.01, 0.02 ), line: [ [ - 0.035, - 0.03 ], [ - 0.03, 0.004 ], [ 0.012 * e, 0.008 ], [ 0.03, 0.002 ], [ 0.035, - 0.03 ] ] } as Form }, 3 ), long: 0.4, over: h - 0.002, beside: - e * ( w - 0.02 ), loose: [ 0, 0.002, 0.002, 0.004, 0.01, 0.15 ] as const }; } ) : [],
	] );

}

export function covered( s: Structure, roof: Roof, kit: RoofKit ): void {

	const { sides, rafter, thick } = roof, { cover, rafter: ribs, lath, crest, hip = crest, verge, eave } = kit;
	if ( ribs ) for ( const side of sides ) for ( const { foot, head } of raftersOf( side, { lines: [ tipOf( side ) + 0.04, ...bendsOf( side ), side.top ], apart: ribs.apart, beam: 0.05 } ) ) {

		const l = Math.hypot( head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ), d = less( head, foot ), up = rafter * ( Math.hypot( d[ 0 ], d[ 2 ] ) / l ), high = tidy( Math.max( 0.05, up ) );
		s.place( timber( s, 'rafter', { ...ribs.wood, size: [ 1, high, ribs.wide ] }, 5, step( l, 0.02 ) ), [ ( foot[ 0 ] + head[ 0 ] ) / 2, ( foot[ 1 ] + head[ 1 ] ) / 2 + rafter / 2, ( foot[ 2 ] + head[ 2 ] ) / 2 ], d, Y, { older: jog( s, 0.12 ) } );

	}
	if ( cover.as === 'skin' ) { pitched( s, roof, cover.kit ); return; }
	const pitchAt = ( side: Side, d: number ) => Math.atan( ( heightOf( side.rise )( d ) - heightOf( side.rise )( d - 0.1 ) ) / 0.1 );
	for ( const side of sides ) {

		if ( cover.as === 'scales' ) scaled( s, side, cover, cover.flush ? thick - cover.courses[ 0 ][ 2 ] - 0.02 : rafter, lath );
		if ( cover.as === 'turf' ) { scaled( s, side, cover.sods, thick - cover.sods.courses[ 0 ][ 2 ] - 0.02 ); grown( s, side, cover, thick ); }
		if ( cover.as === 'hollow' ) hollowed( s, side, cover, rafter + 0.02 );
		if ( cover.as === 'straw' ) {

			const { long: all, inAt } = slopeOf( side ), second = rafter + ( cover.high ?? 0.8 ) * cover.of.thick / Math.cos( pitchAt( side, side.top ) );
			strewn( s, side, cover.of, rafter );
			// (the ridge's own band lies over it, and rods hold it down)
			strewn( s, side, cover.ridge, second, Math.max( 0.05, all - cover.band ), 0.05 );
			for ( const b of [ all - cover.band + 0.13, all - cover.band * 0.62, all - 0.3 ] ) for ( const line of levelsOn( side, inAt( b ), second + 1.05 * cover.ridge.thick ) ) rodded( s, cover.hazel, line, 0.008 );

		}

	}
	sides.forEach( ( side, i ) => {

		if ( side.round ) return;
		if ( ( i < sides.length / 2 || sides.length === 1 ) && ( crest || cover.as === 'straw' ) && sides.length !== 1 ) for ( const line of levelsOn( side, side.top - 1e-4, 0 ) ) {

			const p = pitchAt( side, side.top ), over = line.map( ( v ): Vec => [ v[ 0 ], v[ 1 ] + ( cover.as === 'hollow' ? rafter + 0.08 : cover.as === 'scales' ? rafter + ( cover.flush ? thick - rafter : 0.03 + 1.6 * cover.courses[ cover.courses.length - 1 ][ 2 ] / Math.cos( p ) ) : 0 ), v[ 2 ] ] );
			if ( Math.hypot( ...less( line[ 0 ], line[ line.length - 1 ] ) ) < 0.25 ) continue;
			if ( cover.as === 'straw' ) {

				// (a roll of straw lies along the ridge under the band)
				const lift = rafter + ( cover.high === undefined ? 0.55 : 0.7 * cover.high ) * cover.of.thick / Math.cos( p ), tuft = cover.ridge.tuft;
				strung( s, line.map( ( v ): Vec => [ v[ 0 ], v[ 1 ] + lift, v[ 2 ] ] ), Y, ( [ - 0.09, 0, 0.09 ] ).map( ( beside, k ) => ( { unit: () => s.kind( 'roll', [], 4, ( mesh, own ) => growBundle( mesh, { ...tuft, held: [ 0.13, 0.12 ], foot: [ 0.13, 0.12 ], tips: [ 0.14, 0.12 ], hangs: 0, bevel: 0, stalks: 700 }, own ), tuft ), long: 0.62, over: k === 1 ? 0.13 : 0, beside, centred: false, loose: [ 0.03, 0.01, 0.01, 0.02, 3, 0.1 ] } ) ) );
				if ( ! cover.riders ) continue;
				const { of, long, apart } = cover.riders, r = 0.03, on = rafter + ( 0.95 * cover.of.thick + 1.3 * cover.ridge.thick + r ) / Math.cos( p );
				for ( let k = 1, next = 0.4 * apart; k < line.length; k ++ ) {

					const a = line[ k - 1 ], d = less( line[ k ], a ), whole = Math.hypot( ...d ), w = unit( d );
					for ( ; next < whole; next += apart ) for ( const e of [ - 1, 1 ] ) {

						// (it lies on the straw of its own side and stands out over the other)
						const t = next + 1.1 * e * r + jog( s, 0.04 ), up: Vec = [ - e * w[ 2 ] * Math.cos( p ), Math.sin( p ), e * w[ 0 ] * Math.cos( p ) ], top = [ 0, 1, 2 ].map( ( i ) => a[ i ] + w[ i ] * t + ( i === 1 ? on : 0 ) ) as Vec, out = 0.3 + jog( s, 0.07 );
						stem( s, 'rider', of, [ 0, 1, 2 ].map( ( i ) => top[ i ] - up[ i ] * ( long - 0.3 ) ) as Vec, [ 0, 1, 2 ].map( ( i ) => top[ i ] + up[ i ] * out ) as Vec, { r, variants: 4, up: w } );

					}
					next -= whole;

				}

			} else if ( crest ) crested( s, 'ridge tile', crest, over, p );

		}
		if ( hip && cover.as !== 'straw' ) for ( const line of risesOf( side, 0, 'hip', rafter + ( cover.as === 'hollow' ? 0.09 : cover.as === 'scales' && ! cover.flush ? 0.05 : thick - rafter ) ) ) {

			// (seen along the hip, how steeply each side falls away from it)
			const p = pitchAt( side, side.top ), m = sides.length, cos = Math.cos( p ) ** 2 + Math.sin( p ) ** 2 * Math.cos( 2 * Math.PI / m );
			// (many hips that meet in one point end below it, under what closes it)
			if ( m > 4 ) { const [ a, b ] = line.slice( - 2 ), d = less( a, b ), l = Math.hypot( ...d ); line[ line.length - 1 ] = from( b, d, Math.min( 0.9, 0.3 / l ) ); }
			crested( s, 'hip tile', hip, line, Math.acos( Math.min( 1, cos ) ) / 2 );

		}
		if ( verge && cover.as !== 'straw' ) for ( const which of [ 0, 1 ] as const ) if ( reaches( side.ends[ which ] ) ) for ( const line of risesOf( side, which, 'verge', rafter - verge.size[ 1 ] / 2 + 0.03 ) ) strung( s, line, Y, [ { unit: ( l ) => timber( s, 'barge board', verge, 3, step( l, 0.02 ) ), long: 3.4, over: 0, beside: ( which ? 1 : - 1 ) * ( - verge.size[ 2 ] / 2 ), loose: [ 0.001, 0.001, 0.002, 0.002, 0.003, 0.1 ] } ] );
		if ( verge && kit.heads && ! side.round ) for ( const which of [ 0, 1 ] as const ) if ( reaches( side.ends[ which ] ) ) for ( const line of risesOf( side, which, 'verge', rafter ) ) {

			// (one before the other, each past the ridge by the breadth of a board and its own head)
			const { of, drawn, high } = kit.heads, end = line[ line.length - 1 ], u = unit( less( end, line[ line.length - 2 ] ) ), flat = Math.hypot( u[ 0 ], u[ 2 ] ) || 1, on: Vec = [ u[ 0 ] / flat * u[ 1 ], - flat, u[ 2 ] / flat * u[ 1 ] ], e = ( which ? 1 : - 1 ) * ( 0.02 + ( i < sides.length / 2 ? 0 : verge.size[ 2 ] + 0.004 ) );
			s.place( timber( s, 'barge head', of, 2 ), [ 0, 1, 2 ].map( ( k ) => end[ k ] - 0.1 * u[ k ] + e * side.along[ k ] ) as Vec, on, u, { size: high / drawn } );

		}
		if ( eave ) for ( const line of levelsOn( side, tipOf( side ) + 0.02, rafter - eave.size[ 1 ] / 2 ) ) strung( s, line, Y, [ { unit: ( l ) => timber( s, 'eave board', eave, 3, step( l, 0.02 ) ), long: 3, over: 0, loose: [ 0.001, 0.001, 0.002, 0.002, 0.003, 0.1 ] } ] );

	} );

}

const { plain, monks, riven, slates, cleft, straw, ridge } = EUROPE_ROOFS, formless = ( { form: _form, ...look }: Carved ): Omit<Carved, 'form'> => look;
const LIME = formless( ridge.lime.bed ), CLAY = formless( plain.tile );
/** What a roof is laid of in medieval Europe, by what it was called. */
export const COVERS = {
	plain: { as: 'scales', name: 'plain tile', piece: { tile: CLAY, camber: 0.003 }, courses: [ [ 0.267, 0.163, 0.0125, 0.1 ] ], gap: 0.0032, variants: 18 },
	stone: { as: 'scales', name: 'stone slate', piece: { stone: { ...riven, surface: 'roofStone' } }, courses: slates.map( ( [ l, w, t ] ) => [ l, w, t, ( 0.88 * l - 0.05 ) / 2 ] as const ), breadths: [ 0.62, 0.8, 0.95, 1.12, 1.3 ], gap: 0.006, variants: 3 },
	shingle: { as: 'scales', name: 'shingle', piece: { wood: { ...cleft, wood: 'roofOak', end: 'roofOakEnd' } }, courses: [ [ 0.41, 0.104, 0.0125, 0.132 ] ], breadths: [ 0.79, 0.9, 1, 1.1, 1.21 ], gap: 0.005, variants: 6 },
	hollow: { as: 'hollow', nun: formless( monks.nun ), monk: formless( monks.monk ), fill: LIME, pair: { long: 0.4, shown: 0.295, apart: 0.262, nun: { low: 0.108, high: 0.1245, arc: 2.1 }, monk: { low: 0.096, high: 0.079 }, thick: 0.0125, lifted: 0.036 } },
	straw: { as: 'straw', of: straw.roof, ridge: straw.ridge, hazel: straw.hazel, band: 0.95 },
} as const satisfies Readonly<Record<string, RoofKit[ 'cover' ]>>;
export const CRESTS = {
	/** wings of red clay, a half-round back of the same, slabs of stone */
	clay: { look: CLAY, long: 0.31, leg: 0.17, thick: 0.014, bed: LIME },
	round: { look: CLAY, round: true, long: 0.36, leg: 0.125, thick: 0.015, bed: LIME },
} as const satisfies Readonly<Record<string, Crest>>;
