// What sounds in the land by itself, for an ear at a place: the wind, the leaves it goes through, rain, rivers, the surf, thunder. It follows from
// what the world knows of its land and its weather, so nothing is set down by hand and what is heard is what is seen. This says what sounds where and
// by how many decibels more or less than on a usual day; what that is like to hear is the game's to say, and how it comes to the ear the sound system's.
//
// A river and a shore are no single places: they are told as many, each with its share, and the sound system adds them up.
import { seenFromAbove } from '../land/above.ts';
import { RIVER_PIECE } from '../land/rivers.ts';
import type { Vec } from '../maths.ts';
import type { OpenWorld } from '../World.ts';

export interface Lies { at: Vec; much: number }
/** `places`: null: all round the ear. `lift`: decibels over a usual day's; - Infinity: nothing of it */
export interface Sounds { lift: number; places: readonly Lies[] | null }
/** `wind`: a fresh breeze at the ear; `rush`: the air that goes by one who flies, at 15 m/s; `leaves`: 400 m² of a wood in that breeze; `rain`: a downpour on open ground; `onLeaves`: 400 m² of crowns in one; `drips`: what falls from them afterwards; `river`: 3 m of a brook 4 m wide that falls 3 cm in each; `surf`: 10 m of a shore */
export type Kind = 'wind' | 'rush' | 'leaves' | 'rain' | 'onLeaves' | 'drips' | 'river' | 'surf';
export type Under = 'turf' | 'litter' | 'sand' | 'wet' | 'pebbles' | 'stone' | 'water';
/** What an ear is told of a picture's moment ( guests/Guest.ts ). */
interface Now { time: number; step: number; wind: Vec }

/** the wind of a usual day, and how fast one flies for `rush`, metres a second; by how many decibels ten times as strong a wind is louder: at an ear, and in leaves */
const BREEZE = 3.2, FLIES = 15, LOUDER = { ear: 50, leaves: 35 };
/** the loudest that the air gets at an ear, over what it usually is: past that it is no wind but a storm of noise, decibels */
const MOST = 45;
/** the air that goes by one who flies nears this much over what it is at FLIES: one flies for long, and a true roar would leave nothing else to hear, decibels */
const ROARS = 32;
/** what part of the wind is left in the midst of a wood, and how much of it is added for each time one is twice as high */
const SHELTERED = 0.35, HIGHER = 0.1;
/** the crowns that are asked for: how far round the ear, in so many directions, metres; how high they are; and the ground that `much` 1 stands for, m² */
const RINGS = [ 5, 16, 42, 95 ], ROUND = 6, CROWN = 8, GROVE = 400;
/** a river is asked for so far off, by squares so wide, and of so many pieces; the one that `much` 1 stands for: how long it is, half its width, and how far it falls for each metre along */
const HEARS = 320, SQUARE = 64, PIECES = 28, BROOK = { long: 3, half: 2, falls: 0.03 };
/** the shore is looked for in so many directions, at such distances, metres; and how much of it `much` 1 stands for */
const SHORES = 16, OUT = [ 2, 6, 14, 30, 60, 110, 200, 380, 650 ], SHORE = 10;
/** after so many metres what lies round about is looked for anew */
const ANEW = 3;
/** the land that throws a sound back: how far off it is asked for, metres */
const VALLEY = [ 45, 100, 200, 400, 800, 1300 ], SIDES = 12;
/** what stands between two places: how finely the ground is asked for, at how many places at the most, and by how much it may stand over the straight line, for the maps are coarse, metres */
const FINE = 6, ASKED = 28, OVER = 0.8;

/** As it is where it is small, and never over `most`. */
const nears = ( v: number, most: number ): number => v <= 0 ? v : most * ( 1 - Math.exp( - v / most ) );
const step = ( a: number, b: number, v: number ): number => { const t = Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

export class Surroundings {

	readonly told: Readonly<Record<Kind, Sounds>> = { wind: none(), rush: none(), leaves: none(), rain: none(), onLeaves: none(), drips: none(), river: none(), surf: none() };
	/** what the land throws back of a sound, 0 to 1: the trunks close by, and the sides of a valley */
	readonly echoes = { near: 0, far: 0 };
	private at: Vec | null = null;
	private last: Vec | null = null;
	private wooded = 0;
	private speed = 0;
	private struck = - 1;
	private readonly squares = new Map<number, number[]>();

	private readonly world: Pick<OpenWorld, 'from' | 'cooked' | 'sky' | 'tiles' | 'things'>;

	constructor( world: Pick<OpenWorld, 'from' | 'cooked' | 'sky' | 'tiles' | 'things'> ) {

		this.world = world;
		const { from: { rivers } } = world;
		for ( let o = 0; o < rivers.length; o += RIVER_PIECE ) {

			const key = keyOf( Math.floor( rivers[ o ] / SQUARE ), Math.floor( rivers[ o + 2 ] / SQUARE ) ), list = this.squares.get( key );
			if ( list ) list.push( o ); else this.squares.set( key, [ o ] );

		}

	}

	private get sea(): number { return this.world.cooked.sea ?? - Infinity; }

	private above( x: number, z: number ): ReturnType<typeof seenFromAbove> { return seenFromAbove( this.world.from, this.world.cooked.size, x, z ); }

	/** Goes on to a picture's moment, for an ear at a place. */
	hear( ear: Vec, { step: gone, wind }: Now ): void {

		const { told, world: { sky }, last } = this, moved = last && gone > 0 ? [ 0, 1, 2 ].map( ( k ) => ( ear[ k ] - last[ k ] ) / gone ) : [ 0, 0, 0 ], own = Math.hypot( ...moved );
		this.last = [ ...ear ];
		if ( ! this.at || Math.hypot( ear[ 0 ] - this.at[ 0 ], ear[ 1 ] - this.at[ 1 ], ear[ 2 ] - this.at[ 2 ] ) > ANEW ) this.look( ear );
		// ( who has leapt did not fly there )
		this.speed += ( ( own > 4000 ? 0 : own ) - this.speed ) * Math.min( 1, gone / 0.25 );
		const over = Math.max( 1, ear[ 1 ] - Math.max( this.sea, this.above( ear[ 0 ], ear[ 2 ] ).high ) ), blows = Math.hypot( ...wind ), among = this.wooded * step( CROWN * 2, CROWN, over ), here = blows * ( 1 - ( 1 - SHELTERED ) * among ) * ( 1 + HIGHER * Math.log2( Math.max( 1, over / 2 ) ) );
		const louder = ( speed: number, usual: number, by: number ): number => Math.min( MOST, by * Math.log10( Math.max( speed, 1e-3 ) / usual ) ), { hard, drips } = sky.rains;
		told.wind.lift = louder( here, BREEZE, LOUDER.ear );
		told.rush.lift = this.speed > 6 ? nears( LOUDER.ear * Math.log10( this.speed / FLIES ), ROARS ) : - Infinity;
		told.leaves.lift = louder( blows, BREEZE, LOUDER.leaves );
		told.rain.lift = hard > 0.004 ? 14 * Math.log10( hard ) - 6 * among : - Infinity;
		told.onLeaves.lift = hard > 0.004 ? 14 * Math.log10( hard ) : - Infinity;
		told.drips.lift = drips > 0.01 ? 10 * Math.log10( drips ) : - Infinity;
		told.river.lift = told.surf.lift = 0;

	}

	/** Looks round anew for all that lies at places. */
	private look( ear: Vec ): void {

		const { told, echoes, sea } = this, [ x, , z ] = this.at = [ ...ear ], woods: Lies[] = [];
		const below = this.above( x, z );
		this.wooded = below.wooded;
		RINGS.forEach( ( far, r ) => {

			const inner = r ? ( RINGS[ r - 1 ] + far ) / 2 : 0, outer = r + 1 < RINGS.length ? ( far + RINGS[ r + 1 ] ) / 2 : far * 1.3, ground = Math.PI * ( outer * outer - inner * inner ) / ROUND;
			for ( let k = 0; k < ROUND; k ++ ) {

				const a = ( k + 0.5 * ( r % 2 ) ) / ROUND * 2 * Math.PI, px = x + Math.cos( a ) * far, pz = z + Math.sin( a ) * far, { wooded, high } = this.above( px, pz );
				if ( wooded > 0.05 ) woods.push( { at: [ px, high + CROWN, pz ], much: wooded * ground / GROVE } );

			}

		} );
		told.leaves.places = told.onLeaves.places = told.drips.places = woods;
		told.river.places = this.rivers( x, z );
		told.surf.places = sea > - 1e4 ? this.shore( x, z ) : [];
		let high = 0;
		for ( let k = 0; k < SIDES; k ++ ) {

			const a = k / SIDES * 2 * Math.PI;
			high += step( 0.04, 0.5, Math.max( ...VALLEY.map( ( far ) => ( this.above( x + Math.cos( a ) * far, z + Math.sin( a ) * far ).high - ear[ 1 ] ) / far ) ) ) / SIDES;

		}
		// ( trunks throw a sound back to who is among them, not to who flies over them )
		echoes.near = this.wooded * step( CROWN * 3, CROWN, ear[ 1 ] - below.high );
		echoes.far = Math.min( 1, 0.06 + 1.2 * high );

	}

	/** The pieces of the rivers round about that are heard most. */
	private rivers( x: number, z: number ): Lies[] {

		const { squares, world: { from: { rivers: p } } } = this, reach = Math.ceil( HEARS / SQUARE ), i = Math.floor( x / SQUARE ), j = Math.floor( z / SQUARE ), all: ( Lies & { heard: number } )[] = [];
		for ( let b = j - reach; b <= j + reach; b ++ ) for ( let a = i - reach; a <= i + reach; a ++ ) for ( const o of squares.get( keyOf( a, b ) ) ?? [] ) {

			const at: Vec = [ ( p[ o ] + p[ o + 4 ] ) / 2, ( p[ o + 1 ] + p[ o + 5 ] ) / 2, ( p[ o + 2 ] + p[ o + 6 ] ) / 2 ], long = Math.hypot( p[ o + 4 ] - p[ o ], p[ o + 6 ] - p[ o + 2 ] ), half = ( p[ o + 3 ] + p[ o + 7 ] ) / 2, falls = Math.abs( p[ o + 5 ] - p[ o + 1 ] ) / Math.max( long, 0.1 );
			// ( what sounds is the water's fall: how much of it comes down how far )
			const much = long / BROOK.long * ( half / BROOK.half ) ** 2 * Math.min( 12, Math.max( 0.12, falls / BROOK.falls ) ), far = Math.hypot( at[ 0 ] - x, at[ 2 ] - z );
			if ( far < HEARS ) all.push( { at, much, heard: much / ( 3 + far ) ** 2 } );

		}
		return all.sort( ( a, b ) => b.heard - a.heard ).slice( 0, PIECES );

	}

	/** Where the shore lies, in each direction the nearest of it. */
	private shore( x: number, z: number ): Lies[] {

		const { sea } = this, dry = ( px: number, pz: number ): boolean => this.above( px, pz ).high > sea, here = dry( x, z ), out: Lies[] = [];
		for ( let k = 0; k < SHORES; k ++ ) {

			const a = k / SHORES * 2 * Math.PI, c = Math.cos( a ), s = Math.sin( a ), n = OUT.findIndex( ( far ) => dry( x + c * far, z + s * far ) !== here );
			if ( n < 0 ) continue;
			let near = n ? OUT[ n - 1 ] : 0, far = OUT[ n ];
			for ( let t = 0; t < 5; t ++ ) { const mid = ( near + far ) / 2; if ( dry( x + c * mid, z + s * mid ) === here ) near = mid; else far = mid; }
			out.push( { at: [ x + c * far, sea, z + s * far ], much: Math.max( far, 2 ) * 2 * Math.PI / SHORES / SHORE } );

		}
		return out;

	}

	/** By how many metres the way over the ground that stands between two places is longer than the straight one. */
	readonly detour = ( a: Vec, b: Vec ): number => {

		const far = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), many = Math.min( ASKED, Math.floor( far / FINE ) ), straight = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] );
		let most = 0;
		for ( let k = 1; k < many; k ++ ) {

			const t = k / many, x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, z = a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, high = this.above( x, z ).high - OVER;
			if ( high > a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ) most = Math.max( most, Math.hypot( far * t, high - a[ 1 ] ) + Math.hypot( far * ( 1 - t ), high - b[ 1 ] ) - straight );

		}
		return most;

	};

	/** What one treads on there, y the height of the foot: as the ground is painted ( land/shares.wgsl ), but for how its edges wander. */
	readonly underfoot = ( x: number, y: number, z: number ): Under => {

		const { world: { things, tiles }, squares, sea } = this, { wooded, steep, high } = this.above( x, z ), over = y - sea;
		if ( over < 0.05 ) return 'water';
		const p = this.world.from.rivers, i = Math.floor( x / SQUARE ), j = Math.floor( z / SQUARE );
		let bank = false;
		for ( let b = j - 1; b <= j + 1; b ++ ) for ( let a = i - 1; a <= i + 1; a ++ ) for ( const o of squares.get( keyOf( a, b ) ) ?? [] ) {

			const dx = p[ o + 4 ] - p[ o ], dz = p[ o + 6 ] - p[ o + 2 ], t = Math.min( 1, Math.max( 0, ( ( x - p[ o ] ) * dx + ( z - p[ o + 2 ] ) * dz ) / Math.max( dx * dx + dz * dz, 1e-6 ) ) );
			const far = Math.hypot( p[ o ] + dx * t - x, p[ o + 2 ] + dz * t - z ), half = p[ o + 3 ] + ( p[ o + 7 ] - p[ o + 3 ] ) * t;
			if ( far < half && y < p[ o + 1 ] + ( p[ o + 5 ] - p[ o + 1 ] ) * t + 0.02 ) return 'water';
			bank ||= far < half + 1.2;

		}
		if ( bank ) return 'pebbles';
		const stone = things.stoneAt( x, z, y + 0.3 );
		if ( ( stone !== null && stone > ( tiles.highAt( x, z ) ?? high ) + 0.05 ) || steep > 0.75 ) return 'stone';
		return over < 0.5 ? 'wet' : over < 2.6 ? 'sand' : wooded > 0.5 ? 'litter' : 'turf';

	};

	/** What a place is like, for what lives there: how high over the sea, how much of a wood, how steep. */
	readonly like = ( x: number, z: number ): { high: number; over: number; wooded: number } => { const { high, wooded } = this.above( x, z ); return { high, over: high - this.sea, wooded }; };

	/** A stroke of lightning that has begun to burn since this was last asked: places along it. */
	strikes(): readonly Vec[] | null {

		const stroke = this.world.sky.lightning;
		if ( ! stroke || stroke.id === this.struck ) return null;
		this.struck = stroke.id;
		return stroke.along.map( ( [ x, y, z ] ) => [ x, y + Math.max( this.sea, 0 ), z ] );

	}

}

const none = (): Sounds => ( { lift: - Infinity, places: null } );
const keyOf = ( i: number, j: number ): number => ( i + 4096 ) * 8192 + j + 4096;
