// What every pulled body goes through last, whatever it was pulled from and however: its skin made as fine as
// it is looked at, the limbs that its base has not grown out of it, its eyes given their lids, its bare parts told ( nose, lips, pads ), and its own
// coordinates read off it. Out comes the left half as its file holds it ( packages/render/creature/Skin.ts ).
import { HELD } from '../../../packages/render/creature/Skin.ts';
import { buildOf, evened, rebuilt } from './build.mjs';
import { lineOf } from './cuts.mjs';
import { lidLines } from './lids.ts';
import { hollowOf, ownOf } from './own.mjs';
import { lidsOn, refine } from './refine.mjs';
import { sprout } from './sprout.mjs';
import { inBody, nearest, solidsOf } from './volume.ts';
import { strongest } from './weights.mjs';

/**
 * `pulled`: the left half: points `P`, triangles `I`, which lie in the `middle`, which `inside` the mouth, `rest`,
 * where each lay on the base, and `weights`, each point's shares of the `names`' bones. `plan`: the animal's
 * table; `limbs`: what has to grow out of it, by the bones' places among the names ( sprout.mjs ); `frames`:
 * those its numbers are given in. A bare part's volumes are laid over the animal, or with
 * `base: true` over the base that it was pulled from, so that they are given once for all that come of it.
 * `stands`: what stands in its skin, and of what stuffs ( horn.mjs ). `linings`: skins of their own within its mouth
 * ( mouth.mjs ).
 */
export function finish( { P, I, middle, inside, rest, weights }, names, plan, limbs, frames, stands, linings = [] ) {

	const place = ( [ f, ...v ] ) => inBody( frames, f || undefined, v ), fine = [ ...plan.fine.map( ( f ) => ( { ...f, at: inBody( frames, f.in, f.at ) } ) ), ...limbs.map( ( l ) => ( { at: l.path[ 0 ], reach: 1.6 * l.hole, cell: 0.3 * l.hole } ) ) ];
	const wanted = ( x, y, z ) => fine.reduce( ( least, { at, reach, cell } ) => Math.min( least, cell + 0.25 * Math.max( 0, Math.hypot( x - at[ 0 ], y - at[ 1 ], z - at[ 2 ] ) - reach ) ), plan.cell );
	let skin = refine( { P, I, middle, fields: { weights: { wide: names.length, data: weights }, inside: { wide: 1, data: Float64Array.from( inside ) }, rest: { wide: 3, data: rest } } }, wanted );
	for ( const l of limbs ) skin = sprout( skin, l );
	const lids = plan.eye?.edge && lidLines( plan.eye ), drawn = ( line ) => { const l = lineOf( line ); return Array.from( { length: 201 }, ( _, i ) => inBody( frames, 'head', l.at( l.of( i / 200 ) ) ) ); };
	const rims = lids ? [ drawn( lids.above ), drawn( lids.below ) ] : plan.eye && rimOf( skin, inBody( frames, 'head', plan.eye.at ), plan.eye.ball );
	if ( lids ) skin = lidsOn( skin, { at: inBody( frames, 'head', plan.eye.at ), ball: plan.eye.ball, lid: plan.eye.lid, above: rims[ 0 ], below: rims[ 1 ] } );
	const n = skin.P.length / 3, R = skin.fields.rest.data, W = skin.fields.weights.data, wide = names.length, added = n - ( skin.added ?? 0 );
	let Q = skin.P;

	const parts = [ 'none', 'mouth', ...new Set( [ 'lid', ...Object.keys( plan.bare ), ...linings.map( ( l ) => l.part ) ] ) ], part = new Uint8Array( n ), bare = new Float32Array( n );
	for ( let i = 0; i < n; i ++ ) if ( i >= added ) { part[ i ] = 2; bare[ i ] = 1; } else if ( skin.fields.inside.data[ i ] > 0.5 ) { part[ i ] = 1; bare[ i ] = 1; }
	for ( const [ name, volumes ] of Object.entries( plan.bare ) ) for ( const [ from, some ] of [ [ Q, volumes.filter( ( v ) => ! v.base ) ], [ R, volumes.filter( ( v ) => v.base ) ] ] ) {

		if ( ! some.length ) continue;
		const solids = solidsOf( some, frames ), soft = plan.soft?.[ name ] ?? 0.45;
		for ( let i = 0; i < n; i ++ ) {

			if ( part[ i ] === 1 || part[ i ] === 2 && i >= added ) continue;
			const d = nearest( solids, from[ i * 3 ], from[ i * 3 + 1 ], from[ i * 3 + 2 ] ), t = Math.max( 0, Math.min( 1, 0.5 - d / ( 2 * soft ) ) ), k = t * t * ( 3 - 2 * t );
			// ( one laid over another, as a nostril over the nose, takes its place )
			if ( k > 0.5 || k > bare[ i ] ) { part[ i ] = parts.indexOf( name ); bare[ i ] = Math.max( k, bare[ i ] ); }

		}

	}

	// its own build, if that is not the one it was pulled to: all that was told so far goes with it
	let at = plan.eye && inBody( frames, 'head', plan.eye.at ), look = plan.eye && inBody( frames, 'head', plan.eye.at.map( ( v, c ) => v + plan.look[ c ] ) ), ball = plan.eye && plan.eye.ball - ( lids ? 0.08 : 0 ), marks = Object.fromEntries( Object.entries( plan.marks ).map( ( [ k, v ] ) => [ k, place( v ) ] ) ), { bones } = plan;
	if ( plan.build ) {

		const b = buildOf( bones, plan.build ), on = { nose: 'head', chin: 'jaw', corner: 'head', head: 'head', tail: bones.findLast( ( q ) => q.name.startsWith( 'tail' ) && q.from[ 0 ] === 0 )?.name };
		Q = rebuilt( Q, plan.build.even ? evened( W, skin.I, skin.middle, names, plan.build.even ) : W, names, b );
		for ( let i = 0; i < n; i ++ ) if ( skin.middle[ i ] ) Q[ i * 3 ] = 0;
		marks = Object.fromEntries( Object.entries( marks ).map( ( [ k, v ] ) => [ k, b.carry( on[ k ] ?? 'head', 1, v ) ] ) );
		if ( at ) { const eye = b.carry( 'head', 1, at ); look = b.carry( 'head', 1, look ); ball *= Math.cbrt( Math.abs( volumeOf( [ 0, 1, 2 ].map( ( c ) => b.carry( 'head', 1, at.map( ( v, k ) => v + Number( k === c ) ) ).map( ( v, k ) => v - eye[ k ] ) ) ) ) ); at = eye; }
		if ( rims ) for ( const edge of rims ) edge.forEach( ( p, k ) => { edge[ k ] = b.carry( 'head', 1, p ); } );
		if ( stands ) stands.horn = hornBuilt( stands.horn, names, b );
		linings = linings.map( ( l ) => ( { ...l, P: rebuilt( l.P, l.weights, names, b ) } ) );
		( { bones } = b );

	}
	const span = [ 0, 1, 2 ].map( ( c ) => { let low = Infinity, high = - Infinity; for ( let i = c; i < Q.length; i += 3 ) { low = Math.min( low, Q[ i ] ); high = Math.max( high, Q[ i ] ); } return high - low; } );
	const own = ownOf( { P: Q, I: skin.I, middle: skin.middle, inside: Uint8Array.from( { length: n }, ( _, i ) => Number( part[ i ] === 1 ) ) }, { ...marks, size: span } );
	const ears = bones.filter( ( b ) => b.name === ( plan.ears ?? 'ear' ) ), inner = new Float32Array( n );
	for ( const e of ears ) { const k = names.indexOf( `${ e.name }.L` ), on = Float64Array.from( { length: n }, ( _, i ) => W[ i * wide + k ] ); hollowOf( { P: Q, I: skin.I, middle: skin.middle }, on, e.from, e.to ).forEach( ( v, i ) => { inner[ i ] = Math.max( inner[ i ], v ); } ); }
	const shuts = rims && shutting( { P: Q, part }, { at, look, ball, above: rims[ 0 ], below: rims[ 1 ], meet: plan.eye.meet } );
	const eyes = plan.eye ? [ { at, radius: ball, look: look.map( ( v, c ) => v - at[ c ] ), ...( shuts && { lids: shuts.lids } ) } ] : [];
	return { bones, marks, eyes, parts, credit: plan.credit, skin: withLinings( { position: Float32Array.from( Q ), index: skin.I, ...strongest( W, wide, HELD ), part, bare, ...own, inner, lid: shuts?.lid ?? new Float32Array( n ) }, linings.map( ( l ) => ( { ...l, part: parts.indexOf( l.part ) } ) ), wide ), ...stands };

}

/** The edges of lids that are the base's own: the rim of the hole in its skin round the eye, parted at its two corners, the upper one first. */
function rimOf( { P, I }, at, ball ) {

	const n = P.length / 3, on = new Set(), next = new Map(), place = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], far = ( a, b ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.add( I[ t + k ] * n + I[ t + ( k + 1 ) % 3 ] );
	for ( const e of on ) { const a = Math.floor( e / n ), b = e % n; if ( ! on.has( b * n + a ) && far( place( a ), at ) < 2 * ball && far( place( b ), at ) < 2 * ball ) next.set( a, b ); }
	const [ first ] = next.keys(), ring = [];
	for ( let i = first; i !== undefined && ! ( ring.length && i === first ); i = next.get( i ) ) { if ( ring.length > n ) return null; ring.push( place( i ) ); }
	if ( ring.length < 8 ) return null;
	let one = 0, two = 0, most = 0;
	ring.forEach( ( a, i ) => ring.forEach( ( b, k ) => { const d = far( a, b ); if ( d > most ) { most = d; one = i; two = k; } } ) );
	const part = ( from, to ) => { const out = []; for ( let i = from; ; i = ( i + 1 ) % ring.length ) { out.push( ring[ i ] ); if ( i === to ) return out; } }, a = part( one, two ), b = part( two, one ).reverse(), mean = ( l ) => l.reduce( ( s, p ) => s + p[ 1 ], 0 ) / l.length;
	return mean( a ) > mean( b ) ? [ a, b ] : [ b, a ];

}

/**
 * How the lids shut: they turn about a line through the eyeball's middle from corner to corner, the upper one down and the lower
 * one up, until they meet at a share `meet` of the way down. Each point of the skin round the eye goes with one of them, by how
 * wide the eye is open where it lies and the less the further it is from the edge. `above`, `below`: the edges, as they lie now.
 */
function shutting( { P, part }, { at, look, ball, above, below, meet = 0.72 } ) {

	const less = ( a, b ) => a.map( ( v, c ) => v - b[ c ] ), dot = ( a, b ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], unit = ( a ) => { const l = Math.hypot( ...a ); return a.map( ( v ) => v / l ); }, cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], soft = ( x ) => { const t = Math.max( 0, Math.min( 1, x ) ); return t * t * ( 3 - 2 * t ); };
	const last = above.length - 1, out0 = unit( less( look, at ) ), span = less( above[ last ], above[ 0 ] ), over = unit( less( span, out0.map( ( v ) => v * dot( span, out0 ) ) ) );
	// ( `axis`: about it a turn leads from the way out to the way up )
	let axis = over;
	if ( cross( axis, out0 )[ 1 ] < 0 ) axis = axis.map( ( v ) => - v );
	const out = out0, up = cross( axis, out ), seen = ( p ) => { const d = less( p, at ), y = dot( d, up ), z = dot( d, out ); return [ dot( d, over ), Math.atan2( y, z ), z / ball ]; }, [ top, low ] = [ above, below ].map( ( l ) => l.map( seen ) );
	const high = ( line, x ) => { let k = 0; while ( k < line.length - 2 && line[ k + 1 ][ 0 ] < x ) k ++; const [ a, p ] = line[ k ], [ b, q ] = line[ k + 1 ], t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a || 1 ) ) ); return p + ( q - p ) * t; };
	const [ from, to ] = [ top[ 0 ][ 0 ], top[ last ][ 0 ] ], wide = to - from, each = Array.from( { length: 41 }, ( _, k ) => from + wide * k / 40 ), round = [ top, low ].map( ( line ) => line.map( ( [ a, , z ] ) => [ a, z ] ) );
	// ( how wide it is open there; a corner drawn out beyond the ball stays where it is )
	const open = ( x ) => Math.max( 0, high( top, x ) - high( low, x ) ) * soft( ( Math.min( ...round.map( ( line ) => high( line, x ) ) ) - 0.25 ) / 0.5 ), widest = Math.max( ...each.map( open ) ), lid = new Float32Array( P.length / 3 );
	for ( let i = 0; i < lid.length; i ++ ) {

		const p = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], far = Math.hypot( ...less( p, at ) ) / ball;
		if ( far > 2.2 || part[ i ] === 1 ) continue;
		const [ x, a ] = seen( p ), t = high( top, x ), l = high( low, x ), met = t + ( l - t ) * meet, beside = soft( 1 - Math.max( 0, from - x, x - to ) / ( 0.3 * wide ) ), near = soft( ( 2.2 - far ) / 0.9 ) * beside * open( x ) / widest;
		lid[ i ] = a >= met ? near * soft( 1 - Math.max( 0, a - t ) / 1.05 ) : - near * soft( 1 - Math.max( 0, l - a ) / 0.8 );

	}
	return { lid, lids: { axis, down: meet * widest, up: ( 1 - meet ) * widest } };

}

const volumeOf = ( [ a, b, c ] ) => a[ 0 ] * ( b[ 1 ] * c[ 2 ] - b[ 2 ] * c[ 1 ] ) - a[ 1 ] * ( b[ 0 ] * c[ 2 ] - b[ 2 ] * c[ 0 ] ) + a[ 2 ] * ( b[ 0 ] * c[ 1 ] - b[ 1 ] * c[ 0 ] );

/** The skin with the linings of its mouth behind it: bare, and not told by the body's own coordinates. A fin is one too, and says of itself how far out each point is ( `inner` ) and how near to a ray ( `high` ). */
function withLinings( skin, linings, wide ) {

	const all = [ skin, ...linings.map( ( { P, I, part, weights, inner, high } ) => {

		const n = P.length / 3, away = new Float32Array( n * 3 );
		for ( let i = 0; i < n; i ++ ) away[ i * 3 + 2 ] = - 1;
		// ( what lies in the middle lies there to the last digit: the halves meet by it )
		return { position: Float32Array.from( P, ( v, i ) => i % 3 === 0 && Math.abs( v ) < 1e-3 ? 0 : v ), index: Uint32Array.from( I ), ...strongest( weights, wide, HELD ), part: new Uint8Array( n ).fill( part ), bare: new Float32Array( n ).fill( 1 ), high: high ?? new Float32Array( n ), far: new Float32Array( n ), away, inner: inner ?? new Float32Array( n ), lid: new Float32Array( n ) };

	} ) ], out = {};
	for ( const key of Object.keys( skin ) ) { out[ key ] = new skin[ key ].constructor( all.reduce( ( s, a ) => s + a[ key ].length, 0 ) ); let at = 0, points = 0; for ( const a of all ) { out[ key ].set( key === 'index' ? a.index.map( ( i ) => i + points ) : a[ key ], at ); at += a[ key ].length; points += a.position.length / 3; } }
	return out;

}

/** What stands in the skin goes with the bone that it follows. */
export function hornBuilt( horn, names, build ) {

	const position = Float32Array.from( horn.position ), wide = position.length / 3;
	for ( let i = 0; i < wide; i ++ ) { const name = names[ horn.bone[ i ] ], side = name.endsWith( '.R' ) ? - 1 : 1; position.set( build.carry( name.replace( /\.[LR]$/, '' ), side, [ position[ i * 3 ], position[ i * 3 + 1 ], position[ i * 3 + 2 ] ] ), i * 3 ); }
	return { ...horn, position };

}
