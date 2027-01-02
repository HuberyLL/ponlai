// What people have made, buildings and what they use, as things of the open world ( things.mjs ).
//
// The tools that grow them for Blender grow them here too ( game/tools/{buildings,items}/export.mjs ): each writes a list of parts and where
// they stand. A part is kept once, as a tree's leaf is. How old one is stands in the first number of its sway, below 0: no wind moves what
// has that ( packages/render/detail/wind.wgsl ), and a paint reads it there ( paint.wgsl ). What is of a metal under its rust
// is two surfaces, for light answers a metal otherwise: where it is worn through to the rust, and where it is not.
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import path from 'node:path';
import { build, CORNER, PART } from '../../packages/render/detail/data.ts';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), GROWN = path.join( root, 'artifacts/world/making' );
/** numbers of a line ( packages/render/making/Build.ts ) */
const LINE = 15;
/** The stones under a building, metres: a course's height, how long a stone is, how thick, the gap between two, how far it is broken at its edges; how far the lowest course lies under its floor, and how far the foundation stands out. */
const STONE = { high: 0.34, long: 0.92, thick: 0.4, gap: 0.006, edge: 0.014 }, DEEP = 3.4, OUT = 0.35, STEPS = { rise: 0.17, tread: 0.34 };

/** Grows them, several side by side; what is there already is kept. `made`: names with a pose and a seed, as the tools take them. */
export function growMade( kind, names ) {

	const { status } = spawnSync( process.execPath, [ path.join( root, `game/tools/${ kind }/export.mjs` ), path.join( GROWN, kind ), ...names ], { stdio: 'inherit' } );
	if ( status ) throw new Error( `${ kind }: ${ names.join( ', ' ) } did not grow` );

}

const nameOf = ( name, whole ) => whole ? `${ name }, whole` : name;

/** One list of corners and triangles for all that a part is of. */
function meshOf( surfaces, own, made, materials ) {

	const file = openSync( own, 'r' ), read = ( Type, [ at, many ] ) => { const out = new Type( many ); readSync( file, new Uint8Array( out.buffer ), 0, out.byteLength, at ); return out; };
	const all = Object.entries( surfaces ).filter( ( [ , s ] ) => s.index[ 1 ] ), corners = new Float32Array( all.reduce( ( n, [ , s ] ) => n + s.position[ 1 ] / 3, 0 ) * CORNER.size ), index = new Uint32Array( all.reduce( ( n, [ , s ] ) => n + s.index[ 1 ], 0 ) ), material = new Uint8Array( index.length / 3 ), clamp = ( v ) => Math.min( 1, Math.max( 0, v ) );
	let c = 0, i = 0;
	for ( const [ name, s ] of all ) {

		const { kind, finish } = made[ name ], position = read( Float32Array, s.position ), normal = read( Float32Array, s.normal ), uv = read( Float32Array, s.uv ), tone = read( Float32Array, s.tone ), k = read( Uint32Array, s.index ), first = c, plain = materials.findIndex( ( m ) => m.name === name ), whole = materials.findIndex( ( m ) => m.name === nameOf( name, true ) );
		for ( let t = 0; t < k.length; t += 3 ) {

			material[ i / 3 ] = finish?.metal && uv[ k[ t ] * 2 + 1 ] + uv[ k[ t + 1 ] * 2 + 1 ] + uv[ k[ t + 2 ] * 2 + 1 ] < 1.5 ? whole : plain;
			for ( let a = 0; a < 3; a ++ ) index[ i ++ ] = k[ t + a ] + first;

		}
		for ( let v = 0; v < position.length / 3; v ++, c ++ ) {

			const o = c * CORNER.size, t = tone.subarray( v * 4, v * 4 + 4 );
			corners.set( position.subarray( v * 3, v * 3 + 3 ), o );
			corners.set( normal.subarray( v * 3, v * 3 + 3 ), o + CORNER.normal );
			corners.set( uv.subarray( v * 2, v * 2 + 2 ), o + CORNER.uv );
			// ( the second is always how light it is: each part is a little lighter or darker than the next by it )
			const sum = t[ 0 ] + t[ 1 ] + t[ 2 ];
			corners.set( ( kind === 'mineral' ? [ sum ? t[ 0 ] / sum : 1 / 3, Math.sqrt( sum / 3 ), sum ? t[ 2 ] / sum : 1 / 3, t[ 3 ] ] : kind === 'wood' ? [ t[ 1 ], 0.5, t[ 2 ], t[ 3 ] ] : [ t[ 0 ], t[ 1 ] / 2, t[ 2 ] / 2 + 0.5, t[ 3 ] ] ).map( clamp ), o + CORNER.tone );

		}

	}
	closeSync( file );
	return { corners, index, material };

}

/** A squared stone whose edges are broken, the middle of its outer face at the origin, which looks along z. */
function squared( long, high, thick, edge, material ) {

	const x = long / 2, y = high / 2, corners = [], index = [], faces = [
		[ [ 0, 0, 1 ], [ [ - x + edge, - y + edge, 0 ], [ x - edge, - y + edge, 0 ], [ x - edge, y - edge, 0 ], [ - x + edge, y - edge, 0 ] ] ],
		[ [ 0, 0.7, 0.7 ], [ [ - x + edge, y - edge, 0 ], [ x - edge, y - edge, 0 ], [ x, y, - edge ], [ - x, y, - edge ] ] ],
		[ [ 0, - 0.7, 0.7 ], [ [ - x, - y, - edge ], [ x, - y, - edge ], [ x - edge, - y + edge, 0 ], [ - x + edge, - y + edge, 0 ] ] ],
		[ [ 0.7, 0, 0.7 ], [ [ x - edge, - y + edge, 0 ], [ x, - y, - edge ], [ x, y, - edge ], [ x - edge, y - edge, 0 ] ] ],
		[ [ - 0.7, 0, 0.7 ], [ [ - x, - y, - edge ], [ - x + edge, - y + edge, 0 ], [ - x + edge, y - edge, 0 ], [ - x, y, - edge ] ] ],
		[ [ 0, 1, 0 ], [ [ - x, y, - edge ], [ x, y, - edge ], [ x, y, - thick ], [ - x, y, - thick ] ] ],
		[ [ 1, 0, 0 ], [ [ x, - y, - edge ], [ x, - y, - thick ], [ x, y, - thick ], [ x, y, - edge ] ] ],
		[ [ - 1, 0, 0 ], [ [ - x, - y, - thick ], [ - x, - y, - edge ], [ - x, y, - edge ], [ - x, y, - thick ] ] ],
	];
	for ( const [ n, four ] of faces ) {

		const at = corners.length / CORNER.size;
		for ( const p of four ) corners.push( ...p, ...n, n[ 2 ] === 1 ? 0.5 : 0.35, 1, 0.37, 0.56, 0.28, 0.86, 0, 0, 0 );
		index.push( at, at + 1, at + 2, at, at + 2, at + 3 );

	}
	return { corners: Float32Array.from( corners ), index: Uint32Array.from( index ), material: new Uint8Array( index.length / 3 ).fill( material ) };

}

/** The thing, its surfaces with what paints each of them, its height, and how far it reaches from its middle to either side and to the front, metres. `fine`: what of its parts is finer than that is not kept, where `least` is where all of it begins to be one piece. */
export function madeThing( kind, name, seed, least, fine = least ) {

	const out = path.join( GROWN, kind ), dir = path.join( out, `${ name }-${ seed }` ), told = JSON.parse( readFileSync( path.join( dir, 'parts.json' ), 'utf8' ) ), bytes = readFileSync( path.join( dir, 'parts.bin' ) ), [ from, many ] = told.lines, lines = new Float32Array( bytes.buffer.slice( bytes.byteOffset + from, bytes.byteOffset + from + many * 4 ) );
	const made = told.materials, building = kind === 'buildings', names = Object.keys( made ).filter( ( m ) => made[ m ].kind !== 'light' ), ground = building ? made.granite ? 'granite' : names.find( ( m ) => made[ m ].kind === 'mineral' ) : null;
	const materials = names.flatMap( ( m ) => made[ m ].finish?.metal ? [ { name: m, sheet: false }, { name: nameOf( m, true ), sheet: false } ] : [ { name: m, sheet: made[ m ].kind === 'sheet' } ] );
	const meshes = told.kinds.map( ( k ) => meshOf( Object.fromEntries( Object.entries( k.surfaces ).filter( ( [ m ] ) => names.includes( m ) ) ), path.join( k.file ? out : dir, k.file ?? 'parts.bin' ), made, materials ) );
	const rows = [], lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( let l = 0; l < lines.length; l += LINE ) {

		const [ px, py, pz, xx, xy, xz, yx, yy, yz, k, age ] = lines.subarray( l, l + LINE ), size = Math.hypot( xx, xy, xz ), z = [ xy * yz - xz * yy, xz * yx - xx * yz, xx * yy - xy * yx ].map( ( v ) => v / size ), { corners } = meshes[ k ];
		if ( ! corners.length ) continue;
		const lot = Math.sin( l * 12.9898 + seed ) * 43758.5453, row = [ xx, yx, z[ 0 ], px, xy, yy, z[ 1 ], py, xz, yz, z[ 2 ], pz, - 0.002 - age, 0.96 + 0.08 * ( lot - Math.floor( lot ) ) ];
		rows.push( { kind: k, row } );
		// ( every so many corners tell how far it reaches )
		for ( let c = 0; c < corners.length; c += CORNER.size * 7 ) for ( let a = 0; a < 3; a ++ ) { const v = row[ a * 4 ] * corners[ c ] + row[ a * 4 + 1 ] * corners[ c + 1 ] + row[ a * 4 + 2 ] * corners[ c + 2 ] + row[ a * 4 + 3 ]; lo[ a ] = Math.min( lo[ a ], v ); hi[ a ] = Math.max( hi[ a ], v ); }

	}
	const middle = [ ( lo[ 0 ] + hi[ 0 ] ) / 2, lo[ 1 ], ( lo[ 2 ] + hi[ 2 ] ) / 2 ], half = [ ( hi[ 0 ] - lo[ 0 ] ) / 2, ( hi[ 2 ] - lo[ 2 ] ) / 2 ];
	for ( const { row } of rows ) for ( let a = 0; a < 3; a ++ ) row[ a * 4 + 3 ] -= middle[ a ];
	if ( building ) {

		// ( land is never as level as a floor: courses of stone go down from it all round, deeper than it falls away )
		const { high, long, thick, gap, edge } = STONE, stone = meshes.push( squared( long - gap, high - gap, thick, edge, materials.findIndex( ( m ) => m.name === ground ) ) ) - 1, [ w, d ] = half.map( ( v ) => v + OUT );
		for ( let course = 0; course < DEEP / high; course ++ ) [ [ w, d, 1, 0 ], [ d, w, 0, 1 ], [ w, d, - 1, 0 ], [ d, w, 0, - 1 ] ].forEach( ( [ side, off, c, s ], face ) => {

			const n = Math.ceil( 2 * side / long ), each = 2 * side / n;
			for ( let k = 0; k <= n; k ++ ) {

				const x = Math.min( side - each / 2, Math.max( each / 2 - side, ( k - ( course % 2 ) / 2 + 0.5 ) * each - side ) ), lot = Math.sin( course * 78.233 + face * 37.7 + k * 12.9898 ) * 43758.5453, own = lot - Math.floor( lot );
				if ( k === n && course % 2 === 0 ) continue;
				rows.push( { kind: stone, row: [ c, 0, s, c * x + s * off, 0, 1, 0, - ( course + 0.5 ) * high, - s, 0, c, - s * x + c * off, - 0.3 - 0.2 * own, 0.86 + 0.24 * own ] } );

			}

		} );
		// a flight of steps goes down before its own, as deep: as many of them show as the land leaves free
		const own = rows.filter( ( { kind: k } ) => /^step( |$)/.test( told.kinds[ k ]?.part ?? '' ) ).map( ( { row } ) => Math.abs( row[ 3 ] ) ), broad = Math.min( w, own.length ? own.reduce( ( a, b ) => Math.max( a, b ) ) + 0.7 : 1.4 );
		const { rise, tread } = STEPS, many = Math.ceil( DEEP * 0.8 / rise ), slabs = Math.max( 2, Math.round( 2 * broad / 1.3 ) ), each = 2 * broad / slabs, granite = materials.findIndex( ( m ) => m.name === ground ), slab = meshes.push( squared( each - gap, rise - 0.002, tread + 0.08, edge, granite ) ) - 1;
		for ( let k = 0; k < many; k ++ ) for ( let j = 0; j < slabs; j ++ ) { const lot = Math.sin( k * 51.17 + j * 12.9898 ) * 43758.5453, one = lot - Math.floor( lot ); rows.push( { kind: slab, row: [ 1, 0, 0, ( j + 0.5 ) * each - broad, 0, 1, 0, - ( k + 0.5 ) * rise - 0.01, 0, 0, 1, d + ( k + 1 ) * tread, - 0.3 - 0.2 * one, 0.88 + 0.2 * one ] } ); }
		// ( walled on both sides )
		for ( let course = 0; course < many * rise / high; course ++ ) for ( const s of [ 1, - 1 ] ) for ( let run = ( course * high / rise + 1 ) * tread, k = 0; k < Math.ceil( run / long ); k ++ ) rows.push( { kind: stone, row: [ 0, 0, s, s * broad, 0, 1, 0, - ( course + 0.5 ) * high - 0.012, - s, 0, 0, d + Math.max( run - ( k + 0.5 ) * long, 0 ), - 0.4, 0.9 + 0.05 * ( k % 3 ) ] } );
		// ( and what is under the floor is closed )
		const lid = squared( 2 * w, 2 * d, 0.1, 0.001, materials.findIndex( ( m ) => m.name === ground ) );
		rows.push( { kind: meshes.push( lid ) - 1, row: [ 1, 0, 0, 0, 0, 0, 1, - 0.004, 0, - 1, 0, 0, - 0.4, 0.95 ] } );

	}
	const used = [ ...new Set( rows.map( ( r ) => r.kind ) ) ].sort( ( a, b ) => a - b ), to = new Map( used.map( ( k, i ) => [ k, i ] ) ), at = new Float32Array( rows.length * PART );
	rows.forEach( ( { row }, k ) => at.set( row, k * PART ) );
	const parts = { kinds: used.map( ( k, i ) => { const one = build( `${ name }/${ i }`, meshes[ k ], materials, undefined, k + 2, fine ); meshes[ k ] = null; return one; } ), kind: Uint16Array.from( rows, ( r ) => to.get( r.kind ) ), at };
	const thing = build( name, { corners: new Float32Array( 0 ), index: new Uint32Array( 0 ), material: new Uint8Array( 0 ) }, materials, parts, seed, least );
	return { thing, height: hi[ 1 ] - lo[ 1 ], half, materials: Object.fromEntries( materials.map( ( { name: m } ) => { const whole = m.endsWith( ', whole' ), of = made[ whole ? m.slice( 0, - 7 ) : m ]; return [ m, { of, whole } ]; } ) ) };

}

/** A surface's numbers as `skinOf` takes them ( packages/render/detail/Skins.ts ), and the paintings it reads. */
export async function madeSurface( { of, whole } ) {

	const load = ( file ) => import( `${ root }/packages/render/${ file }` ), { paintPart } = await load( 'making/Paint.ts' ), painted = ( p ) => p.kind ? paintPart( p, 7 ) : null, w = of.weathering;
	if ( of.kind === 'glass' ) return { surface: { kind: 'mineral', relief: 0, grain: 1, shine: 0.5, finish: [ 0.6, 0 ], grime: w.dust.colour, dirt: [ w.dust.open, w.dust.rim ] }, sheets: [ { width: 1, height: 1, data: Float32Array.of( 0.5, 0.5, 0, 1 ) } ] };
	if ( of.kind === 'wood' ) return { surface: { kind: 'wood', relief: of.relief.years[ 0 ] * 0.6 + of.relief.years[ 1 ] * 0.4, fibres: of.relief.fibres, gloss: of.gloss, shine: of.shine, colours: of.colours, browned: w.browned, greyed: w.greyed, strips: w.strips }, sheets: [ painted( of.paint ), painted( of.fibre ) ] };
	if ( of.kind === 'mineral' ) {

		const { growGrain } = await load( 'ground/Grain.ts' ), { texels, height, tone } = growGrain( of.grain, 7 ), high = height.reduce( ( a, b ) => Math.max( a, b ), - 1e9 ), low = height.reduce( ( a, b ) => Math.min( a, b ), 1e9 ), data = new Float32Array( texels * texels * 4 ).fill( 1 );
		for ( let i = 0; i < height.length; i ++ ) data.set( [ ( height[ i ] - low ) / ( high - low || 1 ), tone[ i ] / 2 ], i * 4 );
		return { surface: { kind: 'mineral', relief: high - low, grain: of.grain.side, shine: of.finish?.shine ?? of.shine, finish: of.finish ? [ of.finish.shine, of.finish.grain ] : undefined, metal: whole, grime: w.grime.colour, dirt: [ w.grime.open, w.grime.low ], lichen: w.lichen.colours[ 0 ].map( ( v, k ) => ( v + w.lichen.colours[ 1 ][ k ] ) / 2 ), crusts: w.lichen.share }, sheets: [ { width: texels, height: texels, data } ] };

	}
	const { paintBlade, paintRind } = await load( 'vegetation/grown/Paint.ts' ), { weathering, paint, ...rest } = of;
	return { surface: rest, sheets: [ painted( paint ) ?? ( of.kind === 'sheet' ? paintBlade : paintRind )( paint, 7 ) ] };

}
