// Another build on the same skin: longer legs, a deeper chest, a bigger head, small round ears. Every bone
// is made as long and the flesh round it as thick as the animal's table says, and the skin goes with the
// bones as it does in motion: nothing is cut, and what lies between two bones passes from one to the other.
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';

const smooth = ( x ) => { const t = Math.max( 0, Math.min( 1, x ) ); return t * t * ( 3 - 2 * t ); };
const turn = ( v, axis, a ) => { const c = Math.cos( a ), s = Math.sin( a ); return add( add( times( v, c ), cross( axis, v ), s ), axis, dot( axis, v ) * ( 1 - c ) ); };

/** Swells a place: what lies within `reach` of `at` is spread from it by the factors `by` and pushed by `move`, less and less outward. */
const swollen = ( swells ) => ( v ) => swells.reduce( ( p, { at, reach, by = [ 1, 1, 1 ], move = [ 0, 0, 0 ], both = true } ) => {

	const c = both && v[ 0 ] < 0 ? [ - at[ 0 ], at[ 1 ], at[ 2 ] ] : at, d = sub( v, c ), far = Math.hypot( ...d.map( ( q, k ) => q / reach[ k ] ) ), w = smooth( 1.25 - far * 1.25 ), side = both && v[ 0 ] < 0 ? - 1 : 1;
	return w ? p.map( ( q, k ) => q + w * ( ( by[ k ] - 1 ) * d[ k ] + move[ k ] * ( k ? 1 : side ) ) ) : p;

}, v );

/**
 * Folds, as a face has them where it is drawn together: along each `path` the skin sinks by `deep` and swells a little to both
 * sides. `wide`: how far to either side the furrow itself reaches; `heart`: the place inside the body that it sinks towards. How
 * far the line is drawn before or behind the skin does not matter: both are seen from the heart.
 */
const creased = ( creases ) => ( v ) => creases.reduce( ( p, { path, wide, deep, heart, both = true } ) => {

	const side = both && v[ 0 ] < 0 ? - 1 : 1, c = [ side * heart[ 0 ], heart[ 1 ], heart[ 2 ] ], d = sub( v, c ), r = size( d ), way = times( d, 1 / ( r || 1 ) );
	let far = Infinity, at = 0, out = 1;
	for ( let k = 0; k < path.length - 1; k ++ ) {

		const [ a, b ] = [ path[ k ], path[ k + 1 ] ].map( ( q ) => { const e = sub( [ side * q[ 0 ], q[ 1 ], q[ 2 ] ], c ), l = size( e ); return { l, e: times( e, r / l ) }; } ), ab = sub( b.e, a.e ), t = Math.max( 0, Math.min( 1, dot( sub( d, a.e ), ab ) / ( dot( ab, ab ) || 1 ) ) ), f = size( sub( d, add( a.e, ab, t ) ) );
		if ( f < far ) { far = f; at = ( k + t ) / ( path.length - 1 ); out = r / ( a.l + ( b.l - a.l ) * t ); }

	}
	// ( deepest in its middle; the lining of a mouth, nearer to the heart, keeps still )
	const x = ( far / wide ) ** 2, w = deep * ( 1 - 0.9 * x ) * Math.exp( - x ) * Math.sqrt( Math.sin( Math.PI * Math.max( 0.02, Math.min( 0.98, at ) ) ) ) * smooth( ( out - 0.7 ) / 0.18 );
	return x < 9 ? add( p, way, - w ) : p;

}, v );

/**
 * What carries the resting body into the new build: for every bone of the list its new ends, and `carry( name, x, v )`,
 * where a point `v` goes that hangs on that bone of the side of `x`.
 * `size`: the whole against what it was. `long`: how much longer each bone gets, `girth`: how much thicker what hangs on
 * it ( across, and from its front to its back ), `lean`: how far it is turned from how it stood, degrees: nose down, or that,
 * then outward, then about itself, its front outward; all by the bones' names, or by the name that numbered ones share.
 * ( `even`: see `evened`. ) The feet stay on the ground: the fore legs' length is fitted to it. `hold`: the bone that stays
 * where it is instead, for a body that is drawn out; `free`: its feet stand on nothing, and the fore legs keep their length.
 */
export function buildOf( bones, { size: whole = 1, long = {}, girth = {}, lean = {}, swells = [], creases = [], hold = null, free = false } ) {

	const of = ( table, name ) => table[ name ] ?? table[ name.replace( /\d+$/, '' ) ];
	const place = new Map( bones.map( ( b, i ) => [ b.name, i ] ) ), fold = creased( creases ), swelled = swollen( swells ), swell = ( v ) => swelled( fold( v ) ), had = bones.map( ( b ) => ( { ...b, from: swell( b.from ), to: swell( b.to ) } ) );
	const lowest = ( list, names ) => { const b = list.filter( ( q ) => names.includes( q.name ) ); return b.length ? Math.min( ...b.map( ( q ) => q.to[ 1 ] ) ) : 0; };
	const walk = ( fit ) => {

		const now = [], move = [];
		for ( const b of had ) {

			const p = b.parent === undefined ? - 1 : place.get( b.parent ), from = p < 0 ? times( b.from, whole ) : move[ p ]( b.from ), d = sub( b.to, b.from ), l = size( d ) || 1, z = times( d, 1 / l );
			// ( across the bone: to the animal's left as far as that is square to it, and from front to back )
			const x = squareTo( [ 1, 0, 0 ], z ), y = cross( z, x ), [ down, out, about ] = [ 0, 1, 2 ].map( ( k ) => ( [ of( lean, b.name ) ?? 0 ].flat()[ k ] ?? 0 ) * Math.PI / 180 ), along = ( of( long, b.name ) ?? 1 ) * whole * ( [ 'humerus', 'radius', 'hand' ].includes( b.name ) ? fit : 1 );
			const thick = [ of( girth, b.name ) ?? 1 ].flat(), gx = thick[ 0 ] * whole, gy = ( thick[ 1 ] ?? thick[ 0 ] ) * whole, r = ( v ) => turn( turn( turn( v, z, about ), [ 0, 0, 1 ], - out ), [ 1, 0, 0 ], down ), [ X, Y, Z ] = [ x, y, z ].map( r );
			const go = ( v ) => { const q = sub( v, b.from ); return add( add( add( from, X, dot( q, x ) * gx ), Y, dot( q, y ) * gy ), Z, dot( q, z ) * along ); };
			move.push( go );
			now.push( { ...b, from, to: go( b.to ) } );

		}
		return { now, move };

	};
	let fit = 1, made = walk( fit );
	const ground = lowest( had, [ 'toes', 'fingers' ] ) * whole;
	for ( let k = 0; k < 6 && ! free; k ++ ) { const legs = [ 'humerus', 'radius', 'hand' ].map( ( q ) => made.now[ place.get( q ) ] ).filter( Boolean ); if ( ! legs.length ) break; const high = legs[ 0 ].from[ 1 ] - legs[ legs.length - 1 ].to[ 1 ], off = lowest( made.now, [ 'fingers' ] ) - lowest( made.now, [ 'toes' ] ) - ( lowest( had, [ 'fingers' ] ) - lowest( had, [ 'toes' ] ) ) * whole; fit *= 1 + off / high; made = walk( fit ); }
	const up = place.has( 'toes' ) ? ground - lowest( made.now, [ 'toes', 'fingers' ] ) : 0, held = hold ? sub( had[ place.get( hold ) ].from, made.now[ place.get( hold ) ].from ) : [ 0, up, 0 ], lift = ( v ) => add( v, held );
	const mirror = ( v ) => [ - v[ 0 ], v[ 1 ], v[ 2 ] ];
	return {
		fit, // ( what lies in the middle stays there to the last digit )
		bones: made.now.map( ( b, i ) => { const on = Math.abs( bones[ i ].from[ 0 ] ) + Math.abs( bones[ i ].to[ 0 ] ) < 1e-9, set = ( v ) => { const q = lift( v ); return on ? [ 0, q[ 1 ], q[ 2 ] ] : q; }; return { ...b, from: set( b.from ), to: set( b.to ) }; } ),
		carry: ( name, x, v ) => { const go = made.move[ place.get( name ) ], q = swell( v ); return lift( x < 0 ? mirror( go( mirror( q ) ) ) : go( q ) ); },
	};

}

/**
 * A long body's flesh made round: a tube along the line of its tail, its trunk and its neck. `keys`: at a joint, by the bone that
 * begins there ( or `end` for the tail's tip, `skull` for the neck's last ), how far below the joint the tube's middle lies,
 * and how far it reaches to the sides, and up and down; between two of them it passes evenly over. What hangs on a leg or on
 * the head keeps its own shape, the more the less of it hangs on the line. `by`: how much of the way is gone, 0 to 1.
 */
export function rounded( P, weights, names, bones, { keys, by = 1 } ) {

	const bone = ( name ) => bones.find( ( b ) => b.name === name ), tail = bones.filter( ( b ) => /^tail\d/.test( b.name ) ).reverse(), ahead = bones.filter( ( b ) => /^(spine\d|chest$|neck\d)/.test( b.name ) );
	const node = [ [ 'end', tail[ 0 ].to ], ...tail.map( ( b ) => [ b.name, b.from ] ), ...ahead.map( ( b ) => [ b.name, b.from ] ), [ 'skull', ahead.at( - 1 ).to ] ], run = [ 0 ];
	for ( let i = 1; i < node.length; i ++ ) run.push( run[ i - 1 ] + size( sub( node[ i ][ 1 ], node[ i - 1 ][ 1 ] ) ) );
	const given = Object.entries( keys ).map( ( [ name, v ] ) => { const i = node.findIndex( ( n ) => n[ 0 ] === name ); if ( i < 0 ) throw new Error( `the line has no joint '${ name }'` ); return [ run[ i ], v ]; } ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
	const at = ( s ) => { let k = 0; while ( k < given.length - 2 && given[ k + 1 ][ 0 ] < s ) k ++; const [ a, p ] = given[ k ], [ b, q ] = given[ k + 1 ], t = Math.max( 0, Math.min( 1, ( s - a ) / ( b - a ) ) ), e = t * t * ( 3 - 2 * t ); return p.map( ( v, c ) => v + ( q[ c ] - v ) * e ); };
	const line = node.map( ( [ , p ], i ) => [ 0, p[ 1 ] - at( run[ i ] )[ 0 ], p[ 2 ] ] ), wide = names.length, on = names.map( ( n ) => /^(tail\d|spine\d|chest$|neck\d|pelvis$)/.test( n ) ), out = Float64Array.from( P );
	for ( let i = 0; i < P.length / 3; i ++ ) {

		let share = 0;
		for ( let k = 0; k < wide; k ++ ) if ( on[ k ] ) share += weights[ i * wide + k ];
		const w = by * smooth( ( share - 0.3 ) / 0.6 );
		if ( ! w ) continue;
		const p = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
		let least = Infinity, best = 0, foot = p, way = [ 0, 0, 1 ];
		for ( let k = 0; k < line.length - 1; k ++ ) { const d = sub( line[ k + 1 ], line[ k ] ), t = Math.max( 0, Math.min( 1, dot( sub( p, line[ k ] ), d ) / dot( d, d ) ) ), c = add( line[ k ], d, t ), f = size( sub( p, c ) ); if ( f < least ) { least = f; best = run[ k ] + t * ( run[ k + 1 ] - run[ k ] ); foot = c; way = unit( d ); } }
		const off = sub( p, foot ), v = sub( off, times( way, dot( off, way ) ) ), r = size( v ), [ , side, high ] = at( best ), up = unit( cross( way, [ 1, 0, 0 ] ) );
		if ( r < 1e-3 ) continue;
		const reach = r / Math.hypot( v[ 0 ] / side, dot( v, up ) / high ), q = add( p, v, w * ( reach / r - 1 ) );
		out.set( q, i * 3 );

	}
	return out;

}

/** Each point's shares of the bones spread over the skin, `passes` times to its neighbours: a joint between a bone that grows stout and one that does not passes over a longer way, without a step. */
export function evened( weights, I, middle, names, passes ) {

	const wide = names.length, n = weights.length / wide, start = new Uint32Array( n + 1 ), pairs = new Set();
	for ( let t = 0; t < I.length; t += 3 ) for ( let c = 0; c < 3; c ++ ) { const a = I[ t + c ], b = I[ t + ( c + 1 ) % 3 ]; pairs.add( a * n + b ); pairs.add( b * n + a ); }
	const of = Float64Array.from( pairs ).sort(), to = Uint32Array.from( of, ( v ) => v % n );
	for ( const v of of ) start[ Math.floor( v / n ) + 1 ] ++;
	for ( let i = 0; i < n; i ++ ) start[ i + 1 ] += start[ i ];
	const other = names.map( ( name ) => name.endsWith( '.L' ) ? names.indexOf( `${ name.slice( 0, - 2 ) }.R` ) : - 1 );
	let now = Float32Array.from( weights ), next = new Float32Array( now.length );
	for ( let pass = 0; pass < passes; pass ++ ) {

		for ( let i = 0; i < n; i ++ ) {

			const many = start[ i + 1 ] - start[ i ];
			for ( let k = 0; k < wide; k ++ ) { let sum = 0; for ( let j = start[ i ]; j < start[ i + 1 ]; j ++ ) sum += now[ to[ j ] * wide + k ]; next[ i * wide + k ] = many ? 0.5 * now[ i * wide + k ] + 0.5 * sum / many : now[ i * wide + k ]; }
			// ( the other half lies beyond the middle )
			if ( middle[ i ] ) other.forEach( ( r, l ) => { if ( r >= 0 ) next[ i * wide + l ] = next[ i * wide + r ] = ( next[ i * wide + l ] + next[ i * wide + r ] ) / 2; } );

		}
		[ now, next ] = [ next, now ];

	}
	return now;

}

/** The skin's points in the new build. `names`: the skeleton's, with .L and .R; `weights`: each point's shares of them. */
export function rebuilt( P, weights, names, build ) {

	const wide = names.length, out = new Float64Array( P.length ), of = names.map( ( n ) => n.endsWith( '.R' ) ? [ n.slice( 0, - 2 ), - 1 ] : [ n.replace( /\.L$/, '' ), 1 ] );
	for ( let i = 0; i < P.length / 3; i ++ ) {

		const v = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];
		for ( let k = 0; k < wide; k ++ ) { const w = weights[ i * wide + k ]; if ( w ) build.carry( ...of[ k ], v ).forEach( ( q, c ) => { out[ i * 3 + c ] += w * q; } ); }

	}
	return out;

}
