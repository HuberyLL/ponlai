// Cuts an animal's parts out of scans and pictures of the real one, square to lines through the same joints
// in each: how wide and high it is there, and of a cut through the base itself where every point of its
// skin belongs on the animal.
//
// A scan gives a cut's shape; pictures from the side, or the height of the back over the joints, how high it
// is; a tape's length round it how wide. Of a skull the cut's outermost line counts, with the flesh over
// the bone put on. What no scan shows ( lips ) the plan gives as read on photographs ( `read` ).
import { join as path } from 'node:path';
import { add, cross, size, squareTo, sub, unit } from '../../../packages/render/creature/Vec.ts';
import { edgeFrom, lineFrom, readOutline } from './picture.mjs';
import { cutAt, readScan } from './scan.mjs';

/** A smooth line through points, asked by how many of them have been passed; and where along it a share of its length lies. */
export function lineOf( points ) {

	const n = points.length - 1, p = ( i ) => i < 0 ? sub( add( points[ 0 ], points[ 0 ] ), points[ 1 ] ) : i > n ? sub( add( points[ n ], points[ n ] ), points[ n - 1 ] ) : points[ i ];
	const at = ( u ) => {

		const k = Math.max( 0, Math.min( n - 1, Math.floor( u ) ) ), f = u - k, [ a, b, c, d ] = [ p( k - 1 ), p( k ), p( k + 1 ), p( k + 2 ) ];
		return b.map( ( _, i ) => 0.5 * ( 2 * b[ i ] + ( c[ i ] - a[ i ] ) * f + ( 2 * a[ i ] - 5 * b[ i ] + 4 * c[ i ] - d[ i ] ) * f * f + ( 3 * b[ i ] - a[ i ] - 3 * c[ i ] + d[ i ] ) * f ** 3 ) );

	};
	const run = [ 0 ];
	for ( let i = 1; i <= n * 50; i ++ ) run.push( run[ i - 1 ] + size( sub( at( i / 50 ), at( ( i - 1 ) / 50 ) ) ) );
	const long = run[ n * 50 ], way = ( u ) => unit( sub( at( Math.min( n, u + 0.08 ) ), at( Math.max( 0, u - 0.08 ) ) ) );
	const of = ( share ) => { let i = 0; while ( i < n * 50 - 1 && run[ i + 1 ] < share * long ) i ++; return Math.min( n, ( i + ( share * long - run[ i ] ) / ( run[ i + 1 ] - run[ i ] || 1 ) ) / 50 ); };
	return { n, long, at, way, of };

}

/** So many bones of one length one after the other along a smooth line, `name`1 and on, the first hung on `parent`: a neck, a tail. */
export function linksOf( name, many, points, parent ) {

	const line = lineOf( points ), node = Array.from( { length: many + 1 }, ( _, i ) => line.at( line.of( i / many ) ) );
	return node.slice( 1 ).map( ( to, i ) => ( { name: `${ name }${ i + 1 }`, parent: i ? `${ name }${ i }` : parent, from: node[ i ], to } ) );

}

/** Values given at a few places, straight between them. */
export function between( rows, t ) {

	let i = 0;
	while ( i < rows.length - 2 && rows[ i + 1 ][ 0 ] < t ) i ++;
	const a = rows[ i ], b = rows[ Math.min( rows.length - 1, i + 1 ) ], f = b === a ? 0 : Math.max( 0, Math.min( 1, ( t - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) ) );
	return a.slice( 1 ).map( ( v, k ) => v + ( b[ k + 1 ] - v ) * f );

}
const mean = ( a ) => a.reduce( ( s, v ) => s + v, 0 ) / a.length;

const RAYS = 72;
/** How far out the line stretched tight round an outline lies in each direction ( the outline: how far off it is in each, 0 where it has a gap ). */
function tightRound( ring ) {

	const way = ( k ) => { const a = ( k + 0.5 ) / RAYS * 2 * Math.PI; return [ Math.cos( a ), Math.sin( a ) ]; }, P = ring.flatMap( ( r, k ) => r ? [ way( k ).map( ( v ) => v * r ) ] : [] );
	return ring.map( ( r, k ) => {

		// (through each pair of points on either side of the ray runs a chord: the furthest one is the line)
		const [ c, s ] = way( k ), at = P.map( ( [ x, y ] ) => [ x * c + y * s, y * c - x * s ] ), left = at.filter( ( q ) => q[ 1 ] >= 0 ), right = at.filter( ( q ) => q[ 1 ] < 0 );
		let far = r;
		for ( const a of left ) for ( const b of right ) far = Math.max( far, a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * a[ 1 ] / ( a[ 1 ] - b[ 1 ] ) );
		return far;

	} );

}

/** The skin round a point inside the body: how far off it is in each direction, the middle one of a few cuts beside each other; 0 where none is met. `outer`: the last line met instead of the first, as of a skull with its hollows. */
function ringOf( scan, at, ahead, side, up, limit, beside, outer ) {

	const found = Array.from( { length: RAYS }, () => [] );
	let lines;
	for ( const o of [ - 1, - 0.5, 0.5, 1, 0 ] ) {

		lines = cutAt( scan, add( at, ahead, o * beside ), ahead, side, up );
		for ( let k = 0; k < RAYS; k ++ ) {

			const a = ( k + 0.5 ) / RAYS * 2 * Math.PI, dx = Math.cos( a ), dy = Math.sin( a );
			let near = outer ? 0 : limit;
			for ( let i = 0; i < lines.length; i += 4 ) {

				const p = lines[ i ] * dy - lines[ i + 1 ] * dx, q = lines[ i + 2 ] * dy - lines[ i + 3 ] * dx;
				if ( p > 0 === q > 0 ) continue;
				const f = p / ( p - q ), d = ( lines[ i ] + ( lines[ i + 2 ] - lines[ i ] ) * f ) * dx + ( lines[ i + 1 ] + ( lines[ i + 3 ] - lines[ i + 1 ] ) * f ) * dy;
				if ( d > 0 && d < limit && ( outer ? d > near : d < near ) ) near = d;

			}
			if ( near && near < limit ) found[ k ].push( near );

		}

	}
	return { ring: found.map( ( a ) => a.length > 2 ? a.sort( ( p, q ) => p - q )[ a.length >> 1 ] : 0 ), lines };

}

/** The least of `f` near `from`: Nelder and Mead's walk of a simplex. */
function least( f, from, step, turns ) {

	const n = from.length;
	let S = [ from, ...from.map( ( _, i ) => from.map( ( v, k ) => v + ( k === i ? step[ i ] : 0 ) ) ) ].map( ( x ) => ( { x, y: f( x ) } ) );
	for ( let t = 0; t < turns; t ++ ) {

		S.sort( ( a, b ) => a.y - b.y );
		const worst = S[ n ], mid = from.map( ( _, k ) => mean( S.slice( 0, n ).map( ( q ) => q.x[ k ] ) ) ), go = ( a ) => { const x = mid.map( ( v, k ) => v + a * ( worst.x[ k ] - v ) ); return { x, y: f( x ) }; }, r = go( - 1 );
		if ( r.y < S[ 0 ].y ) { const e = go( - 2 ); S[ n ] = e.y < r.y ? e : r; } else if ( r.y < S[ n - 1 ].y ) S[ n ] = r;
		else { const c = go( r.y < worst.y ? - 0.5 : 0.5 ); if ( c.y < worst.y ) S[ n ] = c; else S = S.map( ( q, i ) => { if ( ! i ) return q; const x = q.x.map( ( v, k ) => ( v + S[ 0 ].x[ k ] ) / 2 ); return { x, y: f( x ) }; } ); }

	}
	return S.sort( ( a, b ) => a.y - b.y )[ 0 ].x;

}

/** How far a point of the cut lies outside a section: its middle x and y, wide, up, down, full, full below. */
function off( [ cx, cy, w, u, d, n, m ], [ x, y ] ) {

	const v = y - cy, h = v > 0 ? u : d, e = v > 0 ? n : m, A = Math.abs( x - cx ) / w, B = Math.abs( v ) / h, q = ( A ** e + B ** e ) ** ( 1 / e ) || 1e-6;
	return ( q - 1 ) / Math.max( 1e-6, Math.hypot( ( A / q ) ** ( e - 1 ) / w, ( B / q ) ** ( e - 1 ) / h ) );

}

/** How full a section may be: an outline seen from one side only says little of its corners. */
const roundness = ( points ) => points.length < RAYS * 0.45 ? [ 1.7, 2.6 ] : [ 1.4, 3.4 ];

/** The section nearest to an outline's points [ side, up, weight ]. `X`, `Y`: its middle, where that is settled; `blind`: how far its half goes that no point shows, or as far as the other. */
function fit( points, X, Y, blind ) {

	const xs = points.map( ( p ) => p[ 0 ] ), ys = points.map( ( p ) => p[ 1 ] ), x0 = X ?? ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, y0 = Y ?? ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2, top = Math.max( ...ys ), low = Math.min( ...ys ), w0 = Math.max( 1, ...xs.map( ( x ) => Math.abs( x - x0 ) ) ), h0 = ( top - low ) / 2, H = 1.25 * Math.max( top - low, top - y0, y0 - low ), all = points.reduce( ( s, q ) => s + q[ 2 ], 0 ), [ sharp, blunt ] = roundness( points );
	const cost = ( p ) => {

		if ( Math.min( p[ 2 ], p[ 3 ], p[ 4 ] ) < h0 * 0.1 || p[ 2 ] > w0 * 1.25 || Math.max( p[ 3 ], p[ 4 ] ) > H || Math.min( p[ 5 ], p[ 6 ] ) < sharp || Math.max( p[ 5 ], p[ 6 ] ) > blunt || X !== undefined && Math.abs( p[ 0 ] - X ) > 1e-9 || Y !== undefined && Math.abs( p[ 1 ] - Y ) > 1e-9 ) return 1e9 + Math.abs( p[ 0 ] - x0 ) + Math.abs( p[ 1 ] - y0 );
		let s = 0;
		for ( const q of points ) s += q[ 2 ] * Math.min( h0 * h0, off( p, q ) ** 2 );
		// (what the points leave open: widest half way up, and an ellipse)
		return s / all + h0 * h0 * ( 2e-4 * ( ( blind ? ( low >= y0 ? p[ 4 ] : p[ 3 ] ) - blind : p[ 3 ] - p[ 4 ] ) / h0 ) ** 2 + 5e-5 * ( ( p[ 5 ] - 2.1 ) ** 2 + ( p[ 6 ] - 2.1 ) ** 2 ) );

	};
	let p = [ x0, y0, w0, Math.max( h0 * 0.2, top - y0 ), Math.max( h0 * 0.2, y0 - low ), 2.1, 2.1 ];
	for ( const k of [ 1, - 0.6, 0.3 ] ) p = least( cost, p, [ X === undefined ? w0 * 0.1 * k : 0, Y === undefined ? h0 * 0.15 * k : 0, w0 * 0.1 * k, h0 * 0.1 * k, h0 * 0.1 * k, 0.3 * k, 0.3 * k ], 500 );
	return p;

}

/** The length round a section given by wide, up, down, full, full below. */
function roundOf( [ w, u, d, n, m ] ) {

	let sum = 0, last = null;
	for ( let i = 0; i <= 90; i ++ ) {

		const a = ( i / 90 - 0.5 ) * Math.PI, c = Math.cos( a ), s = Math.sin( a ), e = s > 0 ? n : m, r = ( c ** e + Math.abs( s ) ** e ) ** ( - 1 / e ), q = [ c * r * w, s * r * ( s > 0 ? u : d ) ];
		if ( last ) sum += Math.hypot( q[ 0 ] - last[ 0 ], q[ 1 ] - last[ 1 ] );
		last = q;

	}
	return sum * 2;

}

/** A direction turned about the animal's left, degrees: forward and up. */
const leant = ( [ x, y, z ], a ) => { const c = Math.cos( a * Math.PI / 180 ), s = Math.sin( a * Math.PI / 180 ); return [ x, y * c + z * s, z * c - y * s ]; };

/** Sections read off photographs: [ y and z of its middle, wide to each side, up, down, how full below ]. The part of each outline that shows. */
const readOn = ( part ) => part.read.map( ( [ y, z, wide, up, down, full ], i, all ) => {

	const step = Math.abs( all[ Math.min( all.length - 1, i + 1 ) ][ 1 ] - all[ Math.max( 0, i - 1 ) ][ 1 ] ) / ( i && i < all.length - 1 ? 2 : 1 ), skin = [], area = [];
	for ( let a = part.free[ 0 ]; a <= part.free[ 1 ]; a += 5 ) for ( const side of [ 1, - 1 ] ) {

		const c = Math.cos( a * Math.PI / 180 ), s = Math.sin( a * Math.PI / 180 ), n = s > 0 ? 2.1 : full, r = ( ( c / wide ) ** n + ( Math.abs( s ) / ( s > 0 ? up : down ) ) ** n ) ** ( - 1 / n );
		skin.push( [ side * c * r, y + s * r, z ] );
		area.push( r * 5 * Math.PI / 180 * step );

	}
	return { u: i, skin, area, high: up + down, from: null };

} );

/** The cuts of every part of a plan. `folder`: where its scans and pictures lie. */
export function cutsOf( plan, folder ) {

	const scans = {}, scanOf = ( key ) => scans[ key ] ??= readScan( path( folder, plan.scans[ key ].file ), plan.scans[ key ] ), pictures = {}, pictureOf = ( key ) => pictures[ key ] ??= readOutline( path( folder, plan.pictures[ key ].file ) );

	/** How high the animal is at joint `u` in each picture that shows it: from the edge below to the edge above, square to the part's line. */
	const heightsOf = ( part, u, upright ) => ( part.side ?? [] ).flatMap( ( s ) => {

		if ( u < ( s.from ?? 0 ) - 1e-6 || u > ( s.to ?? s.line.length - 1 ) + 1e-6 ) return [];
		const line = lineOf( s.line.map( ( q ) => [ q[ 0 ], q[ 1 ], 0 ] ) ), c = line.at( u ), { size: unitOf, faces = 1 } = plan.pictures[ s.of ], reach = between( s.limit ?? [ [ 0, 1e3 ] ], u )[ 0 ];
		const v = squareTo( upright[ 2 ] ? [ faces, 0, 0 ] : [ 0, - 1, 0 ], line.way( u ) ), w = [ - v[ 0 ], - v[ 1 ] ];
		const go = ( way, drawn ) => ( drawn && lineFrom( c, way, drawn, reach ) ) ?? edgeFrom( pictureOf( s.of ), c, way, reach ), a = go( v, s.up ), b = go( w, s.down );
		return a === null || b === null ? [] : [ { of: s.of, up: a * unitOf - ( s.fur ?? 0 ), down: b * unitOf - ( s.fur ?? 0 ), ends: [ [ c[ 0 ] + v[ 0 ] * a, c[ 1 ] + v[ 1 ] * a ], [ c[ 0 ] + w[ 0 ] * b, c[ 1 ] + w[ 1 ] * b ] ] } ];

	} );

	/** One part of the body, cut by cut: where every point of the cut's skin was met in the scan ( `from` ), where it lies on the animal ( `skin` ), and the `area` it stands for. */
	const measured = ( key, part ) => {

		if ( part.read ) return readOn( part );
		const { form } = part;
		const onto = lineOf( part.onto ), real = lineOf( form.line ), upright = part.up ?? [ 0, 1, 0 ], count = Math.max( 1, Math.round( onto.long / part.every ) ), shares = part.stations ?? Array.from( { length: count + 1 }, ( _, i ) => i / count );
		if ( real.n !== onto.n || part.side?.some( ( s ) => s.line.length !== onto.n + 1 ) ) throw new Error( `${ key }: its lines do not pass the same number of joints` );
		const cuts = shares.map( ( share ) => {

			const u = onto.of( share ), ahead = real.way( u ), up = squareTo( upright, ahead ), { ring, lines } = ringOf( scanOf( form.of ), real.at( u ), ahead, cross( up, ahead ), up, between( form.limit, u )[ 0 ], form.beside ?? 4, form.outer ), over = form.flesh && between( form.flesh, u );
			// (a part in the middle is alike on both sides, however crooked the animal it is measured on)
			if ( part.middle ) for ( let k = - RAYS / 4; k < RAYS / 4; k ++ ) { const a = ( k + RAYS ) % RAYS, b = RAYS / 2 - 1 - k; if ( ring[ a ] && ring[ b ] ) ring[ a ] = ring[ b ] = ( ring[ a ] + ring[ b ] ) / 2; }
			// (over a skull's hollows the skin runs from bone to bone, let in by as much as the muscle under it leaves open)
			if ( form.taut ) { const share = between( form.taut, u )[ 0 ]; tightRound( ring ).forEach( ( r, k ) => { ring[ k ] = ring[ k ] ? ring[ k ] + ( r - ring[ k ] ) * share : r; } ); }
			const free = form.free ? between( form.free, u ) : [ - 90, 270 ], points = [];
			for ( let k = 0; k < RAYS; k ++ ) {

				// (degrees from the animal's left, up positive; of a part in the middle both sides count alike)
				const a = ( k + 0.5 ) / RAYS * 2 * Math.PI, turn = ( a * 180 / Math.PI + 90 ) % 360 - 90, deg = part.middle && turn > 90 ? 180 - turn : turn;
				if ( ! ring[ k ] || ! free.some( ( _, i ) => i % 2 === 0 && deg >= free[ i ] && deg <= free[ i + 1 ] ) ) continue;
				const c = Math.cos( a ), s = Math.sin( a ), r = ring[ k ] + ( over ? over[ 0 ] * c * c + over[ s > 0 ? 1 : 2 ] * s * s : 0 );      // ( the flesh over the bone, or less the fur over the skin: aside, above, below )
				points.push( [ r * c, r * s, r ] );

			}
			if ( points.length < 5 ) throw new Error( `${ key } at joint ${ u.toFixed( 2 ) }: only ${ points.length } points of the skin were found` );
			const own = part.middle || part.hold && between( part.hold, u )[ 0 ] >= 0.5, blind = part.blind && between( part.blind, u )[ 0 ], way = leant( onto.way( u ), part.lean ? between( part.lean, u )[ 0 ] : 0 ), U = squareTo( upright, way );
			const C = real.at( u ), side = cross( up, ahead );
			return { u, points, lines, own, from: points.map( ( [ x, y ] ) => add( add( C, side, x ), up, y ) ), p: fit( points, own ? 0 : undefined, part.keep ? 0 : undefined, blind ), high: heightsOf( part, u, upright ), B: onto.at( u ), U, X: cross( U, way ) };

		} );
		// how large the scan's cuts are made: [ joint, height to the scan's, how much higher the pictures show the cut's middle ]
		const over = ( q ) => { const d = lineFrom( [ q.B[ 2 ], q.B[ 1 ] ], [ q.U[ 2 ], q.U[ 1 ] ], part.back, 1e4 ); if ( d === null ) throw new Error( `${ key }: the back's line does not reach over joint ${ q.u.toFixed( 2 ) }` ); return d; };
		const near = ( u ) => cuts.reduce( ( a, b ) => Math.abs( b.u - u ) < Math.abs( a.u - u ) ? b : a ), middle = ( q ) => q.p[ 1 ] + ( q.p[ 3 ] - q.p[ 4 ] ) / 2, tallOf = ( q, high ) => high / ( q.p[ 3 ] + q.p[ 4 ] );
		const sizes = [ ...( part.high ?? [] ).map( ( [ u, high ] ) => { const q = near( u ); return [ q.u, tallOf( q, high ), 0 ]; } ), ...( part.like ?? [] ).map( ( [ u, k ] ) => [ u, k, 0 ] ), ...cuts.flatMap( ( q ) => {

			if ( q.high.length ) { const k = tallOf( q, mean( q.high.map( ( h ) => h.up + h.down ) ) ); return [ [ q.u, k, mean( q.high.map( ( h ) => ( h.up - h.down ) / 2 ) ) - middle( q ) * k ] ]; }
			// (no picture shows its foot: as high as the back lies over the joints' line, against the scan's)
			return part.back && ! part.high?.some( ( h ) => near( h[ 0 ] ) === q ) ? [ [ q.u, over( q ) / ( q.p[ 1 ] + q.p[ 3 ] ), 0 ] ] : [];

		} ) ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		if ( ! sizes.length ) sizes.push( [ 0, 1, 0 ] );
		// (a tape round it in one place says how much broader than the scan's this animal's cuts are there)
		const broads = [ ...part.broad ?? [], ...( part.girth ?? [] ).map( ( [ u, want ] ) => {

			const q = near( u ), [ tall ] = between( sizes, q.u ), [ , , w, up, down, n, m ] = q.p;
			let a = 0.2, b = 3;
			for ( let i = 0; i < 30; i ++ ) { const c = ( a + b ) / 2; if ( roundOf( [ w * c, up * tall, down * tall, n, m ] ) < want ) a = c; else b = c; }
			return [ q.u, a / tall ];

		} ) ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		const placed = cuts.map( ( q ) => {

			const [ tall, higher ] = between( sizes, q.u ), broad = tall * ( broads.length ? between( broads, q.u )[ 0 ] : 1 ), [ x, y, , up ] = q.p;
			return { tall, broad, lift: part.back ? over( q ) - up * tall : y * tall + higher, shift: q.own ? 0 : x * broad, x, y };

		} );
		return cuts.map( ( { u, points, lines, from, high, B, U, X, p }, i ) => {

			const { tall, broad, lift, shift, x, y } = placed[ i ], step = ( size( sub( B, cuts[ Math.max( 0, i - 1 ) ].B ) ) + size( sub( B, cuts[ Math.min( cuts.length - 1, i + 1 ) ].B ) ) ) / 2;
			return { u, lines, points, from, pictures: high, tall, broad, high: ( p[ 3 ] + p[ 4 ] ) * tall, wide: 2 * p[ 2 ] * broad, round: roundOf( [ p[ 2 ] * broad, p[ 3 ] * tall, p[ 4 ] * tall, p[ 5 ], p[ 6 ] ] ),
				skin: points.map( ( [ a, b ] ) => add( add( B, U, lift + ( b - y ) * tall ), X, shift + ( a - x ) * broad ) ),
				area: points.map( ( [ a, b ] ) => Math.hypot( ( a - x ) * broad, ( b - y ) * tall ) * 2 * Math.PI / RAYS * step ) };

		} );

	};

	return Object.fromEntries( Object.entries( plan.parts ).map( ( [ key, part ] ) => [ key, measured( key, part ) ] ) );

}
