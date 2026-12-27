// The land the interface's map shows: a cooked world's (tools/world/), whose heights, woods and rivers its files tell; where none is cooked, an island of a few waves.
import type { Land } from '../../packages/ui/sentences.ts';
import { MAP } from '../../packages/world/data.ts';

/** `half`: how far its middle, where a world counts from, lies from its upper left corner, where a map does; `sea`: how high its sea stands, metres. */
export type Ground = Omit<Land, 'here' | 'flag' | 'plant'> & { readonly half: number; readonly sea: number };
/** a straight piece of a river: from x, its level, z, half its width, to the same */
const PIECE = 8;

/** The rivers whole, each from its spring on, a point in so many of its pieces. */
function rivers( pieces: Float32Array, half: number ): number[][] {

	const at = ( o: number ) => `${ Math.round( pieces[ o ] * 2 ) } ${ Math.round( pieces[ o + 2 ] * 2 ) }`, from = new Map<string, number>(), into = new Set<string>(), used = new Set<number>(), out: number[][] = [];
	for ( let o = 0; o < pieces.length; o += PIECE ) { if ( ! from.has( at( o ) ) ) from.set( at( o ), o ); into.add( at( o + 4 ) ); }
	for ( let o = 0; o < pieces.length; o += PIECE ) {

		if ( into.has( at( o ) ) ) continue;
		const line: number[] = [];
		for ( let p: number | undefined = o, n = 0; p !== undefined && ! used.has( p ); p = from.get( at( p + 4 ) ), n ++ ) { used.add( p ); if ( n % 10 === 0 ) line.push( pieces[ p ] + half, pieces[ p + 2 ] + half ); }
		if ( line.length > 20 ) out.push( line );

	}
	return out;

}

export async function groundOf( world: string ): Promise<Ground> {

	const file = async ( name: string, range?: number ) => { const r = await fetch( `artifacts/world/${ world }/${ name }`, range ? { headers: { Range: `bytes=0-${ range - 1 }` } } : {} ); if ( ! r.ok || r.headers.get( 'content-type' )?.includes( 'html' ) ) throw new Error( name ); return r.arrayBuffer(); };
	try {

		const [ told, heights, above, water ] = await Promise.all( [ file( 'world.json' ), file( 'maps.bin', MAP * MAP * 4 ), file( 'above.bin' ), file( 'rivers.bin' ) ] );
		const { size, sea: stands } = JSON.parse( new TextDecoder().decode( told ) ) as { size: number; sea: number | null }, sea = stands ?? 0, high = new Float32Array( heights, 0, MAP * MAP ), seen = new Uint8Array( above );
		const place = ( x: number, y: number ) => Math.min( MAP - 1, Math.max( 0, Math.floor( y / size * MAP ) ) ) * MAP + Math.min( MAP - 1, Math.max( 0, Math.floor( x / size * MAP ) ) );
		return { wide: size, high: size, half: size / 2, sea, ground: ( x, y ) => high[ place( x, y ) ] - sea, wood: ( x, y ) => seen[ place( x, y ) * 4 + 1 ] / 255, streams: rivers( new Float32Array( water ), size / 2 ) };

	} catch {

		const size = 8192, wave = ( x: number, y: number ) => Math.sin( x / 610 ) * Math.cos( y / 740 ) + 0.5 * Math.sin( x / 270 + y / 330 );
		return { wide: size, high: size, half: size / 2, sea: 0, ground: ( x, y ) => 380 * ( 1 - ( Math.hypot( x - size / 2, y - size / 2 ) / 3300 ) ** 2 ) + 70 * wave( x, y ), wood: ( x, y ) => Math.max( 0, wave( y, x ) - 0.2 ) };

	}

}
