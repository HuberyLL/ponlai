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
	if ( lids ) skin = lidsOn( skin, { at: inBody( frames, 'head', plan.eye.at ), ball: plan.eye.ball, lid: plan.eye.lid, above: drawn( lids.above ), below: drawn( lids.below ) } );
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
		if ( stands ) stands.horn = hornBuilt( stands.horn, names, b );
		linings = linings.map( ( l ) => ( { ...l, P: rebuilt( l.P, l.weights, names, b ) } ) );
		( { bones } = b );

	}
	const span = [ 0, 1, 2 ].map( ( c ) => { let low = Infinity, high = - Infinity; for ( let i = c; i < Q.length; i += 3 ) { low = Math.min( low, Q[ i ] ); high = Math.max( high, Q[ i ] ); } return high - low; } );
	const own = ownOf( { P: Q, I: skin.I, middle: skin.middle, inside: Uint8Array.from( { length: n }, ( _, i ) => Number( part[ i ] === 1 ) ) }, { ...marks, size: span } );
	const ears = bones.filter( ( b ) => b.name === ( plan.ears ?? 'ear' ) ), inner = new Float32Array( n );
	for ( const e of ears ) { const k = names.indexOf( `${ e.name }.L` ), on = Float64Array.from( { length: n }, ( _, i ) => W[ i * wide + k ] ); hollowOf( { P: Q, I: skin.I, middle: skin.middle }, on, e.from, e.to ).forEach( ( v, i ) => { inner[ i ] = Math.max( inner[ i ], v ); } ); }
	const eyes = plan.eye ? [ { at, radius: ball, look: look.map( ( v, c ) => v - at[ c ] ) } ] : [];
	return { bones, marks, eyes, parts, credit: [ plan.scans[ plan.base ].credit ], skin: withLinings( { position: Float32Array.from( Q ), index: skin.I, ...strongest( W, wide, HELD ), part, bare, ...own, inner }, linings.map( ( l ) => ( { ...l, part: parts.indexOf( l.part ) } ) ), wide ), ...stands };

}

const volumeOf = ( [ a, b, c ] ) => a[ 0 ] * ( b[ 1 ] * c[ 2 ] - b[ 2 ] * c[ 1 ] ) - a[ 1 ] * ( b[ 0 ] * c[ 2 ] - b[ 2 ] * c[ 0 ] ) + a[ 2 ] * ( b[ 0 ] * c[ 1 ] - b[ 1 ] * c[ 0 ] );

/** The skin with the linings of its mouth behind it: bare, and not told by the body's own coordinates. */
function withLinings( skin, linings, wide ) {

	const all = [ skin, ...linings.map( ( { P, I, part, weights } ) => {

		const n = P.length / 3, away = new Float32Array( n * 3 );
		for ( let i = 0; i < n; i ++ ) away[ i * 3 + 2 ] = - 1;
		// ( what lies in the middle lies there to the last digit: the halves meet by it )
		return { position: Float32Array.from( P, ( v, i ) => i % 3 === 0 && Math.abs( v ) < 1e-3 ? 0 : v ), index: Uint32Array.from( I ), ...strongest( weights, wide, HELD ), part: new Uint8Array( n ).fill( part ), bare: new Float32Array( n ).fill( 1 ), high: new Float32Array( n ), far: new Float32Array( n ), away, inner: new Float32Array( n ) };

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
