// The spells of the beasts' page while they are on their way: what comes together at whoever casts one, how long it takes to get to him whom
// it is for, and whether it still finds him there.
//
// What is seen of them is only a light where each is ( Lights.ts ): it is there to tell when a move lets go, and when what it sent arrives.
// How a spell looks is the effects' own affair ( packages/render/effects/ ).
import type { Sent } from '../../packages/beasts/index.ts';
import type { Cast, Essence } from '../../game/content/index.ts';
import type { Living } from './Herd.ts';

type Vec = [ number, number, number ];
export type One = Pick<Living, 'name' | 'life' | 'until'>;
/** A light: where, how large ( m ), of what, and how bright beside the others. */
export interface Light { at: Vec; r: number; of: Essence; bright: number }
/** What is on its way: from where to where, for how long ( s ), and how large it is ( m ); and whether anything comes of it, or it is only seen. */
interface Flight { goes: Sent; of: Essence; by: One; him: One | null; from: Vec; to: Vec; age: number; lasts: number; r: number; hard: number; tells: boolean }
/** What has come to him whom it was for, and how hard it is. */
export interface Arrival { by: One; him: One; hard: number; at: Vec; of: Essence }

/** how large what is cast is, of how large whoever casts it is: as it comes together, as it flies, and as it bursts; and where there are many of them each is smaller, by so much of the root of how many */
const LARGE = { gathers: 0.12, flies: 0.17, streams: 0.075, falls: 0.3, springs: 0.2, spreads: 0.09, draws: 0.07, wards: 0.06, bursts: 0.5 };
/** how long it is on its way ( s, of two of a tiger's size ), and by how much of the root of their size longer */
const LASTS: Readonly<Record<Sent, number>> = { flies: 0.62, streams: 0.5, falls: 0.42, springs: 0.6, spreads: 0.75, draws: 0.6, wards: 0 };
/** how often something leaves one that streams, and how many are drawn from one such to the next, and how often of that something comes of it ( s ); how near him it has to come, of his size and its own; and how long a burst is seen ( s ) */
const STREAMS = 0.045, FILLS = 12, TELLS = 0.5, FINDS = 0.62, BURSTS = 0.45;
/** how high what falls begins over him, of the size of whoever casts it, and how far ahead of a row that springs from the ground each of it is up, of the whole way */
const HIGH = 2.6, ROW = { many: 9, up: 0.16, down: 0.5 };
const RING = 30, TURN = 2 * Math.PI;

const mix = ( a: Vec, b: Vec, k: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * k, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * k, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * k ];
const apart = ( a: Readonly<Vec>, b: Readonly<Vec> ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
const flat = ( a: Readonly<Vec>, b: Readonly<Vec> ): number => Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] );
const ease = ( a: number, b: number, x: number ): number => { const t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** How long something takes from one to the other. */
export const wayOf = ( goes: Sent, by: One, him: One ): number => LASTS[ goes ] * Math.sqrt( Math.max( 1, ( by.life.size + him.life.size ) / 2 ) );

export class Spells {

	private flights: Flight[] = [];
	private bursts: { at: Vec; r: number; of: Essence; age: number }[] = [];
	/** who casts what, and how long ago something of that last went from him and last told ( s ) */
	private readonly casts = new Map<One, { card: Cast; him: One | null; hard: number; sent: number; told: number }>();

	private readonly ground: ( x: number, z: number ) => number;

	constructor( ground: ( x: number, z: number ) => number = () => 0 ) { this.ground = ground; }

	/** Somebody begins one. `hard`: how hard it is for him whom it is for. */
	begins( by: One, card: Cast, him: One | null, hard: number ): void { this.casts.set( by, { card, him, hard, sent: 9, told: 9 } ); }

	/** How long until something of one's comes to him ( s ), if anything does; `until`: how long until it is let go. */
	comesTo( him: One ): number | null {

		const ways = this.flights.filter( ( f ) => f.him === him && f.tells ).map( ( f ) => f.lasts - f.age );
		for ( const [ by, { him: whom } ] of this.casts ) { const now = by.life.fighting(); if ( whom === him && now?.spell && now.spell.goes !== 'wards' && now.phase !== 'turns' && now.until > 0 ) ways.push( now.until + wayOf( now.spell.goes, by, him ) ); }
		return ways.length ? Math.min( ...ways ) : null;

	}

	/** One step: what has arrived in it. */
	step( dt: number ): Arrival[] {

		for ( const [ by, cast ] of this.casts ) {

			const now = by.life.fighting();
			if ( ! now?.spell || now.does !== cast.card.does ) { this.casts.delete( by ); continue; }
			cast.sent += dt;
			cast.told += dt;
			const { spell } = now, { goes } = spell, lets = now.hits === 'spell';
			if ( goes === 'wards' ) continue;
			if ( goes === 'streams' || goes === 'draws' ) {

				if ( spell.given && cast.sent > STREAMS ) { const tells = cast.told > TELLS; this.sends( by, cast, goes, spell.from, tells ); cast.sent = 0; if ( tells ) cast.told = 0; }

			} else if ( lets ) { this.sends( by, cast, goes, spell.from, true ); cast.sent = 0; }

		}
		const came: Arrival[] = [], left: Flight[] = [];
		for ( const f of this.flights ) {

			f.age += dt;
			if ( f.age < f.lasts ) { left.push( f ); continue; }
			const at = f.goes === 'draws' ? f.from : f.to;
			if ( f.goes !== 'draws' && f.goes !== 'spreads' && ( f.tells || f.goes !== 'streams' ) ) this.burst( at, f );
			if ( f.tells && f.him && ( f.goes === 'draws' || f.goes === 'spreads' || flat( at, f.him.life.place() ) < FINDS * f.him.life.size + f.r ) ) came.push( { by: f.by, him: f.him, hard: f.hard, at, of: f.of } );

		}
		// ( two that fly at one another meet on the way, and are both gone )
		for ( const a of left ) for ( const b of left ) if ( a.goes === 'flies' && b.goes === 'flies' && a.by !== b.by && a.tells && b.tells && a.age < a.lasts && b.age < b.lasts && apart( this.placeOf( a ), this.placeOf( b ) ) < 1.6 * ( a.r + b.r ) ) { this.burst( this.placeOf( a ), a ); this.burst( this.placeOf( b ), b ); a.age = b.age = Infinity; }
		this.flights = left.filter( ( f ) => f.age < f.lasts );
		for ( const b of this.bursts ) b.age += dt;
		this.bursts = this.bursts.filter( ( b ) => b.age < BURSTS );
		return came;

	}

	private sends( by: One, { card, him, hard }: { card: Cast; him: One | null; hard: number }, goes: Sent, from: Parameters<One[ 'life' ][ 'seats' ]>[ 0 ], tells: boolean ): void {

		const { life } = by, seats = life.seats( from ), heading = life.heading(), place = life.place(), far = 5 * life.size;
		const to: Vec = him ? him.life.seats( 'body' )[ 0 ] : [ place[ 0 ] + Math.sin( heading ) * far, place[ 1 ], place[ 2 ] + Math.cos( heading ) * far ];
		if ( goes === 'springs' || goes === 'falls' ) to[ 1 ] = him?.life.aloft() ? to[ 1 ] : this.ground( to[ 0 ], to[ 2 ] );
		seats.forEach( ( seat, k ) => {

			const r = LARGE[ goes ] * life.size * ( card.much ?? 1 ) / Math.sqrt( Math.sqrt( seats.length ) ), start: Vec = goes === 'falls' ? [ to[ 0 ], to[ 1 ] + HIGH * life.size, to[ 2 ] ] : [ seat[ 0 ], seat[ 1 ], seat[ 2 ] ], a = TURN * k / seats.length, wide = seats.length > 1 ? 0.25 * ( him?.life.size ?? life.size ) : 0;
			this.flights.push( { goes, of: card.of, by, him, from: start, to: [ to[ 0 ] + wide * Math.cos( a ), to[ 1 ] + ( goes === 'springs' ? 0 : wide * Math.sin( a ) ), to[ 2 ] + wide * Math.sin( a ) ], age: 0, lasts: him ? wayOf( goes, by, him ) : LASTS[ goes ] * Math.sqrt( Math.max( 1, life.size ) ), r, hard, tells: tells && k === 0 } );

		} );

	}
	private burst( at: Vec, { r, of, tells }: Flight ): void { this.bursts.push( { at, r: r * ( tells ? 2.4 : 1.5 ), of, age: 0 } ); }
	/** Where the middle of something is now. */
	private placeOf( f: Flight ): Vec {

		const k = f.age / f.lasts;
		if ( f.goes === 'draws' ) return mix( f.to, f.from, k * k );
		const p = mix( f.from, f.to, f.goes === 'falls' ? k * k : k );
		// ( what flies does so in a low arc )
		if ( f.goes === 'flies' ) p[ 1 ] += 0.05 * apart( f.from, f.to ) * 4 * k * ( 1 - k );
		return p;

	}

	/** All the lights there are now. */
	lights(): Light[] {

		const lights: Light[] = [];
		for ( const [ by, { card: { of, much = 1 }, sent } ] of this.casts ) {

			const { life } = by, now = life.fighting(), spell = now?.spell, large = life.size * much;
			if ( ! now || ! spell || spell.formed <= 0 ) continue;
			if ( spell.goes === 'wards' ) { if ( now.phase !== 'recovers' ) this.ring( lights, life.seats( 'body' )[ 0 ], 0.95 * life.size * ease( 0, 1, spell.formed ), LARGE.wards * large, of, 1 - 0.6 * Number( now.phase === 'follows' ) * now.part ); continue; }
			const more = now.until > 0 || spell.given;
			if ( ! more ) continue;
			// ( what has just left it comes together anew )
			const seats = life.seats( spell.from ), full = spell.formed * ease( 0, 0.5, sent ), r = LARGE.gathers * large * ( spell.given ? 0.65 : Math.sqrt( full ) ) / Math.sqrt( Math.sqrt( seats.length ) ) * ( spell.from === 'sky' ? 1.8 : spell.from === 'feet' ? 0 : 1 );
			if ( spell.from === 'feet' ) this.ring( lights, [ seats[ 0 ][ 0 ], life.aloft() ? seats[ 0 ][ 1 ] : this.ground( seats[ 0 ][ 0 ], seats[ 0 ][ 2 ] ) + 0.05 * large, seats[ 0 ][ 2 ] ], ( 1.3 - 0.9 * full ) * life.size, 0.05 * large, of, full ); else for ( const at of seats ) lights.push( { at, r, of, bright: spell.given ? 1 : 0.5 + 0.5 * full } );
			// ( and is drawn in from round about )
			if ( now.until > 0 && spell.from !== 'feet' ) for ( const at of seats.slice( 0, 3 ) ) for ( let k = 0; k < 8; k ++ ) { const t = ( 1.7 * now.until + k * 0.37 ) % 1, a = k * 2.4, up = Math.sin( k * 1.7 ), far = ( 0.15 + 0.75 * t ) * life.size * ( 0.4 + 0.6 * full ); lights.push( { at: [ at[ 0 ] + Math.cos( a + 2 * t ) * far, at[ 1 ] + up * far * 0.7, at[ 2 ] + Math.sin( a + 2 * t ) * far ], r: 0.02 * large * ( 1 - t ), of, bright: 0.8 * ( 1 - t ) } ); }

		}
		for ( const f of this.flights ) {

			const k = f.age / f.lasts, at = this.placeOf( f );
			if ( f.goes === 'spreads' ) this.ring( lights, f.from, 1.25 * k * flat( f.from, f.to ), f.r * ( 1 - 0.4 * k ), f.of, 1 - 0.7 * k );
			else if ( f.goes === 'springs' ) for ( let n = 1; n <= ROW.many; n ++ ) { const along = n / ROW.many, p = mix( f.from, f.to, along ), up = ease( along - ROW.up, along, k ) * ( 1 - ease( along, along + ROW.down, k ) ); if ( up > 0 ) for ( let m = 0; m < 3; m ++ ) lights.push( { at: [ p[ 0 ], this.ground( p[ 0 ], p[ 2 ] ) + up * ( m + 0.5 ) * 1.1 * f.r, p[ 2 ] ], r: f.r * up * ( 1 - 0.28 * m ), of: f.of, bright: up } ); }
			else {

				lights.push( { at, r: f.r * ( f.goes === 'streams' ? 0.6 + 0.9 * k : 1 ), of: f.of, bright: 1 } );
				// ( what streams is one and not a row of drops: where it is between this one and the next )
				if ( f.goes === 'streams' || f.goes === 'draws' ) for ( let n = 1; n < FILLS; n ++ ) { const age = f.age - n * STREAMS / FILLS; if ( age > 0 ) lights.push( { at: this.placeOf( { ...f, age } ), r: f.r * ( f.goes === 'streams' ? 0.6 + 0.9 * age / f.lasts : 1 ), of: f.of, bright: 1 } ); }
				// ( its tail )
				if ( f.goes === 'flies' || f.goes === 'falls' ) for ( let n = 1; n < 24; n ++ ) { const then = { ...f, age: Math.max( 0, f.age - n * 0.007 ) }; lights.push( { at: this.placeOf( then ), r: f.r * ( 1 - 0.04 * n ), of: f.of, bright: 0.8 - 0.03 * n } ); }

			}

		}
		for ( const b of this.bursts ) { const k = b.age / BURSTS; for ( let n = 0; n < 12; n ++ ) { const a = n * 2.4, y = 1 - 2 * ( n + 0.5 ) / 12, s = Math.sqrt( 1 - y * y ), far = b.r * ( 0.4 + 1.4 * Math.sqrt( k ) ); lights.push( { at: [ b.at[ 0 ] + Math.cos( a ) * s * far, Math.max( b.at[ 1 ] + y * far, this.ground( b.at[ 0 ], b.at[ 2 ] ) ), b.at[ 2 ] + Math.sin( a ) * s * far ], r: 0.34 * b.r * ( 1 - k ), of: b.of, bright: 1 - k } ); } }
		return lights;

	}
	private ring( lights: Light[], at: Vec, wide: number, r: number, of: Essence, bright: number ): void { for ( let n = 0; n < RING; n ++ ) { const a = TURN * n / RING; lights.push( { at: [ at[ 0 ] + Math.cos( a ) * wide, at[ 1 ], at[ 2 ] + Math.sin( a ) * wide ], r, of, bright } ); } }

}
