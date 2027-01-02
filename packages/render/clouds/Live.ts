// The clouds for a sky that is seen live: what Clouds.ts works out anew for every picture goes on here from frame to frame, a little of it in each.
//
// A round sets every cloud where it stands now (ride.wgsl), looks after some of the nets' blocks (cells.wgsl, roam.wgsl, shade.wgsl), takes
// a few looks for each picture (Sight.ts) and works out what those looks missed: bricks of the shapes at hand (Stock.ts), and the light of
// the grains they came through (trail.wgsl). A frame does as much of a round as the time it stands for asks (Rota.ts): the
// blocks, the light's paths and the camera's own picture get their share in every frame, and the picture of the sky all round and the bricks in some. What the shaders count is rounds, but in the pictures.
// All light is in the units that the clear sky was given; what is kept of the light in the clouds is told by the lamp's own, so it goes with the hour.
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { Rota } from '../detail/Rota.ts';
import type { Book } from './Book.ts';
import type { AirTables } from './ClearSky.ts';
import type { CloudLight, Flash, Sheet, Shower } from './Clouds.ts';
import { EASED } from './Eases.ts';
import { ACROSS, BLOCK, HIGH, NETS, STRAYS, netsRound, type Round, type View } from './Lists.ts';
import { RIMS, ROUND, Rounds, type Todo } from './Rounds.ts';
import { shader } from './shaders.ts';
import type { Before, Between, Sight } from './Sight.ts';
import { CLOUD, heightsOf, sheetPage, type Slice } from './Slices.ts';
import { Stock, type StockOptions } from './Stock.ts';
import { eddiesOf, turnsOf, type Turns } from './Tables.ts';

type V2 = readonly [ number, number ];
const SHEET = 50, SHOWER = 10, LIGHT = 124, MANY_SHEETS = 12, MANY_SHOWERS = 256;
const BLOCKS = ( ACROSS / BLOCK ) ** 2 * ( HIGH / BLOCK ), GRAINS = [ ACROSS / 2, ACROSS / 2, HIGH / 2 * NETS ], ALL_GRAINS = GRAINS[ 0 ] * GRAINS[ 1 ] * GRAINS[ 2 ];
/** Where the lists of what is asked for begin, and the bits (asks.wgsl); how much the list of path ends holds (trail.wgsl). */
const ASKED = { grains: 49168, room: 65536, bits: 114704, ofBricks: 114704 + ALL_GRAINS / 32 }, DEEPER = 65536;
/** Texels a side of a sheet of the rain's map, and how many rows of one a frame draws. */
const RAIN = 512, ROWS = 64;
/** Paths that are under way at most, and numbers of each (`Way` in trail.wgsl); and what its list of them holds. */
const WAYS = 65536, WAY = 20, SLOTS = 32768, PARTS = 7 * 64 * 14 * 5, WIDELY = 7 * 64 * 16, NEXT = 16 + 3 * WAYS + SLOTS + PARTS * 38 + WIDELY;
/** m: so much higher and lower than the clouds the cells may tell of some, for they are tall far off. */
const TALL = 250;
/** Whose turn it is to have a new path, one after the other: grains that looks asked for or, in the air over the sea, that other paths did ( 1 ); first those of which little is known, then all ( 1 ). And how many of the free ways are given away when they have had their choice. */
const TURNS = [ [ 0, 0, 0.6 ], [ 1, 0, 0.7 ], [ 1, 1, 0.8 ], [ 0, 1, 1 ] ] as const;
/** What the paths of the light go through (trail.wgsl), where all of it falls to one picture. */
const WHOLE = [ 'choose', 'begin', 'go', 'finish', 'learn', 'tell' ] as const;
/** How little the grains of light go by their neighbours (glow.wgsl). */
const SOFT = 4;
/** m round a stroke of lightning within which the clouds are lit by it. */
export const LIT = 9000;
/** How many paths are under way for that, their steps in a sixtieth of a second, and how many begin from a grain at once. It is all over in a second: so this work goes on in every picture, and does not wait for the rounds of the rest. */
const STRUCK = { ways: 32768, turns: 100, steps: 24, young: 4, known: 128, forgets: 1800 };
/** Where in a round each piece of work has its place, the bricks in two halves: those that take longest fall to different frames, were there two of them to a round or four. */
const PLACES = { cells: 0, light: 0.5, bricks: [ 0.26, 0.76 ] };
/** g/m3 of sheets thinner than this are none. */
const FAINT = 1e-4;

/** One moment of the live sky. */
export interface Now {
	/** the clouds' own seconds */
	t: number;
	lit: CloudLight;
	sheets: readonly Sheet[];
	showers: readonly Shower[];
	/** so many of the clouds' own seconds later the clouds stand that the light sees, and the sheets by then: what is told of it is a while old (cells.wgsl) */
	soon: { after: number; sheets: readonly Sheet[] };
	/** m/s, in the clouds' own seconds, of each air that something rides on */
	winds: readonly V2[];
	/** the scene's seconds since the last frame, and the clouds' own; how much brighter the last frame's light is in the units of now */
	seconds: number;
	own: number;
	/** how much of a round of all the work goes by in that time, 1 for all */
	share: number;
	gain?: number;
	/** a stroke of lightning that burns, or will in a second or so: the clouds take a while to find out what they make of it. `id`: which, over 0 */
	flash?: Flash & { id: number };
}
/** How much of each thing a round does. */
export interface Pace {
	/** blocks that come in, at most: an eye that flies a kilometre and a half in a second brings some thousands in that time, and whoever asks one that had no turn yet is told of another place; and the share of a usual round of the others */
	young: number;
	rounds: number;
	/** nets of which it is told anew how far from cloud every place is */
	nets: number;
	/** grains whose light somebody asked for: so many are gone through for those that may have their turn */
	grains: number;
	/** paths that are under way at once, and how many steps each goes in a round */
	ways: number;
	steps: number;
	/** how often the light is turned on a path at most: what would be found after that is none of what is seen in the pictures made at leisure (Clouds.ts, `follow`) */
	turns: number;
	/** so many paths of a grain count for its light, and so many begin at once; and s after which they count for half */
	known: number;
	more: number;
	fades: number;
	/** s that the clouds which the light sees are ahead of those that are seen (`soon` in Now) */
	ahead: number;
	/** bricks (Stock.ts), and for which part of the time that one stands it is made */
	bricks: number;
	halfway: number;
	/** looks before every block was looked at once: only to try whether all runs */
	blind?: boolean;
}
export const PACE: Pace = { young: 768, rounds: 1, nets: 1, grains: 32768, ways: WAYS / 2, steps: 96, turns: 192, known: 64, more: 5, fades: 0.6, ahead: 1, bricks: 512, halfway: 0.6 };
/** For the frames before a sky is shown for the first time. */
export const HASTE: Pace = { ...PACE, young: 8192, rounds: 6, nets: NETS, grains: 65536, steps: 192, bricks: 8192 };

/** A slice of time on the card. */
interface Staged { of: Slice; begins: GpuBuffer; ends: GpuBuffer; lists: GpuBuffer }

export class LiveClouds {

	readonly stock: Stock;
	readonly rounds = new Rounds();
	/** the light that comes from beyond the air, but for the moon's (lamp.wgsl) */
	aglow: GpuTexture | null = null;
	private readonly grams: GpuTexture;
	private readonly shade: GpuTexture;
	private readonly glow: GpuTexture;
	private readonly rain: GpuTexture;
	private readonly dark: GpuTexture;
	private readonly eddies: GpuTexture;
	private readonly turns: Turns[] = [];
	private readonly smooth: GpuSampler;
	private readonly around: GpuSampler;
	private readonly buffers: Record<'cells' | 'about' | 'peak' | 'crests' | 'spread0' | 'spread1' | 'roams' | 'lore' | 'tries' | 'asked' | 'deeper0' | 'deeper1' | 'next' | 'ways' | 'again' | 'clouds' | 'sheets' | 'clouds1' | 'sheets1' | 'showers' | 'todo' | 'both' | 'eases', GpuBuffer>;
	private readonly numbers: Record<'N' | 'V' | 'F' | 'B' | 'C' | 'H' | 'ride', GpuBuffer>;
	private readonly each: GpuBuffer[];
	/** the numbers of trail.wgsl, for each of `TURNS` */
	private readonly trails: readonly GpuBuffer[];
	private slice: Staged | null = null;
	private readonly staged = new Map<Slice, Staged>();
	/** the rounds of its work, and how many pictures there were: never fewer */
	private readonly rota = new Rota();
	private pictures = 0;
	/** what of the lists of all that is asked for was gone through, and begins again with the next frame */
	private readonly done = { light: true, bricks: true };
	/** steps that the paths of the light have yet to go for this picture's share, and a number of its own for each picture */
	private walks = 0;
	private piece = 0;
	/** whether the light of a stroke is to be wiped before the next one is told */
	private begins = false;
	/** what is still to be done of this frame */
	private waits: ( ( before?: Before ) => void ) | null = null;
	/** whether every block was looked at once: before that a brick of the stock would be worked out without the clouds that are not known yet */
	private whole = false;
	/** in which round that was */
	private since = 0;
	/** rounds since it last rained: the map is wiped before it may tell of the next rain */
	private dry = 0;
	/** what of the rain's map came into a net with this slice, and is drawn before anybody asks for it: there lies the rain of its other side, kilometres away */
	private comes: { sheet: number; column: number; row: number; wide: number; high: number }[] = [];
	private readonly strips: GpuBuffer[] = [];
	private lit: CloudLight | null = null;
	/** what is known of the light of a stroke of lightning, and since which picture that one is told */
	private struck: { id: number; since: number; glow: GpuTexture; known: Record<'lore' | 'tries' | 'next' | 'ways' | 'V' | 'H', GpuBuffer>; trails: readonly GpuBuffer[] } | null = null;
	private readonly nothing: GpuTexture;
	/** for trials: overrides of trail.wgsl; and whether each step of the light is a pass of its own, for its time to be taken */
	trying: Record<string, number> = {};
	finely = false;

	constructor( private readonly kit: Kit, private readonly book: Book, private readonly clear: AirTables, private readonly finest = 25, stock: StockOptions = {} ) {

		const cells = [ ACROSS, ACROSS, HIGH * NETS ], both = TEXTURE.SAMPLED | TEXTURE.STORAGE, uniform = ( name: string, words: number ) => kit.buffer( `clouds, ${ name }`, words * 4, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.stock = new Stock( kit, stock );
		this.grams = kit.texture( 'clouds, cells', 'r16float', cells, both, '3d' );
		this.shade = kit.texture( 'clouds, shade', 'r16float', cells, both, '3d' );
		this.glow = kit.texture( 'clouds, glow', 'rgba16float', GRAINS, both, '3d' );
		this.rain = kit.texture( 'clouds, rain', 'r16float', [ RAIN, RAIN, NETS ], both );
		this.dark = kit.texture( 'clouds, no light', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.nothing = kit.texture( 'clouds, no glow', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '3d' );
		this.eddies = eddiesOf( kit );
		this.smooth = kit.sampler( 'clouds', true, 'repeat' );
		this.around = kit.sampler( 'clouds, around', true, 'repeat', 'repeat' );
		const deeper = ( 16 + DEEPER + ALL_GRAINS / 32 ) * 4;
		this.buffers = {
			cells: kit.buffer( 'clouds, cells', ACROSS * ACROSS * HIGH * NETS * 2 ), about: kit.buffer( 'clouds, about blocks', BLOCKS * NETS * 32 ), peak: kit.buffer( 'clouds, thickest', BLOCKS * NETS * 4 ), crests: kit.buffer( 'clouds, thickest of grains', BLOCKS * NETS * 64 ),
			spread0: kit.buffer( 'clouds, spread', BLOCKS * 8 ), spread1: kit.buffer( 'clouds, spread', BLOCKS * 8 ), roams: kit.buffer( 'clouds, how far apart', BLOCKS * NETS * 32 ),
			lore: kit.buffer( 'clouds, light of grains', ALL_GRAINS * 8 ), tries: kit.buffer( 'clouds, paths of grains', ALL_GRAINS * 4 ),
			asked: kit.buffer( 'clouds, asked for', ( ASKED.ofBricks + Math.ceil( this.stock.places / 32 ) ) * 4 ), deeper0: kit.buffer( 'clouds, asked for by paths', deeper ), deeper1: kit.buffer( 'clouds, asked for by paths', deeper ), next: kit.buffer( 'clouds, free ways', NEXT * 4 ), ways: kit.buffer( 'clouds, paths', WAYS * WAY * 4 ), again: kit.buffer( 'clouds, light of the air', GRAINS[ 0 ] * GRAINS[ 1 ] * 16 ),
			clouds: kit.buffer( 'clouds, up', 32768 * CLOUD * 4 ), sheets: kit.buffer( 'clouds, sheets', MANY_SHEETS * SHEET * 4 ), clouds1: kit.buffer( 'clouds, up a little later', 32768 * CLOUD * 4 ), sheets1: kit.buffer( 'clouds, sheets a little later', MANY_SHEETS * SHEET * 4 ), showers: kit.buffer( 'clouds, showers', MANY_SHOWERS * SHOWER * 4 ), todo: kit.buffer( 'clouds, blocks', NETS * BLOCKS * 2 * 16 ),
			both: kit.buffer( 'clouds, shades on their way', EASED * BLOCK ** 3 * 4 ), eases: kit.buffer( 'clouds, blocks on their way', EASED * 8 ),
		};
		this.numbers = { N: uniform( 'nets', NETS * 12 ), V: uniform( 'light', LIGHT ), F: uniform( 'falls', 8 ), B: uniform( 'baking', 4 ), C: uniform( 'cells', 8 ), H: uniform( 'sharing', 4 ), ride: uniform( 'ride', 8 ) };
		this.trails = TURNS.map( () => uniform( 'trails', 24 ) );
		this.each = Array.from( { length: NETS }, ( _, k ) => kit.uniform( 'clouds, net', Uint32Array.of( k, 0, 0, 0 ) ) );

	}

	/** Makes ready for a slice of time that is to come; its pages have to be in the book, and stay there. */
	stage( slice: Slice ): Staged {

		const { kit, book } = this, pages = slice.pages.map( ( key ) => book.ask( key ) );
		if ( pages.some( ( n ) => n < 0 ) ) throw new Error( 'clouds: a page of the next slice is not here yet' );
		for ( const records of [ slice.begins, slice.ends ] ) {

			const u = new Uint32Array( records.buffer );
			for ( let n = 0; n < slice.clouds; n ++ ) {

				u[ n * CLOUD + 3 ] = pages[ slice.which[ 2 * n ] ];
				u[ n * CLOUD + 7 ] = pages[ slice.which[ 2 * n + 1 ] ];

			}

		}
		const one = { of: slice, begins: kit.filled( 'clouds, at first', slice.begins ), ends: kit.filled( 'clouds, at last', slice.ends ), lists: kit.filled( 'clouds, by place', slice.lists ) };
		this.staged.set( slice, one );
		return one;

	}

	/** Goes over to it. */
	take( slice: Slice ): void {

		const { slice: before, staged } = this;
		this.slice = staged.get( slice ) ?? this.stage( slice );
		staged.delete( slice );
		for ( const one of [ before?.begins, before?.ends, before?.lists ] ) one?.destroy();
		this.rounds.take( slice );
		slice.nets.forEach( ( { i, j }, sheet ) => {

			// ( nobody asks the finest one's: rain.wgsl )
			const old = before?.of.nets[ sheet ], [ x, y ] = [ i - ( old?.i ?? Infinity ), j - ( old?.j ?? Infinity ) ], a = RAIN / ACROSS * BLOCK, first = ( now: number, on: number ): number => ( ( on > 0 ? now - on + ACROSS / BLOCK / 2 : now - ACROSS / BLOCK / 2 ) * a ) & ( RAIN - 1 );
			if ( sheet === 0 ) return;
			if ( Math.max( Math.abs( x ), Math.abs( y ) ) >= ACROSS / BLOCK ) this.comes.push( { sheet, column: 0, row: 0, wide: RAIN, high: RAIN } );
			else {

				if ( x !== 0 ) this.comes.push( { sheet, column: first( i, x ), row: 0, wide: Math.abs( x ) * a, high: RAIN } );
				if ( y !== 0 ) this.comes.push( { sheet, column: 0, row: first( j, y ), wide: RAIN, high: Math.abs( y ) * a } );

			}

		} );

	}

	/** One frame. Every picture is looked at from its own view. The first frames look at nothing yet. `waits`: the first of the pictures and what comes after the looks wait for `looks`. */
	frame( now: Now, views: readonly { sight: Sight; view: View | Round }[], pace: Pace = PACE, waits = false ): void {

		// ( one that nobody ended )
		this.looks();
		const { kit, book, clear, slice, buffers: b, numbers: n, smooth, around, stock, done } = this, falls = this.rota.next( now.share ), n_ = this.rota.count, due = { cells: falls( PLACES.cells ), light: falls( PLACES.light ), bricks: pace.bricks * PLACES.bricks.filter( falls ).length / PLACES.bricks.length };
		if ( ! slice ) throw new Error( 'clouds: no slice of time yet' );
		const { lit, winds } = now, own = ( ( n_ * 0x9e3779b1 ) >>> 8 ), showers = now.showers.slice( 0, MANY_SHOWERS );
		this.lit = lit;
		const { lamp, todo } = this.set( now, slice.of, showers, n_, own, pace, due.cells, due.bricks );
		if ( ! this.whole && this.rounds.waiting === 0 ) [ this.whole, this.since ] = [ true, n_ ];
		const book_ = { ...book.bindings, eddies: this.eddies, around, sheets: b.sheets }, shapes = { ...book_, wraps: around, clouds: b.clouds, list: slice.lists }, moved = winds.map( ( [ x, y ], k ) => [ x * now.own, y * now.own, k === 0 ? LIFTS * now.own : 0 ] as const ), between: Between = { seconds: now.seconds, moved, gain: now.gain ?? 1, stroke: now.flash && { id: now.flash.id, at: middle( now.flash ), round: LIT } }, struck = now.flash ? this.strikes( now.flash, ++ this.pictures, now.seconds, pace ) : ( this.pictures ++, null ), burning: Record<string, number> = struck ? { STRUCK: 1 } : {};
		const sights = this.whole || pace.blind ? views.filter( ( { sight, view } ) => sight.set( view, between, slice.of.top, now.share ) ) : [];
		const deeper = [ b.deeper0, b.deeper1 ], [ asks, answers ] = [ deeper[ n_ & 1 ], deeper[ n_ & 1 ^ 1 ] ], rain = { F: n.F, rain: this.rain };
		const step = ( file: string, entry: string, constants: Record<string, number> = {} ) => kit.compute( `clouds, ${ entry }`, shader( file ), entry, constants );

		const seen = { ...lamp, ...book_, ...stock.bindings, ...rain, grams: this.grams, shade: this.shade, glow: this.glow, roams: b.roams, asked: b.asked, struck: struck?.glow ?? this.nothing };
		type Part = ( name: string, run: ( pass: ComputePass ) => void ) => void;
		const parts = ( encoder: Encoder ): Part => ( name, run ) => passed( encoder, { label: `clouds, ${ name }` }, run ), late = ( { sight }: { sight: Sight } ): boolean => waits && sight === views[ 0 ].sight, look = ( part: Part, { sight }: { sight: Sight }, k: number, before?: Before ): void => {

			part( `look ${ k }`, ( pass ) => sight.look( pass, seen, { ...RIMS, ...burning }, before ) );
			part( `fuse ${ k }`, ( pass ) => sight.fuse( pass, smooth ) );

		};
		const ride = ( pass: ComputePass ) => step( 'ride.wgsl', 'ride' ).run( pass, { R: n.ride, begins: slice.begins, ends_: slice.ends, clouds_out: b.clouds, later_out: b.clouds1 }, Math.ceil( slice.of.clouds / 64 ) );
		kit.submit( 'clouds, live', ( encoder ) => {

			if ( done.light ) {

				encoder.clearBuffer( b.asked, 8, 4 );
				encoder.clearBuffer( b.asked, ASKED.bits * 4, ( ASKED.ofBricks - ASKED.bits ) * 4 );

			}
			if ( done.bricks ) {

				encoder.clearBuffer( b.asked, 0, 8 );
				encoder.clearBuffer( b.asked, 12, 4 );
				encoder.clearBuffer( b.asked, 44, 16 );
				encoder.clearBuffer( b.asked, ASKED.ofBricks * 4 );

			}
			done.light = done.bricks = false;
			for ( const { sight } of sights ) encoder.clearBuffer( sight.wiped, 0, 8 );
			const part = parts( encoder );
			if ( todo.all > 0 ) part( 'cells', ( pass ) => {

				ride( pass );
				if ( this.dry < 2 * NETS * RAIN / ROWS ) {

					const pour = ( F: GpuBuffer, wide: number, high: number ) => step( 'pour.wgsl', 'pour' ).run( pass, { N: n.N, F, showers: b.showers, rain_out: this.rain }, wide / 8, high / 8 );
					this.comes.forEach( ( { wide, high }, k ) => pour( this.strips[ k ], wide, high ) );
					if ( due.cells ) pour( n.F, RAIN, ROWS );

				}
				this.comes = [];
				step( 'cells.wgsl', 'visit', { ...RIMS, BARE_TOO: 0 } ).run( pass, { ...shapes, clouds: b.clouds1, sheets: b.sheets1, ...rain, N: n.N, todo: b.todo, frame: n.C, cells: b.cells, about_out: b.about, grams_out: this.grams, glow_out: this.glow }, todo.cells );
				step( 'crest.wgsl', 'crest' ).run( pass, { N: n.N, todo: b.todo, frame: n.C, grams: this.grams, peak_out: b.peak, crests_out: b.crests }, todo.cells );
				if ( due.cells ) for ( let k = 0; k < NETS; k ++ ) if ( ( k + n_ ) % NETS < pace.nets ) {

					const W = this.each[ k ], both = [ b.spread0, b.spread1 ], groups = BLOCKS / 64;
					step( 'roam.wgsl', 'start' ).run( pass, { N: n.N, W, about: b.about, spread_out: both[ 0 ], apart_out: b.roams }, groups );
					for ( let q = 0; q < 7; q ++ ) step( 'roam.wgsl', 'widen' ).run( pass, { N: n.N, W, spread_in: both[ q & 1 ], spread_out: both[ q & 1 ^ 1 ], apart_out: b.roams }, groups );

				}

			} );
			if ( todo.all > todo.shade || todo.eases.many > 0 ) part( 'shade', ( pass ) => {

				const own = { ...lamp, grams: this.grams, peak: b.peak, todo: b.todo, frame: n.C, both: b.both, eases: b.eases }, does = ( entry: string, shade: Bindings, many: number ) => { if ( many > 0 ) step( 'shade.wgsl', entry, RIMS ).run( pass, { ...own, ...shade }, many ); };
				does( 'hide', { shade_out: this.shade }, todo.eased - todo.shade );
				does( 'find', { shade: this.shade }, todo.all - todo.eased );
				does( 'ease', { shade_out: this.shade }, todo.eases.many );

			} );
			sights.forEach( ( { sight }, k ) => part( `air ${ k }`, ( pass ) => sight.veil( pass, seen, { ...RIMS, ...burning } ) ) );
			sights.forEach( ( one, k ) => { if ( ! late( one ) ) look( part, one, k ); } );

		} );
		this.waits = ( before ) => kit.submit( 'clouds, live', ( encoder ) => {

			const part = parts( encoder );
			sights.forEach( ( one, k ) => { if ( late( one ) ) look( part, one, k, before ); } );
			// the light inside the clouds: who gets a path, where that begins, how it goes on, and what those find that end
			const follow = ( name: string, turns: readonly { R: GpuBuffer; grains: GpuBuffer; ALL: number }[], known: Bindings, ways: number, constants: Record<string, number>, first?: ( pass: ComputePass ) => void, which: readonly string[] = WHOLE ) => {

				const own = { ...lamp, shade: this.shade, world: clear.world, aglow: this.aglow ?? this.dark, grams: this.grams, about: b.about, roams: b.roams, deeper: asks, ...known, glow: known.glow_out, peak: b.peak, crests: b.crests, R: turns[ 0 ].R };
				const does = ( entry: string, bindings: Bindings = own, many = ways, more: Record<string, number> = {} ) => ( pass: ComputePass ) => step( 'trail.wgsl', entry, { ...RIMS, ...constants, ...more, ...this.trying } ).run( pass, bindings, Math.ceil( many / 64 ) );
				const retold = ( pass: ComputePass ): void => [ 'retell', 'reput' ].forEach( ( entry ) => step( 'trail.wgsl', entry, { ...RIMS, ...this.trying } ).run( pass, { ...own, again: b.again }, GRAINS[ 0 ] / 8, GRAINS[ 1 ] / 8 ) );
				const steps: [ string, ( pass: ComputePass ) => void ][] = [
					[ 'choose', ( pass ) => { first?.( pass ); does( 'rest' )( pass ); for ( const { ALL, ...list } of turns ) does( 'choose', { ...own, ...list }, pace.grains, { ALL } )( pass ); } ],
					[ 'begin', does( 'begin' ) ], [ 'go', does( 'go' ) ], [ 'finish', does( 'finish' ) ], [ 'learn', does( 'learn' ) ], [ 'tell', ( pass ) => { does( 'tell' )( pass ); does( 'put' )( pass ); if ( constants.ALONE ) return; if ( lit.under ) retold( pass ); does( 'sum_up', own, PARTS / 4 )( pass ); does( 'weigh', own, PARTS / 4 )( pass ); } ],
				];
				const does_ = which.flatMap( ( how ) => steps.filter( ( [ one ] ) => one === how ) );
				if ( this.finely ) for ( const [ how, run ] of does_ ) part( `${ name }, ${ how }`, run ); else part( name, ( pass ) => does_.forEach( ( [ , run ] ) => run( pass ) ) );

			};
			const freed = ( next: GpuBuffer ): void => {

				encoder.clearBuffer( next, 0, 64 );
				encoder.clearBuffer( next, ( 16 + 2 * WAYS ) * 4, SLOTS * 4 );

			};
			// ( the paths go on a little in every picture. Once in a round those that have come to their end tell what they found, and others begin: with all of it in one picture that one took as long as two )
			const spread = now.share < 1, light = ( which?: readonly string[] ) => follow( 'light', TURNS.map( ( [ list, ALL ], n ) => ( { R: this.trails[ n ], grains: list ? answers : b.asked, ALL } ) ), { lore: b.lore, tries: b.tries, next: b.next, ways: b.ways, H: n.H, glow_out: this.glow }, pace.ways, {}, undefined, which );
			if ( spread ) light( [ 'go' ] );
			if ( due.light ) {

				encoder.clearBuffer( asks, 0, 64 );
				encoder.clearBuffer( asks, ( 16 + DEEPER ) * 4 );
				freed( b.next );
				light( spread ? [ 'finish', 'learn', 'tell', 'choose', 'begin' ] : WHOLE );
				part( 'light, how many ask', ( pass ) => step( 'keep.wgsl', 'eager' ).run( pass, { asked: b.asked }, 1 ) );
				done.light = true;

			}
			// what is asked for up to now, by a stroke of lightning alone
			if ( struck ) {

				freed( struck.known.next );
				follow( 'stroke', struck.trails.map( ( R, ALL ) => ( { R, grains: b.asked, ALL } ) ), { ...struck.known, glow_out: struck.glow }, STRUCK.ways, { ALONE: 1 }, this.begins ? ( pass ) => step( 'trail.wgsl', 'wipe' ).run( pass, { glow_out: struck.glow }, GRAINS[ 0 ] / 4, GRAINS[ 1 ] / 4, GRAINS[ 2 ] / 4 ) : undefined );
				this.begins = false;

			}
			if ( due.bricks ) {

				encoder.clearBuffer( stock.free, 0, 8 );
				part( 'bricks', ( pass ) => {

					if ( todo.all === 0 ) ride( pass );
					stock.fill( pass, step( 'bake.wgsl', 'bake', RIMS ), step( 'keep.wgsl', 'sweep' ), step( 'keep.wgsl', 'pace' ), { ...shapes, N: n.N, grams: this.grams, B: n.B }, b.asked, due.bricks );

				} );
				done.bricks = true;

			}

		} );
		if ( ! waits ) this.looks();

	}

	/** The rest of a frame that waited: the camera's own picture, when it is known what stands before the sky, and the light and the bricks that the looks asked for. */
	looks( before?: Omit<Before, 'foot'> ): void {

		// ( rain hangs down to the ground )
		const { foot = 0, rain = 1 } = this.slice?.of ?? {};
		this.waits?.( before && { ...before, foot: rain > 0 ? 0 : foot - TALL } );
		this.waits = null;

	}

	/** Writes down the numbers of a frame. */
	private set( { t, lit, winds, seconds, share: part, own: went, sheets, soon }: Now, slice: Slice, showers: readonly Shower[], round: number, own: number, pace: Pace, cells: boolean, bricks: number ): { lamp: Bindings; todo: Todo } {

		const { kit, kit: { device: { queue } }, buffers: b, numbers: n, clear } = this, put = ( to: GpuBuffer, data: ArrayBufferView ) => queue.writeBuffer( to, 0, data ), /** the clouds' own seconds from round to round */ goes = went / part, gone = winds.map( ( [ x, y ] ) => [ x * t, y * t ] as const );
		const share = Math.min( Math.max( ( t - slice.from ) / ( slice.to - slice.from ), 0 ), 1 );
		// the nets, on their air
		put( n.N, Float32Array.from( netsRound( 0, 0, this.finest ).flatMap( ( { cell, tall }, k ) => {

			const { i, j, told, next, gives: [ from, to ] } = slice.nets[ k ], block = cell * BLOCK, half = cell * ACROSS / 2, first = ( q: number ) => ( q * BLOCK - ACROSS / 2 ) & ( ACROSS - 1 );
			return [ i * block + gone[ 0 ][ 0 ] - half, j * block + gone[ 0 ][ 1 ] - half, 0, cell, tall, ( told ? 1.5 : - 1.5 ) * ROUND[ k ], first( i ), first( j ), next, from + ( to - from ) * share, 0, 0 ];

		} ) ) );
		const { parts, heights } = this.lay( b.sheets, sheets, slice ), { parts: later } = this.lay( b.sheets1, soon.sheets, slice ), todo = this.rounds.next( Math.ceil( pace.young * part ), later[ 0 ] + later[ 1 ] + later[ 2 ], pace.rounds * part );
		if ( todo.all > 0 ) queue.writeBuffer( b.todo, 0, todo.list, 0, todo.all * 4 );
		if ( todo.eases.many > 0 ) queue.writeBuffer( b.eases, 0, todo.eases.list, 0, todo.eases.many * 2 );
		put( n.C, new Uint8Array( words( [], [ round, todo.cells, todo.all, todo.shade ], [ winds[ 0 ][ 0 ] * soon.after, winds[ 0 ][ 1 ] * soon.after ], [ todo.eased, todo.eases.many ] ) ) );
		// ( a brick is shown as it is till its time is over: so it is made as it ought to be half way )
		const half = pace.halfway * goes * this.stock.set( round, [ lit.eye[ 0 ], lit.eye[ 1 ] ], gone, goes, parts, heights );
		put( n.ride, new Uint8Array( words( [ share + half / ( slice.to - slice.from ) ], [ slice.clouds ], [ share + soon.after / ( slice.to - slice.from ), 0, winds[ 0 ][ 0 ] * half, winds[ 0 ][ 1 ] * half, 0, 0 ] ) ) );

		// the rain, a part of its map in every round
		this.dry = showers.length > 0 ? 0 : this.dry + ( cells ? 1 : 0 );
		// ( one without rain ends the list: whoever reads all of it need go no further )
		if ( this.dry < 2 ) put( b.showers, Float32Array.from( [ ...showers.flatMap( ( q ) => [ ...q.at, ...q.lean, q.base, q.wide, q.thick, q.seed, q.uneven, q.stays ? 1 : 0 ] ), ...showers.length < MANY_SHOWERS ? Array<number>( SHOWER ).fill( 0 ) : [] ] ) );
		const base = showers.length > 0 ? Math.max( ...showers.map( ( q ) => q.base ) ) : 0, turn = round % ( ( NETS - 1 ) * RAIN / ROWS );
		const falls = ( sheet: number, row: number, column: number ): Uint8Array => new Uint8Array( words( [ ...showers[ 0 ]?.lean ?? [ 0, 0 ], base ], [ showers.length, sheet, row, column, 0 ] ) );
		put( n.F, falls( 1 + Math.floor( turn / ( RAIN / ROWS ) ), turn % ( RAIN / ROWS ) * ROWS, 0 ) );
		this.comes.forEach( ( { sheet, row, column }, k ) => put( this.strips[ k ] ??= kit.buffer( 'clouds, rain that comes in', 32, BUFFER.UNIFORM | BUFFER.COPY_DST ), falls( sheet, row, column ) ) );

		// the light
		const bend = this.turns[ lit.half ? 1 : 0 ] ??= turnsOf( this.kit, lit.half ?? 0 );
		put( n.V, new Uint8Array( this.told( bend, round, pace.turns ) ) );
		put( n.H, Float32Array.of( SOFT, lit.under?.share ?? 0, lit.even ?? 0, 0 ) );
		// ( the paths go on a few steps in each picture, so many in a round )
		this.walks = part < 1 ? this.walks + pace.steps * part : pace.steps;
		const steps = Math.floor( this.walks );
		this.walks -= steps;
		this.piece = ( this.piece + 1 ) % 1024;
		TURNS.forEach( ( [ list, , share ], k ) => put( this.trails[ k ], this.trail( { list, share, round, own, slice, forgets: pace.fades * part / seconds, young: list ? 4 : 8, known: pace.known, more: pace.more, since: this.since, grains: pace.grains, ways: pace.ways, steps, piece: this.piece, ahead: goes > 0 ? soon.after / goes : 0 } ) ) );
		put( n.B, Uint32Array.of( own, own ^ 0x5bd1e9, bricks, 0 ) );
		return { todo, lamp: { N: n.N, V: n.V, L: clear.lamps, bend: bend.texture, air_light: clear.light, air_left: clear.left, smooth_: this.smooth, wraps: this.around } };

	}

	/** Writes down the sheets, one kind of air after the other; tells how many go with each, and between which heights those of the two upper kinds lie. */
	private lay( to: GpuBuffer, all: readonly Sheet[], slice: Slice ): { parts: number[]; heights: number[] } {

		const { book } = this, parts = [ 0, 0, 0 ], heights = [ 0, 0, 0, 0 ];
		// ( one that is only to come may not have its page here yet )
		const sheets = all.filter( ( q ) => q.faint > FAINT ).map( ( q ) => ( { q, page: sheetPage( q, ( key ) => book.written( key ), slice.seen ) } ) ).map( ( { q, page } ) => ( { q, page, n: book.ask( page ), air: q.air ?? 0 } ) ).filter( ( { n } ) => n >= 0 ).sort( ( a, b ) => a.air - b.air ).slice( 0, MANY_SHEETS );
		const s = new Float32Array( Math.max( sheets.length, 1 ) * SHEET ), su = new Uint32Array( s.buffer );
		sheets.forEach( ( { q, page, n, air }, i ) => {

			s.set( [ Math.cos( q.turn ), Math.sin( q.turn ), ...q.shift, q.base, 0, q.wide, q.tall, q.sharp, q.swing, q.patch, q.piece, q.rough, q.eddy, q.seed, q.long, q.torn, q.crisp, q.ebb, q.rim, q.steep, q.faint, q.fine, q.foot, ...q.front, ...q.slip ?? [ 0, 0 ], ...q.mid ?? [ 0, 0 ], q.rise ?? 0, q.strays ?? STRAYS, q.heaps ?? 0, q.swing === 0 && q.ebb === 0 && q.soon.every( ( v ) => v === q.soon[ 0 ] ) ? 1 : 0, ...q.soon ], i * SHEET );
			su[ i * SHEET + 5 ] = n;
			if ( air > 0 ) {

				const at = 2 * air - 2, { floor, roof } = heightsOf( q, book.written( page )! );
				heights[ at ] = parts[ air ] > 0 ? Math.min( heights[ at ], floor ) : floor;
				heights[ at + 1 ] = Math.max( heights[ at + 1 ], roof );

			}
			parts[ air ] ++;

		} );
		this.kit.device.queue.writeBuffer( to, 0, s );
		return { parts, heights };

	}

	/** The numbers of trail.wgsl. `list`: whose grains, those of looks or of other paths; `since`: the round before which nothing counts; `near`: only those round a place, m. */
	private trail( { list, share, round, own, slice: { foot, top, rain }, forgets, young, known, more, grains, ways, steps, ahead = 0, piece = 0, since = 0, near = [ 0, 0, 0, 0 ] }: { list: number; share: number; round: number; own: number; slice: Slice; forgets: number; young: number; known: number; more: number; grains: number; ways: number; steps: number; ahead?: number; piece?: number; since?: number; near?: readonly number[] } ): Uint8Array {

		return new Uint8Array( words( [], [ round & 0xffffff, ...list ? [ 0, 16, DEEPER ] : [ 2, ASKED.grains, ASKED.room ], own, grains, young ], [ share, known, more, forgets ], [ since ], near, [ ways, steps ], [ rain > 0 ? 0 : foot - TALL, top + TALL, this.lit!.under?.high ?? 0, rain, ahead, piece ] ) );

	}

	/** Makes ready for a stroke of lightning, and tells what is known of its light. */
	private strikes( { id, bolt, light }: Flash & { id: number }, picture: number, seconds: number, pace: Pace ): NonNullable<LiveClouds[ 'struck' ]> {

		const { kit } = this, uniform = ( name: string, count: number ) => kit.buffer( `clouds, ${ name }`, count * 4, BUFFER.UNIFORM | BUFFER.COPY_DST ), put = ( to: GpuBuffer, data: ArrayBufferView | ArrayBuffer ) => kit.device.queue.writeBuffer( to, 0, data );
		this.struck ??= {
			id: 0, since: 0, glow: kit.texture( 'clouds, glow of a stroke', 'rgba16float', GRAINS, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ),
			known: {
				lore: kit.buffer( 'clouds, light of grains by a stroke', ALL_GRAINS * 8 ), tries: kit.buffer( 'clouds, paths of grains by a stroke', ALL_GRAINS * 4 ),
				next: kit.buffer( 'clouds, free ways of a stroke', NEXT * 4 ), ways: kit.buffer( 'clouds, paths of a stroke', STRUCK.ways * WAY * 4 ), V: uniform( 'light of a stroke', LIGHT ), H: uniform( 'sharing of a stroke', 4 ),
			},
			trails: [ 0, 1 ].map( () => uniform( 'trails of a stroke', 24 ) ),
		};
		const { struck } = this;
		if ( struck.id !== id ) {

			Object.assign( struck, { id, since: picture } );
			this.begins = true;

		}
		const told = this.told( this.turns[ this.lit!.half ? 1 : 0 ], picture, STRUCK.turns ), f = new Float32Array( told ), mid = [ 0, 1, 2 ].map( ( c ) => bolt.reduce( ( s, p ) => s + p[ c ], 0 ) / bolt.length );
		f.set( [ ...light, f[ 23 ], ...bolt.flat() ], 20 );
		f[ 120 ] = 1;
		new Uint32Array( told )[ 18 ] = bolt.length - 1;
		put( struck.known.V, told );
		put( struck.known.H, Float32Array.of( SOFT, 0, 0, 0 ) );
		struck.trails.forEach( ( R ) => put( R, this.trail( { list: 0, share: 1, round: picture, own: ( picture * 0x9e3779b1 ) >>> 8, slice: this.slice!.of, forgets: STRUCK.forgets, young: STRUCK.young, known: STRUCK.known, more: 1, grains: pace.grains, ways: STRUCK.ways, steps: Math.round( STRUCK.steps * Math.min( Math.max( 60 * seconds, 0.5 ), 4 ) ), since: struck.since & 0xffffff, near: [ ...mid, LIT ] } ) ) );
		return struck;

	}

	/** The numbers of lamp.wgsl. */
	private told( { wide, mean }: Turns, round: number, turns: number ): ArrayBuffer {

		const { way, half = 0, eye, ground, thick = 0.1, under, beside } = this.lit!, f = new Float32Array( LIGHT ), u = new Uint32Array( f.buffer );
		f.set( [ ...way, half, ...eye, 0, ...ground, 1, thick, wide, 1 - mean ] );
		u.set( [ turns, round, 0, 0, 0 ], 15 );
		f[ 23 ] = under?.share ?? 0;
		f[ 121 ] = Number( beside ?? false );
		return f.buffer;

	}

	/** What a shader needs to ask what of the lamp comes through to a place (lamp.wgsl), and where rain falls. Its nets tell nothing within RIM cells of their sides. */
	get lamp(): Bindings {

		const { numbers: n, clear, buffers: b } = this;
		return { showers: b.showers, N: n.N, V: n.V, L: clear.lamps, bend: this.turns[ this.lit!.half ? 1 : 0 ].texture, shade: this.shade, glow: this.glow, air_light: clear.light, air_left: clear.left, world: clear.world, aglow: this.aglow ?? this.dark, smooth_: this.smooth, wraps: this.around, grams: this.grams };

	}

	/** For a report: how much the last frame's looks asked for, how many places of the stock were free and how many of them were taken; how many paths had come to their end and how many began; how many blocks wait; and in the parts of each net where paths came to their end ( trail.wgsl `weigh` ), the least, the middle and the most: how much of the light was brought by luck, and how fast it goes, thousandths a frame. */
	async report(): Promise<Record<string, number | string>> {

		const told = new Uint32Array( await this.kit.read( this.buffers.asked, 0, 64 ) ), [ free, taken ] = new Uint32Array( await this.kit.read( this.stock.free, 0, 8 ) ), [ paths ] = new Uint32Array( await this.kit.read( this.rota.count & 1 ? this.buffers.deeper1 : this.buffers.deeper0, 0, 4 ) ), [ ended, begun ] = new Uint32Array( await this.kit.read( this.buffers.next, 0, 8 ) ), there = new Float32Array( await this.kit.read( this.buffers.next, ( NEXT - WIDELY - PARTS * 22 ) * 4, PARTS * 88 ) );
		const parts = ( j: number, times: number ): string => Array.from( { length: NETS }, ( _, k ) => { const all = Array.from( { length: PARTS / NETS }, ( __, n ) => PARTS / NETS * k + n ).filter( ( n ) => there[ 16 * n + 11 ] > 25600 ).map( ( n ) => times * there[ PARTS * 16 + 6 * n + j ] ).sort( ( a, b ) => a - b ); return all.length ? [ all[ 0 ], all[ all.length >> 1 ], all[ all.length - 1 ] ].map( ( v ) => v.toFixed( 2 ) ).join( ' ' ) : '-'; } ).join( ' | ' );
		return { bricks: told[ 0 ], needed: told[ 3 ], old: told[ 1 ], slow: Math.round( new Float32Array( told.buffer )[ 8 ] * 100 ) / 100, crowded: Math.round( new Float32Array( told.buffer )[ 9 ] * 100 ) / 100, eager: Math.round( new Float32Array( told.buffer )[ 10 ] * 1000 ) / 1000, grains: told[ 2 ], paths, ended, begun, free, taken, blocks: this.rounds.waiting, stock: await this.stock.used( this.rota.count ), luck: parts( 1, 1 ), drifts: parts( 4, 1000 ), 'drifts of the red': parts( 3, 1000 ), 'and of the blue': parts( 5, 1000 ), ...told[ 11 ] > 0 ? { 'turns on the way, to the lamp, in rain and ice, waiting': told.slice( 11, 15 ).join( ' ' ) } : {} };

	}

	destroy(): void {

		this.stock.destroy();
		for ( const one of [ this.nothing, this.struck?.glow, ...Object.values( this.struck?.known ?? {} ), ...this.struck?.trails ?? [], ...this.trails, ...this.strips, this.grams, this.shade, this.glow, this.rain, this.dark, this.eddies, ...this.turns.map( ( t ) => t?.texture ), ...Object.values( this.buffers ), ...Object.values( this.numbers ), ...this.each, ...[ this.slice, ...this.staged.values() ].flatMap( ( s ) => [ s?.begins, s?.ends, s?.lists ] ) ] ) one?.destroy();

	}

}

/** m that folds rise in a cloud in one of its own seconds, as far as they seem to: its outline does not go with them. */
const LIFTS = 0.5;
const middle = ( { bolt }: Flash ): readonly [ number, number, number ] => { const [ x, y, z ] = bolt[ bolt.length >> 1 ]; return [ x, y, z ]; };

/** Numbers with a point, then whole ones, and so on, as a shader reads them one after the other. */
function words( ...parts: readonly ( readonly number[] )[] ): ArrayBuffer {

	const out = new ArrayBuffer( parts.reduce( ( s, p ) => s + p.length, 0 ) * 4 ), f = new Float32Array( out ), u = new Uint32Array( out );
	parts.reduce( ( at, p, k ) => {

		( k % 2 === 0 ? f : u ).set( p, at );
		return at + p.length;

	}, 0 );
	return out;

}

function passed( encoder: Encoder, how: object, run: ( pass: ComputePass ) => void ): void {

	const pass = encoder.beginComputePass( how );
	run( pass );
	pass.end();

}
