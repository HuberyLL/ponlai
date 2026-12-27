// Where two round things meet they are tied. Nobody says where: a skeleton lays its posts and its beams, and how two
// of them come to lie, one across the other, one along the other, a post's head under a beam, is read from their
// lines alone, and with it which way the rope goes round and how thick it has to be.
//
// A tie is grown once for two thicknesses and the angle between them and then put wherever two such things meet. What
// is laid of rope here is light ( LaidRope.whole ): a house has hundreds of ties.
import { type Lashing, type Solid, type Structure, type BuildingVec as Vec, evenLog, middleOfLog as middleOf, tieBeside, tieCrossing, tieHead } from '../../../../packages/render/building.ts';
import { from, jog, seenBy } from '../Laying.ts';
import { type Stick, isLoose, thickness } from './Sticks.ts';

/** The ropes there are, by what they carry: for trunks, for poles, for laths. `from`: the least radius of the thinner of the two that asks for it, metres. */
export interface TieKit { ropes: ReadonlyArray<{ from: number; of: Lashing }>; /** how far apart two things may lie and still be drawn together, metres */ slack?: number; /** how many different ones of each kind */ variants?: number }

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], long = ( v: Readonly<Vec> ) => Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ), dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], unit = ( v: Readonly<Vec> ): Vec => { const l = long( v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const step = ( v: number, by: number ) => Math.round( v / by ) * by, DEG = Math.PI / 180;

/** Where two straight pieces come nearest: how far along each, 0 to 1, and how far from one another. */
function nearest( a: Vec, b: Vec, c: Vec, d: Vec ): { s: number; t: number; far: number } {

	const u = less( b, a ), v = less( d, c ), w = less( a, c ), uu = dot( u, u ), vv = dot( v, v ), uv = dot( u, v ), uw = dot( u, w ), vw = dot( v, w ), den = uu * vv - uv * uv, clip = ( x: number ) => Math.max( 0, Math.min( 1, x ) );
	let s = den > 1e-9 * uu * vv ? clip( ( uv * vw - vv * uw ) / den ) : 0.5, t = clip( ( uv * s + vw ) / vv );
	s = clip( ( uv * t - uw ) / uu );
	t = clip( ( uv * s + vw ) / vv );
	return { s, t, far: long( less( from( a, u, s ), from( c, v, t ) ) ) };

}
export interface Joint { /** which two sticks, the thicker first */ one: Stick; two: Stick; /** the places on their middle lines, and which way each goes there */ at: readonly [ Vec, Vec ]; ways: readonly [ Vec, Vec ]; as: 'crossed' | 'beside' | 'head'; /** how far their skins are apart; less than 0 where one is let into the other */ gap: number }

/** Every place where two sticks of the first list, or one of it and one of `others`, lie on one another. */
export function jointsIn( sticks: readonly Stick[], others: readonly Stick[] = [], slack = 0.025 ): Joint[] {

	const all = [ ...sticks, ...others ], cell = 0.8, cells = new Map<string, Array<readonly [ number, number ]>>(), met = new Map<string, { far: number; s: number; t: number; i: number; j: number; a: number; b: number }>(), out: Joint[] = [];
	all.forEach( ( { line, r }, i ) => { for ( let k = 1; k < line.length; k ++ ) {

		const [ p, q ] = [ line[ k - 1 ], line[ k ] ], n = Math.max( 1, Math.ceil( long( less( q, p ) ) / ( 0.5 * cell ) ) ), seen = new Set<string>();
		for ( let m = 0; m <= n; m ++ ) { const v = from( p, less( q, p ), m / n ), e = r + slack; for ( const dx of [ - e, e ] ) for ( const dy of [ - e, e ] ) for ( const dz of [ - e, e ] ) seen.add( `${ Math.floor( ( v[ 0 ] + dx ) / cell ) } ${ Math.floor( ( v[ 1 ] + dy ) / cell ) } ${ Math.floor( ( v[ 2 ] + dz ) / cell ) }` ); }
		for ( const key of seen ) {

			const has = cells.get( key );
			if ( ! has ) { cells.set( key, [ [ i, k ] ] ); continue; }
			for ( const [ j, l ] of has ) if ( j !== i && ( i < sticks.length || j < sticks.length ) ) {

				const o = all[ j ], near = nearest( o.line[ l - 1 ], o.line[ l ], p, q ), pair = `${ j } ${ i }`, was = met.get( pair );
				if ( near.far < ( r + o.r ) + slack + 0.12 * Math.min( r, o.r ) && ( ! was || near.far < was.far - 1e-6 ) ) met.set( pair, { ...near, i: j, j: i, a: l, b: k } );

			}
			has.push( [ i, k ] );

		}

	} } );
	for ( const { s, t, far, i, j, a, b } of met.values() ) {

		const P = all[ i ], Q = all[ j ], p = from( P.line[ a - 1 ], less( P.line[ a ], P.line[ a - 1 ] ), s ), q = from( Q.line[ b - 1 ], less( Q.line[ b ], Q.line[ b - 1 ] ), t ), u = unit( less( P.line[ a ], P.line[ a - 1 ] ) ), v = unit( less( Q.line[ b ], Q.line[ b - 1 ] ) ), c = Math.abs( dot( u, v ) );
		/** how far from the nearer of its ends a stick is met */
		const endOf = ( { line }: Stick, at: Vec ) => Math.min( long( less( line[ 0 ], at ) ), long( less( line[ line.length - 1 ], at ) ) ), first = P.r >= Q.r, [ one, two ] = first ? [ P, Q ] : [ Q, P ], at = first ? [ p, q ] as const : [ q, p ] as const, ways = first ? [ u, v ] as const : [ v, u ] as const, gap = far - P.r - Q.r;
		if ( c > 0.94 ) {

			// ( along one another: only where they share more than a hand's breadth )
			const run = ( stick: Stick ): readonly [ number, number ] => { const d = [ stick.line[ 0 ], stick.line[ stick.line.length - 1 ] ].map( ( e ) => dot( less( e, p ), u ) ); return [ Math.min( ...d ), Math.max( ...d ) ]; }, [ e, f ] = [ run( P ), run( Q ) ], from0 = Math.max( e[ 0 ], f[ 0 ] ), to = Math.min( e[ 1 ], f[ 1 ] );
			if ( to - from0 < 0.16 || far < 0.5 * ( P.r + Q.r ) ) continue;
			// ( tied in the middle of what they share, but no further off than they still lie on one another: two that spread part soon, and a bent one runs that way only near by )
			const most = Math.min( P.line.length > 2 || Q.line.length > 2 ? 0.12 : Infinity, 0.012 / Math.max( 1e-6, Math.sqrt( Math.max( 0, 1 - c * c ) ) ) ), mid = Math.max( - most, Math.min( most, ( from0 + to ) / 2 ) ), on = ( w: Vec, e: Vec ) => from( w, e, ( mid - dot( less( w, p ), u ) ) * Math.sign( dot( e, u ) ) );
			out.push( { one, two, at: first ? [ on( p, u ), on( q, v ) ] : [ on( q, v ), on( p, u ) ], ways, as: 'beside', gap } );
			continue;

		}
		// ( a post that ends under a beam: the beam lies on its head, and the post's line runs into it )
		const heads = ( stick: Stick, other: Stick, place: Vec, way: Vec, to: Vec ) => endOf( stick, place ) < 0.02 && far > 0.55 * other.r && Math.abs( dot( unit( less( to, place ) ), way ) ) > 0.8;
		if ( heads( Q, P, q, v, p ) ) out.push( { one: P, two: Q, at: [ p, q ], ways: [ u, v ], as: 'head', gap: far - P.r } );
		else if ( heads( P, Q, p, u, q ) ) out.push( { one: Q, two: P, at: [ q, p ], ways: [ v, u ], as: 'head', gap: far - Q.r } );
		else out.push( { one, two, at, ways, as: 'crossed', gap } );

	}
	return out;

}

/** Where a stick's wood really lies next to a place: it bends as it grew. */
const really = ( { standing }: Stick, at: Vec ): Vec => standing ? middleOf( standing, dot( less( at, standing.at ), standing.way ) ) : at;

/** Ties every joint. A rope as thick as the thinner of the two asks for; none where the list has none so thin. */
export function tied( s: Structure, joints: readonly Joint[], { ropes, variants: many = 3 }: TieKit ): void {

	// ( seen from as far as a whole village is, a rope need not lie so close: one serves more joints )
	const loose = isLoose( s ) ? 2 : 1, variants = loose > 1 ? 1 : many;
	for ( const { one, two, at, ways: [ u, w ], as } of joints ) {

		const thin = Math.min( one.r, two.r ), rope = ropes.find( ( r ) => thin >= r.from )?.of;
		if ( ! rope ) continue;
		const tie: Lashing = { ...rope, rope: { ...seenBy( s, rope.rope ), fine: Math.min( seenBy( s, rope.rope ).fine, Math.max( rope.rope.fine, 1.6 * rope.rope.thick ) ) } }, R = thickness( one.r, loose ), r = thickness( two.r, loose ), [ p, q ] = [ really( one, at[ 0 ] ), really( two, at[ 1 ] ) ], d = less( q, p ), far = long( d ), older = jog( s, 0.3 ), flat = ( v: Vec, on: Vec ): Vec => unit( from( v, on, - dot( v, on ) ) );
		if ( as === 'head' ) {

			const down = flat( Math.sign( dot( w, d ) ) < 0 ? [ - w[ 0 ], - w[ 1 ], - w[ 2 ] ] : w, u ), up: Vec = [ - down[ 0 ], - down[ 1 ], - down[ 2 ] ];
			s.place( s.kind( 'head tie', [ R, r ], variants, ( mesh, seed ) => tieHead( mesh, tie, [ evenLog( [ - 0.6, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 1.2, R ), evenLog( [ 0, - R - 1.4, 0 ], [ 0, 1, 0 ], [ 1, 0, 0 ], 1.4, r ) ], R, r, seed ), { tie, ropes: undefined } ), p, u, up, { older } );
			continue;

		}
		// ( which way the second lies from the first; two that run through one another have only the way square to both )
		const across = cross( u, w ), y = far > 0.3 * ( R + r ) ? flat( d, u ) : flat( across, u ), gap = step( Math.max( - 1.2 * r, far - one.r - two.r ), 0.01 * loose ), touch = from( p, d, far > 1e-4 ? ( one.r + ( far - one.r - two.r ) / 2 ) / far : 0.5 ), g = gap / 2;
		if ( as === 'beside' ) {

			s.place( s.kind( 'side tie', [ R, r, gap ], variants, ( mesh, seed ) => tieBeside( mesh, tie, [ evenLog( [ - 0.6, - R - g, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 1.2, R ), evenLog( [ - 0.6, r + g, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 1.2, r ) ], R + g, r + g, seed ), tie ), touch, s.rng() < 0.5 ? u : [ - u[ 0 ], - u[ 1 ], - u[ 2 ] ], y, { older } );
			continue;

		}
		const z = cross( u, y ), turn = Math.atan2( dot( w, z ), dot( w, u ) ), angle = Math.max( 20, Math.min( 160, step( ( turn < 0 ? turn + Math.PI : turn ) / DEG, 15 * loose ) ) ) * DEG, over: Vec = [ Math.cos( angle ), 0, Math.sin( angle ) ], solids: Solid[] = [ evenLog( [ - 0.6, - R - g, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 1.2, R ), evenLog( [ - 0.6 * over[ 0 ], r + g, - 0.6 * over[ 2 ] ], over, [ 0, 1, 0 ], 1.2, r ) ];
		s.place( s.kind( 'tie', [ R, r, gap, Math.round( angle / DEG ) ], variants, ( mesh, seed ) => tieCrossing( mesh, tie, solids, Math.max( 0.4 * R, R + g ), Math.max( 0.4 * r, r + g ), over, seed ), tie ), touch, s.rng() < 0.5 ? u : [ - u[ 0 ], - u[ 1 ], - u[ 2 ] ], y, { older } );

	}

}
