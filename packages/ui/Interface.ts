// An interface: sentences (Say.ts) said in a style (Style.ts), each frame anew.
//
// What nobody who writes an interface or a style has to think of is here:
// - What happens to a sentence. It comes, changes, runs low, is pointed at, chosen, refused, goes:
//   each is eased here (`Life`), and a style only shows it.
// - Whose turn it is. Of all that runs out at once, one calls; the others only turn colour.
// - Where it goes. Groups on one side of the rim stand in order and close up when one leaves; those
//   that go with something of the world make way for the rim, for the place the eye is on and for
//   each other; one with no room left is not said.
// - That it can be read. Every group of words has its shade (ui.wgsl), as deep as the picture asks.
// - What the pointer is on. A mouse and keys move the same pointer: one thing is pointed at, ever.
// - What is carried. A thing is lifted from its place and put at another, by dragging it or by a key;
//   every place shows whether it would take it, and one that would not says why.
// - What is held down. What cannot be taken back is taken only when it has been held long enough.
// - What a key does. Arrows go from one thing to the next, or change what is being set; a pad's
//   buttons are the same keys. The next key can be asked for, when one is to be given to an act.
// - The page. While one lies open the world waits, out of focus, and says nothing.
// It is stepped by the time it is given, so the same times and acts draw the same frames.
import { read, type Amount, type Anchor, type Asked, type Choice, type Fact, type Option, type Part, type Saying, type Side, type PictureSpot, type Thing } from './Say.ts';
import { Life, clamp, ease, type Block, type Group, type Style, type Told } from './Style.ts';
import type { Box, Hit, Pen } from './Pen.ts';
import { View } from './View.ts';

interface Standing { saying: Saying; life: Life; lives: Life[]; at: Box | null; block: Block | null; group: Group | null; room: number; /** it is on its way out, and what it said last stays till it has gone */ leaving: boolean; /** it is larger than its place and seen through a window; and how far the pointer has hold of the window's bar */ view: View; paned: boolean; grip: number }
/** what the pointer can be on: an option of a choice, or an amount that may be set */
interface Pick { fact: Choice; id: string }
interface Slide { fact: Amount; from: number; long: number }
const ARROWS: Record<string, readonly [ number, number ]> = { ArrowLeft: [ - 1, 0 ], ArrowRight: [ 1, 0 ], ArrowUp: [ 0, - 1 ], ArrowDown: [ 0, 1 ] };
/** the name of a window's bar, after its sentence's number */
const BAR = '.bar';
/** how many times nearer a map can be looked at than where all of it is seen */
const NEAR = 6;
/** over how much of an amount danger comes into it, before it is there; and how long what was lost takes to dry up, seconds */
const COMING = 0.18, DRYING = 1.5;
const landOf = ( s: Saying ) => s.what.find( ( f ): f is Choice => f.is === 'choice' && f.land !== undefined )?.land;
const toward = ( from: number, to: number, dt: number, seconds: number ) => from + ( to - from ) * ( 1 - Math.exp( - dt * 3 / seconds ) );
const meets = ( a: Box, b: Box, gap: number ) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

export class Interface {

	style: Style;
	clock = 0;
	/** the place the eye is on, kept free, units about the middle; 0 for none */
	eye = 0;
	pointer = { x: - 1, y: - 1, seen: false };
	private large = 1;
	private sayings: Standing[] = [];
	private readonly tolds: Told[] = [];
	private hits: Hit[] = [];
	private on: string | null = null;
	private keyed = false;
	/** what each hit is of, as it was drawn last; the next ones are gathered beside it, so that a fact read meanwhile hears the same answer all through a frame */
	private picks = new Map<string, Pick>();
	private slides = new Map<string, Slide>();
	private next = { picks: new Map<string, Pick>(), slides: new Map<string, Slide>() };
	private sliding: Slide | null = null;
	private slowly: Pick & { key: string; time: number; long: number; /** by a key of its own, wherever the pointer is */ own: boolean } | null = null;
	private pressed: { key: string; x: number; y: number } | null = null;
	/** what is pulled along under its window, by itself or by the window's bar */
	private pulled: { view: View; bar: boolean; x: number; y: number; moved: boolean } | null = null;
	private held: Pick & { thing: Thing } | null = null;
	/** how far the world has come to rest under a page, 0..1, and how far it stays in sight beside it */
	still = 0;
	private beside = 0;

	constructor( style: Style ) {

		this.style = style;

	}

	/** How large all of it is: 1, or more for eyes that need it. The world's places are told in 900ths of the picture's height all the same. */
	get size(): number {

		return this.large;

	}

	set size( to: number ) {

		// (nothing has moved in the picture yet, neither the hand nor what it is on)
		const by = this.large / to;
		if ( by === 1 ) return;
		this.pointer.x *= by;
		this.pointer.y *= by;
		this.hits = this.hits.map( ( h ) => ( { ...h, x: h.x * by, y: h.y * by, w: h.w * by, h: h.h * by } ) );
		this.large = to;

	}

	/** The sentences of the interface. One said before keeps its life. */
	show( sayings: readonly Saying[] ): void {

		const known = new Map( this.sayings.map( ( s ) => [ s.saying, s ] ) );
		this.sayings = sayings.map( ( saying ) => known.get( saying ) ?? { saying, life: new Life(), lives: saying.what.map( () => new Life() ), at: null, block: null, group: null, room: 1, leaving: false, view: new View(), paned: false, grip: 0 } );

	}

	/** Says once what happened just now. The same again, before it has gone, is one more of it. */
	tell( text: string, o: { sort?: string; stays?: number; picture?: string; count?: number } = {} ): void {

		const { sort = 'plain', stays = 5, picture, count = 1 } = o, last = this.tolds.find( ( t ) => t.text === text && t.age < t.stays - 1 );
		if ( last ) Object.assign( last, { count: last.count + count, age: Math.min( last.age, 0.6 ) } ); else this.tolds.push( { text, sort, age: 0, stays, picture, count } );

	}

	// ---- the pointer: a mouse moves it, keys move it from one thing to the next

	move( x: number, y: number ): void {

		x /= this.size;
		y /= this.size;
		const dx = x - this.pointer.x, dy = y - this.pointer.y;
		this.pointer = { x, y, seen: true };
		this.keyed = false;
		const { pressed, sliding, pulled } = this;
		if ( pulled ) { pulled.moved ||= Math.hypot( x - pulled.x, y - pulled.y ) > 5; if ( pulled.bar ) pulled.view.pull( 0, - dy / ( pulled.view.part?.share ?? 1 ) ); else pulled.view.pull( dx, dy ); return; }
		if ( sliding ) { this.slide( x ); return; }
		// (pressed and moved on, what lies there comes along, or all that is seen through that window)
		if ( ! pressed || this.held || Math.hypot( x - pressed.x, y - pressed.y ) <= 7 || this.lift( pressed.key ) || this.slowly ) return;
		const view = this.through( this.hits.find( ( h ) => h.key === pressed.key )?.through );
		if ( ! view ) return;
		this.pulled = { view, bar: false, x, y, moved: true };
		this.pressed = null;

	}

	/** Which of a choice the pointer is on; of an amount that may be set, '' when it is on it. */
	over( fact: Choice | Amount ): string | null {

		const { on } = this, pick = on === null ? undefined : this.picks.get( on );
		return pick?.fact === fact ? pick.id : on !== null && this.slides.get( on )?.fact === fact ? '' : null;

	}

	/** The wheel turned, so many units down. False when there is nothing to move: it is the world's. */
	wheel( d: number ): boolean {

		const view = this.window();
		if ( ! view ) return false;
		this.keyed = false;
		view.turn( d / this.size, this.pointer.x, this.pointer.y );
		return true;

	}

	/** The window the pointer is in, or the only one there is. */
	private window(): View | null {

		const { x, y } = this.pointer, of = this.sayings.filter( ( s ) => s.paned && ! s.leaving && s.life.here > 0 ).map( ( s ) => s.view );
		return of.find( ( { box: b } ) => x > b.x - 40 && x < b.x + b.w + 40 && y > b.y && y < b.y + b.h ) ?? ( of.length === 1 ? of[ 0 ] : null );

	}

	private through( box: Box | null | undefined ): View | null {

		return box ? this.sayings.find( ( s ) => s.view.box === box )?.view ?? null : null;

	}

	/** The option of any choice the pointer is on, by its id. */
	get pointed(): string | null {

		return this.on === null ? null : this.picks.get( this.on )?.id ?? null;

	}

	/** The place what is carried came from, null when nothing is. */
	get carrying(): string | null {

		return this.held?.id ?? null;

	}

	/** The pointer goes down. False when there is nothing there: the act is the world's. */
	press(): boolean {

		const { on } = this;
		this.pressed = on === null ? null : { key: on, x: this.pointer.x, y: this.pointer.y };
		this.sliding = on === null ? null : this.slides.get( on ) ?? null;
		const view = on === null ? this.window() : on.endsWith( BAR ) ? this.sayings[ parseInt( on ) ].view : null;
		if ( view ) this.pulled = { view, bar: on !== null, x: this.pointer.x, y: this.pointer.y, moved: false };
		if ( this.sliding ) this.slide( this.pointer.x ); else this.hold();
		return this.on !== null || this.still > 0;

	}

	/** And up: puts down what was carried, or takes what it went down on. */
	release(): void {

		const { pressed, sliding, pulled } = this;
		this.pressed = this.sliding = this.slowly = this.pulled = null;
		// (pressed on the bare land of a map, a flag is set there)
		if ( pulled && ! pulled.moved && ! pulled.bar && pulled.view.map ) {

			const land = landOf( this.sayings.find( ( s ) => s.view === pulled.view )!.saying ), [ x, y ] = pulled.view.under( this.pointer.x, this.pointer.y );
			if ( land?.plant && x > 0 && y > 0 && x < land.wide && y < land.high ) land.plant( x, y );

		}
		if ( this.held ) this.put(); else if ( pressed && ! sliding && pressed.key === this.on && ! this.option()?.slow ) this.take();

	}

	/** A key goes down or up, by the name a browser gives it. False when it means nothing here: the act is the world's. */
	key( name: string, down = true ): boolean {

		if ( ! down ) {

			if ( name === 'Enter' ) this.slowly = null;
			return false;

		}
		if ( name in ARROWS ) {

			this.step( ...ARROWS[ name ] );
			return true;

		}
		const view = this.window(), by = { PageUp: - 0.85, PageDown: 0.85, '=': - 0.3, '+': - 0.3, '-': 0.3 }[ name ];
		if ( view && by !== undefined ) {

			// (keys that stand on something of a list go on along it, and the window follows)
			const from = this.keyed ? this.hits.find( ( h ) => h.key === this.on ) : undefined;
			if ( from && ! view.map && this.through( from.through ) === view ) {

				const far = ( h: Hit ) => Math.abs( h.y - from.y - by * view.box.h ), row = this.hits.filter( ( h ) => h.through === from.through && this.picks.has( h.key ) );
				this.go( row.reduce( ( a, b ) => far( b ) < far( a ) ? b : a, from ).key );
				return true;

			}
			const { box } = view, { x, y } = this.on ? this.pointer : { x: box.x + box.w / 2, y: box.y + box.h / 2 };
			view.turn( by * box.h, x, y );
			return true;

		}
		return name === 'Enter' ? this.take() : name === ' ' ? this.lift() : name === 'Escape' && this.drop();

	}

	/** The option the pointer is on. */
	private option(): Option | undefined {

		const pick = this.on === null ? undefined : this.picks.get( this.on );
		return pick && read( pick.fact.of ).find( ( o ) => o.id === pick.id );

	}

	/** Begins to hold down what is slow to take. False when what is there is not. */
	private hold(): boolean {

		const option = this.option(), key = this.on;
		if ( key === null || ! option?.slow ) return false;
		const { fact, id } = this.picks.get( key )!, why = option.barred?.();
		if ( why ) this.refuse( fact, id, why ); else this.slowly ??= { key, fact, id, time: 0, long: option.slow, own: false };
		return true;

	}

	/** Takes an option by a key of its own: one that is slow to take, once the key has been down long enough. */
	begin( fact: Choice, id: string ): void {

		const option = read( fact.of ).find( ( o ) => o.id === id );
		if ( ! option?.slow || option.barred?.() ) this.pick( fact, id ); else this.slowly ??= { key: this.name( fact, id ), fact, id, time: 0, long: option.slow, own: true };

	}

	/** That key is up again. */
	end(): void {

		if ( this.slowly?.own ) this.slowly = null;

	}

	private slide( x: number ): void {

		const { fact, from, long } = this.sliding!;
		this.set( fact, ( x - from ) / long * read( fact.most ) );

	}

	private set( fact: Amount, to: number ): void {

		const most = read( fact.most ), step = fact.step ?? most / 100;
		fact.set?.( clamp( Math.round( to / step ) * step, 0, most ) );

	}

	/** Lifts what lies where the pointer is. False when nothing lies there or it may not be moved. */
	lift( key = this.on ): boolean {

		const way = key === null ? undefined : this.picks.get( key ), option = way && read( way.fact.of ).find( ( o ) => o.id === way.id ), thing = option?.holds?.();
		if ( ! way || ! thing || ! way.fact.put ) return false;
		this.held = { ...way, thing };
		return true;

	}

	/** Lets what is carried go back. False when nothing was. */
	drop(): boolean {

		const had = this.held !== null;
		this.held = this.pressed = null;
		return had;

	}

	/** Where an option of this id stands now, or, by its name, the end of an amount that may be set; null when it is not shown: for a hand that shows the way, or a script that plays. */
	stands( id: string ): readonly [ number, number ] | null {

		const key = [ ...this.picks ].find( ( [ , w ] ) => w.id === id )?.[ 0 ], slide = [ ...this.slides ].find( ( [ , s ] ) => s.fact.name === id ), hit = this.hits.find( ( h ) => h.key === ( key ?? slide?.[ 0 ] ) );
		if ( hit && slide && ! key ) return [ ( slide[ 1 ].from + slide[ 1 ].long * read( slide[ 1 ].fact.now ) / read( slide[ 1 ].fact.most ) ) * this.size, ( hit.y + hit.h / 2 ) * this.size ];
		return hit ? [ ( hit.x + hit.w / 2 ) * this.size, ( hit.y + hit.h / 2 ) * this.size ] : null;

	}

	/** Puts what is carried where the pointer is, if that place takes it; else it goes back. */
	put(): void {

		const { held } = this, way = this.on === null ? undefined : this.picks.get( this.on );
		this.held = null;
		if ( ! held || ! way || way.id === held.id ) return;
		const why = this.closed( way, held.id );
		if ( why === null ) way.fact.put!( way.id, held.id ); else if ( why ) this.refuse( way.fact, way.id, why );

	}

	/** Why a place does not take what lies at another: null when it does, nothing to say when it is no place for things. */
	private closed( { fact, id }: Pick, from: string ): string | null {

		const takes = read( fact.of ).find( ( o ) => o.id === id )?.takes;
		return fact.put && takes ? takes( from ) : '';

	}

	private refuse( fact: Choice, id: string, why: string ): void {

		const s = this.sayings.find( ( q ) => q.saying.what.includes( fact ) ), life = s?.lives[ s.saying.what.indexOf( fact ) ].of.get( id );
		if ( life ) Object.assign( life, { refused: 1, why } );

	}

	/** Takes what is pointed at. False when there is nothing there: the act is the world's. */
	take(): boolean {

		if ( this.held ) { this.put(); return true; }
		const pick = this.on === null ? undefined : this.picks.get( this.on );
		if ( pick && ! this.hold() ) this.pick( pick.fact, pick.id );
		return this.on !== null;

	}

	/** Whether steps lead there: what stands at the head and the foot of a page has keys of its own. */
	private stepped( key: string ): boolean {

		const { where } = this.sayings[ parseInt( key ) ].saying;
		return ( this.picks.has( key ) || this.slides.has( key ) ) && ! ( where.at === 'page' && ( where.part === 'top' || where.part === 'foot' ) );

	}

	/** For whoever has no mouse: when nothing is pointed at, what is chosen is, or else the first of the longest list. */
	start(): void {

		if ( this.on !== null ) return;
		const of = this.hits.flatMap( ( { key } ) => { const pick = this.stepped( key ) && this.picks.get( key ); return pick ? [ { key, ...pick, long: read( pick.fact.of ).length } ] : []; } );
		const first = of.find( ( p ) => p.fact.chosen() === p.id ) ?? of.reduce<typeof of[ number ] | null>( ( a, b ) => a && a.long >= b.long ? a : b, null );
		if ( first ) this.go( first.key );

	}

	/** To the next thing that way, (0, 1) down; or, sideways on what is being set, to its next value. */
	step( dx: number, dy: number ): void {

		const slide = this.on === null ? undefined : this.slides.get( this.on ), pick = this.on === null ? undefined : this.picks.get( this.on );
		if ( dx && slide ) {

			this.set( slide.fact, read( slide.fact.now ) + dx * Math.max( slide.fact.step ?? 0, read( slide.fact.most ) / 20 ) );
			return;

		}
		if ( dx && pick?.fact.name !== undefined && pick.fact.sort !== 'keys' ) {

			const of = read( pick.fact.of ), next = of[ of.findIndex( ( o ) => o.id === pick.id ) + dx ];
			if ( ! next ) return;
			this.pick( pick.fact, next.id );
			this.go( this.name( pick.fact, next.id ) );
			return;

		}

		const from = this.hits.find( ( h ) => h.key === this.on ), middle = ( b: Box ) => [ b.x + b.w / 2, b.y + b.h / 2 ];
		const [ x, y ] = from ? middle( from ) : [ this.pointer.x, this.pointer.y ];
		if ( ! from && ! this.pointer.seen ) { this.start(); return; }
		let best: Hit | null = null, least = Infinity;
		for ( const h of this.hits ) {

			const [ hx, hy ] = middle( h ), { through: t } = h;
			// (what a window hides is come to from what it shows)
			if ( ! this.stepped( h.key ) || t && t !== from?.through && ( hx < t.x || hx > t.x + t.w || hy < t.y || hy > t.y + t.h ) ) continue;
			const along = ( hx - x ) * dx + ( hy - y ) * dy, off = Math.abs( ( hx - x ) * dy ) + Math.abs( ( hy - y ) * dx );
			if ( h.key !== this.on && ( ! from || along > 1 ) && along + off * 2 < least ) [ best, least ] = [ h, along + off * 2 ];

		}
		if ( ! best ) return;
		// (what is being set is come to where it stands now)
		const to = this.picks.get( best.key )?.fact, chosen = to?.name !== undefined && to !== pick?.fact ? to.chosen() : null;
		this.go( to && chosen !== null ? this.name( to, chosen ) : best.key );

	}

	private go( key: string ): void {

		const hit = this.hits.find( ( h ) => h.key === key );
		if ( ! hit ) return;
		this.on = key;
		this.keyed = true;

	}

	/** Where something of the world is, in the units of this size. */
	private seen( anchor: Anchor ): PictureSpot {

		const s = anchor(), { size } = this;
		return size === 1 ? s : { x: s.x / size, y: s.y / size, r: s.r / size, ahead: s.ahead };

	}

	// ---- a frame

	frame( dt: number, pen: Pen ): void {

		pen.clock = this.clock += dt;
		if ( ! this.keyed ) this.on = [ ...this.hits ].reverse().find( ( h ) => this.pointer.x >= h.x && this.pointer.x <= h.x + h.w && this.pointer.y >= h.y && this.pointer.y <= h.y + h.h && ( ! h.through || this.pointer.y >= h.through.y && this.pointer.y <= h.through.y + h.through.h && this.pointer.x <= h.through.x + h.through.w + 40 ) )?.key ?? null;
		else {

			// (keys hold the pointer to what they came to, wherever that goes)
			const hit = this.hits.find( ( h ) => h.key === this.on );
			if ( hit ) Object.assign( this.pointer, { x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 } ); else this.on = null;
			if ( hit ) this.through( hit.through )?.bring( hit );

		}
		const { slowly } = this;
		if ( slowly && ! slowly.own && slowly.key !== this.on ) this.slowly = null; else if ( slowly && ( slowly.time += dt ) >= slowly.long ) {

			// (held on, it is taken again, as long as it may be)
			this.pressed = null;
			this.pick( slowly.fact, slowly.id );
			const now = slowly.own ? undefined : this.option();
			if ( now && ! now.barred?.() ) slowly.time = 0; else this.slowly = null;

		}
		this.live( dt );
		this.place( dt, pen );
		this.draw( pen );
		Object.assign( this, this.next );
		// (what is on its way out can be pointed at no more)
		this.hits = pen.hits.filter( ( h ) => ! this.sayings[ parseInt( h.key ) ]?.leaving );

	}

	private paged = false;

	private live( dt: number ): void {

		let worst: Life | null = null, least = Infinity, open = false, beside = false;
		this.sayings.forEach( ( s, n ) => {

			s.saying.what.forEach( ( fact, i ) => this.lives( fact, s.lives[ i ], dt, `${ n }.${ i }`, s.leaving ) );
			const asked: Asked = { since: Math.min( ...s.lives.map( ( l ) => l.since ) ), low: s.lives.some( ( l ) => l.low > 0.01 ) };
			const paged = s.saying.where.at === 'page', told = s.saying.when( asked ), said = told && ( paged || ! this.paged ), { life } = s;
			open ||= told && paged;
			beside ||= told && s.saying.where.at === 'page' && s.saying.where.beside;
			s.leaving = ! said && life.here > 0;
			life.here = clamp( life.here + ( said ? dt / 0.4 : - dt / 0.22 ) );
			life.age = life.here > 0 ? life.age + dt : 0;
			for ( const l of s.lives ) {

				l.here = life.here;
				l.age = life.age;
				l.calls = toward( l.calls, 0, dt, 0.4 );
				if ( said && l.low > 0.5 && l.now < least ) [ worst, least ] = [ l, l.now ];

			}

		} );
		this.paged = open;
		this.still = clamp( this.still + ( open ? dt / 0.35 : - dt / 0.25 ) );
		if ( open ) this.beside = this.still < 0.1 ? Number( beside ) : clamp( this.beside + ( beside ? dt : - dt ) / 0.35 );
		if ( worst ) ( worst as Life ).calls = Math.min( 1, ( worst as Life ).calls + dt * 6 );
		for ( const t of this.tolds ) t.age += dt;
		for ( let i = this.tolds.length - 1; i >= 0; i -- ) if ( this.tolds[ i ].age > this.tolds[ i ].stays ) this.tolds.splice( i, 1 );

	}

	/** Other words stand here from now on; those that come before the last could be read stand whole at once. */
	private anew( l: Life, text: string ): void {

		if ( text !== l.last ) Object.assign( l, { written: l.last && l.since < 0.5 ? 9 : 0, since: 0 } );
		l.last = text;

	}

	private lives( fact: Fact, l: Life, dt: number, key: string, leaving: boolean ): void {

		l.since += dt;
		l.written += dt;
		l.fell = Math.max( 0, l.fell - dt / 0.6 );
		l.rose = Math.max( 0, l.rose - dt / 0.6 );
		l.refused = Math.max( 0, l.refused - dt / 0.5 );
		const turned = ( now: number, few: number ) => {

			if ( ! Number.isNaN( l.now ) && now !== l.now ) {

				// (what creeps does not flash)
				if ( Math.abs( now - l.now ) > few ) {

					l.since = 0;
					if ( now < l.now ) { l.fell = 1; l.dry = 0; } else l.rose = 1;

				}

			}
			l.now = now;
			// what was lost is seen as it dries up
			l.dry = Math.min( 1, l.dry + dt / DRYING );
			if ( Number.isNaN( l.was ) || l.was < now || l.dry >= 1 ) l.was = now;

		};
		if ( fact.is === 'amount' ) {

			const share = clamp( read( fact.now ) / Math.max( 1e-6, read( fact.most ) ) );
			turned( share, 0.004 );
			l.shown = Number.isNaN( l.shown ) ? share : toward( l.shown, share, dt, share > l.shown ? 0.7 : 0.3 );
			const would = fact.would === undefined ? share : clamp( read( fact.would ) / Math.max( 1e-6, read( fact.most ) ) );
			l.would = Number.isNaN( l.would ) ? would : toward( l.would, would, dt, 0.25 );
			const near = fact.low > 0 ? clamp( ( fact.low + COMING - share ) / COMING ) : 0;
			l.low = toward( l.low, near, dt, near > l.low ? 0.6 : 0.2 );
			l.pointed = toward( l.pointed, this.on === `${ key }.` ? 1 : 0, dt, 0.12 );
			if ( fact.against !== undefined ) { const a = read( fact.now ), b = read( fact.against ); l.tips = toward( l.tips, ( a - b ) / Math.max( a, b, 1e-6 ), dt, 0.45 ); }

		} else if ( fact.is === 'thing' && fact.count !== undefined ) {

			// (of another thing there are not more or fewer: there are so many)
			const n = read( fact.count ), name = read( fact.name );
			if ( name !== l.last ) l.now = NaN;
			this.anew( l, name );
			if ( ! leaving ) l.picture = read( fact.picture );
			turned( n, 0 );

		} else if ( fact.is === 'thing' ) {

			this.anew( l, read( fact.name ) );
			if ( ! leaving ) l.picture = read( fact.picture );

		} else if ( fact.is === 'words' ) {

			const text = read( fact.text );
			this.anew( l, text );
			if ( ! leaving ) l.text = text;

		} else if ( fact.is === 'choice' ) this.choices( fact, l, dt, key, leaving );

	}

	private choices( fact: Choice, l: Life, dt: number, key: string, leaving: boolean ): void {

		if ( ! leaving ) l.options = read( fact.of );
		const chosen = fact.chosen();
		if ( chosen !== l.text ) l.since = 0;
		l.text = chosen ?? '';
		// (the fewer places would take what is carried, the more each stands out: a bag that takes it anywhere says nothing)
		const of = l.options, { held } = this, shut = held ? of.map( ( o ) => held.fact === fact && held.id === o.id ? null : this.closed( { fact, id: o.id }, held.id ) ) : [], rare = shut.filter( ( w ) => w !== null ).length / Math.max( 1, of.length );
		of.forEach( ( o, i ) => {

			const life = l.of.get( o.id ) ?? new Life();
			l.of.set( o.id, life );
			const { slowly } = this;
			life.press = slowly?.key === `${ key }.${ o.id }` ? slowly.time / slowly.long : Math.max( 0, life.press - dt / 0.2 );
			life.here = l.here;
			life.age = l.age;
			life.since += dt;
			life.pointed = toward( life.pointed, this.on === `${ key }.${ o.id }` ? 1 : 0, dt, 0.12 );
			life.chosen = toward( life.chosen, chosen === o.id ? 1 : 0, dt, 0.25 );
			life.refused = Math.max( 0, life.refused - dt / 1.6 );
			life.low = toward( life.low, o.barred?.() ? 1 : 0, dt, 0.3 );
			// what lies there now: `since` counts from when it came
			const lies = o.holds?.(), is = lies ? read( lies.name ) : '';
			if ( is !== life.text ) Object.assign( life, { text: is, since: is ? 0 : 99 } );
			const own = held?.fact === fact && held.id === o.id;
			life.held = toward( life.held, own ? 1 : 0, dt, 0.15 );
			life.open = toward( life.open, held && ! own && shut[ i ] === null ? Math.max( rare, life.pointed ) : 0, dt, 0.2 );
			life.shut = toward( life.shut, held && ! own && shut[ i ] !== null ? 1 : 0, dt, 0.2 );

		} );

	}

	/** Takes an option as if it were pointed at and pressed: what cannot be taken is refused, and says why. */
	pick( fact: Choice, id: string ): void {

		const why = read( fact.of ).find( ( o ) => o.id === id )?.barred?.();
		if ( why ) this.refuse( fact, id, why ); else fact.pick( id );

	}

	private group( { what, where }: Saying, lives: readonly Life[], life: Life, spot: PictureSpot | null, away: number | null, view: View ): Group {

		return { facts: what, lives, life, where, spot, away, view,
			take: ( fact, id ) => { const key = this.name( fact, id ); this.next.picks.set( key, { fact, id } ); return key; },
			slide: ( fact, from, long ) => { const key = this.name( fact, '' ); this.next.slides.set( key, { fact, from, long } ); return key; } };

	}

	/** Says everything once where nobody sees it. What is met for the first time (a font, a character, a stroke) costs most, and should be met while the game loads. `more`: the words that are not said yet, such as what things are called and what is told of them. */
	async rehearse( pen: Pen, more = '' ): Promise<void> {

		// (twice: the first time the fonts are sent for)
		for ( let i = 0; i < 2; i ++ ) {

			pen.letters.turn( Infinity );
			for ( const face of this.style.faces ) for ( const char of new Set( more ) ) pen.long( char, { face, size: 20 } );
			for ( const { saying } of this.sayings ) {

				const grown = () => Object.assign( new Life(), { here: 1, age: 9, since: 9, written: 9 } ), lives = saying.what.map( grown ), view = new View(), land = landOf( saying );
				if ( land ) { view.land( { x: 0, y: 0, w: pen.width, h: pen.height }, land.wide, land.high, NEAR ); view.go( land.wide / 2, land.high / 2 ); }
				saying.what.forEach( ( fact, n ) => { this.lives( fact, lives[ n ], 0, '', false ); lives[ n ].written = 9; for ( const l of lives[ n ].of.values() ) Object.assign( l, { age: 9, pointed: 1 } ); } );
				this.style.block( pen, this.group( saying, lives, grown(), { x: 0, y: 0, r: 60, ahead: true }, null, view ), 0 ).draw( 0, 0 );

			}
			await pen.letters.here();

		}

	}

	private place( dt: number, pen: Pen ): void {

		const { style } = this, { width, height } = pen, [ mx, my ] = style.rim, taken: Box[] = [], sides = new Map<Side, Standing[]>(), parts = new Map<Part, Standing[]>(), loose: { s: Standing; want: Box; at: Box; free: boolean }[] = [];
		this.next = { picks: new Map(), slides: new Map() };
		if ( this.eye > 0 ) taken.push( { x: width / 2 - this.eye, y: height / 2 - this.eye, w: this.eye * 2, h: this.eye * 2 } );
		for ( const s of this.sayings ) {

			const { where } = s.saying;
			s.block = null;
			if ( s.life.here <= 0 ) { s.at = null; continue; }
			let spot = where.at === 'over' || where.at === 'on' ? this.seen( where.anchor ) : null, away: number | null = null;
			if ( spot && where.at === 'over' ) {

				// out of the picture: at its edge, on the way to it
				const ex = width / 2 - mx - 20, ey = height / 2 - my - 40, dx = ( spot.x - width / 2 ) * ( spot.ahead ? 1 : - 1 ), dy = spot.y - height / 2, past = Math.max( Math.abs( dx ) / ex, Math.abs( dy ) / ey );
				if ( past > 1 || ! spot.ahead ) {

					away = Math.atan2( dy, dx );
					spot = { x: width / 2 + dx / past, y: height / 2 + dy / past, r: 0, ahead: true };

				}

			}
			const land = landOf( s.saying ), { view } = s;
			if ( land ) {

				// (the right column has its own place beside the land)
				view.land( { x: 0, y: 0, w: width - ( this.broad.get( 'right' ) ?? 320 ) - 2.6 * mx, h: height }, land.wide, land.high, NEAR );
				const [ hx, hy ] = land.here?.() ?? [ land.wide / 2, land.high / 2 ];
				// (opened, it shows most of the land, and the player not far from its middle)
				if ( s.life.age <= dt ) view.go( ( hx * 2 + land.wide / 2 ) / 3, ( hy * 2 + land.high / 2 ) / 3, 1.6 );

			}
			if ( s.paned ) view.step( dt );
			s.grip = toward( s.grip, this.on === `${ this.sayings.indexOf( s ) }${ BAR }` || this.pulled?.bar && this.pulled.view === view ? 1 : 0, dt, 0.15 );
			s.group = this.group( s.saying, s.lives, s.life, spot, away, view );
			s.block = style.block( pen, s.group, this.clock );
			const { w, h } = s.block;
			if ( where.at === 'page' ) parts.set( where.part, [ ...parts.get( where.part ) ?? [], s ] ); else if ( where.at === 'rim' ) sides.set( where.side, [ ...sides.get( where.side ) ?? [], s ] );
			else if ( where.at === 'edge' ) s.at = { x: 0, y: 0, w, h };
			else if ( spot ) {

				const [ px, py ] = s.block.pin ?? ( away === null ? [ w / 2, spot.r + h + 8 ] : [ w / 2, h / 2 ] ), want = { x: spot.x - px, y: spot.y - py, w, h };
				if ( where.at === 'over' && ! s.block.open ) loose.push( { s, want, at: { ...want }, free: true } );
				else s.at = want;

			}

		}
		for ( const [ side, of ] of sides ) {

			const right = side.includes( 'right' ), left = side.includes( 'left' ), low = side.includes( 'bottom' ), high = side.includes( 'top' );
			// those that come and go open their room and close it
			const rooms = of.map( ( s ) => ( s.block!.h + style.gap ) * ease( 0, 1, s.life.here ) ), all = rooms.reduce( ( a, b ) => a + b, - style.gap );
			let y = high ? my : low ? height - my : height / 2 - all / 2;
			of.forEach( ( s, i ) => {

				const { w, h } = s.block!, x = left ? mx : right ? width - mx - w : ( width - w ) / 2;
				s.at = { x, y: low ? y - h : y, w, h };
				y += low ? - rooms[ i ] : rooms[ i ];
				taken.push( s.at );

			} );

		}
		this.lay( pen, parts );
		const list = this.list( pen );
		if ( list ) taken.push( list.at );
		for ( let turn = 0; turn < 12; turn ++ ) {

			for ( const [ i, a ] of loose.entries() ) {

				for ( const b of taken ) if ( meets( a.at, b, 6 ) ) apart( a.at, b, 1 );
				for ( const b of loose.slice( i + 1 ) ) if ( meets( a.at, b.at, 6 ) ) apart( a.at, b.at, 0.5 );
				a.at.x = clamp( a.at.x, mx * 0.6, width - mx * 0.6 - a.at.w );
				a.at.y = clamp( a.at.y, my * 0.6, height - my * 0.6 - a.at.h );

			}

		}
		loose.forEach( ( { s, at, want }, i ) => {

			// no room: the one said later in the list gives way
			const crowded = taken.some( ( b ) => meets( at, b, - 4 ) ) || loose.slice( 0, i ).some( ( b ) => meets( at, b.at, - 4 ) );
			s.room = toward( s.room, crowded ? 0 : 1, dt, 0.25 );
			// it follows what it goes with at once, and makes way for others smoothly
			const ox = at.x - want.x, oy = at.y - want.y, last = this.shifts.get( s ) ?? [ ox, oy ], now: [ number, number ] = [ toward( last[ 0 ], ox, dt, 0.25 ), toward( last[ 1 ], oy, dt, 0.25 ) ];
			this.shifts.set( s, now );
			s.at = { ...at, x: want.x + now[ 0 ], y: want.y + now[ 1 ] };

		} );

	}

	/** how wide each part of the page has been since it was opened: what is read in it now does not move the others */
	private readonly broad = new Map<Part, number>();
	/** where the columns of the open page begin, and for a picture of what height: 0 while none is open */
	private top = [ 0, 0 ];
	/** what stood in the columns last */
	private laid: ReadonlySet<Standing> = new Set();

	private wide( p: Part, of: readonly Standing[] | undefined, least = 0 ): number {

		const w = Math.max( least, this.broad.get( p ) ?? 0, ...( of ?? [] ).filter( ( s ) => ! s.leaving ).map( ( s ) => s.block!.w ) );
		this.broad.set( p, w );
		return w;

	}

	/** A page: a line at its top, what its keys do at its foot, and between them its columns, which begin at one height. That height leaves some room under the head where there is any, and stays while it can: a page that moved with what it holds would take a thing from under the pointer. Beside the world a page keeps to the left. */
	private lay( pen: Pen, parts: Map<Part, Standing[]> ): void {

		const { gap, rim: [ mx, my ] } = this.style, high = ( p: Part ) => ( parts.get( p ) ?? [] ).filter( ( s ) => ! s.leaving ).reduce( ( t, s ) => t + s.block!.h + gap, - gap );
		const order: Part[] = [ 'left', 'middle', 'right' ], stand = [ ...parts.values() ].flat().filter( ( s ) => ! s.leaving ), columns = stand.filter( ( { saying: { where } } ) => where.at === 'page' && order.includes( where.part ) );
		// (another page has widths and a height of its own, also when one is turned to the other)
		if ( this.still === 0 || columns.length && ! columns.some( ( s ) => this.laid.has( s ) ) ) { this.broad.clear(); this.top = [ 0, 0 ]; }
		if ( columns.length ) this.laid = new Set( columns );
		const whole = parts.has( 'whole' ), beside = stand.some( ( { saying: { where } } ) => where.at === 'page' && where.beside );
		const head = Math.max( 0, high( 'top' ) ), foot = Math.max( 0, high( 'foot' ) ), above = my * 1.4 + head + gap, under = my * 1.3 + foot + gap;
		// (a column that is empty for now has its room all the same)
		const used = order.filter( ( p ) => this.sayings.some( ( s ) => s.block && s.saying.where.at === 'page' && s.saying.where.part === p ) ), ways = used.map( ( p ) => this.wide( p, parts.get( p ), p === 'right' ? 320 : 0 ) );
		const all = ways.reduce( ( t, w ) => t + w, 0 ), between = clamp( ( pen.width - all - 4 * mx ) / Math.max( 1, used.length - 1 ), gap * 1.6, gap * 4 ), tall = Math.max( ...used.map( high ), 200 );
		// (beside the world every page begins right under its head)
		if ( beside ) this.top = [ above, pen.height ];
		else if ( this.top[ 1 ] !== pen.height || this.top[ 0 ] + tall > pen.height - under ) this.top = [ Math.min( this.top[ 1 ] === pen.height ? this.top[ 0 ] : Infinity, clamp( pen.height - under - tall, above, pen.height * 0.26 ) ), pen.height ];
		const [ top ] = this.top, room = pen.height - under - top, from = new Map<Part, number>( [ [ 'whole', 0 ] ] );
		let x = whole || beside ? mx * 1.6 : Math.max( mx * 1.5, ( pen.width - all - between * ( used.length - 1 ) ) / 2 );
		used.forEach( ( p, i ) => { from.set( p, whole && p === 'right' ? pen.width - mx * 1.6 - ways[ i ] : x ); x += ways[ i ] + between; } );
		for ( const [ part, of ] of parts ) {

			let y = part === 'whole' ? 0 : part === 'top' ? my * 1.4 : part === 'foot' ? pen.height - my * 1.3 - foot : top;
			// what is too much for the page is seen through a window: the tallest of its column gives way
			const stay = of.filter( ( s ) => ! s.leaving ), past = order.includes( part ) ? high( part ) - room : 0, gives = past > 1 && stay.length ? stay.reduce( ( a, b ) => b.block!.h > a.block!.h ? b : a ) : null;
			for ( const s of of ) {

				// (what leaves stays where it was, and what comes in its place has the whole of it at once)
				if ( s.leaving && s.at ) continue;
				const { w, h } = s.block!;
				s.at = { x: from.get( part ) ?? ( part === 'foot' ? pen.width - mx * 1.6 - w : beside ? mx * 1.6 : ( pen.width - w ) / 2 ), y, w, h: s === gives ? h - past : h };
				s.paned = s === gives || part === 'whole';
				if ( s === gives ) {

					s.view.list( s.at, h );
					// (another list is read from its beginning)
					const list = s.saying.what.find( ( f ) => f.is === 'choice' ), first = list ? s.lives[ s.saying.what.indexOf( list ) ].options[ 0 ]?.id ?? '' : '';
					if ( first !== s.view.of ) s.view.go( 0, 0 );
					s.view.of = first;

				}
				y += s.at.h + gap;

			}

		}

	}

	private readonly shifts = new WeakMap<Standing, [ number, number ]>();

	/** What was told lately stands at the foot of the left side, above what is said there. */
	private list( pen: Pen ): { at: Box; block: Block } | null {

		const lines = this.tolds.slice( - 5 );
		if ( ! lines.length || this.still > 0.5 ) return null;
		const block = this.style.told( pen, lines ), [ mx, my ] = this.style.rim;
		const under = this.sayings.filter( ( s ) => s.block && s.saying.where.at === 'rim' && s.saying.where.side === 'bottom-left' ).reduce( ( t, s ) => t + s.block!.h + this.style.gap, 0 );
		return { block, at: { x: mx, y: pen.height - my - under - block.h, w: block.w, h: block.h } };

	}

	private draw( pen: Pen ): void {

		const { style } = this;
		// what goes with the world lies under what stands on the rim
		const order = ( s: Standing ) => s.saying.where.at === 'edge' ? - 1 : s.saying.where.at === 'on' ? 0 : s.saying.where.at === 'over' ? 1 : s.saying.where.at === 'page' ? s.saying.where.part === 'whole' ? 3.5 : 4 : 3;
		for ( const s of [ ...this.sayings ].sort( ( a, b ) => order( a ) - order( b ) ) ) {

			if ( ! s.at || ! s.block || s.block.w <= 0 ) continue;
			const { at, block, saying, view, paned } = s, side = saying.where.at === 'rim' ? saying.where.side : '';
			pen.with( { solid: ease( 0, 1, s.life.here ) * ( saying.where.at === 'over' ? s.room : 1 ) }, () => {

				if ( side ) this.shade( pen, at, side );
				pen.with( { pane: paned ? view.pane : undefined }, () => block.draw( at.x, at.y - ( paned ? view.up : 0 ) ) );
				const part = paned ? view.part : null, { box } = view;
				if ( ! part ) return;
				pen.hit( `${ this.sayings.indexOf( s ) }${ BAR }`, box.x + box.w + 24, box.y - 10, 36, box.h + 20 );
				style.more( pen, box, part.from, part.share, s.grip );

			} );

		}
		const list = this.list( pen );
		if ( list ) {

			this.shade( pen, list.at, 'bottom-left' );
			list.block.draw( list.at.x, list.at.y );

		}
		if ( this.held ) style.carried( pen, this.held.thing, this.pointer.x, this.pointer.y, this.clock );
		pen.still = [ style.still[ 0 ], style.still[ 1 ], style.still[ 2 ], style.still[ 3 ] * ease( 0, 1, this.still ) ];
		pen.beside = this.beside;
		// (while keys lead, what they came to shows itself, and there is no hand)
		if ( this.pointer.seen && ( ! this.keyed || this.held ) ) style.pointer( pen, this.pointer.x, this.pointer.y, this.on ? 1 : 0, this.clock );

	}

	/** Where words stand on the rim the picture darkens towards that whole edge, as through a graded filter: never a patch under them. Words elsewhere have the shade of their own strokes alone. */
	private shade( pen: Pen, at: Box, side: string ): void {

		const { width: w, height: h } = pen, far = 1000, deep = 0.35, soft = side === 'left' || side === 'right' ? 900 : 440;
		pen.shade( side.startsWith( 'top' ) ? { x: - far, y: - far, w: w + 2 * far, h: far + at.y + at.h * deep } : side.startsWith( 'bottom' ) ? { x: - far, y: at.y + at.h * ( 1 - deep ), w: w + 2 * far, h: far + h } : side === 'left' ? { x: - far, y: - far, w: far + at.x + at.w * deep, h: h + 2 * far } : { x: at.x + at.w * ( 1 - deep ), y: - far, w: far + w, h: h + 2 * far }, soft, pen.solid );

	}

	/** Under what name the pointer finds this. */
	private name( fact: Fact, id: string ): string {

		for ( const [ n, s ] of this.sayings.entries() ) {

			const i = s.saying.what.indexOf( fact );
			if ( i >= 0 ) return `${ n }.${ i }.${ id }`;

		}
		return id;

	}

}

/** Moves `a` off `b` the shortest way; `b` too when they share the way. */
function apart( a: Box, b: Box, share: number ): void {

	const gap = 7, left = a.x + a.w + gap - b.x, right = b.x + b.w + gap - a.x, up = a.y + a.h + gap - b.y, down = b.y + b.h + gap - a.y;
	const x = left < right ? - left : right, y = up < down ? - up : down;
	if ( Math.abs( y ) <= Math.abs( x ) ) { a.y += y * share; if ( share < 1 ) b.y -= y * share; } else { a.x += x * share; if ( share < 1 ) b.x -= x * share; }

}
