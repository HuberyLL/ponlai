// Filling the steads of a building ( Steads.ts ) with what grows there, by two numbers: how much there is, and how far it
// is left to itself.
//
// What a plant asks for is said in a few numbers, its character: how deep a soil, how much sun, how wet, how much room;
// whether it stands, covers, hangs or climbs; whether one plants it or it comes by itself. Which plant that is, this
// file never knows. Every stead then draws lots, and a plant that suits it grows there once there is more of the green
// than its lot: with more, new ones come and those that were there get larger, but none moves.
//
// Tended, one kind stands with its own in drifts, as a gardener sets them out, close and all near one size, only where
// a bed was made. Left to itself nothing keeps to the beds: each sort comes up wherever it can live, old ones between
// seedlings, more in a damp corner than out on the open, and a stem that comes out of a wall turns up to the light.
import { noise3 } from '../../util/noise.ts';
import { type Vec, along, cross, squareTo, unit } from '../../vegetation/grown/Axis.ts';
import type { Crept } from './Crept.ts';
import { type SoilBed, type Stead, type Steads, lotAt } from './Steads.ts';

/** From, up to. */
export type Reach = readonly [ number, number ];
export interface PlantCharacter {
	of: string;
	/** a tree or a shrub or a herb stands; grass and moss cover; what hangs falls over an edge; what climbs covers what a climber has crept over */
	grows: 'tree' | 'shrub' | 'herb' | 'cover' | 'hangs' | 'climbs';
	/** how high it is and how far it reaches to a side, metres, as it is drawn */
	high: number;
	broad: number;
	/** how many times as large it may stand there */
	sizes: Reach;
	/** the least soil it lives in at its largest, metres; what lives in a joint asks for next to none */
	soil: number;
	sun: Reach;
	wet: Reach;
	/** 0: nobody plants it; 1: it never comes by itself; between: both */
	tended: number;
	/** how often it is chosen against others that suit as well */
	share?: number;
	/** what it is good for, for a bed that asks: words */
	kinds?: string;
	/** how close one stands to the next, times what it reaches to a side ( 1.5 ) */
	apart?: number;
	/** the climates it lives in: words, the caller's own; all of them if none is said */
	lives?: string;
	/** how many different ones of it there are */
	seeds?: number;
	/** it keeps to what it grows on instead of standing up: a carpet on a slope */
	lies?: boolean;
	/** it lives on steep faces too, in a joint or a pocket */
	clings?: boolean;
}
/** One plant: which, which of its kind, where its foot is, two of its own axes ( the way it faces and the way it stands ), how many times as large as it is drawn. */
export interface PlantPut { of: string; seed: number; at: Vec; x: Vec; y: Vec; size: number }
export interface Planting {
	/** how much grows, 0 to 1 */
	much: number;
	/** 0: tended; 1: left to itself */
	wild: number;
	seed?: number;
	beds?: readonly SoilBed[];
	/** the climate of the place: only what lives in it is planted there or comes by itself */
	climate?: string;
	/** how much larger than a stride a drift of one kind is, metres */
	drift?: number;
	/** how close all of it stands, 1 as said */
	close?: number;
	/** how much of a layer there is, against as much as there can be: what is less than 1 stands in groups with room between them, 0 is none */
	layers?: Readonly<Partial<Record<PlantCharacter[ 'grows' ], number>>>;
	/** where nothing is to stand: before a window, on a way. 1: nothing, 0: all */
	kept?: ( at: Readonly<Vec>, high: number ) => boolean;
}

/** 1 within, less the further out, 0 at `soft` past an end. */
const suits = ( v: number, [ a, b ]: Reach, soft: number ): number => Math.max( 0, Math.min( 1, 1 - ( v < a ? a - v : v > b ? v - b : 0 ) / soft ) );
const smooth = ( a: number, b: number, v: number ): number => { const t = Math.max( 0, Math.min( 1, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** Whether a plant lives in a climate, or in one of several. */
export const livesIn = ( { lives }: Pick<PlantCharacter, 'lives'>, climate?: string ): boolean => ! climate || ! lives || climate.split( ' ' ).some( ( c ) => lives.split( ' ' ).includes( c ) );

/** How well a stead suits a plant, 0 to 1. */
export function fits( s: Stead, c: PlantCharacter, wild: number, bed?: SoilBed ): number {

	// ( in the pockets of a wet cloth even what never climbs a rock is planted )
	const steep = s.out[ 1 ] < 0.6, pocket = s.on === 'felt' && c.high * c.sizes[ 0 ] < 0.6;
	if ( s.gap || steep && ! c.clings && ! c.lies && ! pocket ) return 0;
	if ( s.on === 'wires' ) return 0;
	// ( what is planted keeps to its beds; what comes by itself comes to them too once nobody weeds )
	const planted = s.meant ? ( c.tended > 0 ? Math.min( 1, 1.6 * c.tended ) * ( 1 - 0.75 * smooth( 0.4, 1, wild ) * c.tended ) : smooth( 0.25, 0.7, wild ) ) : smooth( 0.1, 0.75, wild ) * ( 1 - c.tended );
	if ( planted <= 0 ) return 0;
	if ( s.meant && bed?.kinds && wild < 0.6 && ! bed.kinds.split( ' ' ).some( ( k ) => k === c.of || c.kinds?.split( ' ' ).includes( k ) ) ) return 0;
	const soil = pocket ? 1 : Math.min( 1, ( s.soil + ( s.on === 'wall' || s.on === 'body' ? 0.02 * wild : 0 ) ) / Math.max( 0.004, c.soil * c.sizes[ 0 ] ) ), room = Math.min( 1, s.room / Math.max( 0.05, 0.8 * c.high * c.sizes[ 0 ] ) );
	if ( soil < 0.7 || room < 0.7 ) return 0;
	return planted * suits( s.sun, c.sun, 0.35 ) * suits( Math.max( s.wet, s.meant && wild < 0.5 ? 0.5 : 0 ), c.wet, 0.35 ) * suits( s.sky, [ 0.12, 1 ], 0.12 );

}

/** What stands already, by where: how far the next must keep. */
class Spacing {

	private readonly cells = new Map<string, Array<readonly [ Readonly<Vec>, number ]>>();
	private readonly cell: number;
	constructor( cell: number ) { this.cell = Math.max( 0.05, cell ); }
	private key( p: Readonly<Vec>, a = 0, b = 0, c = 0 ): string { return `${ Math.floor( p[ 0 ] / this.cell ) + a } ${ Math.floor( p[ 1 ] / this.cell ) + b } ${ Math.floor( p[ 2 ] / this.cell ) + c }`; }
	/** Whether there is room for one that keeps so far. */
	free( p: Readonly<Vec>, r: number ): boolean {

		for ( let a = - 1; a < 2; a ++ ) for ( let b = - 1; b < 2; b ++ ) for ( let c = - 1; c < 2; c ++ ) for ( const [ q, t ] of this.cells.get( this.key( p, a, b, c ) ) ?? [] ) if ( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) < ( r + t ) / 2 ) return false;
		return true;

	}
	add( p: Readonly<Vec>, r: number ): void { const k = this.key( p ), has = this.cells.get( k ); if ( has ) has.push( [ p, r ] ); else this.cells.set( k, [ [ p, r ] ] ); }

}

const LAYERS = [ 'tree', 'shrub', 'herb', 'cover', 'hangs' ] as const;
/** How much of its layer the steads hold when there is as much as can be. */
const FULL = { tree: 0.8, shrub: 0.85, herb: 0.9, cover: 1, hangs: 0.9 } as const;

/** Where a wall or a pavement has let a seed in: in few places, several joints side by side, most where water runs; the rest of it is shut and stays bare. */
const opened = ( s: Stead, [ x, y, z ]: Readonly<Vec>, seed: number ): number => s.meant ? 1 : s.on === 'floor' && s.soil < 0.1 ? 0.7 * smooth( 0.02, 0.4, noise3( x / 2.4 + seed, y / 2, z / 2.4 ) + 0.5 * noise3( x / 0.6, y + seed, z / 0.6 ) ) : s.out[ 1 ] > 0.6 || s.on !== 'wall' && s.on !== 'body' ? 1 : 0.6 * smooth( 0.22, 0.6, noise3( x / 1.3 + seed, y / 2.2, z / 1.3 ) + 0.5 * noise3( x / 0.4, y / 0.5 + seed, z / 0.4 ) + 0.5 * ( s.wet - 0.55 ) );

/** Everything that stands, covers and hangs on the steads of a building. */
export function plantedOn( { all }: Pick<Steads, 'all'>, every: readonly PlantCharacter[], { much, wild, seed = 1, beds = [], climate, drift = 1.6, close = 1, layers = {}, kept }: Planting ): PlantPut[] {

	const characters = every.filter( ( c ) => livesIn( c, climate ) ), out: PlantPut[] = [], trunks = new Spacing( 1.2 );
	LAYERS.forEach( ( layer, l ) => {

		const known = characters.filter( ( c ) => c.grows === layer );
		const part = layers[ layer ] ?? 1;
		if ( ! known.length || part <= 0 ) return;
		const widest = Math.max( ...known.map( ( c ) => ( c.apart ?? 1.5 ) * c.broad * c.sizes[ 1 ] ) ), spacing = new Spacing( widest / close ), draws: Array<{ s: Stead; c: PlantCharacter; lot: number; fit: number; at: Vec }> = [];
		all.forEach( ( s ) => {

			if ( s.sky <= 0 || layer === 'hangs' && ! s.edge ) return;
			const bed = s.bed === undefined ? undefined : beds[ s.bed ];
			if ( layer === 'hangs' && ( bed?.fringe || bed?.over && ! bed.over.length ) ) return;
			// ( a stead is broader than a tuft of grass: it draws again for each that has room on it )
			const some = known.map( ( c ) => [ c, fits( s, c, wild, bed ) ] as const ).filter( ( [ , f ] ) => f > 0.02 );
			if ( ! some.length ) return;
			const least = Math.min( ...some.map( ( [ c ] ) => ( c.apart ?? 1.5 ) * c.broad * c.sizes[ 0 ] ) ) / close, n = layer === 'tree' ? 1 : Math.max( 1, Math.min( 12, Math.round( 1.4 * ( s.size / Math.max( 0.05, least ) ) ** ( layer === 'hangs' ? 1 : 2 ) ) ) );
			for ( let k = 0; k < n; k ++ ) {

				const own = lotAt( s.at, 100 * l + 7 * k + seed ), across = cross( s.up, s.out ), a = ( lotAt( s.at, 100 * l + 7 * k + 1 + seed ) - 0.5 ) * s.size, b = ( lotAt( s.at, 100 * l + 7 * k + 2 + seed ) - 0.5 ) * s.size, at = n > 1 || layer !== 'tree' ? along( along( s.at, across, a ), s.up, b ) : s.at;
				// ( a gardener's drifts are broad, what sows itself stands mixed )
				let best = some[ 0 ][ 0 ], most = - Infinity, fit = 0;
				some.forEach( ( [ c, f ], j ) => {

					// ( on an upright cloth they lie aslant, as its gardeners draw them )
					const q = known.indexOf( c ), slant = s.on === 'felt' ? 0.55 * at[ 1 ] : 0, field = noise3( ( at[ 0 ] + slant ) / drift + 17.3 * q, at[ 1 ] / ( slant ? 1.7 * drift : drift ) + 5.1 * seed, ( at[ 2 ] + slant ) / drift + 9.7 * l ), lot = lotAt( at, 31 * j + 3 + seed ), v = f * ( c.share ?? 1 ) * Math.exp( ( 1 - 0.8 * wild ) * 4.6 * field + ( 0.15 + 0.85 * wild ) * 1.6 * ( lot - 0.5 ) );
					if ( v > most ) { most = v; best = c; fit = f; }

				} );
				draws.push( { s, c: best, lot: own, fit, at } );

			}

		} );
		draws.sort( ( a, b ) => a.lot - b.lot );
		for ( const { s, c, lot, fit, at } of draws ) {

			const bed = s.bed === undefined ? undefined : beds[ s.bed ], groups = part < 1 ? smooth( - 0.12, 0.12, 0.5 * noise3( at[ 0 ] / ( 1.3 * drift ) + 41 * l, at[ 1 ] / ( 1.3 * drift ) + seed, at[ 2 ] / ( 1.3 * drift ) ) + 0.7 * ( part - 0.5 ) ) : 1, holds = fit * groups * opened( s, at, seed ) * FULL[ layer ] * ( s.meant ? 1 : Math.min( 1, 0.25 + 0.9 * s.wet ) ), late = much * holds - lot;
			if ( late <= 0 || much < ( bed?.need ?? 0 ) || bed?.hedge && wild < 0.35 && layer !== 'cover' ) continue;
			// ( the first to come are the largest where nobody sets them out; in a bed they were all bought at one size )
			const grown = Math.min( 1, late / 0.45 ), chance = lotAt( at, 11 + seed ), t = wild * ( 0.15 + 0.85 * grown ) * chance ** 0.7 + ( 1 - wild ) * ( 0.45 + 0.55 * chance ), roomy = Math.min( 1, ( s.soil + 0.03 ) / Math.max( 0.004, c.soil * c.sizes[ 1 ] ) ), size = Math.min( c.sizes[ 0 ] + ( c.sizes[ 1 ] - c.sizes[ 0 ] ) * t * ( s.on === 'felt' ? 1 : roomy ), Math.max( c.sizes[ 0 ], s.room / c.high ) ), keep = ( c.apart ?? 1.5 ) * c.broad * size / close;
			if ( ! spacing.free( at, keep ) || kept?.( at, c.high * size ) ) continue;
			if ( layer !== 'cover' && layer !== 'hangs' ) { if ( ! trunks.free( at, layer === 'tree' ? 0.5 : 0.2 ) ) continue; if ( layer === 'tree' ) trunks.add( at, 0.7 ); }
			spacing.add( at, keep );
			out.push( stood( s, c, at, size, wild, seed ) );

		}

	} );
	for ( const bed of beds ) if ( bed.fringe && much >= ( bed.need ?? 0 ) ) out.push( ...fringed( bed, characters, { much, wild, seed } ) );
	return out;

}

/** The curtain along the edge of a bed: one plant beside the next, in tresses of different length, torn where it is left to itself. */
function fringed( { ring, foot, high, over = ring.map( ( _, i ) => i ), kinds, fringe = 0.3 }: SoilBed, characters: readonly PlantCharacter[], { much, wild, seed }: Required<Pick<Planting, 'much' | 'wild' | 'seed'>> ): PlantPut[] {

	const out: PlantPut[] = [], words = kinds?.split( ' ' ) ?? [], known = characters.filter( ( c ) => c.grows === 'hangs' ), c = known.find( ( o ) => words.includes( o.of ) ) ?? known[ 0 ], turn = ring.reduce( ( t, p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) > 0 ? 1 : - 1;
	if ( ! c ) return out;
	for ( const i of over ) {

		const a = ring[ i ], b = ring[ ( i + 1 ) % ring.length ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), x = ( b[ 0 ] - a[ 0 ] ) / l, z = ( b[ 1 ] - a[ 1 ] ) / l, way: Vec = [ z * turn, 0, - x * turn ], n = Math.max( 1, Math.round( l / fringe ) );
		for ( let k = 0; k < n; k ++ ) {

			const t = ( k + 0.5 ) * l / n, at: Vec = [ a[ 0 ] + x * t + way[ 0 ] * 0.03, foot + high, a[ 1 ] + z * t + way[ 2 ] * 0.03 ], tress = 0.5 + 0.5 * noise3( at[ 0 ] / 0.9 + seed, at[ 1 ] / 3, at[ 2 ] / 0.9 ), lot = lotAt( at, 81 + seed ), e = 0.9 * ( lotAt( at, 82 ) - 0.5 );
			if ( lot > much * ( 1 - 0.6 * wild * ( 1 - tress ) ) + 0.05 ) continue;
			out.push( { of: c.of, seed: 1 + Math.floor( lotAt( at, 83 ) * ( c.seeds ?? 3 ) ), at, x: unit( [ way[ 0 ] + e * x, 0, way[ 2 ] + e * z ] ), y: [ 0, 1, 0 ], size: c.sizes[ 1 ] * ( 0.65 + 0.7 * tress ) * ( 0.8 + 0.4 * lotAt( at, 84 ) ) * ( 0.7 + 0.5 * wild ) } );

		}

	}
	return out;

}

/** How one stands: upright however its foot lies, a little to the light and never quite straight; what lies keeps to its ground; what hangs looks out over the drop. */
function stood( s: Stead, c: PlantCharacter, at: Vec, size: number, wild: number, seed: number ): PlantPut {

	const a = 2 * Math.PI * lotAt( at, 21 + seed ), b = 2 * Math.PI * lotAt( at, 22 + seed ), n = 1 + Math.floor( lotAt( at, 23 + seed ) * ( c.seeds ?? 3 ) ), side: Vec = [ Math.cos( a ), 0, Math.sin( a ) ];
	if ( c.grows === 'hangs' && s.edge ) { const way = unit( [ s.edge[ 0 ] + 0.35 * Math.cos( b ), 0, s.edge[ 2 ] + 0.35 * Math.sin( b ) ] ); return { of: c.of, seed: n, at: along( at, s.edge, 0.3 * s.size ), x: way, y: [ 0, 1, 0 ], size }; }
	if ( c.lies ) return { of: c.of, seed: n, at, x: s.out[ 1 ] > 0.985 ? squareTo( side, s.out ) : unit( along( [ - s.up[ 0 ], - s.up[ 1 ], - s.up[ 2 ] ], cross( s.up, s.out ), 0.7 * ( lotAt( at, 24 ) - 0.5 ) ) ), y: s.out, size };
	const steep = Math.max( 0, 1 - s.out[ 1 ] ), lean = ( 0.03 + 0.1 * wild ) * ( 0.4 + lotAt( at, 25 ) ), up = unit( [ s.out[ 0 ] * 0.75 * steep + lean * Math.cos( b ) - ( s.nook ? 0.12 * s.nook[ 0 ] : 0 ), 1 - 0.35 * steep, s.out[ 2 ] * 0.75 * steep + lean * Math.sin( b ) - ( s.nook ? 0.12 * s.nook[ 2 ] : 0 ) ] );
	return { of: c.of, seed: n, at, x: squareTo( side, up ), y: up, size };

}

/** The leaves of a climber over all it has crept over: patches that hang down the wall, small and few at the tips, one over the next where it is old. `thick`: how close they lie. */
export function cladInLeaves( all: readonly Stead[], cover: readonly Crept[], c: PlantCharacter, { wild = 0.5, thick = 1, seed = 1 }: { wild?: number; thick?: number; seed?: number } = {} ): PlantPut[] {

	const out: PlantPut[] = [];
	for ( const { stead, old, way } of cover ) {

		const s = all[ stead ], n = Math.max( 1, Math.round( thick * ( s.size / ( ( c.apart ?? 1.5 ) * c.broad ) ) ** 2 ) ), across = cross( s.up, s.out );
		if ( s.sky < 0.03 ) continue;
		for ( let k = 0; k < n; k ++ ) {

			// ( gaps where the wall is dry and at the ends, bare stems near the foot of an old one )
			const at = along( along( s.at, across, ( lotAt( s.at, 41 + 3 * k + seed ) - 0.5 ) * s.size ), s.up, ( lotAt( s.at, 42 + 3 * k + seed ) - 0.5 ) * s.size ), bare = noise3( 0.8 * at[ 0 ] + seed, 0.8 * at[ 1 ], 0.8 * at[ 2 ] ), lot = lotAt( at, 43 );
			if ( lot > ( 0.08 + 2.1 * old ** 0.85 ) * ( 0.9 + 0.55 * bare ) * ( old > 0.94 ? 0.5 : 1 ) ) continue;
			const down: Vec = Math.abs( s.out[ 1 ] ) > 0.9 ? squareTo( [ way[ 0 ] + 1e-3, 0, way[ 2 ] ], s.out ) : unit( along( [ - s.up[ 0 ], - s.up[ 1 ], - s.up[ 2 ] ], across, 1.1 * ( lotAt( at, 44 ) - 0.5 ) ) ), size = c.sizes[ 0 ] + ( c.sizes[ 1 ] - c.sizes[ 0 ] ) * Math.min( 1, 1.5 * old ) * ( 0.35 + 0.65 * lotAt( at, 45 ) );
			// ( an old one stands off the wall in pillows )
			out.push( { of: c.of, seed: 1 + Math.floor( lotAt( at, 46 ) * ( c.seeds ?? 3 ) ), at: along( at, s.out, Math.max( 0, old - 0.35 ) * ( 0.06 + 0.12 * wild ) * lotAt( at, 47 ) ), x: down, y: s.out, size } );

		}

	}
	return out;

}
