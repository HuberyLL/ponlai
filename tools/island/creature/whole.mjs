// A body that is one scanned animal and no other: what it was scanned from, whatever it is, a gorilla, a frog, a crab, needs no skin that it shares
// with others, only its bones.
//
// `bases/<name>.mjs` tells where the scan is and, under `whole`, a few places on it in the scan's own numbers once it is turned
// ( x to its left, y up, z ahead ): its `middle`, the `ground` it stands on, and how high another place lies in the body's unit ( `high`, `as` );
// `midline`: where its middle runs, pairs of z and x, if its head or its trunk is turned aside ( x is told from there then );
// `keep`: the box outside which nothing counts, and `without`: balls in which nothing does ( a stand, a rein ), and `plugs`: balls of flesh that
// close a hollow ( the sockets of a sculpted one, whose eyes were a mesh of their own ); `leaves`: balls in which nothing is
// thinner than twice `thick` ( an ear ); `loose`: its triangles do not say which way is out, as where cards of hair lie on the skin: that is drawn round them, a little outside;
// `floor`: how high it was cut off level, and is closed again ( soles that went with the ground );
// `hollow`: it is a shell with cracks and holes in it, and air comes through none that is narrower than twice so much;
// `rest`: a head that was scanned alone goes on behind as a plain roll, places of two numbers with how thick it is there: only so has it a neck and a trunk, and can be put on another's;
// `teeth`: each the path of its middle and how thick it is along it, `of` the jaw or the head: they go where the head goes ( spliced.mjs );
// `trace`: a place that ought to be flesh: it stops and says which way air comes there;
// `bones`: chains, each [ the bone it hangs on, its own bones from there out, the places between them ]; a place of two numbers lies in the
// middle, and where there are fewer places than bones the bones share the line evenly; `eye`, `bare` ( balls of skin that is another part ), `claws`, `marks`.
//
// The better half of the scan ( `side` ) stands for both. It is told as how far each place is outside it, on a grid, so that holes are closed, what
// lies hidden inside is left out and a leaf thinner than the grid is still one; one skin is drawn round that ( moulded.mjs ).
// Which bones a place of the skin follows is told by how far they are from it through the flesh, never through the air: a hand that lies on a
// knee does not go with it ( voxel binding, Dionne & de Lasa 2013 ).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { add, blend, cross, dot, mix, size, smooth, squareTo, sub, throughout, times, unit } from '../../../packages/render/creature/Vec.ts';
import { known, largest, leftOf, opened, welded } from './base.mjs';
import { grownHorns } from './horn.mjs';
import { skinOf } from './moulded.mjs';
import { onTriangle } from './near.mjs';
import { refine } from './refine.mjs';
import { readMesh } from './scan.mjs';

const RAD = Math.PI / 180;

/** The scan as a form: how far a place is outside its left half, which is its right one too. */
export function formOf( { position: P, index: I }, cell, inside, { plugs = [], leaves = [], loose = false, hollow = 0, trace, floor, cuts = [], balls: more = [] } ) {

	const low = [ - 3 * cell, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ], use = [];
	for ( let t = 0; t < I.length; t += 3 ) {

		const [ a, b, c ] = [ I[ t ] * 3, I[ t + 1 ] * 3, I[ t + 2 ] * 3 ];
		if ( Math.max( P[ a ], P[ b ], P[ c ] ) < - ( hollow ? 6 : 3 ) * cell || ! inside( [ 0, 1, 2 ].map( ( e ) => ( P[ a + e ] + P[ b + e ] + P[ c + e ] ) / 3 ) ) ) continue;
		use.push( t );
		for ( const v of [ a, b, c ] ) for ( let e = 0; e < 3; e ++ ) { if ( e && P[ v + e ] < low[ e ] ) low[ e ] = P[ v + e ]; if ( P[ v + e ] > high[ e ] ) high[ e ] = P[ v + e ]; }

	}
	for ( const { at: o, r } of more ) for ( let e = 0; e < 3; e ++ ) { if ( e ) low[ e ] = Math.min( low[ e ], o[ e ] - r ); high[ e ] = Math.max( high[ e ], o[ e ] + r ); }
	for ( let e = 0; e < 3; e ++ ) { if ( e ) low[ e ] -= 4 * cell; high[ e ] += 4 * cell; }
	const N = [ 0, 1, 2 ].map( ( e ) => Math.ceil( ( high[ e ] - low[ e ] ) / cell ) + 1 ), far = new Float32Array( N[ 0 ] * N[ 1 ] * N[ 2 ] ).fill( 1e9 ), key = ( i, j, k ) => i + N[ 0 ] * ( j + N[ 1 ] * k ), BAND = 2.6 * cell;
	for ( const t of use ) {

		const v = [ I[ t ] * 3, I[ t + 1 ] * 3, I[ t + 2 ] * 3 ], from = [ 0, 1, 2 ].map( ( e ) => Math.max( 0, Math.ceil( ( Math.min( ...v.map( ( q ) => P[ q + e ] ) ) - BAND - low[ e ] ) / cell ) ) ), to = [ 0, 1, 2 ].map( ( e ) => Math.min( N[ e ] - 1, Math.floor( ( Math.max( ...v.map( ( q ) => P[ q + e ] ) ) + BAND - low[ e ] ) / cell ) ) );
		const n = cross( [ 0, 1, 2 ].map( ( e ) => P[ v[ 1 ] + e ] - P[ v[ 0 ] + e ] ), [ 0, 1, 2 ].map( ( e ) => P[ v[ 2 ] + e ] - P[ v[ 0 ] + e ] ) );
		for ( let k = from[ 2 ]; k <= to[ 2 ]; k ++ ) for ( let j = from[ 1 ]; j <= to[ 1 ]; j ++ ) for ( let i = from[ 0 ]; i <= to[ 0 ]; i ++ ) {

			const x = low[ 0 ] + i * cell, y = low[ 1 ] + j * cell, z = low[ 2 ] + k * cell, d = Math.sqrt( onTriangle( P, ...v, x, y, z )[ 3 ] ), q = key( i, j, k );
			// ( which side of it: of two triangles as near the one that looks at the place more straight )
			if ( d < Math.abs( far[ q ] ) - 1e-7 ) far[ q ] = ( x - P[ v[ 0 ] ] ) * n[ 0 ] + ( y - P[ v[ 0 ] + 1 ] ) * n[ 1 ] + ( z - P[ v[ 0 ] + 2 ] ) * n[ 2 ] < 0 ? - d : d;

		}

	}
	/** What lies within so many boxes of those that are `set`, told by a distance drawn through the grid once forward and once back. */
	const within = ( set, wide ) => { const [ X, Y, Z ] = N, XY = X * Y, D = Float32Array.from( set, ( v ) => v ? 0 : 1e6 ), least = ( q, i, j, k, s ) => { let d = D[ q ]; for ( let c = - 1; c <= 0; c ++ ) for ( let b = - 1; b <= 1; b ++ ) for ( let a = - 1; a <= 1; a ++ ) { if ( c === 0 && ( b > 0 || b === 0 && a >= 0 ) ) continue; const u = i + s * a, v = j + s * b, w = k + s * c; if ( u >= 0 && u < X && v >= 0 && v < Y && w >= 0 && w < Z ) d = Math.min( d, D[ u + X * v + XY * w ] + Math.sqrt( a * a + b * b + c * c ) ); } D[ q ] = d; }; for ( let k = 0, q = 0; k < Z; k ++ ) for ( let j = 0; j < Y; j ++ ) for ( let i = 0; i < X; i ++, q ++ ) least( q, i, j, k, 1 ); for ( let k = Z - 1, q = D.length - 1; k >= 0; k -- ) for ( let j = Y - 1; j >= 0; j -- ) for ( let i = X - 1; i >= 0; i --, q -- ) least( q, i, j, k, - 1 ); return Uint8Array.from( D, ( d ) => Number( d <= wide ) ); };
	const balls = ( list, go ) => { for ( const { at: o, r, ...more } of list ) for ( let k = 0; k < N[ 2 ]; k ++ ) for ( let j = 0; j < N[ 1 ]; j ++ ) for ( let i = 0; i < N[ 0 ]; i ++ ) go( key( i, j, k ), Math.hypot( low[ 0 ] + i * cell - o[ 0 ], low[ 1 ] + j * cell - o[ 1 ], low[ 2 ] + k * cell - o[ 2 ] ) - r, r, more ); };
	const wall = new Uint8Array( far.length );
	balls( plugs, ( q, d ) => { if ( d < 0 ) wall[ q ] = 1; } );
	if ( floor !== undefined ) cuts = [ ...cuts, { at: [ 0, floor, 0 ], way: [ 0, - 1, 0 ] } ];
	const under = ( q ) => { let d = - 1e6; for ( const { at: o, way } of cuts ) d = Math.max( d, ( low[ 1 ] + ( Math.floor( q / N[ 0 ] ) % N[ 1 ] ) * cell - o[ 1 ] ) * way[ 1 ] + ( low[ 2 ] + Math.floor( q / ( N[ 0 ] * N[ 1 ] ) ) * cell - o[ 2 ] ) * way[ 2 ] ); return d; };
	if ( cuts.length ) for ( let q = 0; q < wall.length; q ++ ) if ( under( q ) > 0 ) wall[ q ] = 1;
	// ( the air: all that is reached from the box's sides without coming nearer to the skin than nearly a cell; what is not and is not near the skin is flesh )
	const air = new Uint8Array( far.length ), open = [], came = trace && new Int32Array( far.length ).fill( - 1 ), step = [ 1, - 1, N[ 0 ], - N[ 0 ], N[ 0 ] * N[ 1 ], - N[ 0 ] * N[ 1 ] ], enter = ( q ) => { if ( ! air[ q ] && ! wall[ q ] && Math.abs( far[ q ] ) > 0.8 * cell && ! near?.[ q ] ) { air[ q ] = 1; open.push( q ); } };
	// ( of a shell: a ball so large rolls about it, and only from where that comes does the air go on into its folds, as far as the ball is thick )
	const near = hollow ? within( Uint8Array.from( far, ( d, q ) => Number( Math.abs( d ) <= 0.8 * cell || wall[ q ] ) ), hollow / cell ) : null;
	for ( let k = 0; k < N[ 2 ]; k ++ ) for ( let j = 0; j < N[ 1 ]; j ++ ) enter( key( N[ 0 ] - 1, j, k ) );
	for ( let k = 0; k < N[ 2 ]; k ++ ) for ( let i = 0; i < N[ 0 ]; i ++ ) { enter( key( i, 0, k ) ); enter( key( i, N[ 1 ] - 1, k ) ); }
	for ( let j = 0; j < N[ 1 ]; j ++ ) for ( let i = 0; i < N[ 0 ]; i ++ ) { enter( key( i, j, 0 ) ); enter( key( i, j, N[ 2 ] - 1 ) ); }
	while ( open.length ) { const q = open.pop(), i = q % N[ 0 ], j = Math.floor( q / N[ 0 ] ) % N[ 1 ], k = Math.floor( q / ( N[ 0 ] * N[ 1 ] ) ); for ( let s = 0; s < 6; s ++ ) { const e = s >> 1, at = [ i, j, k ][ e ] + ( s & 1 ? - 1 : 1 ); if ( at >= 0 && at < N[ e ] ) { if ( came && ! air[ q + step[ s ] ] ) came[ q + step[ s ] ] = q; enter( q + step[ s ] ); } } }
	if ( trace ) { let q = key( ...trace.map( ( v, e ) => Math.round( ( v - low[ e ] ) / cell ) ) ); const way = []; while ( air[ q ] && q >= 0 ) { way.push( [ q % N[ 0 ], Math.floor( q / N[ 0 ] ) % N[ 1 ], Math.floor( q / ( N[ 0 ] * N[ 1 ] ) ) ].map( ( v, e ) => low[ e ] + v * cell ).concat( Math.abs( far[ q ] ) / cell ) ); q = came[ q ]; } throw new Error( way.length ? `air comes there through ${ way.filter( ( w ) => w[ 3 ] < 1.6 ).slice( 0, 400 ).filter( ( _, i, a ) => i % Math.ceil( a.length / 12 ) === 0 ).map( ( w ) => w.map( ( v ) => v.toFixed( 1 ) ).join( ' ' ) ).join( ' | ' ) }` : 'no air comes there' ); }
	if ( near ) { let edge = []; for ( let q = 0; q < air.length; q ++ ) if ( air[ q ] ) edge.push( q ); for ( let turn = 0; turn < 1.4 * hollow / cell; turn ++ ) { const next = []; for ( const q of edge ) for ( const s of step ) { const o = q + s; if ( o >= 0 && o < air.length && ! air[ o ] && ! wall[ o ] && Math.abs( far[ o ] ) > 0.8 * cell ) { air[ o ] = 1; next.push( o ); } } edge = next; } }
	// ( what lies near a skin that no air comes to, a mouth that is shut, is flesh as well )
	let edge = air;
	for ( let turn = 0; turn < 2; turn ++ ) { const more = edge.slice(); for ( let k = 1; k < N[ 2 ] - 1; k ++ ) for ( let j = 1; j < N[ 1 ] - 1; j ++ ) for ( let i = 0; i < N[ 0 ]; i ++ ) { const q = key( i, j, k ); if ( ! edge[ q ] && ( i > 0 && edge[ q - 1 ] || i < N[ 0 ] - 1 && edge[ q + 1 ] || edge[ q + N[ 0 ] ] || edge[ q - N[ 0 ] ] || edge[ q + N[ 0 ] * N[ 1 ] ] || edge[ q - N[ 0 ] * N[ 1 ] ] ) ) more[ q ] = 1; } edge = more; }
	const field = new Float32Array( far.length );
	for ( let q = 0; q < far.length; q ++ ) {

		const d = Math.min( Math.abs( far[ q ] ), 3 * cell ), near = d <= 0.8 * cell && ! air[ q ];
		if ( ! edge[ q ] ) { field[ q ] = - Math.max( d, 0.5 * cell ); continue; }
		// ( near the skin its own side decides, but not against the air beside it; and it is never thinner than the grid can tell )
		field[ q ] = Math.min( air[ q ] ? d : near ? Math.sign( far[ q ] || 1 ) * d : - d, d - ( loose ? 0.82 : 0.42 ) * cell );

	}
	balls( plugs, ( q, d ) => { if ( d < field[ q ] ) field[ q ] = d; } );
	if ( cuts.length ) for ( let q = 0; q < field.length; q ++ ) field[ q ] = Math.max( field[ q ], under( q ) );
	balls( more, ( q, d ) => { if ( d < field[ q ] ) field[ q ] = d; } );
	balls( leaves, ( q, d, r, { thick } ) => { if ( d < 0 && Math.abs( far[ q ] ) < 1e8 ) field[ q ] = Math.min( field[ q ], Math.abs( far[ q ] ) - Math.min( thick, 2.4 * cell ) * smooth( 0, - 0.25 * r, d ) ); } );
	// ( the two halves of a sculpted shell do not always meet in the middle: there it is as it is a little beside it )
	if ( hollow ) for ( let q = 0; q < field.length; q += N[ 0 ] ) field.fill( field[ q + 6 ], q, q + 6 );
	const at = ( x, y, z ) => {

		const p = [ ( Math.abs( x ) - low[ 0 ] ) / cell, ( y - low[ 1 ] ) / cell, ( z - low[ 2 ] ) / cell ], c = p.map( ( v, e ) => Math.max( 0, Math.min( N[ e ] - 1.001, v ) ) ), [ i, j, k ] = c.map( Math.floor ), [ u, v, w ] = [ c[ 0 ] - i, c[ 1 ] - j, c[ 2 ] - k ], q = key( i, j, k ), X = N[ 0 ], Y = N[ 0 ] * N[ 1 ];
		const off = Math.hypot( p[ 0 ] - c[ 0 ], p[ 1 ] - c[ 1 ], p[ 2 ] - c[ 2 ] ) * cell, row = ( o ) => field[ o ] + ( field[ o + 1 ] - field[ o ] ) * u;
		return off + mix( mix( row( q ), row( q + X ), v ), mix( row( q + Y ), row( q + X + Y ), v ), w );

	};
	const middle = [ 0, ( low[ 1 ] + high[ 1 ] ) / 2, ( low[ 2 ] + high[ 2 ] ) / 2 ];
	return { at, middle, reach: size( [ high[ 0 ], ( high[ 1 ] - low[ 1 ] ) / 2, ( high[ 2 ] - low[ 2 ] ) / 2 ] ), low, high, field, N, cell };

}

/** How far each place of the skin is from each bone, through the flesh. `bones`: { from, to }; the middle ones' and the left ones'. */
function through( form, bones, P, cell ) {

	const { low, high } = form, N = [ 0, 1, 2 ].map( ( e ) => Math.ceil( ( high[ e ] - low[ e ] ) / cell ) + 1 ), all = N[ 0 ] * N[ 1 ] * N[ 2 ], flesh = new Uint8Array( all ), place = ( q ) => [ low[ 0 ] + ( q % N[ 0 ] ) * cell, low[ 1 ] + ( Math.floor( q / N[ 0 ] ) % N[ 1 ] ) * cell, low[ 2 ] + Math.floor( q / ( N[ 0 ] * N[ 1 ] ) ) * cell ];
	for ( let q = 0; q < all; q ++ ) flesh[ q ] = Number( form.at( ...place( q ) ) < 0.3 * cell );
	const boxOf = ( p ) => p.map( ( v, e ) => Math.max( 0, Math.min( N[ e ] - 1, Math.round( ( v - low[ e ] ) / cell ) ) ) ), key = ( [ i, j, k ] ) => i + N[ 0 ] * ( j + N[ 1 ] * k );
	/** The nearest box of flesh to a place, within so many boxes. */
	const homeOf = ( p, wide ) => { const b = boxOf( p ); let best = - 1, least = Infinity; for ( let r = 0; r <= wide && best < 0; r ++ ) for ( let k = - r; k <= r; k ++ ) for ( let j = - r; j <= r; j ++ ) for ( let i = - r; i <= r; i ++ ) { if ( Math.max( Math.abs( i ), Math.abs( j ), Math.abs( k ) ) !== r ) continue; const c = [ b[ 0 ] + i, b[ 1 ] + j, b[ 2 ] + k ]; if ( c.some( ( v, e ) => v < 0 || v >= N[ e ] ) ) continue; const q = key( c ); if ( ! flesh[ q ] ) continue; const d = size( sub( place( q ), p ) ); if ( d < least ) { least = d; best = q; } } return best; };
	const homes = Int32Array.from( { length: P.length / 3 }, ( _, i ) => homeOf( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], 4 ) ), around = [];
	for ( let k = - 1; k <= 1; k ++ ) for ( let j = - 1; j <= 1; j ++ ) for ( let i = - 1; i <= 1; i ++ ) if ( i || j || k ) around.push( [ i, j, k, i + N[ 0 ] * ( j + N[ 1 ] * k ), Math.hypot( i, j, k ) ] );
	return bones.map( ( { from, to } ) => {

		// ( in rings of a quarter of a box, as Dial's )
		const far = new Float32Array( all ).fill( Infinity ), rings = [ [] ], put = ( q, d ) => { if ( d < far[ q ] - 1e-4 ) { far[ q ] = d; ( rings[ Math.floor( 4 * d ) ] ??= [] ).push( q ); } }, n = Math.max( 1, Math.ceil( size( sub( to, from ) ) / ( 0.6 * cell ) ) );
		for ( let i = 0; i <= n; i ++ ) { const p = blend( from, to, i / n ), q = homeOf( p, 5 ); if ( q >= 0 ) put( q, size( sub( place( q ), p ) ) / cell ); }
		for ( let r = 0; r < rings.length; r ++ ) for ( let s = 0; s < ( rings[ r ]?.length ?? 0 ); s ++ ) {

			const q = rings[ r ][ s ], d = far[ q ];
			if ( Math.floor( 4 * d ) < r ) continue;
			const i = q % N[ 0 ], j = Math.floor( q / N[ 0 ] ) % N[ 1 ], k = Math.floor( q / ( N[ 0 ] * N[ 1 ] ) );
			for ( const [ a, b, c, by, l ] of around ) if ( i + a >= 0 && i + a < N[ 0 ] && j + b >= 0 && j + b < N[ 1 ] && k + c >= 0 && k + c < N[ 2 ] && flesh[ q + by ] ) put( q + by, d + l );

		}
		return Float64Array.from( homes, ( h ) => h < 0 ? Infinity : far[ h ] * cell );

	} );

}

/** Claws on the toes: each a horn from `at` along `way`. */
const clawsOf = ( claws ) => claws.map( ( { bone, stuff = 'claw', path, r } ) => ( { stuff, bone, beams: [ { path, r } ], cell: Math.max( 0.5, 0.25 * r[ 0 ] ), furrow: 0 } ) );

/** A scan by its name: its form, its bones and all else that its base tells, in the body's unit. */
export async function scanOf( folder, name ) {


	const { default: { file, credit, turn, whole } } = await import( pathToFileURL( join( import.meta.dirname, 'bases', `${ name }.mjs` ) ).href ), { middle = 0, midline, ground, high, as, side = 'left', keep, without = [], plugs = [], leaves = [], loose = false, hollow = 0, trace, floor, cell, fine = [], bones: chains, eye, bare = {}, claws = [], teeth = [], rest = [], marks, sharp = 4, thick = 0.035 } = whole, bones = [];
	const by = as / ( high - ground ), ahead = whole.ahead ?? 0, to = ( v ) => v.length < 3 ? [ 0, ( v[ 0 ] - ground ) * by, ( v[ 1 ] - ahead ) * by ] : [ Math.abs( v[ 0 ] - middle ) * by, ( v[ 1 ] - ground ) * by, ( v[ 2 ] - ahead ) * by ];
	const mesh = readMesh( join( folder, file ), { turn } ), P0 = mesh.position, flip = side === 'left' ? 1 : - 1;
	if ( midline ) { const at = throughout( midline.map( ( v ) => v[ 0 ] ), midline.map( ( v ) => v[ 1 ] ) ); for ( let i = 0; i < P0.length; i += 3 ) P0[ i ] -= at( Math.max( midline[ 0 ][ 0 ], Math.min( midline.at( - 1 )[ 0 ], P0[ i + 2 ] ) ) ); }
	for ( let i = 0; i < P0.length; i += 3 ) { P0[ i ] = flip * ( P0[ i ] - middle ) * by; P0[ i + 1 ] = ( P0[ i + 1 ] - ground ) * by; P0[ i + 2 ] = ( P0[ i + 2 ] - ahead ) * by; }
	if ( flip < 0 ) for ( let t = 0; t < mesh.index.length; t += 3 ) { const a = mesh.index[ t ]; mesh.index[ t ] = mesh.index[ t + 1 ]; mesh.index[ t + 1 ] = a; }
	const box = keep?.map( ( v ) => [ ( v[ 0 ] - middle ) * by, ( v[ 1 ] - ground ) * by, ( v[ 2 ] - ahead ) * by ] ), holes = without.map( ( { at, r } ) => ( { at: to( at ), r: r * by } ) );
	const form = formOf( mesh, cell, ( p ) => ( ! box || p.every( ( v, e ) => e === 0 ? Math.abs( v ) <= Math.max( Math.abs( box[ 0 ][ 0 ] ), Math.abs( box[ 1 ][ 0 ] ) ) : v >= box[ 0 ][ e ] && v <= box[ 1 ][ e ] ) ) && holes.every( ( h ) => size( sub( [ Math.abs( p[ 0 ] ), p[ 1 ], p[ 2 ] ], h.at ) ) > h.r ), { loose, hollow: hollow * by, trace: trace && to( trace ), floor: floor === undefined ? undefined : ( floor - ground ) * by, plugs: plugs.map( ( { at, r } ) => ( { at: to( at ), r: r * by } ) ), leaves: leaves.map( ( { at, r, thick } ) => ( { at: to( at ), r: r * by, thick } ) ), balls: rest.slice( 1 ).flatMap( ( [ y, z, r ], i ) => { const [ a, b, c ] = rest[ i ], n = Math.ceil( 5 * Math.hypot( y - a, z - b ) / r ); return Array.from( { length: n + 1 }, ( _, k ) => ( { at: to( [ mix( a, y, k / n ), mix( b, z, k / n ) ] ), r: mix( c, r, k / n ) * by } ) ); } ) } );
	for ( const [ parent, names, places ] of chains ) {

		const line = places.map( to ), all = [ 0 ];
		for ( let i = 1; i < line.length; i ++ ) all.push( all[ i - 1 ] + size( sub( line[ i ], line[ i - 1 ] ) ) );
		const along = ( s ) => { let k = 0; while ( k < line.length - 2 && all[ k + 1 ] < s ) k ++; return blend( line[ k ], line[ k + 1 ], ( s - all[ k ] ) / ( all[ k + 1 ] - all[ k ] || 1 ) ); }, at = line.length === names.length + 1 ? line : Array.from( { length: names.length + 1 }, ( _, i ) => along( all.at( - 1 ) * i / names.length ) );
		names.forEach( ( b, i ) => bones.push( { name: b, ...( i ? { parent: names[ i - 1 ] } : parent && { parent } ), from: at[ i ], to: at[ i + 1 ] } ) );

	}
	return {
		form, bones, cell, place: ( [ x, ...v ] ) => to( [ middle + x, ...v ] ), by, high: as, sharp, thick, gapes: whole.gapes, teeth: teeth.map( ( { of = 'head', path, r } ) => ( { bone: of === 'jaw' ? 'jaw' : 'head', stuff: 'tooth', path: path.map( to ), r: r.map( ( v ) => v * by ) } ) ), eye: eye && { ...eye, at: to( eye.at ), r: eye.r * by }, credit: [ credit ], many: mesh.index.length / 3,
		fine: fine.map( ( { at, reach, cell: c } ) => ( { at: to( at ), reach: reach * by, cell: c } ) ), claws: claws.map( ( { path, r, ...c } ) => ( { ...c, path: path.map( to ), r: r.map( ( v ) => v * by ) } ) ),
		bare: Object.fromEntries( Object.entries( bare ).map( ( [ part, balls ] ) => [ part, balls.map( ( { at, r } ) => ( { at: to( at ), r: [ r, r, r ].flat().slice( 0, 3 ).map( ( v ) => v * by ) } ) ) ] ) ), marks: Object.fromEntries( Object.entries( marks ).map( ( [ k, v ] ) => [ k, to( v ) ] ) ),
	};

}

/** An eye in the skin at a place that looks `out` and whose skin runs back along `behind`: an opening, round or longer than it is open, on a ball that lies `proud` of the skin by a share of its size. */
export function socket( at, out, behind, r, { long = 1, open = 1, proud = 0.3, slant = 0 } ) {

	const back = squareTo( behind, out ), above = squareTo( [ 0, 1, 0 ], out ), across = squareTo( add( back, above, Math.tan( slant * RAD ) ), out ), up = cross( across, out )[ 1 ] < 0 ? times( cross( across, out ), - 1 ) : cross( across, out ), middle = add( at, out, - r * ( 1 - proud ) ), a = 0.84 * r;
	const edge = [ - 1, - 0.92, - 0.7, - 0.38, 0, 0.38, 0.7, 0.92, 1 ].map( ( x ) => { const h = a * open * Math.sqrt( Math.max( 0, 1 - x * x ) ); return { at: x * a * long, top: h, bottom: - h }; } );
	return { eye: { at: middle, ball: r, lid: r * 1.045, out, across, up, edge }, look: times( out, 2 * r ), hole: { at, reach: 0.72 * a * Math.min( 1, open ) }, r };

}

/** Every point of the skin set on the form itself: along the way in which that grows, a little at a time. */
export function settled( { P, I, middle }, at, cell ) {

	const Q = Float64Array.from( P ), e = 0.12 * cell;
	for ( let i = 0; i < Q.length; i += 3 ) {

		// ( the way it grows is asked once, a point moves by less than that turns )
		const mid = middle[ i / 3 ], d0 = at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ), g = [ mid ? 0 : ( at( Q[ i ] + e, Q[ i + 1 ], Q[ i + 2 ] ) - d0 ) / e, ( at( Q[ i ], Q[ i + 1 ] + e, Q[ i + 2 ] ) - d0 ) / e, ( at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] + e ) - d0 ) / e ], l = Math.max( 0.25, g[ 0 ] ** 2 + g[ 1 ] ** 2 + g[ 2 ] ** 2 );
		for ( let turn = 0, d = d0; turn < 3 && Math.abs( d ) > 0.01 * e; turn ++, d = at( Q[ i ], Q[ i + 1 ], Q[ i + 2 ] ) ) {

			const by = Math.max( - cell, Math.min( cell, d / l ) );
			for ( let c = 0; c < 3; c ++ ) Q[ i + c ] -= by * g[ c ];
			if ( ! mid && Q[ i ] < 1e-3 ) Q[ i ] = 1e-3;

		}

	}
	return { P: Q, I, middle };

}

/** Whether more than two edges of a half's rim meet in one of its points. */
function pinched( { P, I } ) {

	const many = new Map(), at = new Uint8Array( P.length / 3 );
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ]; if ( P[ i * 3 ] === 0 && P[ j * 3 ] === 0 ) { const e = i < j ? i * at.length + j : j * at.length + i; many.set( e, ( many.get( e ) ?? 0 ) + 1 ); } }
	for ( const [ e, c ] of many ) if ( c === 1 ) for ( const i of [ Math.floor( e / at.length ), e % at.length ] ) if ( ++ at[ i ] > 2 ) return true;
	return false;

}

/** What of a skin lies in a mouth that gapes: what has the head's flesh both above it and below it. `jaws`: from the nose's tip to where the head ends. */
function betweenJaws( form, { P, N, n, start, round }, [ tip, end ] ) {

	const long = size( sub( tip, end ) ), way = times( sub( tip, end ), 1 / long ), step = long / 60;
	/** how far it is from a place to flesh, straight up or down */
	const met = ( p, by ) => { for ( let l = 0; l < 0.7 * long; l += step ) if ( form.at( p[ 0 ], p[ 1 ] + by * l, p[ 2 ] ) < 0 ) return l; return Infinity; };
	let inside = Float32Array.from( { length: n }, ( _, i ) => {

		const at = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], x = dot( sub( at, end ), way ) / long;
		if ( x < 0 || x > 1.2 || size( sub( at, end ) ) > 1.4 * long ) return 0;
		const p = add( at, [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], step ), open = met( p, 1 ) + met( p, - 1 );
		// ( the outer side of a lip that the other one stands out over is no part of it either; a nostril and a wrinkle are narrower )
		return Number( open < Infinity && open > 0.05 * long && N[ i * 3 ] < 0.5 && dot( [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], way ) < 0.6 );

	} );
	for ( let turn = 0; turn < 4; turn ++ ) inside = inside.map( ( v, i ) => { let sum = v; for ( let k = start[ i ]; k < start[ i + 1 ]; k ++ ) sum += inside[ round[ k ] ]; return sum / ( 1 + start[ i + 1 ] - start[ i ] ); } );
	// ( a fold of the cheek or of the neck is no mouth: only the largest piece is )
	const piece = new Int32Array( n ).fill( - 1 ), many = [];
	for ( let i = 0; i < n; i ++ ) if ( inside[ i ] > 0.5 && piece[ i ] < 0 ) {

		const open = [ i ]; piece[ i ] = many.length; let count = 0;
		while ( open.length ) { const j = open.pop(); count ++; for ( let k = start[ j ]; k < start[ j + 1 ]; k ++ ) { const q = round[ k ]; if ( inside[ q ] > 0.5 && piece[ q ] < 0 ) { piece[ q ] = many.length; open.push( q ); } } }
		many.push( count );

	}
	const most = many.indexOf( Math.max( ...many ) );
	return Uint8Array.from( piece, ( v ) => Number( v >= 0 && v === most ) );

}

/**
 * The base and what else pull.mjs asks of a body that is one form with its bones ( scanOf ). `near`: how fine it is at the eye; `boxes`: how large the boxes are that the skin is first drawn on, in cells; `jaws`: from its nose's tip to where the head ends, of a head whose mouth gapes. `follow`: how a place of the skin follows them, if not by how near it is to each through
 * the flesh; `others`: bones that its own skin does not follow; `skins`, `horns`: what is not its own skin ( dress.mjs );
 * `pieces`: horn that is there already.
 */
export function bodyOf( { form, bones: told, others = [], follow, cell, boxes = 2.2, jaws, near = cell, high, sharp, thick, eye, credit, many, fine, claws, horns = [], pieces = () => [], skins = () => [], bare, marks }, eyes = {} ) {

	const bones = told.slice();
	// ( where it touches itself in the middle there are not two ways round it: then it is drawn on boxes of a little other size )
	let coarse = boxes * cell, half;
	do { half = leftOf( largest( welded( skinOf( [ { kind: 'made', name: 'body', solid: form } ], { cell: coarse, melt: 0, loose: 2 } ) ) ), 0.02 * coarse ); coarse *= 0.97; } while ( pinched( half ) && coarse > 0.6 * boxes * cell );
	const wanted = ( x, y, z ) => fine.reduce( ( least, f ) => Math.min( least, f.cell + 0.2 * Math.max( 0, Math.hypot( x - f.at[ 0 ], y - f.at[ 1 ], z - f.at[ 2 ] ) - f.reach ) ), 1.5 * coarse );
	const set = settled( refine( { ...half, middle: Uint8Array.from( { length: half.P.length / 3 }, ( _, i ) => Number( half.P[ i * 3 ] === 0 ) ), fields: {} }, wanted ), form.at, 1.4 * cell );
	const ball = eye && ( () => {

		// ( which way the skin looks about the eye, taken over the eye's breadth; the socket lies on it )
		const r = eye.r * ( eyes.size ?? 1 ), e = r * 0.8;
		let { at } = eye;
		const way = ( p ) => unit( [ 0, 1, 2 ].map( ( c ) => { const a = p.slice(), b = p.slice(); a[ c ] += e; b[ c ] -= e; return form.at( ...a ) - form.at( ...b ); } ) );
		for ( let turnBy = 0; turnBy < 6; turnBy ++ ) at = add( at, way( at ), - form.at( ...at ) );
		return socket( at, eye.out ? unit( eye.out ) : way( at ), [ 0, 0, - 1 ], r, { ...eye, ...eyes } );

	} )();
	const { P, I } = ball ? opened( set, { ...ball.hole, reach: Math.max( ball.hole.reach, 1.6 * near ) } ) : set, base = known( { P, I } );
	if ( jaws ) base.inside = betweenJaws( form, base, jaws );
	// ( what lies on the one side is numbered with it, but for what hangs in the middle )
	const each = new Map();
	if ( follow ) for ( let i = 0; i < base.n; i ++ ) for ( const [ name, share ] of follow( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] ) ) { if ( ! each.has( name ) ) each.set( name, new Float64Array( base.n ) ); each.get( name )[ i ] += share; }
	else {

		const sided = bones.map( ( b ) => b.from[ 0 ] !== 0 || b.to[ 0 ] !== 0 ), far = through( form, bones, P, 1.6 * coarse ), W = bones.map( () => new Float64Array( base.n ) ), unitSize = thick * high;
		for ( let i = 0; i < base.n; i ++ ) {

			let sum = 0;
			bones.forEach( ( _, b ) => { const d = far[ b ][ i ], w = Number.isFinite( d ) ? ( unitSize / ( unitSize + d ) ) ** ( 2 * sharp ) * ( sided[ b ] ? smooth( 0, 0.03 * high, P[ i * 3 ] ) : 1 ) : 0; W[ b ][ i ] = w; sum += w; } );
			if ( sum > 0 ) for ( const w of W ) w[ i ] /= sum; else W[ 0 ][ i ] = 1;

		}
		// ( evened out over the skin, so that no box of the grid is seen in how it bends )
		for ( const w of W ) for ( let turnBy = 0; turnBy < 8; turnBy ++ ) { const was = w.slice(); for ( let i = 0; i < base.n; i ++ ) { let s = 0; for ( let k = base.start[ i ]; k < base.start[ i + 1 ]; k ++ ) s += was[ base.round[ k ] ]; w[ i ] = 0.4 * was[ i ] + 0.6 * s / Math.max( 1, base.start[ i + 1 ] - base.start[ i ] ); } }
		bones.forEach( ( b, k ) => each.set( sided[ k ] ? `${ b.name }.L` : b.name, W[ k ] ) );

	}
	bones.push( ...others );
	if ( ball ) bones.push( { name: 'eye', parent: 'head', from: ball.eye.at, to: add( ball.eye.at, ball.eye.look ?? ball.look ) } );
	return {
		base, places: base.P.slice(), bones, each, chains: [], mouth: ( names ) => ( { linings: skins( names ), teeth: [] } ), claws: ( names ) => [ ...grownHorns( [ ...clawsOf( claws ), ...horns ], names ), ...pieces( names ) ], credit, eye: ball,
		plan: {
			bones, cell: 1e6, fine: [ { at: [ 0, 0, 0 ], reach: 0, cell: 1e6 } ], frames: { head: { at: [ 0, 0, 0 ], pitch: 0 } }, eye: ball?.eye, look: ball?.look, soft: Object.fromEntries( Object.keys( bare ).map( ( k ) => [ k, 1.5 * cell ] ) ),
			bare: Object.fromEntries( Object.entries( bare ).map( ( [ part, balls ] ) => [ part, balls.map( ( { at, r } ) => ( { kind: 'ball', name: part, at, r } ) ) ] ) ),
			marks: Object.fromEntries( Object.entries( marks ).map( ( [ k, v ] ) => [ k, [ '', ...v ] ] ) ),
		},
		say: `${ base.n } points, a scan of ${ many } triangles, ${ bones.length } bones`,
	};

}

/** The same of a body that is one scan. */
export const wholeOf = async ( folder, { whole: name, eyes } ) => bodyOf( await scanOf( folder, name ), eyes );
