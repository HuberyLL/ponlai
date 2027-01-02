// What is heard in the open world ( packages/sound/ ): it takes what the land does by itself ( packages/world/heard/ ), who lives there, the feet of who walks,
// what happens, the music and who calls out, and gives each to the sound system where it is. It goes along with each picture as one of the world's
// guests, for a guest is told of the moment all that an ear asks for; it draws nothing.
//
// A browser lets a page sound only after its first key or click, so it begins with that.
import { HAPPENS, MOODS, Occasions, PIECES, SINGERS, SOUNDS, STEPS, YIELDS, type SoundName } from '../../game/content/index.ts';
import { goneAt, thereAt } from '../../packages/render/effects/index.ts';
import { Hearing, Recordings, Score, Speakers, type Ear, type Group, type Mood, type Sounding } from '../../packages/sound/index.ts';
import { Happens, sings, Surroundings, type Around, type Guest, type Moment, type OpenWorld } from '../../packages/world/index.ts';
import { file } from '../stage/Stage.ts';

/** samples a second of all that is played */
const RATE = 48000;
/** how often it is asked who sings, seconds */
const SINGS = 0.25;
/** a foot falls after so many metres, and after so many more for each metre a second; no faster than so many a second; and how high the eye is over them and how far they are apart, metres */
const STRIDE = { long: 0.55, more: 0.17, most: 4.2 }, TALL = 1.7, APART = 0.11;
/** what began longer ago than this when it is first known of is not heard to begin, seconds */
const LATE = 0.5;

/** A guest who walks: where its feet came down in this picture. */
export interface Treads { treads: readonly ( readonly [ number, number, number ] )[] }
const treads = ( guest: Guest ): guest is Guest & Treads => 'treads' in guest;

/** What of the page this asks: its first key or click, how the eye goes about, and what the player has set, where there is an interface that does. */
export interface Page { touched: Promise<void>; way(): string; volumes?(): Partial<Record<Group | 'all', number>>; paged?(): boolean }

export class Heard implements Guest {

	readonly idle = true;
	/** whether a fight is on, and how hard it goes, 0 to 1 */
	fights: { stir: number } | null = null;
	readonly surroundings: Surroundings;
	hearing: Hearing | null = null;
	speakers: Speakers | null = null;
	private readonly recordings: Recordings;
	private context: AudioContext | null = null;
	private score: Score | null = null;
	private readonly occasions = new Occasions();
	private readonly lies = new Map<Around, Sounding>();
	/** a number for each of those that tell what happens */
	private readonly named = new WeakMap<Happens, number>();
	private names = 0;
	private readonly events = new Map<string, { held: Sounding | null; done: boolean }>();
	private sung: number | null = null;
	private trod: { x: number; z: number; gone: number; since: number; left: boolean } | null = null;
	private paged = false;
	private off = false;
	private ear: Ear | null = null;

	constructor( private readonly world: OpenWorld, private readonly page: Page ) {

		this.surroundings = new Surroundings( world );
		// ( they come while the land does, before the page may sound: a context that plays nothing reads them. Music comes when it is wanted )
		const reads = new OfflineAudioContext( 1, 1, RATE );
		this.recordings = new Recordings( SOUNDS, ( take ) => file( `${ import.meta.env.BASE_URL }sounds/${ take }.wav` ), ( bytes ) => reads.decodeAudioData( bytes ) );
		void this.recordings.bring( ( Object.keys( SOUNDS ) as SoundName[] ).filter( ( name ) => SOUNDS[ name ].group !== 'music' ) );
		void page.touched.then( () => this.open( new AudioContext( { latencyHint: 'interactive', sampleRate: RATE } ) ) );
		document.addEventListener( 'visibilitychange', () => this.goes() );

	}

	/** Takes up its speakers. */
	open( context: AudioContext ): void {

		const { surroundings, recordings } = this;
		this.context = context;
		this.hearing = new Hearing( SOUNDS, recordings.known, YIELDS, { detour: surroundings.detour, echoes: surroundings.echoes } );
		this.speakers = new Speakers( context, recordings.known );
		this.score = new Score( this.hearing, PIECES );

	}

	/** The recordings that could not be had. */
	get missing(): readonly string[] { return this.recordings.missing; }

	destroy(): void { void this.context?.close(); }

	/** Lets all of it sound, or none. */
	silence(): void { this.off = ! this.off; this.goes(); }

	/** The speakers' clock stands while nobody looks at the page, for then no picture tells it how to go on. */
	private goes(): void { if ( this.context ) void ( this.off || document.hidden ? this.context.suspend() : this.context.resume() ); }

	/** Something sounds now: at a place, or nowhere in the world. */
	sounds( name: SoundName, at: readonly [ number, number, number ] | null = null, lift = 0 ): void { this.hearing?.begin( name, at, { lift } ); }

	/** A place so far before, to the right of and above the ear, metres. */
	beside( ahead: number, right: number, up = 0 ): [ number, number, number ] | null { const { ear } = this; return ear && [ 0, 1, 2 ].map( ( k ) => ear.at[ k ] + ear.ahead[ k ] * ahead + ear.right[ k ] * right + ( k === 1 ? up : 0 ) ) as [ number, number, number ]; }

	find( moment: Moment ): void {

		const { hearing, speakers, context, surroundings, world, page } = this, { still: { eye, toward, right, up }, time } = moment;
		if ( ! hearing || ! speakers || ! context || context.state !== 'running' ) return;
		const ear = this.ear = { at: [ ...eye ], ahead: [ ...toward ], right: [ ...right ], up: [ ...up ] } as Ear;
		surroundings.hear( eye, moment );
		this.land( hearing );
		this.singers( hearing, eye, time );
		this.feet( hearing, eye, moment.step );
		this.happenings( hearing, time );
		this.mood( hearing, eye, moment );
		Object.assign( hearing.volumes, page.volumes?.() );
		this.score!.step( this.occasions.asks( hearing.now, { hour: world.sky.hour, hard: world.sky.rains.hard, fights: this.fights !== null } ), this.fights?.stir ?? 0 );
		hearing.step( context.currentTime, ear, moment.step );
		speakers.step( hearing );

	}

	/** What the land does by itself. */
	private land( hearing: Hearing ): void {

		const { surroundings, lies } = this;
		for ( const [ kind, { lift, places } ] of Object.entries( surroundings.told ) as [ Around, Surroundings[ 'told' ][ Around ] ][] ) {

			const there = lies.get( kind ), none = lift === - Infinity || places?.length === 0;
			if ( none ) { if ( there ) { there.stop( 1 ); lies.delete( kind ); } continue; }
			const one = there ?? hearing.begin( kind, places, { lift } );
			one.at = places;
			one.lift = lift;
			lies.set( kind, one );

		}
		const strikes = surroundings.strikes();
		if ( strikes ) hearing.begin( 'thunder', strikes.map( ( at ) => ( { at, much: 1 / strikes.length } ) ) );

	}

	private singers( hearing: Hearing, eye: Moment[ 'still' ][ 'eye' ], time: number ): void {

		// ( a leap in time is no reason to hear all who sang meanwhile )
		if ( this.sung === null || time < this.sung || time > this.sung + 2 ) this.sung = time;
		if ( time < this.sung + SINGS ) return;
		const { sky } = this.world;
		for ( const { who, at } of sings( SINGERS, eye, { from: this.sung, to: time, hour: sky.hour, hard: sky.rains.hard, like: this.surroundings.like } ) ) hearing.begin( who, at );
		this.sung = time;

	}

	private feet( hearing: Hearing, [ x, y, z ]: Moment[ 'still' ][ 'eye' ], step: number ): void {

		const { surroundings, page, world } = this;
		for ( const guest of world.guests ) if ( treads( guest ) ) for ( const at of guest.treads ) hearing.begin( STEPS[ surroundings.underfoot( ...at ) ], at );
		if ( page.way() !== 'walk' ) { this.trod = null; return; }
		const trod = this.trod ??= { x, z, gone: 0, since: 0, left: false }, far = Math.hypot( x - trod.x, z - trod.z ), fast = step > 0 ? far / step : 0;
		trod.x = x;
		trod.z = z;
		trod.since += step;
		if ( fast > 60 ) return;
		// ( who stands begins with a foot )
		trod.gone = fast < 0.2 ? STRIDE.long * 0.8 : trod.gone + far;
		if ( fast < 0.2 || trod.gone < STRIDE.long + STRIDE.more * fast || trod.since < 1 / STRIDE.most ) return;
		trod.gone = trod.since = 0;
		trod.left = ! trod.left;
		const { right } = this.ear!, side = trod.left ? - APART : APART, at = [ x + right[ 0 ] * side, y - TALL, z + right[ 2 ] * side ] as const;
		hearing.begin( STEPS[ surroundings.underfoot( ...at ) ], at, { lift: Math.max( - 5, Math.min( 6, 16 * Math.log10( fast / 3.5 ) ) ) } );

	}

	/** What happens ( packages/world/guests/Happens.ts ) is heard for as long as it is there, and as it is let go. */
	private happenings( hearing: Hearing, time: number ): void {

		const { world, events } = this, now = new Set<string>();
		world.guests.forEach( ( guest ) => {

			if ( ! ( guest instanceof Happens ) ) return;
			// ( not by its place among the guests, which changes as beasts come and go )
			const g = this.named.get( guest ) ?? this.names ++;
			this.named.set( guest, g );
			guest.happenings.forEach( ( { name, of: { kind, when, until, at } }, k ) => {

				const as = HAPPENS[ name.split( '@' )[ 0 ] ], key = `${ g } ${ k } ${ name } ${ when }`, age = time - when;
				if ( ! as ) return;
				now.add( key );
				let event = events.get( key );
				if ( ! event ) events.set( key, event = { held: null, done: false } );
				const how = kind.holds?.[ 0 ]?.how, lasts = until === undefined ? undefined : until - when, much = age < 0 ? 0 : how ? thereAt( how, age, lasts ) : 1, goes = as.after ?? ( how ? goneAt( how, lasts ) : Infinity );
				if ( as.held && much > 0.02 ) { event.held ??= hearing.begin( as.held, at ); event.held.at = at; event.held.lift = 20 * Math.log10( much ); } else if ( event.held ) { event.held.stop( 0.2 ); event.held = null; }
				if ( age < goes || event.done ) return;
				event.done = true;
				if ( as.gone && age < goes + LATE ) hearing.begin( as.gone, at );

			} );

		} );
		for ( const [ key, { held } ] of events ) if ( ! now.has( key ) ) { held?.stop( 0.5 ); events.delete( key ); }

	}

	private mood( hearing: Hearing, eye: Moment[ 'still' ][ 'eye' ], { sea }: Moment ): void {

		const paged = this.page.paged?.() ?? false;
		if ( paged !== this.paged ) hearing.begin( 'tap' );
		this.paged = paged;
		hearing.mood = ( paged ? MOODS.page : eye[ 1 ] < sea - 0.1 ? MOODS.under : this.fights ? MOODS.fight : MOODS.calm ) satisfies Mood;

	}

}
