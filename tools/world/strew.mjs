// Strews points over what stands in the open world, for the light between things.
//
// Usage:
//   node tools/world/strew.mjs [--look=dir]     --look draws three things from their points
//
// Reads what tools/world/things.mjs built and writes artifacts/world/light/points.bin, eight floats a point as
// packages/render/light/points.wgsl has them ( in the thing's own space, at size 1 ), and points.json: `sets`, runs of points over one
// material of one thing, any first part of which is strewn evenly over it too, each with the ball it lies in ( a tree has several of a
// material, one for each clump of its crown, that one may leave out those that are out of reach ); `kinds`, for each thing which of
// packages/render/light/Maps.ts `Which` it is; `materials`, the numbers of packages/render/light/common.wgsl `Material`, their colours
// the means of what packages/render/detail/paint.wgsl shows. Needs no graphics card.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { closeSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { carriedAt, unpacked } from '../../packages/render/detail/Unpack.ts';
import { skinOf } from '../../packages/render/detail/Skins.ts';
import { glossShare } from '../../packages/render/light/Gloss.ts';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), FROM = path.join( root, 'artifacts/world/things' ), TO = path.join( root, 'artifacts/world/light' );
const given = Object.fromEntries( process.argv.slice( 2 ).map( ( a ) => a.replace( /^--/, '' ).split( '=' ) ) );

/** What grows higher than this stands high, metres: its shade is asked of the wide maps, and the low things' own do not hold it; and from this on its points lie as wide apart as a house's. */
const TALL = 4.8, GREAT = 40;
/** The finest cells the points of a thing serve, metres: a crown has a hundred times the surface of a fern and stands farther from the eye. */
const FINEST = { high: 0.2, low: 0.1, firm: 0.1 }, OWN = { 'little-fig': 0.1, 'beach-palm': 0.1 };
/** What people have made counts as a building from this reach on, metres, whatever it is called: a house, a ship. */
const LARGE = 3;
/** So many points at the most, about, tell of one of these, but never for cells wider than that, metres: a hall of a thousand beams has thirty times the surface that is seen of it. */
const ENOUGH = 50000, WIDEST = 2;
/** How much surface a point stands for, over the square of those cells: a crown's leaves lie so thickly that fewer tell as much. */
const EACH = { high: 0.17, low: 0.06, firm: 0.06 };
/** The most points of a set, and the fewest ( packages/render/light/Volume.ts `LEAST` ). */
const CLUMP = 24576, LEAST = 8;
/** On so many places of a thing's surface a material's colour is asked. */
const ASKED = 40000;
// ( common.wgsl's kinds )
const LEAF = 1, HIGH = 2, METAL = 4, THICK = 8, SMALL = 32, FIRM = 64;

const told = JSON.parse( readFileSync( path.join( FROM, 'things.json' ), 'utf8' ) );
/** A file, more than the 2 GB too that node reads in one go. */
const bytesOf = ( file ) => { const { size } = statSync( file ), b = Buffer.allocUnsafeSlow( size ), from = openSync( file ); for ( let at = 0; at < size; ) at += readSync( from, b, at, Math.min( size - at, 2 ** 30 ), at ); closeSync( from ); return b; };
const read = ( name ) => { const b = bytesOf( path.join( FROM, `${ name }.bin` ) ); return new Uint32Array( b.buffer, b.byteOffset, b.length / 4 ); };
const [ nodes, blocks, parts, corners, triangles ] = [ 'nodes', 'blocks', 'parts', 'corners', 'triangles' ].map( read ), blockF = new Float32Array( blocks.buffer, blocks.byteOffset, blocks.length ), partF = new Float32Array( parts.buffer, parts.byteOffset, parts.length );
const sheets = readFileSync( path.join( FROM, 'sheets.bin' ) ), sheetBytes = sheets.length / told.sheets;

/** Numbers from 0 to 1, the same ones in every run. */
function lots( seed ) {

	let s = seed >>> 0;
	return () => { s = s + 0x6d2b79f5 >>> 0; let t = Math.imul( s ^ s >>> 15, s | 1 ); t ^= t + Math.imul( t ^ t >>> 7, t | 61 ); return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296; };

}

const areaOf = ( [ a, b, c ], [ d, e, f ], [ g, h, i ] ) => Math.hypot( ( e - b ) * ( i - c ) - ( f - c ) * ( h - b ), ( f - c ) * ( g - a ) - ( d - a ) * ( i - c ), ( d - a ) * ( h - b ) - ( e - b ) * ( g - a ) ) / 2;

/** What stands under a root in the finest form that is kept: for each material its triangles and what area lies before the end of each; its
 * parts, and the same of them; and how large the pieces are that hang together. What has parts asks them, and nothing is ever unfolded. */
const shapes = new Map();
function shapeOf( node ) {

	if ( shapes.has( node ) ) return shapes.get( node );
	const own = [], placed = [], walk = [ node ];
	while ( walk.length ) {

		const o = walk.pop() * 8, first = nodes[ o + 5 ], count = nodes[ o + 6 ] & 0xffffff, kind = nodes[ o + 6 ] >>> 24;
		for ( let k = 0; k < count; k ++ ) {

			if ( kind === 0 ) walk.push( first + k );
			// ( what was made from finer ones says how far it lies from them )
			else if ( kind === 1 ) { if ( blockF[ ( first + k ) * 16 + 8 ] === 0 ) own.push( first + k ); } else placed.push( first + k );

		}

	}
	const by = new Map(), of = ( m ) => { if ( ! by.has( m ) ) by.set( m, { block: [], triangle: [], ends: [], own: 0, placed: [], within: [], area: 0, pieces: new Map() } ); return by.get( m ); };
	const piece = ( pieces, area, much ) => { const k = Math.round( Math.log2( area ) * 8 ); pieces.set( k, ( pieces.get( k ) ?? 0 ) + much ); };
	for ( const b of own ) {

		const { places: flat, index, material } = unpacked( blocks, corners, triangles, b ), many = material.length, places = Array.from( { length: flat.length / 3 }, ( _, k ) => flat.subarray( k * 3, k * 3 + 3 ) ), joined = places.map( ( _, k ) => k ), areas = new Map();
		const find = ( k ) => { while ( joined[ k ] !== k ) k = joined[ k ] = joined[ joined[ k ] ]; return k; };
		for ( let t = 0; t < many; t ++ ) { joined[ find( index[ t * 3 ] ) ] = find( index[ t * 3 + 1 ] ); joined[ find( index[ t * 3 + 1 ] ) ] = find( index[ t * 3 + 2 ] ); }
		for ( let t = 0; t < many; t ++ ) {

			const [ k0, k1, k2 ] = index.subarray( t * 3, t * 3 + 3 ), area = areaOf( places[ k0 ], places[ k1 ], places[ k2 ] ), m = of( material[ t ] ), key = `${ find( k0 ) } ${ material[ t ] }`;
			if ( area === 0 ) continue;
			m.block.push( b );
			m.triangle.push( [ k0, k1, k2 ] );
			m.ends.push( m.own += area );
			areas.set( key, ( areas.get( key ) ?? 0 ) + area );

		}
		for ( const [ key, area ] of areas ) piece( of( Number( key.split( ' ' )[ 1 ] ) ).pieces, area, area );

	}
	for ( const m of by.values() ) m.area = m.own;
	for ( const p of placed ) {

		const part = shapeOf( parts[ p * 16 + 12 ] ), size = partF[ p * 16 ] ** 2 + partF[ p * 16 + 4 ] ** 2 + partF[ p * 16 + 8 ] ** 2;
		for ( const [ k, { area, pieces } ] of part ) {

			const m = of( k );
			m.placed.push( p );
			m.within.push( m.area += area * size );
			for ( const [ much, share ] of pieces ) piece( m.pieces, 2 ** ( much / 8 ) * size, share * size );

		}

	}
	shapes.set( node, by );
	return by;

}

/** The first whose end lies past `v`. */
function past( ends, v ) {

	let lo = 0, hi = ends.length - 1;
	while ( lo < hi ) { const mid = lo + hi >> 1; if ( ends[ mid ] > v ) hi = mid; else lo = mid + 1; }
	return lo;

}

const opened = new Map(), blockOf = ( b ) => { if ( ! opened.has( b ) ) opened.set( b, unpacked( blocks, corners, triangles, b ) ); return opened.get( b ); };
/** The place on a material's surface with so much of it before: where it is, which way it faces, and what its corners carry there. */
function placeAt( shape, material, v, lot ) {

	const m = shape.get( material );
	if ( v >= m.own && m.placed.length ) {

		const k = past( m.within, v ), p = m.placed[ k ] * 16, before = k ? m.within[ k - 1 ] : m.own, part = shapeOf( parts[ p + 12 ] ), size = partF[ p ] ** 2 + partF[ p + 4 ] ** 2 + partF[ p + 8 ] ** 2, q = placeAt( part, material, Math.max( 0, Math.min( v - before, m.within[ k ] - before ) / size * ( 1 - 1e-12 ) ), lot ), row = ( r, [ x, y, z ] ) => partF[ p + r ] * x + partF[ p + r + 1 ] * y + partF[ p + r + 2 ] * z;
		return { ...q, at: [ 0, 4, 8 ].map( ( r ) => row( r, q.at ) + partF[ p + r + 3 ] ), faces: [ 0, 4, 8 ].map( ( r ) => row( r, q.faces ) / Math.sqrt( size ) ), light: q.light * partF[ p + 14 ] };

	}
	const k = past( m.ends, v ), b = m.block[ k ], each = m.triangle[ k ], own = blockOf( b );
	let f = lot(), g = lot();
	if ( f + g > 1 ) { f = 1 - f; g = 1 - g; }
	const at = [ 0, 0, 0 ], faces = [ 0, 0, 0 ], uv = [ 0, 0 ], tone = [ 0, 0, 0, 0 ];
	each.forEach( ( c, i ) => {

		const share = [ 1 - f - g, f, g ][ i ], of = carriedAt( own, corners, triangles, blocks[ b * 16 + 10 ], c );
		for ( let a = 0; a < 3; a ++ ) { at[ a ] += share * own.places[ c * 3 + a ]; faces[ a ] += share * of.normal[ a ]; }
		for ( let a = 0; a < 2; a ++ ) uv[ a ] += share * of.uv[ a ];
		for ( let a = 0; a < 4; a ++ ) tone[ a ] += share * of.tone[ a ];

	} );
	return { at, faces, uv, tone, light: 1 };

}

const rising = ( x, a, b ) => Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ), mix = ( a, b, t ) => a + ( b - a ) * t;
const STOPS = [ 0, 0.25, 0.5, 0.75, 0.88, 1 ];
const skins = told.materials.map( ( m, k ) => skinOf( m.surface, k ) ), grains = new Map();

/** What paint.wgsl `painted` shows at a place: `front`, `back` and `through`, how rough either side is, how strongly it mirrors, and what part of the light it lets through. */
function painted( material, { uv, tone, light } ) {

	const s = skins[ material ], what = s[ 3 ], layer = s[ 15 ] * sheetBytes, side = told.side;
	if ( what === 3 ) {

		// ( where a stone lies on its grain's picture hangs on where it stands: all of the picture counts )
		if ( ! grains.has( layer ) ) { let sum = 0; for ( let i = 0; i < side * side; i ++ ) sum += sheets[ layer + i * 4 + 1 ]; grains.set( layer, sum / side / side / 255 ); }
		const front = [ 0, 1, 2 ].map( ( c ) => tone[ c ] ** 2 * grains.get( layer ) * 2 ), rough = Math.min( 1, Math.max( 0.45, tone[ 3 ] ) );
		return { front, back: front, through: [ 0, 0, 0 ], rough, matt: rough, mirrors: 0.04, share: 0 };

	}
	if ( what === 4 || what === 5 ) {

		// ( half worn and half dirty: the light asks for the mean of all of it )
		const rough = Math.min( 1, Math.max( 0.2, what === 4 ? tone[ 3 ] + 0.1 : s[ 32 ] + 0.08 ) ), bright = Math.min( 1, tone[ 1 ] * light ) ** 2;
		const front = what === 4 ? [ tone[ 0 ], Math.max( 0, 1 - tone[ 0 ] - tone[ 2 ] ), tone[ 2 ] ].map( ( v, c ) => mix( v * 3 * bright, s[ c ], 0.3 * s[ 4 ] ) ) : [ 0, 1, 2 ].map( ( c ) => mix( mix( mix( s[ 20 + c ], s[ 24 + c ], 0.3 ), s[ 28 + c ], 0.25 ), s[ 12 + c ], tone[ 3 ] ) * bright * 4 * 0.85 );
		return { front, back: front, through: [ 0, 0, 0 ], rough, matt: rough, mirrors: 0.08 * s[ 34 ], share: 0 };

	}
	const on = ( v ) => Math.min( side - 1, Math.floor( ( v - Math.floor( v ) ) * side ) ), own = layer + ( on( uv[ 1 ] ) * side + on( uv[ 0 ] ) ) * 4, veins = sheets[ own + 1 ] / 255;
	const age = Math.min( 1, Math.max( 0, tone[ 0 ] + 2 * ( sheets[ own + 2 ] / 255 - 0.5 ) * s[ 11 ] ) ), bright = Math.min( 1, tone[ 1 ] * light ) * 2, warm = tone[ 2 ] * 2 - 1;
	const colour = [ 0.3, 0.04, - 0.22 ].map( ( w, c ) => { let v = s[ c ]; for ( let k = 1; k < 6; k ++ ) v = mix( v, s[ k * 4 + c ], rising( age, STOPS[ k - 1 ], STOPS[ k ] ) ); return v * bright * ( 1 + warm * w ); } ), mirrors = 0.08 * s[ 34 ];
	if ( what === 2 ) {

		const front = colour.map( ( v, c ) => v * mix( 1, [ 0.45, 0.42, 0.4 ][ c ], veins ) ), rough = Math.min( 1, Math.max( 0.2, s[ 32 ] + 0.35 * rising( age, 0.6, 1 ) ) );
		return { front, back: front, through: [ 0, 0, 0 ], rough, matt: rough, mirrors: mirrors * mix( 1, 0.3, rising( age, 0.5, 0.95 ) ), share: 0 };

	}
	const veined = colour.map( ( v, c ) => v * mix( 1, s[ 28 + c ], veins ) ), share = s[ 23 ] * mix( 1, 0.35, rising( age, 0.72, 0.95 ) ), rough = ( of ) => Math.min( 1, Math.max( 0.2, of + 0.3 * rising( age, 0.7, 1 ) ) );
	return {
		front: veined.map( ( v ) => v * ( 1 - share ) ), back: veined.map( ( v, c ) => mix( v * s[ 19 ], [ 0.12, 0.15, 0.1 ][ c ], 0.18 ) * ( 1 - share ) ),
		through: veined.map( ( v, c ) => v * s[ 24 + c ] * mix( 1, s[ 27 ] * [ 1.1, 1, 0.9 ][ c ], veins ) * share ), rough: rough( s[ 32 ] ), matt: rough( s[ 33 ] ), mirrors, share,
	};

}

/** The numbers of the order in which any first part of `n` is spread evenly over all: each next one falls into the widest gap. */
function evenly( n ) {

	const at = Float64Array.from( { length: n }, ( _, k ) => ( k * 0.6180339887498949 ) % 1 ), rank = new Uint32Array( n );
	Uint32Array.from( at, ( _, k ) => k ).sort( ( a, b ) => at[ a ] - at[ b ] ).forEach( ( k, r ) => { rank[ k ] = r; } );
	return rank;

}

/** Points, by their numbers, in halves along their widest side until no part has more than CLUMP. */
function clumps( points, which ) {

	if ( which.length <= CLUMP ) return [ which ];
	const wide = [ 0, 1, 2 ].map( ( a ) => { let lo = Infinity, hi = - Infinity; for ( const k of which ) { lo = Math.min( lo, points[ k * 8 + a ] ); hi = Math.max( hi, points[ k * 8 + a ] ); } return hi - lo; } ), a = wide.indexOf( Math.max( ...wide ) );
	which.sort( ( p, q ) => points[ p * 8 + a ] - points[ q * 8 + a ] );
	return [ which.subarray( 0, which.length >> 1 ), which.subarray( which.length >> 1 ) ].flatMap( ( half ) => clumps( points, half ) );

}

/** A place's number along a curve that stays near itself ( Morton's ). */
function along( points, k, [ lo, size ] ) {

	let n = 0;
	const q = [ 0, 1, 2 ].map( ( a ) => Math.min( 1023, ( points[ k * 8 + a ] - lo[ a ] ) / size * 1024 | 0 ) );
	for ( let b = 9; b >= 0; b -- ) n = n * 8 + ( q[ 0 ] >> b & 1 ) * 4 + ( q[ 1 ] >> b & 1 ) * 2 + ( q[ 2 ] >> b & 1 );
	return n;

}

const sets = [], laid = [], means = told.materials.map( () => ( { area: 0, front: [ 0, 0, 0 ], through: [ 0, 0, 0 ], rough: 0, matt: 0, mirrors: 0, share: 0, pieces: new Map(), high: false } ) ), kinds = [];
let total = 0;
told.things.forEach( ( { name, kind, node, tops, made, height, ball: [ , , , reach ] }, thing ) => {

	const shape = shapeOf( node ), large = made && reach > LARGE, which = large ? 'high' : tops || made ? 'firm' : height > TALL ? 'high' : 'low', much = [ ...shape.values() ].reduce( ( sum, { area } ) => sum + area, 0 ), finest = large || ! tops && height > GREAT ? + Math.max( 0.4, Math.min( WIDEST, Math.sqrt( much / EACH[ which ] / ENOUGH ) ) ).toFixed( 2 ) : OWN[ kind ] ?? FINEST[ which ], per = EACH[ which ] * finest ** 2, said = [], first = total;
	kinds.push( which );
	for ( const [ material, { area, pieces } ] of [ ...shape ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ) ) {

		const lot = lots( thing * 256 + material + 1 ), many = Math.max( LEAST, Math.round( area / per ) ), points = new Float32Array( many * 8 );
		for ( let k = 0; k < many; k ++ ) {

			const { at, faces } = placeAt( shape, material, ( k + lot() ) / many * area, lot ), long = Math.hypot( ...faces ) || 1;
			points.set( [ ...at, ...faces.map( ( v ) => v / long ), area / many, 0 ], k * 8 );

		}
		for ( const clump of clumps( points, Uint32Array.from( { length: many }, ( _, k ) => k ) ) ) {

			const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
			for ( const k of clump ) for ( let a = 0; a < 3; a ++ ) { lo[ a ] = Math.min( lo[ a ], points[ k * 8 + a ] ); hi[ a ] = Math.max( hi[ a ], points[ k * 8 + a ] ); }
			const box = [ lo, Math.max( ...hi.map( ( h, a ) => h - lo[ a ] ), 1e-6 ) ], middle = lo.map( ( l, a ) => ( l + hi[ a ] ) / 2 ), near = new Map( Array.from( clump, ( k ) => [ k, along( points, k, box ) ] ) ), order = Uint32Array.from( clump ).sort( ( p, q ) => near.get( p ) - near.get( q ) ), out = new Float32Array( clump.length * 8 );
			let far = 0;
			evenly( clump.length ).forEach( ( r, k ) => { const p = points.subarray( order[ r ] * 8, order[ r ] * 8 + 8 ); out.set( p, k * 8 ); far = Math.max( far, Math.hypot( p[ 0 ] - middle[ 0 ], p[ 1 ] - middle[ 1 ], p[ 2 ] - middle[ 2 ] ) ); } );
			sets.push( { thing, material, firstPoint: total, points: clump.length, finest, ball: [ ...middle, far ].map( ( v ) => + v.toFixed( 3 ) ) } );
			laid.push( Buffer.from( out.buffer ) );
			total += clump.length;

		}
		const mean = means[ material ], here = Math.min( ASKED, Math.max( 2000, many ) ), share = area / here;
		for ( let k = 0; k < here; k ++ ) {

			const p = painted( material, placeAt( shape, material, ( k + lot() ) / here * area, lot ) );
			// ( the light asks for one colour, whichever side it falls on )
			for ( let c = 0; c < 3; c ++ ) { mean.front[ c ] += ( p.front[ c ] + p.back[ c ] ) / 2 * share; mean.through[ c ] += p.through[ c ] * share; }
			for ( const key of [ 'rough', 'matt', 'mirrors', 'share' ] ) mean[ key ] += p[ key ] * share;

		}
		mean.area += area;
		mean.high ||= which === 'high';
		for ( const [ k, v ] of pieces ) mean.pieces.set( k, ( mean.pieces.get( k ) ?? 0 ) + v );
		said.push( `${ told.materials[ material ].name } ${ area.toFixed( area < 10 ? 2 : 0 ) }` );

	}
	console.log( `${ name }: ${ which }, for cells of ${ finest } m, ${ total - first } points; m²: ${ said.join( ', ' ) }` );

} );

const materials = means.map( ( m, i ) => {

	// ( some that a plant could have none of its own does have: nothing is strewn over them, and they turn back nothing )
	const { name, sheet, thing, surface } = told.materials[ i ], of = ( v ) => m.area ? v / m.area : 0, stone = /^(stone|mineral|wood)$/.test( surface.kind ), small = m.high && ( sheet || /twig|stem/.test( name ) );
	// ( how far one of its pieces goes on: half of all its surface lies on larger ones )
	let half = 0, wide = 0;
	for ( const [ k, v ] of [ ...m.pieces ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ) ) if ( ( half += v ) >= m.area / 2 ) { wide = Math.sqrt( 2 ** ( k / 8 ) ); break; }
	const gloss = of( m.rough ), matt = of( m.matt ), shine = of( m.mirrors ) / 0.08;
	return {
		name: `${ thing }/${ name }`, front: m.front.map( of ), gloss, through: m.through.map( of ), matt, shine,
		kind: ( sheet ? LEAF : 0 ) | ( m.high ? HIGH : 0 ) | ( surface.metal ? METAL : 0 ) | ( stone ? THICK | FIRM : small ? SMALL : 0 ) | ( stone || small ? 0 : Math.max( 1, Math.min( 255, Math.round( wide * 2000 ) ) ) << 8 ),
		waxy: 1 - of( m.share ), sheen: ( glossShare( gloss, shine ) + glossShare( matt, shine ) ) / 2,
	};

} );
if ( materials.some( ( m ) => ! Object.values( m ).flat().every( ( v ) => typeof v === 'string' || Number.isFinite( v ) ) ) ) throw new Error( 'a material is no number' );
materials.forEach( ( m ) => console.log( `${ m.name }: front ${ m.front.map( ( v ) => v.toFixed( 3 ) ).join( ' ' ) }, through ${ m.through.map( ( v ) => v.toFixed( 3 ) ).join( ' ' ) }, rough ${ m.gloss.toFixed( 2 ) } ${ m.matt.toFixed( 2 ) }, shine ${ m.shine.toFixed( 2 ) }, waxy ${ m.waxy.toFixed( 2 ) }, sheen ${ m.sheen.toFixed( 3 ) }, kind ${ m.kind & 255 }, ${ ( m.kind >> 8 ) / 2 } mm wide` ) );
mkdirSync( TO, { recursive: true } );
writeFileSync( path.join( TO, 'points.bin' ), Buffer.concat( laid ) );
writeFileSync( path.join( TO, 'points.json' ), JSON.stringify( { count: total, sets, kinds, materials } ) );
console.log( `${ sets.length } sets, ${ total } points, ${ ( total * 32 / 1e6 ).toFixed( 1 ) } MB` );

/** A thing's points from the side, near ones over far ones, each material in its own colour turned to a bright one. */
function picture( thing, size = 900 ) {

	const { ball: [ x, y, z, r ] } = told.things[ thing ], bytes = Buffer.alloc( size * ( size * 3 + 1 ), 24 ), deep = new Float32Array( size * size ).fill( - Infinity ), points = Buffer.concat( laid ), tint = ( m ) => { const f = materials[ m ].front, most = Math.max( ...f ); return f.map( ( v ) => ( v / most ) ** 0.7 ); };
	for ( let k = 0; k < size; k ++ ) bytes[ k * ( size * 3 + 1 ) ] = 0;
	for ( const s of sets ) if ( s.thing === thing ) for ( let k = 0; k < s.points; k ++ ) {

		const at = ( s.firstPoint + k ) * 32, v = [ 0, 4, 8, 12, 16, 20 ].map( ( o ) => points.readFloatLE( at + o ) ), u = Math.floor( ( ( v[ 0 ] - x ) / r / 2 + 0.5 ) * size ), w = Math.floor( ( 0.5 - ( v[ 1 ] - y ) / r / 2 ) * size ), lit = 0.35 + 0.65 * Math.abs( v[ 3 ] * 0.4 + v[ 4 ] * 0.7 + v[ 5 ] * 0.59 );
		for ( let i = 0; i < 2; i ++ ) for ( let j = 0; j < 2; j ++ ) {

			const o = ( w + j ) * size + u + i;
			if ( u < 0 || w < 0 || u + i >= size || w + j >= size || v[ 2 ] - z < deep[ o ] ) continue;
			deep[ o ] = v[ 2 ] - z;
			tint( s.material ).forEach( ( c, a ) => { bytes[ ( w + j ) * ( size * 3 + 1 ) + 1 + ( u + i ) * 3 + a ] = c * lit * 255; } );

		}

	}
	const piece = ( type, data ) => { const b = Buffer.concat( [ Buffer.from( type ), data ] ), n = Buffer.alloc( 4 ), c = Buffer.alloc( 4 ); n.writeUInt32BE( data.length ); c.writeUInt32BE( crc32( b ) ); return Buffer.concat( [ n, b, c ] ); }, head = Buffer.alloc( 13 );
	head.writeUInt32BE( size, 0 );
	head.writeUInt32BE( size, 4 );
	head.set( [ 8, 2, 0, 0, 0 ], 8 );
	return Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), piece( 'IHDR', head ), piece( 'IDAT', deflateSync( bytes ) ), piece( 'IEND', Buffer.alloc( 0 ) ) ] );

}
if ( given.look ) for ( const name of [ 'canopy-tree-1', 'sword-fern-1', 'wet-boulder-140-1' ] ) {

	mkdirSync( given.look, { recursive: true } );
	writeFileSync( path.join( given.look, `${ name }.png` ), picture( told.things.findIndex( ( t ) => t.name === name ) ) );

}
