// What every pulled body goes through last, whatever it was pulled from and however: its skin made as fine as
// it is looked at, the limbs that its base has not grown out of it, its eyes given their lids, its bare parts told ( nose, lips, pads ), and its own
// coordinates read off it. Out comes the left half as its file holds it ( packages/render/creature/Skin.ts ).
import { HELD } from '../../../packages/render/creature/Skin.ts';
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
 */
export function finish( { P, I, middle, inside, rest, weights }, names, plan, limbs, frames, horn ) {

	const place = ( [ f, ...v ] ) => inBody( frames, f || undefined, v ), fine = [ ...plan.fine.map( ( f ) => ( { ...f, at: inBody( frames, f.in, f.at ) } ) ), ...limbs.map( ( l ) => ( { at: l.path[ 0 ], reach: 1.6 * l.hole, cell: 0.3 * l.hole } ) ) ];
	const wanted = ( x, y, z ) => fine.reduce( ( least, { at, reach, cell } ) => Math.min( least, cell + 0.25 * Math.max( 0, Math.hypot( x - at[ 0 ], y - at[ 1 ], z - at[ 2 ] ) - reach ) ), plan.cell );
	let skin = refine( { P, I, middle, fields: { weights: { wide: names.length, data: weights }, inside: { wide: 1, data: Float64Array.from( inside ) }, rest: { wide: 3, data: rest } } }, wanted );
	for ( const l of limbs ) skin = sprout( skin, l );
	const lids = plan.eye && lidLines( plan.eye ), drawn = ( line ) => { const l = lineOf( line ); return Array.from( { length: 201 }, ( _, i ) => inBody( frames, 'head', l.at( l.of( i / 200 ) ) ) ); };
	if ( lids ) skin = lidsOn( skin, { at: inBody( frames, 'head', plan.eye.at ), ball: plan.eye.ball, lid: plan.eye.lid, above: drawn( lids.above ), below: drawn( lids.below ) } );
	const n = skin.P.length / 3, Q = skin.P, R = skin.fields.rest.data, W = skin.fields.weights.data, wide = names.length, added = n - ( skin.added ?? 0 );

	const parts = [ 'none', 'mouth', ...new Set( [ 'lid', ...Object.keys( plan.bare ) ] ) ], part = new Uint8Array( n ), bare = new Float32Array( n );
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

	const marks = Object.fromEntries( Object.entries( plan.marks ).map( ( [ k, v ] ) => [ k, place( v ) ] ) ), span = [ 0, 1, 2 ].map( ( c ) => { let low = Infinity, high = - Infinity; for ( let i = c; i < Q.length; i += 3 ) { low = Math.min( low, Q[ i ] ); high = Math.max( high, Q[ i ] ); } return high - low; } );
	const own = ownOf( { P: Q, I: skin.I, middle: skin.middle, inside: Uint8Array.from( { length: n }, ( _, i ) => Number( part[ i ] === 1 ) ) }, { ...marks, size: span } );
	const ears = plan.bones.filter( ( b ) => b.name === ( plan.ears ?? 'ear' ) ), inner = new Float32Array( n );
	for ( const e of ears ) { const k = names.indexOf( `${ e.name }.L` ), on = Float64Array.from( { length: n }, ( _, i ) => W[ i * wide + k ] ); hollowOf( { P: Q, I: skin.I, middle: skin.middle }, on, e.from, e.to ).forEach( ( v, i ) => { inner[ i ] = Math.max( inner[ i ], v ); } ); }
	const at = plan.eye && inBody( frames, 'head', plan.eye.at ), eyes = plan.eye ? [ { at, radius: plan.eye.ball - 0.08, look: inBody( frames, 'head', plan.eye.at.map( ( v, c ) => v + plan.look[ c ] ) ).map( ( v, c ) => v - at[ c ] ) } ] : [];
	return { bones: plan.bones, marks, eyes, parts, credit: [ plan.scans[ plan.base ].credit ], skin: { position: Float32Array.from( Q ), index: skin.I, ...strongest( W, wide, HELD ), part, bare, ...own, inner }, horn };

}
