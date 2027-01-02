// The sky that runs: the one place that keeps the clear air, the clouds and what stands beyond them going from frame to frame, and that
// tells everything else what it has to know of them.
//
// A frame first asks `ready` for its second (a worker makes ready who is up, and the grown clouds come from their files), then `frame`.
// After that stand here, for whoever wants them:
//   `picture`   the clouds as the camera sees them, to lay over what stands behind: their light, and how much is left of the clear air's and of
//               what stands beyond that;
//   `dome`      how bright the whole sky is any way, for what mirrors it;
//   `falls`     how it lights a surface by the way that faces;
//   `clouds.lamp`  how much of the lamp's light comes through the clouds to any place in the air;
//   `lamps`     the lamp's own light at sixteen heights, and the sky's on level ground;
//   `open`      how open the sky is, for the colour step;
//   `now`       the lamp's way and breadth, the weather's numbers, and the stroke of lightning that burns.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { ROUNDS, roundsIn } from '../detail/Rota.ts';
import { PLAIN_AIR } from '../clouds/Air.ts';
import type { Book } from '../clouds/Book.ts';
import type { BookFile } from '../clouds/BookIndex.ts';
import { ClearSky, type SkyLamp } from '../clouds/ClearSky.ts';
import { BROAD, Openness, type V3 } from '../clouds/Clouds.ts';
import type { View } from '../clouds/Lists.ts';
import { HASTE, LIT, LiveClouds, PACE, type Pace } from '../clouds/Live.ts';
import { LiveAir, type AirState } from '../clouds/LiveAir.ts';
import { RIMS } from '../clouds/Rounds.ts';
import { Sight, type SightOptions } from '../clouds/Sight.ts';
import type { StockOptions } from '../clouds/Stock.ts';
import { Beyond, type Heaven } from './Beyond.ts';
import { dayAt, nightAt, type Day } from './Day.ts';
import { flares, nearBy, strokeNext, type Stroke } from './Lightning.ts';
import { airOver, type OwnSky } from './Own.ts';
import { shader } from './shaders.ts';
import { Slicer } from './Slicer.ts';
import { skiesBy, type Told } from './Told.ts';
import type { Above, Skies } from './Weathers.ts';

const RAD = Math.PI / 180;
/** Texels of the round picture; in so many rounds of looks it is gone through once, and then tells others of itself. */
const ROUND: [ number, number ] = [ 1024, 256 ], TELLS = 4;
/** s before it burns that a stroke of lightning is told to the clouds. */
const AHEAD = 1.2;
/** m: a stroke that is farther off tells of itself only where the clouds it lights are in the picture: what it gives the land under the eye nobody sees. */
const APART = 12000;
/** Frames that the light in the clouds is given before a sky is shown for the first time, and how many of them in haste. */
const COMES = 100, HASTY = 80;
type V2 = readonly [ number, number ];
/** The light inside the clouds changes as slowly as they do. An eye that stays among the same ones has it from fewer steps of its paths, and each path counts for longer; one that flies as fast as `at`, m/s, or faster, comes to others all the time. */
const EASY = { steps: 40, fades: 1.5, at: 400 };
/** m from one frame to the next that no eye flies, not even the fastest over a frame that took a second. */
const LEAP = 3000;
/** Frames after which what stands beyond the air is looked at anew all round: it goes with the hour. */
const BEYOND = 30;
/** Frames after which the coloured light is read back as a lamp for the air; s after which what was read tells nothing any more. */
const GLEAMS = 240, STALE = 60;
/** What the sea sends back of the light, and 1/m for a gram of cloud in a cubic metre. */
export const GROUND: V3 = [ 0.065, 0.08, 0.095 ], THICK = 0.1;
export const toward = ( way: number, up: number ): [ number, number, number ] => [ Math.cos( up * RAD ) * Math.cos( way * RAD ), Math.cos( up * RAD ) * Math.sin( way * RAD ), Math.sin( up * RAD ) ];

export interface LiveSkyOptions {
	kit: Kit;
	told: Told;
	file: BookFile;
	book: Book;
	beyond: Beyond;
	/** px of the camera's picture, at first */
	size: readonly [ number, number ];
	/** m east and north, where the eye is at first */
	eye?: V2;
	sight?: SightOptions;
	round?: SightOptions;
	stock?: StockOptions;
}
/** `s`: the scene's second, which may stand still; `seconds`: how many went by for the eye since the last frame: what it saw before counts for less and less. */
export interface Moment { s: number; seconds: number; view: View; pace?: Partial<Pace>; /** the camera's picture waits for `looks` */ waits?: boolean; /** lightning strikes whatever the weather is, and that of so many seconds later: for a sky that is made ready, while its own time stands */ strikes?: number; /** how much of what a shower brings falls as rain at a place, metres east and north, 0 to 1: not all lands let it */ wets?( at: readonly [ number, number ] ): number; /** what the land under the eye has of its own */ own?: OwnSky }
/** What goes on in the sky at that moment. */
export interface SkyNow {
	day: Day;
	weather: Omit<Above, 'clouds'>;
	heaven: Heaven;
	/** where the lamp stands that lights the world, half its breadth, radians */
	lamp: { way: V3; half: number };
	/** the stroke that burns, and how strongly just now */
	stroke: { of: Stroke; burns: number } | null;
}

/** Which way on the map a camera looks, as long as 1; one that looks straight down has it over its head. */
function onTheMap( { ahead, up }: View ): [ number, number ] {

	const [ x, y ] = Math.hypot( ahead[ 0 ], ahead[ 1 ] ) > 1e-3 ? ahead : up, l = Math.hypot( x, y );
	return [ x / l, y / l ];

}

export class LiveSky {

	readonly clouds: LiveClouds;
	readonly air: LiveAir;
	readonly falls: GpuBuffer;
	/** the whole sky as it was told last, and as it is now, on its way there, in turns */
	private readonly domes: readonly GpuTexture[];
	private readonly toldDome: GpuTexture;
	private readonly toldFalls: GpuBuffer;
	private turn = 0;
	/** s until what was told last is all there */
	private left = 0;
	private readonly clear: ClearSky;
	private readonly main: Sight;
	private readonly rest: Sight;
	private readonly skies: Skies;
	private readonly slicer: Slicer;
	private readonly Q: GpuBuffer;
	private readonly opens: Openness;
	/** which slices have their pages on the card, which are on their way, and which one is up */
	private readonly here = new Set<number>();
	private readonly coming = new Set<number>();
	private taken = - 1;
	private frames = 0;
	/** how many rounds of looks at the whole sky others were told of */
	private heard = 0;
	private unit = 1;
	private second: number | null = null;
	/** where the eye was last, m east and north, and how fast it goes, m/s */
	private eye: V2;
	private goes: V2 = [ 0, 0 ];
	private last: SkyNow | null = null;
	private lost: Error | null = null;
	private gone = false;
	/** the coloured light as a lamp for the air: when it was asked for, and what came; whether an answer is on its way */
	private glow: { at: number; lamp: SkyLamp | null } | null = null;
	private asked = false;
	/** the last stroke, and whether it is seen */
	private asks = { id: - 1, sees: false };

	constructor( private readonly options: LiveSkyOptions ) {

		const { kit, told, file, book, size, eye = [ 0, 0 ], sight, round, stock } = options, both = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC;
		this.eye = eye;
		this.clear = new ClearSky( kit );
		this.air = new LiveAir( kit, this.clear );
		this.clouds = new LiveClouds( kit, book, this.air, 25, stock );
		this.main = new Sight( kit, size, sight );
		this.rest = new Sight( kit, ROUND, { fine: 2, coarse: 4, lasts: 2.4, every: TELLS, least: 0.25, ...round } );
		this.skies = skiesBy( told, book.library );
		this.slicer = new Slicer( told, file, Math.max( told.pace / 2, 2.5 ) );
		this.toldDome = kit.texture( 'sky, the whole of it as told', 'rgba16float', ROUND, both );
		this.domes = [ 0, 1 ].map( ( k ) => kit.texture( `sky, the whole of it ${ k }`, 'rgba16float', ROUND, both ) );
		this.toldFalls = kit.buffer( 'sky, falls on, as told', 9 * 16 );
		this.falls = kit.buffer( 'sky, falls on', 9 * 16 );
		this.Q = kit.buffer( 'sky, asked', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.opens = new Openness( kit, RIMS );

	}

	/** Whether all is here that a second needs; it asks for what is not, and for what comes after. The seconds go on one after the other: for another time a sky is made anew. */
	ready( s: number ): boolean {

		if ( this.lost ) throw this.lost;
		const k = this.sliceAt( s );
		if ( this.taken >= 0 && ( k < this.taken || k > this.taken + 1 ) ) throw new Error( `sky: from slice ${ this.taken } to ${ k }: its time goes on without leaps` );
		this.bring( k, s );
		if ( ! this.here.has( k ) ) return false;
		this.bring( k + 1, s );
		return true;

	}

	/** Whether a place is so far from where the eye was last that the sky had better be begun anew there than go along ( Along.ts ). */
	isLeap( eye: readonly number[] ): boolean { return Math.hypot( eye[ 0 ] - this.eye[ 0 ], eye[ 1 ] - this.eye[ 1 ] ) > LEAP; }

	/** The camera's picture takes another size from the next frame on; all else goes on. */
	resize( size: readonly [ number, number ] ): void {

		this.main.size = size;

	}

	/** Whether the light in the clouds has settled enough to be shown. */
	get shown(): boolean {

		return this.frames >= COMES;

	}

	frame( { s, seconds, view, pace, waits, strikes, wets, own }: Moment ): SkyNow {

		const { options: { kit, told, beyond }, skies, clouds, main, rest, slicer, air } = this, t = told.own + s * told.pace, k = this.sliceAt( s );
		// ( a leap is no flight )
		const [ x, y ] = [ 0, 1 ].map( ( c ) => view.eye[ c ] - this.eye[ c ] );
		this.goes = seconds > 0 && ! this.isLeap( view.eye ) ? [ x / seconds, y / seconds ] : [ 0, 0 ];
		this.eye = [ view.eye[ 0 ], view.eye[ 1 ] ];
		if ( this.taken !== k ) {

			clouds.take( slicer.at( k, this.placeIn( k, s ) )! );
			this.taken = k;

		}
		const weather = skies.layers( t, false, view.eye ), clock_ = told.hour * 60 + s, day = dayAt( told.hour + s * told.hours, nightAt( told.seed, clock_, own?.drapes ) ), { lamp: { way, up, half }, unit } = day, lamp = { way: toward( way, up ), half: half * RAD }, heaven: Heaven = { ...day.heaven, moon: { ...day.heaven.moon, way: toward( ...day.heaven.moon.at ) } };

		// the clear sky, and what stands beyond it
		beyond.clear = air;
		kit.submit( 'sky, air', ( encoder ) => air.frame( encoder, s, seconds, ( at ) => this.airAt( at, view.eye, own ) ) );
		beyond.goOn( s, ( at ) => dayAt( told.hour + at * told.hours, nightAt( told.seed, told.hour * 60 + at, own?.drapes ) ).heaven.curtains );
		if ( this.frames % BEYOND === 0 ) beyond.all_round( heaven, unit );
		this.gleam( s, day );
		beyond.on_ground();
		clouds.aglow = beyond.aglow;

		// ( the stroke that a sky is made ready with counts wherever it is: it is there for its shaders )
		const { share: storms, field, up: hang } = skies.strikes( t, view.eye ), struck = clock_ + ( strikes ?? 0 ), next = strikes === undefined ? strokeNext( told.seed, struck, storms, AHEAD, field, hang ) : strokeNext( told.seed, struck, 1, AHEAD, undefined, told.lift ), of = next && ( strikes !== undefined || this.sees( next, view ) ) ? next : null, burns = of ? flares( of, struck ) : 0, dims = of && field ? nearBy( of, view.eye ) : 1, flash = of ? { id: of.id + 1, bolt: of.bolt, light: of.light.map( ( v ) => v / unit * dims ) as unknown as V3 } : undefined;
		// ( a sky that is not shown yet, and one that stands still, gets all it can in each frame, a whole round: so what was seen before gets a round older, or it would count for so much that what is new could only shift it, over and over, till it rings )
		const hurries = !! pace || ! this.shown, does = { ...this.frames < HASTY ? HASTE : hurries ? PACE : this.paceFor( Math.hypot( ...this.goes ) ), ...pace }, goes = ( s - ( this.second ?? s ) ) * told.pace, old = seconds > 0 ? Math.max( seconds, 1 / 240 ) : 1 / ROUNDS, after = goes > 0 ? does.ahead * told.pace : 0, { through } = rest;
		clouds.frame( { t, lit: { ...lamp, eye: view.eye, ground: GROUND, thick: THICK, under: weather.under, even: weather.even, beside: Boolean( told.climes?.length ) }, sheets: weather.sheets, showers: wets ? weather.showers.map( ( q ) => q.wide < BROAD ? { ...q, thick: q.thick * wets( q.at ) } : q ) : weather.showers, soon: { after, sheets: skies.sheets( t + after ) }, winds: skies.winds, seconds: old, own: goes, share: hurries ? 1 : roundsIn( seconds ), gain: this.unit / unit, flash }, [ { sight: main, view }, { sight: rest, view: { eye: view.eye, round: true, size: ROUND, toward: onTheMap( view ) } } ], does, waits );
		this.unit = unit;
		this.second = s;
		this.frames ++;
		// ( once a round, in the frame after it: not all in one frame. What burns is there at once )
		this.tell( burns > 0 || through > this.heard, burns, hurries || burns > 0 ? 0 : seconds );
		this.heard = through;
		return this.last = { day, weather, heaven, lamp, stroke: of && burns > 0 ? { of, burns } : null };

	}

	/** The rest of a frame that waited till it was known what stands before the sky: there no look at the clouds is needed. */
	looks( before: Parameters<LiveClouds[ 'looks' ]>[ 0 ] ): void { this.clouds.looks( before ); }

	/** The last frame. */
	get now(): SkyNow {

		if ( ! this.last ) throw new Error( 'sky: no frame yet' );
		return this.last;

	}

	/** The clouds as the camera sees them, and all round: light, what is left behind them, how far they are (Sight.ts). */
	get picture(): Sight { return this.main; }
	get dome(): GpuTexture { return this.domes[ this.turn ]; }
	get round(): Sight { return this.rest; }
	get lamps(): GpuBuffer { return this.air.lamps; }
	async open(): Promise<number> { return this.opens.told(); }

	private paceFor( speed: number ): Pace {

		const f = Math.min( speed / EASY.at, 1 ), { steps, fades } = PACE;
		return { ...PACE, steps: EASY.steps + ( steps - EASY.steps ) * f, fades: EASY.fades * ( fades / EASY.fades ) ** f };

	}

	/** Whether the camera sees what a stroke lights, or stands so near that all the sky tells of it. Each is asked once, when it is first told: none begins or ends while it burns. */
	private sees( stroke: Stroke, { eye, ahead, right, up }: View ): boolean {

		if ( this.asks.id !== stroke.id ) {

			const mid = stroke.bolt[ stroke.bolt.length >> 1 ], off = eye.map( ( v, c ) => mid[ c ] - v ), far = Math.hypot( ...off ), aside = Math.acos( Math.max( - 1, Math.min( 1, off.reduce( ( sum, v, c ) => sum + v * ahead[ c ], 0 ) / far ) ) );
			this.asks = { id: stroke.id, sees: far < APART || aside < Math.atan( Math.hypot( ...right, ...up ) ) + Math.asin( LIT / far ) };

		}
		return this.asks.sees;

	}

	private sliceAt( s: number ): number { return Math.floor( s * this.options.told.pace / this.slicer.long + 1e-6 ); }

	/** Where the eye will be half way through a slice, if it goes on as it does. */
	private placeIn( k: number, s: number ): V2 {

		const { eye: [ x, y ], goes } = this, soon = Math.max( ( k + 0.5 ) * this.slicer.long / this.options.told.pace - s, 0 );
		return [ x + goes[ 0 ] * soon, y + goes[ 1 ] * soon ];

	}

	private bring( k: number, s: number ): void {

		const { options: { book }, slicer, coming } = this, slice = slicer.at( k, this.placeIn( k, s ) );
		if ( ! slice || coming.has( k ) ) return;
		coming.add( k );
		// ( the pages of the slice that is up stay, and those of the one that follows it )
		book.next();
		for ( const one of slicer.held ) if ( one !== slice ) one.pages.forEach( ( page ) => book.ask( page ) );
		book.bringAll( slice.pages ).then( () => {

			// ( one that was left meanwhile must not ask for its pages again: the book has no room for two skies )
			if ( this.gone ) return;
			this.clouds.stage( slice );
			this.here.add( k );

		} ).catch( ( error: Error ) => { this.lost = error; } );

	}

	private airAt( s: number, eye: V3, own?: OwnSky ): AirState {

		const { told, beyond } = this.options, { lamps, heaven: { moon }, unit } = dayAt( told.hour + s * told.hours ), air = airOver( { ...PLAIN_AIR, ...this.skies.layers( told.own + s * told.pace, false, eye ).air }, own );
		return { lamps: [ ...lamps.map( ( { way, up, moon: wide } ): SkyLamp => wide ? beyond.moon.lampNow( { ...moon, way: toward( ...moon.at ) }, air ) : { way: toward( way, up ) } ), ...this.glow?.lamp ? [ this.glow.lamp ] : [] ], air, eye: eye[ 2 ] / 1e3, unit };

	}

	/** The coloured light lights the air as well. How much is read back from the card, now and then: some frames late, which nobody sees, so slowly does it change; only where nothing was known of it the air begins again. */
	private gleam( s: number, { heaven: { curtains, share }, unit }: Day ): void {

		const { glow, frames } = this, knows = glow && Math.abs( s - glow.at ) < STALE;
		if ( ! curtains ) this.glow = { at: s, lamp: null };
		else if ( ! this.asked && ( ! knows || frames % GLEAMS === 0 ) ) {

			this.asked = true;
			this.options.beyond.lamp( share, unit ).then( ( lamp ) => {

				this.glow = { at: s, lamp };
				this.asked = false;
				if ( ! knows ) this.air.anew();

			} ).catch( ( error: Error ) => { this.lost = error; } );

		}

	}

	/** Works out what others ask of the sky, `anew` once it was all looked at; that comes in over as long as it takes until the next time. */
	private tell( anew: boolean, burns: number, seconds: number ): void {

		// ( a sky that hurries, or stands still, has all of it at once )
		if ( anew ) this.left = seconds > 0 ? TELLS / ROUNDS : 0;
		else if ( this.left <= 0 ) return;
		const { kit, beyond } = this.options, { Q, clouds, rest, domes, toldDome, falls, toldFalls } = this, code = shader( 'dome.wgsl' ), step = ( name: string ) => kit.compute( `sky, ${ name }`, code, name, RIMS ), { light, kept } = rest.seen, flash = rest.flash;
		const share = this.left > seconds ? seconds / this.left : 1, was = this.dome;
		this.left = Math.max( this.left - seconds, 0 );
		this.turn ^= 1;
		kit.device.queue.writeBuffer( Q, 0, Float32Array.of( flash ? burns : 0, share, 0, 0 ) );
		kit.computing( 'sky, told', ( pass ) => {

			if ( anew ) {

				step( 'whole' ).run( pass, { ...clouds.lamp, Q, round_: light, kept, flash: flash ?? light, mirror: beyond.mirror, dome_out: toldDome }, ROUND[ 0 ] / 8, ROUND[ 1 ] / 8 );
				step( 'falls' ).run( pass, { dome: toldDome, falls_on: toldFalls }, 1 );
				this.opens.count( pass, clouds.lamp, 1 );

			}
			step( 'come' ).run( pass, { Q, dome_was: was, dome: toldDome, dome_out: domes[ this.turn ] }, ROUND[ 0 ] / 8, ROUND[ 1 ] / 8 );
			step( 'come_down' ).run( pass, { Q, falls_on: falls, falls_told: toldFalls }, 1 );

		} );

	}

	destroy(): void {

		this.gone = true;
		this.slicer.destroy();
		for ( const one of [ this.clear, this.air, this.clouds, this.main, this.rest, ...this.domes, this.toldDome, this.falls, this.toldFalls, this.Q, this.opens ] ) one.destroy();

	}

}
