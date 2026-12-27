// The one mouth that every animal of the library is given behind its own lips, whatever it was sculpted with: the cat's, whose throat, gums, tongue and teeth are all there ( bases/cat.mjs ). It is bent from lip to lip.
import { join } from 'node:path';
import { add, dot, size, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { bent } from './alike.mjs';
import { eyeOf } from './eye.mjs';
import { mouthOn } from './mouth.mjs';
import { treeOf } from './near.mjs';
import { lipsOf, only, placeOn } from './slit.mjs';
import { edgesOf, solve } from './springs.mjs';
import { CAT, catSkin } from './yardstick.mjs';

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ], smooth = ( t ) => { const x = Math.max( 0, Math.min( 1, t ) ); return x * x * ( 3 - 2 * x ); };

/** Which part of a tooth stands in its gum. */
const ROOT = 0.12;

/** The points of each tooth, or of whatever hangs together ( `along`: something told of each point ). */
function piecesOf( { index: I, along } ) {

	const n = along.length, top = Int32Array.from( { length: n }, ( _, i ) => i ), root = ( i ) => { while ( top[ i ] !== i ) i = top[ i ] = top[ top[ i ] ]; return i; }, pieces = new Map();
	for ( let t = 0; t < I.length; t += 3 ) { top[ root( I[ t + 1 ] ) ] = root( I[ t ] ); top[ root( I[ t + 2 ] ) ] = root( I[ t ] ); }
	for ( let i = 0; i < n; i ++ ) { const r = root( i ); if ( ! pieces.has( r ) ) pieces.set( r, [] ); pieces.get( r ).push( i ); }
	return [ ...pieces.values() ];

}

/** The middle of a tooth's root. */
const rootOf = ( { along }, ids, P ) => { const root = ids.filter( ( i ) => along[ i ] < ROOT ); return times( root.reduce( ( s, i ) => add( s, at( P, i ) ), [ 0, 0, 0 ] ), 1 / root.length ); };

/** How much each point of a skin that hangs together follows the jaw, where that is `known` of some ( [ point, share ] ): it passes evenly from those to the others, along the skin and never across a gap. */
export function passed( { P, I }, known ) {

	const { a, b, w } = edgesOf( P, I ), n = P.length / 3, D = new Float64Array( n ).fill( 1e-7 ), r = new Float64Array( n ).fill( 0.5e-7 );
	for ( const [ i, v ] of known ) { D[ i ] = 1e4; r[ i ] = 1e4 * v; }
	return solve( D, a, b, w, r, new Float64Array( n ).fill( 0.5 ), 1e-7 ).map( ( v ) => Math.max( 0, Math.min( 1, v ) ) );

}

/** It as it lies in its own head: its skin from the lips' edge in, the skins and teeth in it, how much each point follows the jaw ( `lower` ), and the `places` by which it is bent into another. */
export function jawsOf( folder ) {

	const all = catSkin( folder ), S = { ...all, I: all.I.subarray( 0, all.sculpted ) }, skin = only( S, ( a, b, c ) => S.inside[ a ] || S.inside[ b ] || S.inside[ c ] ), lips = lipsOf( skin, CAT.ridges.upperLip.at( - 1 ) ), m = mouthOn( join( folder, CAT.file ), CAT, [ 'head', 'jaw' ] ), eye = eyeOf( CAT.places.eye );
	const teeth = m.teeth.map( ( { bone, ...t } ) => ( { ...t, bone: bone[ 0 ] ? 'jaw' : 'head' } ) );
	// ( a gum goes with the jaw whose teeth stand in it: told where the middle of each tooth's root is, for in a shut mouth its crown lies by the other one's )
	const rooted = ( gum ) => {

		const tree = treeOf( gum.P, gum.I ), known = [];
		for ( const t of teeth ) for ( const ids of piecesOf( t ) ) {

			const q = tree.nearest( ...rootOf( t, ids, t.position ) );
			for ( let k = 0; k < 3; k ++ ) known.push( [ gum.I[ q.t * 3 + k ], Number( t.bone === 'jaw' ) ] );

		}
		// ( where the two gums touch, the few triangles that hang from one to the other go )
		for ( let turn = 0; ; turn ++ ) { const lower = passed( gum, known ), I = [], wide = ( c ) => Math.max( ...c ) - Math.min( ...c ); for ( let t = 0; t < gum.I.length; t += 3 ) { const c = [ gum.I[ t ], gum.I[ t + 1 ], gum.I[ t + 2 ] ]; if ( wide( c.map( ( i ) => lower[ i ] ) ) < 0.15 ) I.push( ...c ); } if ( I.length === gum.I.length || turn === 6 ) { const whole = piecesOf( { index: gum.I, along: lower } ).filter( ( ids ) => ids.length > 40 ), kept = new Set( whole.flat() ); return { P: gum.P, I: gum.I.filter( ( _, k ) => kept.has( gum.I[ k - k % 3 ] ) ), lower }; } gum = { ...gum, I: Uint32Array.from( I ) }; }

	};
	return {
		P: skin.P, I: skin.I, lips, lower: passed( skin, [ ...lips.upper.map( ( i ) => [ i, 0 ] ), ...lips.lower.slice( 0, - 1 ).map( ( i ) => [ i, 1 ] ), [ lips.upper.at( - 1 ), 0.5 ] ] ), teeth,
		linings: m.linings.map( ( { part, P, I, weights } ) => part === 'gum' ? { part, ...rooted( { P, I } ) } : { part, P, I, lower: weights.filter( ( _, i ) => i % 2 ) } ),
		places: placesIn( skin.P, lips, CAT.joints, eye, only( S, ( a, b, c ) => ! S.inside[ a ] && ! S.inside[ b ] && ! S.inside[ c ] ) ),
	};

}

/** Triangles between two lines of points that run side by side, the skin beside the first going the other way along it than the line does. */
export function strip( P, one, two ) {

	const run = ( ids ) => { const s = [ 0 ]; for ( let k = 1; k < ids.length; k ++ ) s.push( s[ k - 1 ] + size( sub( at( P, ids[ k ] ), at( P, ids[ k - 1 ] ) ) ) ); return s.map( ( v ) => v / s.at( - 1 ) ); }, a = run( one ), b = run( two ), out = [];
	for ( let i = 0, j = 0; i < one.length - 1 || j < two.length - 1; ) if ( j === two.length - 1 || i < one.length - 1 && a[ i + 1 ] < b[ j + 1 ] ) out.push( one[ i ], one[ ++ i ], two[ j ] ); else { out.push( one[ i ], two[ j + 1 ], two[ j ] ); j ++; }
	return out;

}

/** The same where one of the lines lies in a skin's end, `line` as the skin runs along it: that tells which way the triangles have to go. */
const beside = ( P, line, one, two ) => line.indexOf( one[ 0 ] ) < line.indexOf( one.at( - 1 ) ) ? strip( P, one.toReversed(), two.toReversed() ) : strip( P, one, two );
/** The two ends of a mouth's middle: between its lips in front, and between the jaw's hinges. */
const middleOf = ( P, lips, { jaw } ) => [ times( add( at( P, lips.upper[ 0 ] ), at( P, lips.lower[ 0 ] ) ), 0.5 ), jaw ].map( ( v ) => [ 0, v[ 1 ], v[ 2 ] ] );
/** What closes a mouth between its lips. */
const lidOver = ( P, lips ) => beside( P, lips.line, lips.upper, lips.lower );

/** How much less far from the mouth's middle a point may be drawn than one beside it, for each length between them. */
const SLOPE = 0.4;

/**
 * Keeps what is in a head under its `skin` and out of its `eye`: whatever lies too far out is drawn towards the middle of the mouth, a line from behind the lips to the jaw's hinge, until so much is left to where the skin is met
 * from there. All that way, for beside a lip the nearest skin lies now before a point and now behind it, and two neighbours would part.
 */
function under( skin, lips, joints, eye ) {

	const tree = treeOf( skin.P, skin.I ), [ front, back ] = middleOf( skin.P, lips, joints ), way = sub( back, front ), long = dot( way, way ), ball = 1.12 * eye.ball;
	/** How far a place has to go, and which way. ( In the middle plane itself the skin's edge may be passed by: it is felt for a little beside that too. ) */
	const low = ( v, least ) => {

		const m = add( front, way, Math.max( 0.15, Math.min( 1, dot( sub( v, front ), way ) / long ) ) ), d = sub( v, m ), far = size( d );
		if ( far < 1e-6 ) return { by: 0, way: d };
		const u = times( d, 1 / far ), o = sub( eye.at, m ), on = dot( o, u ), off = dot( o, o ) - on * on, met = Math.min( ...[ 1e-3, 0.02 * Math.sqrt( long ) ].map( ( x ) => tree.met( [ Math.max( x, m[ 0 ] ), m[ 1 ], m[ 2 ] ], u, 0, Infinity )?.far ?? Infinity ), on > 0 && off < ball * ball ? on - Math.sqrt( ball * ball - off ) : Infinity );
		return { by: Math.max( 0, Math.min( far, far + least - met ) ), way: times( u, - 1 ) };

	};
	return {
		/** How far over a place the skin is, seen from there, and `share` at that place of the skin. */
		over: ( v, share ) => {

			const m = add( front, way, Math.max( 0.15, Math.min( 1, dot( sub( v, front ), way ) / long ) ) ), d = sub( v, m ), far = size( d ), h = far > 1e-6 && tree.met( [ Math.max( 1e-3, m[ 0 ] ), m[ 1 ], m[ 2 ] ], times( d, 1 / far ), 0, Infinity );
			return h ? { gap: h.far - far, share: h.of.reduce( ( s, o, k ) => s + o * share[ skin.I[ h.t * 3 + k ] ], 0 ) } : null;

		},
		/** A skin, evenly; `least` for all or for each point, and at `most` so far. */
		soft: ( { P, I }, least, most ) => {

			const n = P.length / 3, { a, b } = edgesOf( P, I ), long = a.map( ( i, e ) => SLOPE * size( sub( at( P, i ), at( P, b[ e ] ) ) ) ), all = Array.from( { length: n }, ( _, i ) => low( at( P, i ), least.length ? least[ i ] : least ) ), by = Float64Array.from( all, ( l ) => l.by ), Q = Float64Array.from( P );
			for ( let turn = 0, on = true; on && turn < 200; turn ++ ) { on = false; for ( let e = 0; e < a.length; e ++ ) { const i = a[ e ], j = b[ e ]; if ( by[ i ] < by[ j ] - long[ e ] - 1e-6 ) { by[ i ] = by[ j ] - long[ e ]; on = true; } else if ( by[ j ] < by[ i ] - long[ e ] - 1e-6 ) { by[ j ] = by[ i ] - long[ e ]; on = true; } } }
			for ( let i = 0; i < n; i ++ ) Q.set( add( at( P, i ), all[ i ].way, most ? Math.min( by[ i ], most[ i ] ) : by[ i ] ), i * 3 );
			return Q;

		},
		/** Teeth, each as a whole: set back by its root, and made smaller about that until all of it is in. */
		hard: ( t, P, least ) => {

			const Q = Float64Array.from( P );
			for ( const ids of piecesOf( t ) ) {

				const root = rootOf( t, ids, P ), l = low( root, 1.5 * least ), foot = add( root, l.way, l.by ), as = ids.map( ( i ) => sub( at( P, i ), root ) ); let less = 1;
				while ( less > 0.25 && as.some( ( v ) => low( add( foot, v, less ), least ).by > 0 ) ) less *= 0.93;
				ids.forEach( ( i, k ) => Q.set( add( foot, as[ k ], less ), i * 3 ) );

			}
			return Q;

		},
	};

}

/** At which shares of the way from the middle to its corner a lip is told, and how thick its edge is where the skin turns in, and how deep under the skin all that is in a mouth lies at least, in the head's length from the nape to the nose. */
const TOLD = [ 0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1 ], EDGE = 0.008, DEEP = 0.012;

/**
 * An animal's skin with that mouth in it. `skin`: its left half, its lips apart and nothing behind them, `lower`: how much each point follows the jaw; `joints`, `eye`: where those lie in it now, with its mouth shut.
 * Gives the `skin` with the mouth's own after its own points ( `inside` ), its `lower` for all of them, and the gums, the tongue and the teeth.
 */
export function mouthed( jaws, { P, I, N, lower }, lips, { joints, eye } ) {

	const own = placesIn( P, lips, joints, eye, { P, I } ), was = jaws.places, told = own.map( ( v, k ) => v && was[ k ] ? k : - 1 ).filter( ( k ) => k >= 0 ), both = ( all ) => told.map( ( k ) => all[ k ] ).flatMap( ( v ) => v[ 0 ] ? [ v, mirror( v ) ] : [ v ] ), go = bent( both( was ), both( own ), 1e-3 ), moved = ( Q ) => { const out = new Float64Array( Q.length ); for ( let i = 0; i < Q.length; i += 3 ) { const p = go( [ Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ] ); out.set( Math.abs( Q[ i ] ) < 1e-3 ? [ 0, p[ 1 ], p[ 2 ] ] : p, i ); } return out; };
	const n = P.length / 3, C = moved( jaws.P ), many = C.length / 3, thick = EDGE * size( sub( joints.nose, joints.nape.at( - 1 ) ) ), follows = Float64Array.from( jaws.lower ), away = new Float64Array( many ).fill( 1e3 ), rim = [ 'upper', 'lower' ].flatMap( ( l ) => { const of = runOf( jaws.P, jaws.lips[ l ] ), to = runOf( P, lips[ l ] ); return jaws.lips[ l ].map( ( i, k ) => { const [ a, b, f ] = to.of( of.s[ k ] ), mix = ( list, wide ) => Array.from( { length: wide }, ( _, c ) => list[ a * wide + c ] * ( 1 - f ) + list[ b * wide + c ] * f ); return { i, below: l === 'lower', was: at( jaws.P, i ), p: mix( P, 3 ), out: unit( mix( N, 3 ) ), low: mix( lower, 1 )[ 0 ] }; } ); } );
	// ( near its own lip the lining lies where that does, one edge's thickness behind it, and goes with the jaws as it does )
	for ( let i = 0; i < many; i ++ ) {

		const v = at( jaws.P, i ); let best = null, least = Infinity;
		for ( const r of rim ) if ( r.i === i || r.below === jaws.lower[ i ] > 0.5 ) { const d = r.i === i ? - 1 : size( sub( v, r.was ) ); if ( d < least ) { least = d; best = r; } }
		away[ i ] = Math.max( 0, least );
		if ( least > 9 ) continue;
		const f = 1 - smooth( Math.max( 0, least ) / 9 );
		follows[ i ] += ( best.low - follows[ i ] ) * f;
		const p = least < 0 ? best.p : at( C, i ), q = add( p, best.out, - thick * f );
		C.set( v[ 0 ] === 0 ? [ 0, q[ 1 ], q[ 2 ] ] : q, i * 3 );

	}
	const all = new Float64Array( ( n + many ) * 3 );
	all.set( P ); all.set( C, n * 3 );
	// ( each lip is sewn to its own lining )
	const sewn = [ 'upper', 'lower' ].flatMap( ( l ) => beside( all, lips.line, lips[ l ], Array.from( jaws.lips[ l ], ( i ) => i + n ) ) );
	// ( whatever lips and cheeks are thinner than the cat's, nothing of all that shows through them )
	const hold = under( { P, I: Uint32Array.from( [ ...I, ...lidOver( P, lips ) ] ) }, lips, joints, eye ), least = DEEP * size( sub( joints.nose, joints.nape.at( - 1 ) ) );
	all.set( hold.soft( { P: all.slice( n * 3 ), I: jaws.I }, away.map( ( d ) => Math.min( least, 0.25 * d ) ), away.map( ( d ) => 0.7 * d ) ), n * 3 );
	// ( where it lies close under a cheek it goes as that does; nearer to the front it is of one jaw alone )
	for ( let i = 0; i < many; i ++ ) { const cheek = smooth( 8 * jaws.lower[ i ] * ( 1 - jaws.lower[ i ] ) ); if ( away[ i ] === 0 || cheek === 0 ) continue; const o = hold.over( at( all, n + i ), lower ); if ( o ) follows[ i ] += ( o.share - follows[ i ] ) * cheek * ( 1 - smooth( ( o.gap / least - 1 ) / 5 ) ); }
	return {
		P: all, I: Uint32Array.from( [ ...I, ...Array.from( jaws.I, ( i ) => i + n ), ...sewn ] ), inside: Uint8Array.from( { length: n + many }, ( _, i ) => Number( i >= n ) ), lower: Float64Array.from( [ ...lower, ...follows ] ),
		linings: jaws.linings.map( ( l ) => ( { ...l, P: hold.soft( { P: moved( l.P ), I: l.I }, 1.6 * least ) } ) ), teeth: jaws.teeth.map( ( t ) => ( { ...t, position: Float32Array.from( hold.hard( t, moved( t.position ), least ) ) } ) ),
	};

}

/** A head whose skin was pulled to another shape after its mouth was put in: what is in there is drawn under the new skin again, all but its edge at the lips. */
export function heldIn( a, eye ) {

	const { P, I, own, n, joints } = a, lips = { ...a.lips, line: [ ...a.lips.upper, ...a.lips.lower.toReversed().slice( 1 ) ] }, outer = [], inner = [], least = DEEP * size( sub( joints.nose, joints.nape.at( - 1 ) ) );
	for ( let t = 0; t < I.length; t += 3 ) { const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ]; if ( c.every( ( i ) => i < own ) ) outer.push( ...c ); else if ( c.every( ( i ) => i >= own ) ) inner.push( ...c.map( ( i ) => i - own ) ); }
	const hold = under( { P: P.slice( 0, own * 3 ), I: Uint32Array.from( [ ...outer, ...lidOver( P, lips ) ] ) }, lips, joints, eye ), rim = lips.line.map( ( i ) => at( P, i ) ), away = Array.from( { length: n - own }, ( _, i ) => Math.min( ...rim.map( ( r ) => size( sub( at( P, own + i ), r ) ) ) ) ), Q = Float64Array.from( P );
	Q.set( hold.soft( { P: P.slice( own * 3 ), I: Uint32Array.from( inner ) }, away.map( ( d ) => Math.min( least, 0.25 * d ) ), away.map( ( d ) => 0.7 * d ) ), own * 3 );
	return { ...a, P: Q, linings: a.linings.map( ( l ) => ( { ...l, P: hold.soft( l, 1.6 * least ) } ) ), teeth: a.teeth.map( ( t ) => ( { ...t, position: Float32Array.from( hold.hard( t, t.position, least ) ) } ) ) };

}

/** Where the points of a lip lie along it, 0 to 1, and which two are about a share of it. */
function runOf( P, ids ) { const s = [ 0 ]; for ( let k = 1; k < ids.length; k ++ ) s.push( s[ k - 1 ] + size( sub( at( P, ids[ k ] ), at( P, ids[ k - 1 ] ) ) ) ); const all = s.at( - 1 ); return { s: s.map( ( v ) => v / all ), of: ( t ) => { let k = 1; while ( k < s.length - 1 && s[ k ] < t * all ) k ++; return [ ids[ k - 1 ], ids[ k ], Math.max( 0, Math.min( 1, ( t * all - s[ k - 1 ] ) / ( s[ k ] - s[ k - 1 ] || 1 ) ) ) ]; } }; }

/** From how far along the way from the lips to the jaw's hinge one feels for the skin round the mouth, and which ways there: to the side, and up from it, degrees. */
const FEEL = [ 0.12, 0.3, 0.5, 0.75, 1 ], WAYS = [ - 90, - 50, - 20, 10, 40, 90 ];

/** Places that the mouth of every head has: along its lips, its joints, and where the skin round it is met from its middle, by which its lining stays within the cheeks ( none where a head is open that way ). */
function placesIn( P, lips, joints, eye, skin ) {

	const lip = [ 'upper', 'lower' ].map( ( l ) => placeOn( lips[ l ].map( ( i ) => at( P, i ) ) ) ), tree = treeOf( skin.P, skin.I ), [ front, back ] = middleOf( P, lips, joints ), way = unit( sub( front, back ) ), up = [ 0, way[ 2 ], - way[ 1 ] ];
	return [
		...lip.flatMap( ( on, l ) => ( l ? TOLD.slice( 0, - 1 ) : TOLD ).map( ( s ) => { const v = on( s ); return s ? v : [ 0, v[ 1 ], v[ 2 ] ]; } ) ), joints.jaw, joints.chin, joints.nose, eye.at,
		...FEEL.flatMap( ( f ) => WAYS.map( ( a ) => { const o = add( front, sub( back, front ), f ), c = Math.cos( a * Math.PI / 180 ), s = Math.sin( a * Math.PI / 180 ), d = Math.abs( a ) === 90 ? times( up, s ) : add( [ c, 0, 0 ], up, s ), h = tree.met( [ Math.abs( a ) === 90 ? 1e-3 : 0, o[ 1 ], o[ 2 ] ], d, 0, Infinity ); if ( ! h ) return null; const v = add( o, d, h.far ); return Math.abs( a ) === 90 ? [ 0, v[ 1 ], v[ 2 ] ] : v; } ) ),
	];

}
