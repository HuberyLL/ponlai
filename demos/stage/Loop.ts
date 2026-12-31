// How a page of the open world's frame runs: which of the screen's refreshes get a picture, how large it is, what is shown while the world comes,
// and how a tool stops it, waits for it and goes through it step by step. A page that wants it ( `between` ) shows one more picture between every two
// that are drawn ( Pairs.ts ): twice as many, each of them half a round later.
import type { OpenWorld, Sight } from '../../packages/world/index.ts';
import type { GpuTexture } from '../../packages/render/detail/index.ts';
import type { PictureProfile } from '../../packages/render/setup.ts';
import { Beat } from './Beat.ts';
import { Pairs } from './Pairs.ts';
import { type Stage, tick } from './Stage.ts';

/** So many pictures may be on their way: each more is a picture's time later that a hand's move is seen, and with one alone the card stands still between two. */
const BEHIND = 2;
/** what comes late comes in sight after so many milliseconds */
const PATIENCE = 20000;
/** the longest step from one picture to the next, seconds */
const LONGEST = 0.1;
/** a page that stands still has gathered its picture after so many of them */
const GATHERED = 60;

export interface Running {
	/** Moves the page on by `dt` seconds, and says in the loop's `look` what is seen. `went`: how many went by for who sits before it, though the page may stand still. */
	step( dt: number, went: number ): void;
	/** Lays more over the finished picture `shown` than nothing, which moves on though the page stands still. */
	over?( to: GpuTexture, went: number, shown: GpuTexture ): void;
	/** Shows one more picture between every two that are drawn. */
	between?: boolean;
	/** For a tool: what the card is to tell of a picture that is shown at the refresh `ms` and was asked for at `taken`; `made`: in between two others. */
	times?( ms: number, taken: number, made: boolean ): object;
	/** Says how much of the world is there, 0 to 1, and null once it is shown. */
	loading( there: number | null ): void;
	/** pictures a second */
	rate?: number;
	/** pixels of the finished picture to each of the page's; the screen's own if it is not said */
	out?: number;
	/** how many of those are drawn, to each of the page's */
	drawn?: number;
	/** what the player has chosen of the picture ( render/Picture.ts ), asked before each; it stands behind `rate`, `out` and `drawn` */
	picture?(): PictureProfile;
	/** the second it begins with, and whether it stands there */
	time?: number;
	paused?: boolean;
	/** what the page tells a tool with every picture */
	tells?(): object;
}

/** What a tool goes through a page by. */
export interface Steps { frames: number; dt?: number; clock?: 'paused' | 'running'; /** before a picture, the first is 0 */ camera?( k: number ): void; /** what is waited for before each */ pace?(): Promise<void> | null; /** after it; it stands on the canvas until this is done */ onFrame?( k: number ): Promise<void> | void }

declare global {

	interface Window { __PONLAI__?: object; __THREE_GAME_DIAGNOSTICS__?: Record<string, unknown> }

}

export class Loop {

	/** the scene's second, which stands while it is `paused` */
	time: number;
	paused: boolean;
	running = false;
	/** Its page is not whole yet: the world comes all the same, unseen, and no time goes by. */
	waits = false;
	/** when this picture's refresh is, as the browser tells time, milliseconds: what is read of a hand goes by it */
	now = 0;
	/** how many pictures there have been */
	frame = 0;
	shown = false;
	private still = 0;
	private last = 0;
	private ahead = 0;
	private most = 1;
	private begun = 0;
	private asked = 0;
	private readonly beat: Beat;
	private readonly pairs: Pairs | null;
	/** what a round shows: the picture in between, where there is one, and the drawn one; and when that was asked for */
	private pair: { between: GpuTexture | null; drawn: GpuTexture; taken: number } | null = null;
	private second: Loop[ 'pair' ] = null;
	private soon: ReturnType<typeof setTimeout> | undefined;
	private showed = 0;
	private waited = false;
	/** so many pictures may be on their way before the page waits for the graphics card */
	behind = BEHIND;

	constructor( private readonly stage: Stage, private readonly world: OpenWorld, readonly look: Sight, private readonly page: Running ) {

		this.time = page.time ?? 0;
		this.paused = page.paused ?? false;
		this.beat = new Beat( page.rate ?? 60 );
		this.pairs = page.between ? new Pairs( stage.kit, page.rate ?? 60 ) : null;

	}

	/** Whether nothing changes any more: a page that stands still, and all that is gathered over many pictures is. */
	get settled(): boolean { return this.still >= GATHERED; }

	/** From now on this is what is laid over the picture. */
	lays( over: NonNullable<Running[ 'over' ]> ): void { this.page.over = over; }

	/** Its page is whole: from now on it is run and shown. */
	begins(): void {

		this.waits = false;
		this.begun = 0;
		this.leapt();

	}

	/** What is seen has leapt, and is no way on from the last picture. */
	leapt(): void {

		this.still = 0;
		// ( and nothing lies between the two )
		this.pair = null;
		this.world.jump( false );

	}

	/** The finished picture's width and height, and how large a part of it is drawn. */
	size(): [ number, number, number ] {

		const { page, stage: { canvas } } = this, chosen = page.picture?.(), own = canvas.clientHeight * devicePixelRatio, out = page.out ?? devicePixelRatio * ( chosen?.rows ? Math.min( 1, chosen.rows / Math.max( 1, own ) ) : 1 );
		return [ Math.max( 1, Math.round( canvas.clientWidth * out ) ), Math.max( 1, Math.round( canvas.clientHeight * out ) ), Math.min( 1, page.drawn === undefined && chosen ? 1 / chosen.upscale : ( page.drawn ?? 1.25 ) / out ) ];

	}

	start(): void {

		if ( this.running ) return;
		this.running = true;
		this.last = 0;
		const turn = ( ms: number ): void => {

			if ( ! this.running ) return;
			this.asked = requestAnimationFrame( turn );
			if ( this.pairs && this.shown && ! this.waits ) return this.paired( ms, this.pairs );
			// ( the browser tells of finished pictures in batches, so a page that waited for each would stand still between them: the screen's
			// beat keeps the script from running ahead, and only a card that has fallen behind is waited for )
			this.beat.every = this.page.rate ? 0 : this.page.picture?.().frameDivisor ?? 0;
			if ( ! this.beat.due( ms ) || this.stage.kit.waits ) return;
			if ( this.ahead >= this.behind ) return this.beat.waits();
			this.beat.draws( ms, this.world.told.time );
			const dt = this.last ? Math.min( LONGEST, ( ms - this.last ) / 1000 ) : 0;
			this.last = this.now = ms;
			this.begun ||= ms;
			if ( this.picture( this.paused || this.waits ? 0 : dt, dt ) && ! this.shown && ! this.waits && ! this.stage.kit.waits ) this.comes( ms );

		};
		this.asked = requestAnimationFrame( turn );

	}

	/** It is done once the last picture is. */
	async stop(): Promise<void> {

		this.running = false;
		cancelAnimationFrame( this.asked );
		this.single();
		await this.stage.device.queue.onSubmittedWorkDone();

	}

	/** One refresh of the screen, where one more picture is shown between every two. */
	private paired( ms: number, pairs: Pairs ): void {

		const { stage: { kit, canvas }, world, page } = this, at = pairs.beat( ms );
		if ( at === 'second' && this.second ) this.shows( this.second.drawn, ms, this.second.taken );
		if ( at !== 'first' ) return pairs.lets();
		// ( what is late for its round goes on, and the round waits for it )
		pairs.flush();
		if ( kit.waits || this.ahead > 1 || this.soon !== undefined ) return pairs.begins();
		const [ width, height ] = this.size(), { pair } = this;
		if ( canvas.width !== width || canvas.height !== height ) {

			this.single();
			this.last = this.now = ms;
			this.picture( 0, 0 );
			return pairs.begins();

		}
		if ( pair?.between ) this.shows( pair.between, ms, pair.taken, true );
		this.second = pair;
		this.pair = null;
		// ( the canvas goes to the screen when this is done with, so the script for the next picture comes after it )
		this.soon = setTimeout( () => {

			this.soon = undefined;
			const dt = this.last ? Math.min( LONGEST, ( ms - this.last ) / 1000 ) : 0;
			this.last = this.now = ms;
			world.halfway = 0.5;
			pairs.rate = page.rate ?? 60;
			pairs.draws( () => {

				const goes = this.draws( this.paused ? 0 : dt, dt );
				// ( what comes after a new sky was waited for is no way on from the last picture )
				if ( goes ) this.pair = { between: this.waited ? null : world.between, drawn: world.shown, taken: ms };
				this.waited = ! goes;

			} );

		} );

	}

	/** For a tool: how a round stands, and how long the card takes for what is drawn in it. */
	get parts(): string { const { pairs } = this; return pairs ? `${ 2 * pairs.half } refreshes, ${ pairs.whole.toFixed( 1 ) } ms: ${ pairs.told }` : ''; }

	/** From now on every picture is shown as it is drawn. */
	private single(): void {

		clearTimeout( this.soon );
		this.soon = undefined;
		this.pairs?.flush();
		this.pair = this.second = null;
		this.world.halfway = 0;

	}

	/** Brings a picture on the screen. */
	private shows( shown: GpuTexture, ms: number, taken: number, made = false, went = this.showed ? Math.min( LONGEST, ( ms - this.showed ) / 1000 ) : 0 ): void {

		const { stage, page } = this;
		this.showed = ms;
		if ( page.over ) stage.kit.ahead( () => page.over!( stage.context.getCurrentTexture(), went, shown ) ); else stage.present( shown, page.times?.( ms, taken, made ) );

	}

	/** One picture, `dt` seconds after the last, and `went` by the clock of who looks. False: its sky is not there yet. */
	private picture( dt: number, went: number ): boolean {

		if ( ! this.draws( dt, went ) ) return false;
		// ( where it waits for a shader that nothing has asked for before, the last picture stands until the next )
		if ( ! this.stage.kit.waits ) this.shows( this.world.shown, this.now, this.now, false, went );
		return true;

	}

	private draws( dt: number, went: number ): boolean {

		const { stage, world, look, page } = this, { canvas } = stage;
		this.time += dt;
		look.time = this.time;
		page.step( dt, went );
		// ( another hour or weather is another sky, which takes a moment: the last picture stands until then )
		const [ width, height, scale ] = this.size();
		if ( ! world.ready( look, width, height, scale ) ) return false;
		if ( canvas.width !== width || canvas.height !== height ) { canvas.width = width; canvas.height = height; this.still = 0; }
		world.draw( look, width, height, scale );
		this.ahead ++;
		void stage.device.queue.onSubmittedWorkDone().then( () => this.ahead -- );
		this.frame ++;
		this.still = dt === 0 && world.lit && world.tiles.settled && this.missing === 0 ? this.still + 1 : 0;
		this.tell();
		return true;

	}

	get missing(): number { return this.world.tiles.missing + this.world.things.missing; }

	/** Nobody watches the world being put together. */
	private comes( ms: number ): void {

		const { world, page, missing } = this;
		this.most = Math.max( this.most, missing );
		this.shown = world.tiles.shown.length > 0 && ( missing === 0 && world.lit || ms - this.begun > PATIENCE );
		page.loading( this.shown ? null : 1 - missing / this.most );

	}

	private tell(): void {

		const { world, look, stage } = this, now = { frame: this.frame, settled: this.settled, time: this.time, hour: world.sky.hour, weather: look.weather, clockPaused: this.paused, dpr: devicePixelRatio, backend: 'webgpu', errors: stage.errors.length, ...this.page.tells?.() };
		window.__THREE_GAME_DIAGNOSTICS__ = Object.assign( window.__THREE_GAME_DIAGNOSTICS__ ?? {}, now );

	}

	/** Goes through the page by steps of its own, for a film: nothing of it follows how long a picture takes. It stands afterwards. */
	async step( { frames, dt = 1 / 60, clock, camera, pace, onFrame }: Steps ): Promise<{ frames: number; time: number }> {

		await this.stop();
		if ( clock ) this.paused = clock === 'paused';
		for ( let k = 0; k < frames; k ++ ) {

			camera?.( k );
			await pace?.();
			this.now += dt * 1000;
			for ( let gone = this.paused ? 0 : dt; ! this.picture( gone, dt ); gone = 0 ) await tick();
			await this.stage.device.queue.onSubmittedWorkDone();
			await onFrame?.( k );

		}
		return { frames, time: this.time };

	}

	/** What the project's tools find a page by ( tools/project.mjs `page` ), with what this one adds for its own. */
	handles( own: object ): void {

		window.__PONLAI__ = { renderer: { info: this, domElement: this.stage.canvas }, world: this.world, look: this.look, stage: this.stage, loop: this, ...own };

	}

}
