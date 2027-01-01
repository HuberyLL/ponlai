// What is heard of all that sounds, and how loudly: everything that is decided, in plain numbers. Speakers.ts only plays it.
//
// An ear gets used to loudness as an eye does to light. A speaker in a room cannot give thunder and a cricket as far apart as they are, and nobody
// would want it: so, as the picture has an exposure, there is a level that the ear is used to, `used`. What sounds in the world is played by how
// far it lies over or under that. When something loud comes it rises at once, and what is soft is gone under it; afterwards it comes back slowly, and
// the birds with it. ( Audio engines know this as high dynamic range audio; DICE, How High Dynamic Range Audio Makes Battlefield Come Alive, 2009. )
// So nobody has to say for each pair of sounds which one gives way.
//
// Two things are said, for they are no matter of loudness: that one group makes way for another ( `Yields`: everything for a voice ), and what the
// time asks for ( `Mood`: a fight, a page that lies over the game ).
//
// Of all that could be heard only the SEATS that count most are played. The others go on unheard, and one comes back where it would be by then.
import { arrives, shifts, SPEED, toward, type Arrives } from './air.ts';
import { chance, Deck } from './chance.ts';
import { loudAt, type Loudness } from './Recording.ts';
import { decibels, GROUPS, inWorld, powerOf, takeOf, type Air, type Ear, type Group, type Mood, type Place, type Sound, type Sounds, type Vec, type Yields } from './Sound.ts';

/** how many are played at once; how many of them by what the two ears hear differently, which costs more; and how clearly one must come from somewhere for that */
const SEATS = 40, BOTH_EARS = 14, POINTED = 0.2;
/** the loudness that an ear is used to where it is quiet, and at the loudest there is, decibels; and how loud what is just as loud as that is played, under the loudest a speaker can give: peaks are some 12 above */
const QUIET = 50, LOUDEST = 115, PLAYED = [ - 27, - 15 ] as const;
/** it is used at once to what is louder, and so much before that comes, seconds, for its first instant is the loudest; to what is softer it first waits, and then comes back by so many decibels a second */
const BEFORE = 0.05, WAITS = 0.35, FALLS = 22;
/** what would be played softer than this is not heard; one that is heard stays so much longer, decibels */
const UNHEARD = - 66, STAYS = 4;
/** a sound that the land throws back falls off with this part of the decibels by which the straight one does, and is so many softer than that near by */
const BACK = 0.45, THROWN = { near: 17, far: 21 };
/** who moves faster than this between two steps has leapt, metres a second: then no pitch shifts; and a step is taken to last at least so long for that, seconds */
const LEAPS = 3000, LEAST = 0.05;
/** how long it takes for something to come in where it was not heard before, and to go, seconds */
const FADE = 0.12;
/** how often what stands between is asked for, for each, seconds */
const ASKS = 0.25;
/** a group is heard if it is played louder than this */
const SPEAKS = - 46;
/** the volumes that a player sets, 0 to 100: half of it sounds half as loud */
const volumeOf = ( v: number ): number => v <= 0 ? - 200 : 33.2 * Math.log10( v / 100 );

/** Something that sounds. Whoever began it may move it, make it louder and end it. */
export class Sounding {

	/** where: a place, many of them, or null: all round, or not in the world */
	at: Vec | readonly Place[] | null;
	/** decibels over what the list says of it: a harder blow, a stronger wind */
	lift: number;
	/** the second that it is over, or Infinity */
	ends = Infinity;
	/** how long it takes to be gone then */
	fades = FADE;
	/** its chance, by which its pieces are taken */
	readonly seed: number;

	// what the hearing makes of it
	/** how many decibels it has at the ear; how loud it is played, under the loudest a speaker can give, without its group's volume, and with it */
	level = - Infinity;
	plays = - Infinity;
	comes = - Infinity;
	heard = false;
	/** to the right, above and behind, of length 1, and how clearly from there */
	way: Vec = [ 0, 0, - 1 ];
	pointed = 0;
	bothEars = false;
	/** the pitch above which it is gone, and by how many times it is shifted */
	above = 20000;
	rate = 1;
	/** how loud it is thrown back from near by and from round about */
	back: { near: number; far: number } = { near: - Infinity, far: - Infinity };
	/** what its recording is out of tune and uneven by */
	readonly tune: number;
	readonly uneven: number;
	arrives: Arrives | null = null;
	private asked = - Infinity;
	private longer: readonly number[] = [];
	private far = 0;
	readonly name: string;
	readonly sound: Sound;
	/** which recording; null: one after the other */
	readonly take: string | null;
	/** the one that has to have come before it can be heard */
	readonly needs: string;
	/** the second at which it can be heard */
	readonly from: number;

	constructor( name: string, sound: Sound, take: string | null, at: Sounding[ 'at' ], lift: number, from: number, seed: number ) {

		const next = chance( seed );
		this.name = name;
		this.sound = sound;
		this.take = take;
		this.needs = take ?? takeOf( name, 0 );
		this.from = from;
		this.at = at;
		this.lift = lift;
		this.seed = seed;
		this.tune = 2 ** ( ( next() * 2 - 1 ) * ( sound.pitch ?? 0 ) / 12 );
		this.uneven = ( next() * 2 - 1 ) * ( sound.uneven ?? 0 );

	}

	/** It ends at a second of the hearing's, or with its next step, and is gone `fades` seconds later. What ends already goes on ending. */
	stop( fades = FADE, at = - Infinity ): void {

		if ( this.ends < Infinity ) return;
		this.ends = at;
		this.fades = fades;

	}

	/** Works out what of it comes to the ear; `gone`: how long the world went on since the last time, seconds. */
	reach( ear: Ear, air: Air, now: number, gone: number, leapt: boolean ): void {

		const { at, sound: { wide = 1 } } = this;
		if ( ! at ) return;
		if ( air.detour && ( leapt || now - this.asked > ASKS ) ) {

			this.asked = now;
			this.longer = ( typeof at[ 0 ] === 'number' ? [ at as Vec ] : ( at as readonly Place[] ).map( ( p ) => p.at ) ).map( ( p ) => air.detour!( ear.at, p ) );

		}
		let k = 0;
		const got = this.arrives = arrives( at, ear.at, wide, () => this.longer[ k ++ ] ?? 0 );
		this.way = toward( got.from, ear );
		// ( right beside something large one is in it )
		this.pointed = got.pointed;
		this.above = got.above;
		if ( gone <= 0 ) return;
		const nearer = this.far > 0 && typeof at[ 0 ] === 'number' ? ( this.far - got.far ) / gone : 0;
		this.rate += ( ( leapt || Math.abs( nearer ) > LEAPS ? 1 : shifts( nearer ) ) - this.rate ) * Math.min( 1, gone / 0.06 );
		this.far = got.far;

	}

}

export class Hearing {

	/** all that sounds, heard or not */
	readonly soundings: Sounding[] = [];
	/** the loudness that the ear is used to, decibels */
	used = QUIET;
	/** how loud all of the world is together at the ear just now */
	loudness = - Infinity;
	/** how many decibels louder or softer each group is played, all told: the player's volume, the mood, and for whom it makes way */
	readonly groups = Object.fromEntries( GROUPS.map( ( g ) => [ g, 0 ] ) ) as Record<Group, number>;
	/** how loud each of them is played together */
	readonly heard = Object.fromEntries( GROUPS.map( ( g ) => [ g, - Infinity ] ) ) as Record<Group, number>;
	/** the player's volumes, 0 to 100 */
	readonly volumes: Record<Group | 'all', number> = { all: 100, music: 100, ambience: 100, sounds: 100, voices: 100, interface: 100 };
	/** above which pitch the world is taken away */
	dull = 20000;
	mood: Mood = {};
	now = 0;
	private calm = 0;
	private last: Vec | null = null;
	private count = 0;
	private readonly next: () => number;
	private readonly decks = new Map<string, Deck>();
	private readonly lifts = Object.fromEntries( GROUPS.map( ( g ) => [ g, 0 ] ) ) as Record<Group, number>;
	private readonly way: number[];

	private readonly sounds: Sounds;
	private readonly known: ( take: string ) => Loudness | null;
	private readonly yields: readonly Yields[];
	private readonly air: Air;

	/** `known`: how loud a recording is, null while it is not there. `yields`: who makes way for whom. */
	constructor( sounds: Sounds, known: ( take: string ) => Loudness | null, yields: readonly Yields[] = [], air: Air = {}, seed = 1 ) {

		this.sounds = sounds;
		this.known = known;
		this.yields = yields;
		this.air = air;
		this.next = chance( seed );
		this.way = yields.map( () => 0 );

	}

	/**
	 * Something sounds. What is played once comes when its sound has had the time to come: thunder long after the lightning.
	 * `at`: where; none: all round, or not in the world. `after`: seconds until it sounds there; `from`: the very second instead, for music.
	 */
	begin( name: string, at: Sounding[ 'at' ] = null, { lift = 0, after = 0, from, far }: { lift?: number; after?: number; from?: number; /** how far off it is, metres, where that is known better than by its place */ far?: number } = {} ): Sounding {

		const sound = this.sounds[ name ];
		if ( ! sound ) throw new Error( `no sound is called '${ name }'` );
		const long = sound.goes || sound.loops || ! at || ! this.last ? 0 : ( far ?? Math.min( ...( typeof at[ 0 ] === 'number' ? [ at as Vec ] : ( at as readonly Place[] ).map( ( p ) => p.at ) ).map( ( p ) => Math.hypot( p[ 0 ] - this.last![ 0 ], p[ 1 ] - this.last![ 1 ], p[ 2 ] - this.last![ 2 ] ) ) ) ) / SPEED;
		let deck = this.decks.get( name );
		if ( ! deck ) this.decks.set( name, deck = new Deck( sound.takes, this.next ) );
		const one = new Sounding( name, sound, sound.goes ? null : takeOf( name, deck.deal() ), at, lift, from ?? this.now + after + long, ++ this.count * 7919 ), same = this.soundings.filter( ( s ) => s.name === name && s.ends === Infinity );
		// ( the softest makes room, or else the one that began first )
		if ( sound.most && same.length >= sound.most ) same.reduce( ( a, b ) => b.level < a.level ? b : a ).stop();
		this.soundings.push( one );
		return one;

	}

	/** Goes on to the second `now` of the speakers' clock. That one goes by leaps of its own; `gone`: how long the world went on meanwhile, by which all in it moved, seconds. */
	step( now: number, ear: Ear, gone = Math.max( 0, now - this.now ) ): void {

		// ( the first step is a leap too: nothing has to come in slowly )
		const step = Math.max( 0, now - this.now ), { soundings, air, last } = this, leapt = ! last || Math.hypot( ear.at[ 0 ] - last[ 0 ], ear.at[ 1 ] - last[ 1 ], ear.at[ 2 ] - last[ 2 ] ) > LEAPS * Math.max( gone, LEAST );
		this.now = now;
		this.last = ear.at;
		for ( let k = soundings.length - 1; k >= 0; k -- ) {

			const one = soundings[ k ];
			if ( one.ends === - Infinity ) one.ends = now;
			if ( this.over( one ) ) soundings.splice( k, 1 );

		}

		let all = 0;
		for ( const one of soundings ) {

			one.reach( ear, air, now, gone, leapt );
			one.level = one.sound.loud + one.lift + one.uneven - ( one.arrives?.softer ?? 0 );
			if ( inWorld( one.sound.group ) ) all += powerOf( one.level + Math.max( this.course( one, now ), this.course( one, now + BEFORE ) ) );

		}
		this.loudness = decibels( all );
		this.gets( used( this.loudness ), step, leapt );
		this.make( step, leapt );
		this.seat();

	}

	/** How loud a sounding is at a second over how loud it is on the whole. */
	private course( one: Sounding, now: number ): number {

		if ( one.from > now ) return - Infinity;
		const known = this.known( one.needs );
		// ( what is not played yet drowns nothing )
		return ! known ? - Infinity : ! one.take ? 0 : one.sound.loops ? loudAt( known, ( now - one.from ) % one.sound.loops ) : loudAt( known, ( now - one.from ) * one.tune );

	}

	private over( one: Sounding ): boolean {

		if ( this.now > one.ends + one.fades ) return true;
		if ( ! one.take || one.sound.loops ) return false;
		const known = this.known( one.take );
		// ( what has no recording is over when it would be for a short one )
		return this.now > one.from + ( known ? known.long / one.tune : 1 );

	}

	/** The ear gets used to how loud it is. */
	private gets( to: number, step: number, leapt: boolean ): void {

		if ( leapt || to >= this.used ) { this.used = to; this.calm = 0; }
		else if ( ( this.calm += step ) > WAITS ) this.used = Math.max( to, this.used - FALLS * step );

	}

	/** How much louder or softer each group is, by the mood, by whom it makes way for, and by the player. */
	private make( step: number, leapt: boolean ): void {

		const { yields, way, mood, lifts, groups, volumes } = this, { comes = 1 } = mood, on = leapt ? 1 : 1 - Math.exp( - step / ( comes / 3 ) );
		yields.forEach( ( { to, comes, goes }, k ) => { const wants = this.heard[ to ] > SPEAKS ? 1 : 0; way[ k ] += ( wants - way[ k ] ) * ( 1 - Math.exp( - step / ( ( wants ? comes : goes ) / 3 ) ) ); } );
		this.dull *= ( ( mood.dull ?? 20000 ) / this.dull ) ** on;
		for ( const g of GROUPS ) {

			lifts[ g ] += ( ( mood.lifts?.[ g ] ?? 0 ) - lifts[ g ] ) * on;
			groups[ g ] = lifts[ g ] - yields.reduce( ( most, { by }, k ) => Math.max( most, ( by[ g ] ?? 0 ) * way[ k ] ), 0 ) + volumeOf( volumes[ g ] ) + volumeOf( volumes.all );

		}

	}

	/** Who of all is played. */
	private seat(): void {

		const { soundings, groups, used: to, air: { echoes } } = this, power = new Map<Group, number>();
		for ( const one of soundings ) {

			const { sound: { group, clear = Infinity }, arrives } = one, world = inWorld( group ), by = Math.min( to, clear );
			one.plays = one.level + ( world ? played( by ) - by : 0 );
			one.comes = one.plays + groups[ group ];
			for ( const k of [ 'near', 'far' ] as const ) one.back[ k ] = world && arrives && echoes && echoes[ k ] > 0 ? one.plays + ( 1 - BACK ) * Math.min( arrives.softer, 60 ) - THROWN[ k ] + decibels( echoes[ k ] ) : - Infinity;

		}
		const counts = ( one: Sounding ): number => one.comes + ( one.sound.matters ?? 0 ) + ( one.heard ? STAYS : 0 );
		const can = soundings.filter( ( one ) => Math.max( one.comes, one.back.far + groups[ one.sound.group ] ) > UNHEARD - ( one.heard ? STAYS : 0 ) && this.known( one.needs ) ).sort( ( a, b ) => counts( b ) - counts( a ) ), heard = new Set( can.slice( 0, SEATS ) );
		let both = BOTH_EARS;
		for ( const one of soundings ) one.heard = heard.has( one );
		for ( const one of heard ) {

			one.bothEars = !! one.at && one.pointed > POINTED && both -- > 0;
			power.set( one.sound.group, ( power.get( one.sound.group ) ?? 0 ) + powerOf( one.plays + this.course( one, this.now ) ) );

		}
		for ( const g of GROUPS ) this.heard[ g ] = decibels( power.get( g ) ?? 0 );

	}

}

/** The loudness that an ear gets used to where it is so loud. */
const used = ( loudness: number ): number => Math.min( LOUDEST, Math.max( QUIET, loudness ) );
/** How loud what is just so loud is played: thunder still louder than a brook, though by far less than it is. */
const played = ( level: number ): number => PLAYED[ 0 ] + ( PLAYED[ 1 ] - PLAYED[ 0 ] ) * ( level - QUIET ) / ( LOUDEST - QUIET );
