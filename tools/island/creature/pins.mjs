// What is known of a sculpted bare animal's skin on the animal it becomes, and the pull through it: every
// place that is known on both goes where it belongs, and the rest of the one skin goes along ( stretch.mjs ).
//
// Known are the cuts of the parts that the plan measures on the base itself ( cuts.mjs ), lines over the
// skin that both have ( the back of the nose, the lips, the lids ), the ears, the paws; and of a skull, where
// the skin has to lie, to which the nearest skin is drawn again and again.
import { inBody } from '../../../packages/render/creature/Creature.ts';
import { onEar } from '../../../packages/render/creature/Ear.ts';
import { add, cross, dot, size, squareTo, sub, throughout, unit } from '../../../packages/render/creature/Vec.ts';
import { between, lineOf } from './cuts.mjs';
import { treeOf } from './near.mjs';
import { cutAt } from './scan.mjs';
import { edgesOf, placesOf, stretch } from './stretch.mjs';

const onSkin = ( base, p, more ) => { const { t, of } = base.tree.nearest( ...p, more ); return { corners: [ base.I[ t * 3 ], base.I[ t * 3 + 1 ], base.I[ t * 3 + 2 ] ], of }; };

/** Two lines through the same joints: places along both, `step` apart on the second. */
function alongBoth( from, to, step ) {

	const a = lineOf( from ), b = lineOf( to ), out = [];
	if ( a.n !== b.n ) { const n = Math.ceil( b.long / step ); for ( let i = 0; i <= n; i ++ ) out.push( [ a.at( a.of( i / n ) ), b.at( b.of( i / n ) ) ] ); return out; }
	const n = Math.ceil( b.long / step );
	for ( let i = 0; i <= n; i ++ ) { const u = b.of( i / n ); out.push( [ a.at( u ), b.at( u ) ] ); }
	return out;

}

/** The closed line that a cut through the skin makes round `at`, in the cut's own two axes. */
function loopOf( base, at, ahead, side, up ) {

	const lines = cutAt( { position: base.P, index: base.I }, at, ahead, side, up ), key = ( i ) => `${ Math.round( lines[ i ] * 1e3 ) },${ Math.round( lines[ i + 1 ] * 1e3 ) }`, ends = new Map();
	for ( let i = 0; i < lines.length; i += 2 ) { const k = key( i ); if ( ! ends.has( k ) ) ends.set( k, [] ); ends.get( k ).push( i ); }
	const done = new Set();
	let best = null;
	for ( let s = 0; s < lines.length; s += 4 ) {

		if ( done.has( s ) ) continue;
		const loop = [];
		let i = s;
		while ( ! done.has( i & ~ 3 ) ) {

			done.add( i & ~ 3 );
			loop.push( [ lines[ i ], lines[ i + 1 ] ] );
			const j = i ^ 2, next = ends.get( key( j ) ).find( ( q ) => ! done.has( q & ~ 3 ) );
			if ( next === undefined ) { if ( key( j ) !== key( s ) ) loop.open = true; break; }
			i = next;

		}
		const far = Math.min( ...loop.map( ( [ x, y ] ) => Math.hypot( x, y ) ) );
		if ( ! loop.open && loop.length > 6 && ( ! best || far < best.far ) ) best = { loop, far };

	}
	return best?.loop;

}

/** Places along a line of points, by shares of its length. */
function sharesOf( points, shares ) {

	const run = [ 0 ];
	for ( let i = 1; i < points.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ...points[ i ].map( ( v, c ) => v - points[ i - 1 ][ c ] ) ) );
	return shares.map( ( s ) => { const d = s * run[ run.length - 1 ]; let i = 1; while ( i < run.length - 1 && run[ i ] < d ) i ++; const f = ( d - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ); return points[ i - 1 ].map( ( v, c ) => v + ( points[ i ][ c ] - v ) * f ); } );

}

/** The smoothest way to send some places in space to others, for everything about them ( a sum of distances to them, Duchon 1977 ); both sides of the body alike. */
function warp( from, to ) {

	const A = [], B = [];
	from.forEach( ( p, i ) => { for ( const s of p[ 0 ] ? [ 1, - 1 ] : [ 1 ] ) { A.push( [ s * p[ 0 ], p[ 1 ], p[ 2 ] ] ); B.push( [ s * to[ i ][ 0 ], to[ i ][ 1 ], to[ i ][ 2 ] ] ); } } );
	const n = A.length, row = ( p ) => [ ...A.map( ( a ) => size( sub( p, a ) ) ), 1, ...p ], M = Array.from( { length: n + 4 }, ( _, r ) => [ ...( r < n ? row( A[ r ] ) : [ ...A.map( ( a ) => r === n ? 1 : a[ r - n - 1 ] ), 0, 0, 0, 0 ] ), ...( r < n ? B[ r ] : [ 0, 0, 0 ] ) ] );
	for ( let k = 0; k < n + 4; k ++ ) {

		let best = k;
		for ( let r = k + 1; r < n + 4; r ++ ) if ( Math.abs( M[ r ][ k ] ) > Math.abs( M[ best ][ k ] ) ) best = r;
		[ M[ k ], M[ best ] ] = [ M[ best ], M[ k ] ];
		for ( let r = 0; r < n + 4; r ++ ) { if ( r === k || ! M[ r ][ k ] ) continue; const f = M[ r ][ k ] / M[ k ][ k ]; for ( let c = k; c < n + 7; c ++ ) M[ r ][ c ] -= f * M[ k ][ c ]; }

	}
	return ( p ) => { const w = row( p ); return [ 0, 1, 2 ].map( ( c ) => w.reduce( ( s, v, r ) => s + v * M[ r ][ n + 4 + c ] / M[ r ][ r ], 0 ) ); };

}

/** The base's ear on the animal's: at each height the way from the front edge over the back to the outer edge, and back through the hollow. */
function earPins( base, from, ear, place, wave ) {

	const A = unit( sub( from.tip, from.foot ) ), Z = squareTo( [ 0, 0, 1 ], A ), X = cross( A, Z ), tall = size( sub( ear.tip, ear.at ) ), pins = [], step = 5 / tall;
	const row = ( f ) => throughout( ear.rows.map( ( r ) => r.at ), ear.rows.map( f ) ), front = row( ( r ) => r.front ), back = row( ( r ) => r.back ), round = row( ( r ) => r.round ), thick = row( ( r ) => r.thick );
	for ( let h = from.free; h < 0.985; h += step ) {

		const at = add( from.foot, sub( from.tip, from.foot ), h ), loop = loopOf( base, at, A, X, Z );
		if ( ! loop ) throw new Error( `the base's ear is no closed line at ${ h.toFixed( 2 ) } of its height` );
		// (its two edges: furthest to the front and to either side)
		const edge = ( s ) => loop.reduce( ( b, p, i ) => s * p[ 0 ] + p[ 1 ] > s * loop[ b ][ 0 ] + loop[ b ][ 1 ] ? i : b, 0 ), a = edge( - 1 ), b = edge( 1 ), n = loop.length;
		const way = ( i, j ) => { const out = [ loop[ i ] ]; while ( i !== j ) { i = ( i + 1 ) % n; out.push( loop[ i ] ); } return out; }, one = way( a, b ), two = way( b, a ).reverse(), behind = ( w ) => w.reduce( ( s, p ) => s + p[ 1 ], 0 ) / w.length, [ outer, inner ] = behind( one ) < behind( two ) ? [ one, two ] : [ two, one ];
		const F = front( h ), B = back( h ), many = Math.max( 4, Math.round( ( F + B ) * Math.PI / 180 * round( h ) / 4 ) ), shares = Array.from( { length: many + 1 }, ( _, i ) => i / many );
		for ( const [ line, side ] of [ [ outer, 1 ], [ inner, - 1 ] ] ) sharesOf( line, shares ).forEach( ( [ x, y ], i ) => {

			const angle = F - shares[ i ] * ( F + B ), edged = i === 0 || i === many;
			if ( edged && side < 0 ) return;
			const p = onEar( ear, h, angle > 0 ? angle / F : angle / B ), to = edged ? add( p.at, p.front, ( i ? - 0.5 : 0.5 ) * thick( h ) ) : add( p.at, p.out, side * thick( h ) / 2 );
			pins.push( { ...onSkin( base, add( add( at, X, x ), Z, y ) ), to: place( to ), area: 20, wave, part: 'ear', high: 40 } );

		} );

	}
	pins.push( { ...onSkin( base, from.tip ), to: place( onEar( ear, 1, 0 ).at ), area: 20, wave, part: 'ear', high: 40 } );
	return pins;

}

/** The two lids' edges, from the inner corner to the outer one: on the ball that they arch over, and off it straight at the corners, where both end in one point. */
export function lidLines( { at, lid, out, across, edge } ) {

	const O = unit( out ), A = unit( across ), r0 = 0.73 * lid, d0 = Math.sqrt( lid ** 2 - r0 ** 2 ), deep = ( r ) => r < r0 ? Math.sqrt( lid ** 2 - r * r ) : d0 - ( r - r0 ) * r0 / d0;
	const line = ( k ) => edge.map( ( e ) => add( add( add( at, A, e.at ), [ 0, 1, 0 ], e[ k ] ), O, deep( Math.hypot( e.at, e[ k ] ) ) ) ), lidAbove = line( 'top' ), lidBelow = line( 'bottom' );
	for ( const i of [ 0, edge.length - 1 ] ) lidAbove[ i ] = lidBelow[ i ] = lidAbove[ i ].map( ( v, c ) => ( v + lidBelow[ i ][ c ] ) / 2 );
	return { lidAbove, lidBelow };

}

/** The bone a known place goes with: a measured part names its own along its joints, a line of the base's what it follows there. */
function boneOf( plan, from, { part, u = 0 } ) {

	const own = plan.parts[ part ]?.bones;
	if ( ! own ) return part in from.follows ? from.follows[ part ] : 'head';
	return own.reduce( ( name, [ at, next ] ) => u >= at ? next : name, own[ 0 ][ 1 ] );

}

/** How far one bone's pull passes into the next one's, in shares of how thick the body is there; and at least and at most. */
const SOFT = 0.24, LEAST = 2, MOST = 31;

/**
 * The base's skin on the animal: `from` the base's own table, `plan` the animal's, `cuts` its cuts ( cuts.mjs ),
 * `frames` its frames. Gives where each point goes, and the known places with the bone each goes with.
 * Tells `say` how it goes.
 */
export function pull( base, from, plan, cuts, frames, say = () => {} ) {

	const pins = [], inHead = ( v ) => inBody( frames, 'head', v ), { wave, ear } = plan, { mouth: lips, ...lines } = { ...plan.lines, ...lidLines( plan.eye ) };
	// the parts measured on the base itself
	for ( const [ key, part ] of Object.entries( plan.parts ) ) if ( part.form?.of === plan.base ) for ( const q of cuts[ key ] ) q.from.forEach( ( p, i ) => { if ( p[ 0 ] >= 0 ) pins.push( { ...onSkin( base, p ), to: inBody( frames, part.in, q.skin[ i ] ), area: q.area[ i ], wave: wave[ key ] ?? wave.parts, part: key, high: q.high, u: q.u } ); } );
	// lines that both have ( an animal's place on its ear is given as `onEar` takes it )
	for ( const [ key, to ] of Object.entries( lines ) ) alongBoth( from.lines[ key ], to.map( ( p ) => p.length === 2 ? onEar( ear, p[ 0 ], p[ 1 ] ).at : p ), key.startsWith( 'lid' ) ? 0.8 : 3 ).forEach( ( [ p, q ] ) => pins.push( { ...onSkin( base, p ), to: inHead( q ), area: 12, wave: wave[ key ] ?? wave.head, part: key, high: 60 } ) );
	// the lips meet: the lower one's edge lies just behind the upper one's
	for ( const [ key, off ] of [ [ 'upperLip', [ 0, 0, 0 ] ], [ 'lowerLip', [ - 1.2, 0.4, - 1.2 ] ] ] ) {

		const ids = base.ridges[ key ], P = ids.map( ( i ) => [ ...base.P.subarray( i * 3, i * 3 + 3 ) ] ), run = [ 0 ], mouth = lineOf( lips );
		for ( let i = 1; i < P.length; i ++ ) run.push( run[ i - 1 ] + size( sub( P[ i ], P[ i - 1 ] ) ) );
		ids.forEach( ( id, i ) => { const s = run[ i ] / run[ run.length - 1 ], u = mouth.of( s ), p = mouth.at( u ), k = Math.min( 1, ( 1 - s ) * 6 ); pins.push( { corners: [ id, id, id ], of: [ 1, 0, 0 ], to: inHead( [ Math.max( 0, p[ 0 ] + off[ 0 ] * k * Math.min( 1, p[ 0 ] / 4 ) ), p[ 1 ] + off[ 1 ] * k, p[ 2 ] + off[ 2 ] * k * Math.max( 0, 1 - p[ 0 ] / 12 ) ] ), area: 12, wave: wave.mouth, part: key, high: 60 } ); } );

	}
	pins.push( ...earPins( base, from.ear, ear, inHead, wave.ear ) );
	// what goes as a block, every point of it: the nose by its places, the paws as they are, larger or smaller
	const block = ( { low, high }, to, part, more ) => { for ( let i = 0; i < base.n; i ++ ) { const p = [ ...base.P.subarray( i * 3, i * 3 + 3 ) ]; if ( ! base.inside[ i ] && p.every( ( v, c ) => ( v > low[ c ] || low[ c ] === 0 && v === 0 ) && v < high[ c ] ) ) pins.push( { corners: [ i, i, i ], of: [ 1, 0, 0 ], to: to( p ), part, ...more } ); } }, nose = warp( from.nose.at, plan.nose );
	block( from.nose, ( p ) => inHead( nose( p ) ), 'nose', { area: 3, wave: wave.nose, high: 60 } );
	for ( const [ key, to ] of Object.entries( plan.paws ) ) block( from.paws[ key ], ( p ) => add( to.at, sub( p, from.paws[ key ].at ), to.scale ), key, { area: 4, wave: wave.paws, high: 30 } );

	// how short a wave the skin follows at each point: that of the pins near by, evened out along it
	const { P, I, n, start, round } = base, edges = edgesOf( P, I );
	const waves = ( pins ) => {

		const sum = new Float64Array( n ), many = new Float64Array( n );
		for ( const p of pins ) for ( let k = 0; k < 3; k ++ ) { sum[ p.corners[ k ] ] += Math.log( p.wave ) * p.of[ k ]; many[ p.corners[ k ] ] += p.of[ k ]; }
		let a = Float64Array.from( sum, ( v, i ) => many[ i ] ? v / many[ i ] : Math.log( wave.parts ) ), b = new Float64Array( n );
		const own = a.slice(), held = many.map( ( v ) => v ? 0.15 : 0 );
		for ( let t = 0; t < 160; t ++ ) { for ( let i = 0; i < n; i ++ ) { let m = 0; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) m += a[ round[ k ] ]; b[ i ] = m / ( start[ i + 1 ] - start[ i ] ) * ( 1 - held[ i ] ) + own[ i ] * held[ i ]; } [ a, b ] = [ b, a ]; }
		return a.map( Math.exp );

	};
	const skin = { ...base, edges };
	let answer = stretch( skin, pins, waves( pins ) );
	say( `${ pins.length } known places; ${ answer.map( ( u ) => u.turns ) } turns` );

	// a skull says where the skin lies, but not which place of the base's that is: the nearest one, asked anew after each pull
	const bony = [], E = from.ear, earWay = unit( sub( E.tip, E.foot ) ), long = size( sub( E.tip, E.foot ) );
	for ( const [ key, part ] of Object.entries( plan.parts ) ) if ( part.form?.of !== plan.base ) for ( const q of cuts[ key ] ) q.skin.forEach( ( p, i ) => { if ( p[ 0 ] >= 0 ) bony.push( { to: inBody( frames, part.in, p ), area: q.area[ i ], wave: wave[ key ] ?? wave.head, part: key, high: q.high, u: q.u } ); } );
	const onEarOf = Uint8Array.from( { length: n }, ( _, i ) => { const d = sub( [ ...P.subarray( i * 3, i * 3 + 3 ) ], E.foot ), h = dot( d, earWay ); return Number( h > 0.12 * long && size( add( d, earWay, - h ) ) < E.about ); } );
	const outside = ( t ) => { for ( let k = 0; k < 3; k ++ ) { const i = I[ t * 3 + k ]; if ( base.inside[ i ] || onEarOf[ i ] ) return false; } return true; };
	for ( let turn = 0; turn < plan.turns; turn ++ ) {

		const Q = placesOf( answer ), tree = treeOf( Q, I ), N = [], some = bony.flatMap( ( p ) => { const f = tree.nearest( ...p.to, outside, 25 ); if ( ! f ) return []; N.push( f.far ); return [ { ...p, corners: [ I[ f.t * 3 ], I[ f.t * 3 + 1 ], I[ f.t * 3 + 2 ] ], of: f.of } ]; } );
		N.sort( ( a, b ) => a - b );
		say( `the skull's skin is off by ${ N[ N.length >> 1 ].toFixed( 2 ) } in the middle, ${ N[ Math.floor( N.length * 0.9 ) ].toFixed( 2 ) } at nine tenths` );
		const all = [ ...pins, ...some ];
		answer = stretch( skin, all, waves( all ), { from: answer } );
		if ( turn === plan.turns - 1 ) pins.push( ...some );

	}
	return { places: placesOf( answer ), pins: pins.map( ( p ) => ( { ...p, bone: boneOf( plan, from, p ), soft: Math.min( MOST, Math.max( LEAST, SOFT * ( p.high ?? 40 ) ) ) } ) ) };

}

/** How far the known places lie off a pulled skin, part by part, in shares of the body's height there: half of them, nine tenths, the worst one; and where that is. */
export function offSkin( P, I, pins ) {

	const tree = treeOf( P, I ), parts = {};
	for ( const p of pins ) { const { far } = tree.nearest( ...p.to ); ( parts[ p.part ] ??= [] ).push( { far, share: far / p.high, at: p.to } ); }
	return Object.fromEntries( Object.entries( parts ).map( ( [ part, all ] ) => { all.sort( ( a, b ) => a.share - b.share ); const at = ( k ) => all[ Math.min( all.length - 1, Math.floor( all.length * k ) ) ]; return [ part, { many: all.length, half: at( 0.5 ).share, most: at( 0.9 ).share, worst: at( 1 ).share, far: at( 1 ).far, at: at( 1 ).at } ]; } ) );

}
