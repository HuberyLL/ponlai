// Stone faces laid stone by stone on any flat area, one that leans or runs round a curve too: stones of any shape
// fitted to one another ( render/building/plan/Fitted.ts ), and squared stones in courses, each of its own length
// and cut where an edge runs aslant.
//
// Both are skins ( Skins.ts ), so a wall, a terrace, a pyramid, the back of a niche take either. What a corner
// needs is told by the face: where two faces stand square to one another their stones go round it turn about, long
// on the one side and short on the other, and the end of the one is seen in the other's face.
import { type MasonryBlock as Block, type Colour, type Point, type Structure, type MadeVec as Vec, growBent, growCarved, growBlock, growLeaned, insetRing, seedOf } from '../../../packages/render/making.ts';
import { type Area, type FittedPlan, type Fixed, type Spot, boundsOf, crossingsAt, fitted, leftOf } from '../../../packages/render/building.ts';
import { mulberry32 } from '../../../packages/render/data.ts';
import { type Plane, block, jog, seenBy, spot, way } from './Laying.ts';
import type { Flat } from './Skins.ts';

/** The part of an outline that lies no further along `n` than `far`. */
export function clipped( line: readonly Point[], n: Point, far: number ): Point[] {

	const out: Point[] = [], d = line.map( ( p ) => p[ 0 ] * n[ 0 ] + p[ 1 ] * n[ 1 ] - far );
	line.forEach( ( a, k ) => {

		const m = ( k + 1 ) % line.length, b = line[ m ];
		if ( d[ k ] <= 0 ) out.push( a );
		if ( d[ k ] * d[ m ] < 0 ) out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * d[ k ] / ( d[ k ] - d[ m ] ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * d[ k ] / ( d[ k ] - d[ m ] ) ] );

	} );
	return out;

}

/** What two faces share at a corner: a number of its own, and which of the two has the first long stone. */
export interface Quoin { seed: number; first: boolean }

/** Stones of any shape, each cut to its neighbours. */
export interface Fitted {
	as: 'fitted';
	name: string;
	block: Block;
	/** the colours of the rock where the stones came from more than one place in it: each has one of these for its own */
	tones?: ReadonlyArray<readonly Colour[]>;
	thick: number;
	/** how wide the crack between two is, metres; and how far what is seen of a stone's edge is rounded: a hand's breadth on stones like cushions */
	joint: number;
	edge: number;
	/** how far the middle of a stone's face stands out over its rim, a share of the shorter way across it: a cushion */
	swells?: number;
	/** how round the corners of an outline are, metres */
	round?: number;
	plan: FittedPlan;
	/** the stones of a corner: how long along the one side and along the other */
	arms?: readonly [ number, number ];
	/** the stone over an opening: how high, how far it goes over the wall at each side */
	lintel?: readonly [ high: number, rests: number ];
	/** how far one stands out before another, metres */
	proud?: number;
	older?: number;
}
/** Squared stones in courses. */
export interface Hewn {
	as: 'hewn';
	name: string;
	block: Block;
	thick: number;
	joint: readonly [ between: number, bed: number ];
	/** the heights a course may have, one of them for each, and the lengths a stone may have, metres */
	courses: readonly number[];
	long: readonly number[];
	/** how much higher the lowest courses are than the uppermost, a share */
	heavier?: number;
	loose?: readonly [ out: number, askew: number ];
	variants?: number;
	older?: number;
}
type Side = readonly [ number, number ];

const tidy = ( v: number, by: number ) => Math.round( v / by ) * by, STEP = 0.02;
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
/** The plane that touches a face at a place, and is the face itself where that is flat. `round`: the radius of one that runs in a curve along it, its first axis unrolled; less than 0 if it is hollow. */
export function touching( { at, along, up, out, round }: Flat, a: number ): Plane {

	if ( ! round ) return { at, along, up, out };
	// (it turns about an upright line that stands so far behind it)
	const t = a / round, c = Math.cos( t ), d = Math.sin( t ), flat: Vec = [ out[ 0 ], 0, out[ 2 ] ], l = Math.hypot( ...flat ), o: Vec = [ flat[ 0 ] / l, 0, flat[ 2 ] / l ], turn = ( v: Vec ): Vec => { const x = v[ 0 ] * along[ 0 ] + v[ 2 ] * along[ 2 ], z = v[ 0 ] * o[ 0 ] + v[ 2 ] * o[ 2 ]; return [ along[ 0 ] * ( x * c + z * d ) + o[ 0 ] * ( z * c - x * d ), v[ 1 ], along[ 2 ] * ( x * c + z * d ) + o[ 2 ] * ( z * c - x * d ) ]; }, mid: Vec = [ at[ 0 ] - o[ 0 ] * round, at[ 1 ], at[ 2 ] - o[ 2 ] * round ], r = turn( [ o[ 0 ] * round, 0, o[ 2 ] * round ] ), n: Vec = turn( along );
	return { at: [ mid[ 0 ] + r[ 0 ] - n[ 0 ] * a, at[ 1 ], mid[ 2 ] + r[ 2 ] - n[ 2 ] * a ], along: n, up: turn( up ), out: turn( out ) };

}

/** An outline with each of its corners rounded. */
function rounded( line: readonly Point[], r: number ): Point[] {

	return line.flatMap( ( b, i ): Point[] => {

		const a = line[ ( i + line.length - 1 ) % line.length ], c = line[ ( i + 1 ) % line.length ], p = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), q = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ), k = Math.min( r, 0.4 * p, 0.4 * q ), turn = Math.abs( ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - b[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - b[ 0 ] ) ) / Math.max( 1e-9, p * q );
		if ( k < 0.002 || turn < 0.2 ) return [ b ];
		const u: Point = [ b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) * k / p, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) * k / p ], v: Point = [ b[ 0 ] + ( c[ 0 ] - b[ 0 ] ) * k / q, b[ 1 ] + ( c[ 1 ] - b[ 1 ] ) * k / q ];
		return [ u, [ ( u[ 0 ] + v[ 0 ] ) / 4 + b[ 0 ] / 2, ( u[ 1 ] + v[ 1 ] ) / 4 + b[ 1 ] / 2 ], v ];

	} );

}
/** How far from its middle a stone that swells may reach as it is drawn: the larger ones are drawn smaller. */
const LARGEST = 0.5;
/** The steepest an edge can be rounded in a part as it is drawn: a stone with a rounder one is drawn smaller and laid larger. */
const ROUNDEST = 0.04;
/** How much a stone's bed has to climb toward its face to lie level where that face leans: two faces show the same stone at a corner, and its joints have to go round it. */
const levelIn = ( { out }: Pick<Flat, 'out'> ): number => { const flat = Math.hypot( out[ 0 ], out[ 2 ] ); return flat < 0.2 || Math.abs( out[ 1 ] ) < 1e-3 ? 0 : - tidy( out[ 1 ] / flat, 0.005 ); };
/** How wide a stone of an outline is where it is narrow, about; and the least that is laid: a splinter is left to the joint. */
const widthOf = ( line: readonly Point[] ): number => Math.abs( line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + ( p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ] ) / 2; }, 0 ) ) / Math.max( 0.01, 2 * Math.max( ...line.map( ( p ) => Math.hypot( ...p ) ) ) ), SPLINTER = 0.03;
/** A stone of an outline about its middle: its front toward z, bent with the wall where that runs in a curve, or its bed climbing toward the front. */
export function shaped( s: Structure, name: string, stone: Block, line: readonly Point[], { thick, edge, bent = 0, climb = 0, swells = 0 }: { thick: number; edge: number; bent?: number; climb?: number; /** how far the middle of its face stands out, metres, and how far from its rim it is that far out */ swells?: number } ): { kind: number; size: number } {

	const reach = Math.max( ...line.map( ( p ) => Math.hypot( ...p ) ) ), size = Math.max( 1, edge / ROUNDEST, swells ? reach / LARGEST : 0 ), { size: _size, differ: _differ, askew: _askew, bowed: _bowed, twisted: _twisted, sides: _sides, faces: _faces, holes: _holes, bent: _bent, round: _round, ragged: _ragged, chips: { corners: _corners, corner: _corner, broken: _broken, ...chips }, edge: _edge, wears, ...face } = stone;
	const own = line.map( ( [ x, y ] ): Point => [ tidy( x / size, 0.002 ), tidy( y / size, 0.002 ) ] ), narrow = Math.sqrt( Math.abs( own.reduce( ( t, p, i ) => { const q = own[ ( i + 1 ) % own.length ]; return t + ( p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ] ) / 2; }, 0 ) ) ), high = tidy( swells / size, 0.001 );
	const seen = seenBy( s, { ...face, chips, edge: edge / size, wears: wears || 0.05, form: { kind: 'sawn' as const, straight: true, thick: tidy( thick / size, 0.005 ), line: own }, ...high && { carved: [ { on: 'front' as const, step: Math.max( 0.004, narrow / 45 ), of: [ { line: own, straight: true, filled: true, high: 0.62 * high, over: 0.13 * narrow }, { line: own, straight: true, filled: true, high: 0.38 * high, over: 0.3 * narrow, on: true } ] } ] } } );
	// (seen from afar a splinter between large ones still has to be wider than two steps of its mesh)
	const thin = Math.max( 0.38 * widthOf( line ) / size, narrow / 60 ), n = seen.fine > thin ? { ...seen, fine: thin } : seen;
	return { size, kind: s.kind( name, bent ? [ bent ] : climb ? [ climb, 1 ] : [], 1, ( mesh, own ) => bent ? growBent( mesh, bent / size, 'z', ( flat ) => growCarved( flat, n, own ) ) : climb ? growLeaned( mesh, climb, ( level ) => growCarved( level, n, own ), 'z' ) : growCarved( mesh, n, own ), n ) };

}

/** The heights at which the stones of a corner lie, and how long their arms are: the same for both its faces. `slope`: how much longer a face is than it is high. */
function quoinsOf( { seed, first }: Quoin, high: number, slope: number, usual: number, [ long, short ]: Side ): Array<{ low: number; top: number; arm: number; own: boolean; behind: number }> {

	const next = mulberry32( seed ), out: ReturnType<typeof quoinsOf> = [];
	for ( let y = 0, k = 0; y < high - 0.01; k ++ ) { let h = usual * ( 0.85 + 0.4 * next() ); if ( high - y - h < 0.55 * usual ) h = high - y; const l = long * ( 0.85 + 0.3 * next() ), t = short * ( 0.88 + 0.24 * next() ), own = k % 2 === 0 === first; out.push( { low: y * slope, top: ( y + h ) * slope, arm: own ? l : t, own, behind: t } ); y += h; }
	return out;

}

const lineAt = ( [ a, b ]: readonly Spot[], y: number ) => a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * ( y - a[ 1 ] ) / Math.max( 1e-9, b[ 1 ] - a[ 1 ] );
/** The two long sides of an area as lines from its foot to its head, and what cuts off its top where that is a gable. */
function sidesOf( { corners }: Pick<Area, 'corners'> ): { left: readonly Spot[]; right: readonly Spot[]; head: readonly Spot[]; level: boolean } {

	const [ , , b0, b1 ] = boundsOf( { corners } ), low = corners.filter( ( c ) => c[ 1 ] < b0 + 1e-4 ).sort( ( p, q ) => p[ 0 ] - q[ 0 ] ), n = corners.length, i = corners.indexOf( low[ low.length - 1 ] ), j = corners.indexOf( low[ 0 ] ), right = [ corners[ i ], corners[ ( i + 1 ) % n ] ], left = [ corners[ j ], corners[ ( j + n - 1 ) % n ] ], head: Spot[] = [];
	for ( let k = ( j + n - 1 ) % n; ; k = ( k + n - 1 ) % n ) { head.push( corners[ k ] ); if ( k === ( i + 1 ) % n || head.length > n ) break; }
	return { left, right, head, level: head.every( ( h ) => h[ 1 ] > b1 - 1e-4 ) };

}

/** A face that runs out below in a bow, told along its own curve from its foot up: the plane that touches it so far along and so far up, and where it begins and ends so far up, from where it does at its foot. */
export interface Bow { plane: ( along: number, up: number ) => Plane; ends: ( up: number ) => Side }
export function fittedOn( s: Structure, face: Flat, { name, block: rock, tones, thick, joint, edge, round = 0.03, swells = 0, plan, arms, lintel, proud = 0.006, older = 0.16 }: Fitted, bow?: Bow ): void {

	const toned = tones?.map( ( beds ): Block => ( { ...rock, skin: { ...rock.skin, beds: [ ...beds ] } } ) ), planeAt = bow?.plane ?? ( ( a: number ) => touching( face, a ) );
	const { area, quoins = [], out } = face, [ a0, a1, b0, b1 ] = boundsOf( area ), high = b1 - b0, { left, right, head, level } = sidesOf( area ), l0 = left[ 0 ][ 0 ], long = right[ 0 ][ 0 ] - l0;
	if ( long < 0.02 || high < 0.02 ) return;
	const straight = ! bow && Math.abs( left[ 1 ][ 0 ] - l0 ) < 1e-3 && Math.abs( right[ 1 ][ 0 ] - right[ 0 ][ 0 ] ) < 1e-3, ends = bow?.ends ?? ( ( y: number ): Side => [ lineAt( left, y + b0 ) - l0, lineAt( right, y + b0 ) - l0 ] ), plain = ( x: number, y: number ) => { if ( straight ) return x; const [ p, q ] = ends( y ); return ( x - p ) / Math.max( 1e-6, q - p ) * long; }, fixed: Fixed[] = [], slope = bow ? 1 : 1 / Math.max( 0.05, Math.hypot( out[ 0 ], out[ 2 ] ) );
	for ( const hole of area.holes ) {

		const low = Math.min( ...hole.map( ( p ) => p[ 1 ] ) ), top = Math.max( ...hole.map( ( p ) => p[ 1 ] ) ), at = ( y: number ): Side => { const x = hole.filter( ( p ) => Math.abs( p[ 1 ] - y ) < 1e-3 ).map( ( p ) => plain( p[ 0 ] - l0, y - b0 ) ); return [ Math.min( ...x ), Math.max( ...x ) ]; }, [ foot, over ] = [ at( low ), at( top ) ];
		fixed.push( { as: 'hole', foot: Math.max( 0, low - b0 ), head: Math.min( high, top - b0 ), low: foot, high: over } );
		if ( lintel && top < b1 - 0.3 * lintel[ 0 ] ) { const x: Side = [ Math.max( 0, over[ 0 ] - lintel[ 1 ] ), Math.min( long, over[ 1 ] + lintel[ 1 ] ) ]; fixed.push( { as: 'lintel', foot: top - b0, head: Math.min( high, top - b0 + lintel[ 0 ] * slope ), low: x, high: x } ); }

	}
	/** what stands at a corner is taken out of the face, and laid by the one whose it is */
	const given = new Map<string, { behind: number }>();
	if ( arms && level ) quoins.forEach( ( q, e ) => { if ( q ) for ( const [ k, { low, top, arm, own, behind } ] of quoinsOf( q, high / slope, slope, 1.15 * plan.size[ 1 ], arms ).entries() ) {

		const x: Side = e ? [ long - arm, long ] : [ 0, arm ];
		if ( arm > 0.6 * long || fixed.some( ( f ) => f.foot < top && f.head > low && Math.min( ...f.low, ...f.high ) < x[ 1 ] + 0.1 && Math.max( ...f.low, ...f.high ) > x[ 0 ] - 0.1 ) ) continue;
		const as = own ? `corner ${ e } ${ k }` : 'hole';
		if ( own ) given.set( as, { behind } );
		fixed.push( { as, loose: own, foot: low, head: Math.min( high, top ), low: x, high: x } );

	} } );
	const next = mulberry32( seedOf( [ name, ...[ long, high, a0, a1, b0, ...face.at ].map( ( v ) => Math.round( v * 100 ) ) ].join( ' ' ) ) + Math.floor( s.rng() * 1e6 ) );
	for ( const { line, as } of fitted( { long, high, ends: straight ? undefined : ends, head: level ? undefined : head.map( ( [ x, y ] ): Spot => [ x - l0, y - b0 ] ), fixed }, plan, next ) ) {

		const own = as ? given.get( as ) : undefined, xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), x = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, y = ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2, small = Math.min( Math.max( ...xs ) - Math.min( ...xs ), Math.max( ...ys ) - Math.min( ...ys ) );
		if ( small < 1.6 * joint + 0.012 ) continue;
		const ring = rounded( insetRing( line.map( ( [ u, v ] ): Point => [ u - x, v - y ] ), joint / 2 ), Math.min( round, 0.22 * small ) ), n = toned ? toned[ Math.floor( s.rng() * toned.length ) ] : rock, deep = own ? own.behind - joint : Math.max( 0.1, Math.min( thick, 0.2 + 0.8 * small ) ), p = planeAt( x + l0, y + b0 ), climb = own && ! face.round ? levelIn( p ) : 0, { kind, size } = shaped( s, own ? `${ name } corner` : name, n, ring, { thick: deep, edge: Math.min( edge, 0.2 * small ), bent: face.round, climb, swells: swells * small } );
		s.place( kind, spot( p, x + l0, y + b0 - climb * deep / 2, - deep / 2 + ( own ? 0 : jog( s, proud ) ) ), p.along, cross( p.out, p.along ), { size, older: jog( s, older ) } );

	}

}

/** A course's height, the same wherever it is asked for. */
const heightOf = ( all: readonly number[], k: number ) => all[ seedOf( `course ${ k }` ) % all.length ];
export function hewnOn( s: Structure, face: Flat, { name, block: n, thick, joint: [ between, bed ], courses, long, heavier = 0, loose = [ 0.002, 0.004 ], variants = 4, older = 0.16 }: Hewn ): void {

	const { area, quoins = [], out } = face, [ , , b0, b1 ] = boundsOf( area ), high = b1 - b0, slope = 1 / Math.max( 0.05, Math.hypot( out[ 0 ], out[ 2 ] ) ), usual = courses.reduce( ( t, v ) => t + v, 0 ) / courses.length, lying = Math.abs( out[ 1 ] ) > 0.98 ? 1 : slope, climb = face.round ? 0 : levelIn( face );
	if ( high < 0.02 ) return;
	// (as many courses as come nearest to the height, all of them a little higher or lower than drawn)
	const count = Math.max( 1, Math.round( high / lying / usual ) ), drawn = Array.from( { length: count }, ( _, k ) => heightOf( courses, k ) * ( 1 + heavier * ( 0.5 - ( k + 0.5 ) / count ) ) ), share = high / drawn.reduce( ( t, v ) => t + v, 0 ), edges = [ ...new Set( area.holes.flat().map( ( q ) => tidy( q[ 1 ], 1e-3 ) ) ) ];
	let y = b0, joints: number[] = [];
	for ( let k = 0; k < count; k ++ ) {

		const h = drawn[ k ] * share, laid: number[] = [], cuts = [ y, ...edges.filter( ( e ) => e > y + 0.03 && e < y + h - 0.03 ).sort( ( p, q ) => p - q ), y + h ];
		/** what one course, or a strip of it, covers: its ends at its foot and at its head */
		const spans = ( low: number, top: number ) => { const e = Math.min( 0.004, ( top - low ) / 4 ), p = crossingsAt( area, low + e ), q = crossingsAt( area, top - e ), out: Array<{ from: Side; to: Side }> = []; for ( const [ i, [ a, b ] ] of p.entries() ) for ( const [ j, [ c, d ] ] of q.entries() ) if ( p.length === q.length ? i === j : Math.min( b, d ) - Math.max( a, c ) > 0.03 ) { const t = e / ( top - low - 2 * e ); out.push( { from: [ a - ( c - a ) * t, c + ( c - a ) * t ], to: [ b - ( d - b ) * t, d + ( d - b ) * t ] } ); } return out; };
		// (where an opening ends within a course only the stones beside its edge are cut for it: a course is parted there)
		for ( let c = 1; c < cuts.length; c ++ ) for ( const { from, to } of spans( cuts[ c - 1 ], cuts[ c ] ) ) {

			const low = cuts[ c - 1 ], tall = cuts[ c ] - low, [ l, r ] = quoins.map( ( q, e ) => { if ( ! q ) return 0; const edge = e ? to : from, end = lineAt( e ? sidesOf( area ).right : sidesOf( area ).left, low + tall / 2 ); return Math.abs( ( edge[ 0 ] + edge[ 1 ] ) / 2 - end ) < 0.05 && k % 2 === 0 !== q.first ? thick + between : 0; } ), start = [ from[ 0 ] + ( l ?? 0 ), from[ 1 ] + ( l ?? 0 ) ] as const, end = [ to[ 0 ] - ( r ?? 0 ), to[ 1 ] - ( r ?? 0 ) ] as const, skew = [ Math.abs( start[ 1 ] - start[ 0 ] ) > 0.012, Math.abs( end[ 1 ] - end[ 0 ] ) > 0.012 ], a = ( start[ 0 ] + start[ 1 ] ) / 2, b = ( end[ 0 ] + end[ 1 ] ) / 2, longest = Math.max( ...long ), least = 0.6 * Math.min( ...long );
			if ( b - a < 0.03 && Math.max( end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ] ) < 0.06 ) continue;
			for ( let u = a, first = true; u < b - 0.02 || first; first = false ) {

				let w = b - u;
				if ( w > longest * 1.15 ) {

					// (of three lengths the one whose end stands furthest from the joints below)
					let best = - 1;
					for ( let q = 0; q < 3; q ++ ) { const one = long[ Math.floor( s.rng() * long.length ) ], rest = b - u - one, near = Math.min( 0.4 * usual, ...joints.map( ( v ) => Math.abs( v - u - one ) ) ) - ( rest < least ? 1 : 0 ); if ( near > best || q === 0 ) { best = near; w = one; } }
					if ( b - u - w < least ) w = ( b - u ) / 2;

				}
				const last = u + w > b - 0.02, cutL = first && skew[ 0 ], cutR = last && skew[ 1 ], here = tall - bed, p = touching( face, u + w / 2 ), older_ = { older: jog( s, older ) };
				if ( ! last ) laid.push( u + w );
				if ( cutL || cutR ) {

					const x = u + w / 2, line: Point[] = [ [ ( cutL ? start[ 0 ] : u ) - x + between / 2, - here / 2 ], [ ( cutR ? end[ 0 ] : u + w ) - x - between / 2, - here / 2 ], [ ( cutR ? end[ 1 ] : u + w ) - x - between / 2, here / 2 ], [ ( cutL ? start[ 1 ] : u ) - x + between / 2, here / 2 ] ], ring = leftOf( leftOf( line.map( ( [ v, t ] ): Point => [ tidy( v, STEP ), t ] ), [ - 1e3, - here ], [ 1e3, - here ] ), [ 1e3, here ], [ - 1e3, here ] );
					// (a point where the two edges have met before the course is through)
					if ( line[ 2 ][ 0 ] - line[ 3 ][ 0 ] < 0.01 ) { const t = ( line[ 1 ][ 0 ] - line[ 0 ][ 0 ] ) / Math.max( 1e-6, ( line[ 1 ][ 0 ] - line[ 0 ][ 0 ] ) - ( line[ 2 ][ 0 ] - line[ 3 ][ 0 ] ) ); if ( t > 0.05 && widthOf( [ line[ 0 ], line[ 1 ], [ line[ 0 ][ 0 ], - here / 2 + here * t ] ] ) > SPLINTER ) { const top: Point = [ line[ 0 ][ 0 ] + ( line[ 3 ][ 0 ] - line[ 0 ][ 0 ] ) * t, - here / 2 + here * t ], one = shaped( s, `${ name } cut`, n, [ line[ 0 ], line[ 1 ], top ], { thick, edge: ( n.edge[ 0 ] + n.edge[ 1 ] ) / 2, bent: face.round, climb } ); s.place( one.kind, spot( p, x, low + tall / 2 - climb * thick / 2, - thick / 2 ), p.along, p.up, { ...older_, size: one.size } ); } }
					else if ( widthOf( ring ) > SPLINTER ) { const one = shaped( s, `${ name } cut`, n, ring, { thick, edge: ( n.edge[ 0 ] + n.edge[ 1 ] ) / 2, bent: face.round, climb } ); s.place( one.kind, spot( p, x, low + tall / 2 - climb * thick / 2, - thick / 2 ), p.along, p.up, { ...older_, size: one.size } ); }

				} else {

					const size: Vec = [ tidy( w - between, last ? 0.01 : 0.005 ), tidy( here, 0.005 ), thick ], one: Block = { ...n, size }, turn = jog( s, loose[ 1 ] );
					if ( size[ 0 ] > 0.015 ) s.place( face.round ? s.kind( name, [ ...size, face.round ], variants, ( mesh, own ) => growBent( mesh, face.round!, 'z', ( flat ) => growBlock( flat, seenBy( s, one ), own ) ), one ) : block( s, name, one, variants ), spot( p, u + w / 2, low + tall / 2, - thick / 2 + jog( s, loose[ 0 ] ) ), way( p, 1, 0, turn ), p.up, older_ );

				}
				u += w;
				if ( last ) break;

			}

		}
		joints = laid;
		y += h;

	}

}
