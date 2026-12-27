// What happens at a second, written down as the shaders read it (events.wgsl): plain numbers, without a GPU.
import type { Vec } from '../light/Directions.ts';
import { CLAN, FORMED, PARENT, ROOM, WHOLE, WORDS, populations, type As, type Fine, type Happening, type Population } from './Happening.ts';

/** Grains, pieces and parcels are reckoned in blocks of so many. */
export const BLOCK = 64;
/** How many blocks there are for specks, pieces and parcels; and the most releases, stirs, places and clouds at a time. */
export const ROOM_FOR = { blocks: { loose: 1024, chips: 64, cloud: 32 }, releases: 256, stirs: 32, places: 1024, clouds: 12 } as const;

export interface Written {
	releases: Float32Array;
	stirs: Float32Array;
	places: Float32Array;
	/** whose each block is */
	blocks: Record<As, number[]>;
	/** the populations, and where each begins among its like */
	all: Population[];
	first: number[];
	/** which parcels make a cloud, and the numbers of the first release among them; `rises`: whether it is drawn out upward */
	clouds: { rises: boolean; first: number; count: number; words: number[] }[];
}

/** `there`: what goes on just now; `ahead`: the middle of what hangs all round the one who looks, by how far off it is; `forms`: where an event's shapes begin among all (Held.ts). */
export function written( there: readonly Happening[], fine: Fine, ahead: ( off: number ) => Vec, forms: ( h: Happening ) => number = () => 0 ): Written {

	const all: Population[] = [], stirs: number[] = [], places: number[] = [], groups: { stuff: unknown; at: Vec; rises: boolean; of: number[] }[] = [];
	for ( const h of there ) {

		const one = populations( h, fine, all.length, places.length / 8, forms( h ) ), { at, when, until, size = 1, toward: up = [ 0, 1, 0 ], kind } = h, root = Math.sqrt( size );
		if ( all.length + one.length > ROOM_FOR.releases ) break;
		one.forEach( ( p, i ) => {

			if ( p.as !== 'cloud' ) return;
			// (all of an event's dust of one kind is one cloud: what lands stirs up more of the same)
			const same = groups.find( ( g ) => g.stuff === p.stuff && g.at === at );
			if ( same ) same.of.push( all.length + i );
			else groups.push( { stuff: p.stuff, at, rises: kind.stirs?.some( ( s ) => s.held ) ?? false, of: [ all.length + i ] } );

		} );
		all.push( ...one );
		for ( const { at: from, wide, light } of h.places ?? [] ) places.push( ...from, wide, ...light, 0 );
		for ( const { wide, push = 0, rise = 0, whirl = 0, rough = 0.4, lasts, held, after = 0, over = 0 } of kind.stirs ?? [] ) stirs.push(
			...at.map( ( v, a ) => v + up[ a ] * over * size ), wide * size, ...up, when + after * root, push * root, rise * root, whirl * root, rough, lasts * root, held ? until ?? 1e9 : 0, 0, 0,
		);

	}
	// each population in blocks of its own, a cloud's one after another
	const blocks: Written[ 'blocks' ] = { loose: [], chips: [], cloud: [] }, first = new Array<number>( all.length ).fill( 0 );
	const lay = ( i: number ) => {

		const { as, many } = all[ i ], own = blocks[ as ], n = Math.ceil( many / BLOCK );
		if ( own.length + n > ROOM_FOR.blocks[ as ] ) {

			all[ i ].many = 0;
			return;

		}
		first[ i ] = own.length * BLOCK;
		own.push( ...new Array<number>( n ).fill( i ) );

	};
	all.forEach( ( p, i ) => { if ( p.as !== 'cloud' ) lay( i ); } );
	const clouds = groups.slice( 0, ROOM_FOR.clouds ).map( ( { rises, of } ) => {

		of.forEach( lay );
		return { rises, first: first[ of[ 0 ] ], count: of.reduce( ( n, i ) => n + Math.ceil( all[ i ].many / BLOCK ) * BLOCK, 0 ), words: all[ of[ 0 ] ].words };

	} );
	const releases = new Float32Array( Math.max( all.length, 1 ) * WORDS ), whole = new Uint32Array( releases.buffer ), signed = new Int32Array( releases.buffer );
	all.forEach( ( { words, many, each, seed, clan, parent }, i ) => {

		const at = i * WORDS;
		releases.set( words, at );
		if ( words[ PARENT + 1 ] === ROOM ) releases.set( ahead( Math.hypot( words[ 0 ], words[ 1 ], words[ 2 ] ) ), at );
		whole.set( [ seed >>> 0, first[ i ], many, each ], at + WHOLE );
		signed[ at + PARENT ] = parent;
		whole.set( words.slice( PARENT + 1, PARENT + 4 ), at + PARENT + 1 );
		whole[ at + CLAN ] = clan;
		whole.set( words.slice( FORMED, FORMED + 2 ), at + FORMED );

	} );
	return { releases, stirs: Float32Array.from( stirs.slice( 0, ROOM_FOR.stirs * 16 ) ), places: Float32Array.from( places.slice( 0, ROOM_FOR.places * 8 ) ), blocks, all, first, clouds };

}
