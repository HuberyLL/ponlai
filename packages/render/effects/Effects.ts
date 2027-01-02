// All effects of a scene: what happens there, told in numbers (Happening.ts), as it is at any one second.
//
// Nothing is kept from one picture to the next. For each frame what is there by then is written down anew, and
// the shaders fly every grain from where it was let go to where it is (flight.wgsl), in one air (air.wgsl):
// grains and drops become specks, larger pieces copies of the scene's meshes, dust and smoke clouds. The light
// lights them like all else. An energy that a shape holds runs over it in threads and veils (Held.ts, Threads.ts),
// and lights what is round it; an element that is no light is drawn in its own way (Drawer.ts, elements/).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type RenderPass } from '../detail/Gpu.ts';
import { cross, unit, type Vec } from '../light/Directions.ts';
import type { Lamp } from '../light/Lamps.ts';
import type { Light, Seen, Vapour } from '../light/Light.ts';
import { Specks } from '../light/Specks.ts';
import { Behind } from './Behind.ts';
import type { Drawer, Own } from './Drawer.ts';
import { WAYS } from './elements/index.ts';
import { HALF, WORDS, overAt, type Fine, type Happening, type Release } from './Happening.ts';
import { overBy } from './Course.ts';
import { holdings, lampFor, muchOf, placesOn, standsAt, windowFor, type Holding } from './Held.ts';
import { BLOCK, ROOM_FOR, written, type Written } from './Written.ts';
import { lampOf } from './lamps.ts';
import { Played } from './Played.ts';
import type { Shape } from './Shape.ts';
import { Threads, type View } from './Threads.ts';
import { WRITES, type Writes } from './Writes.ts';
import common from '../light/common.wgsl?raw';
import floor from '../light/floor.wgsl?raw';
import speck from '../light/speck.wgsl?raw';
import fitted from '../light/fitted.wgsl?raw';
import air from './air.wgsl?raw';
import breeze from './breeze.wgsl?raw';
import curled from './curled.wgsl?raw';
import worn from './worn.wgsl?raw';
import shape from './shape.wgsl?raw';
import flight from './flight.wgsl?raw';
import events from './events.wgsl?raw';
import loose from './loose.wgsl?raw';
import chips from './chips.wgsl?raw';
import clouds_ from './clouds.wgsl?raw';
import parcels from './parcels.wgsl?raw';
import cloud from './cloud.wgsl?raw';
import castmap from './castmap.wgsl?raw';
import castpieces from './castpieces.wgsl?raw';
import cloudshades from './cloudshades.wgsl?raw';
import shades from './shades.wgsl?raw';
import cloudlit from './cloudlit.wgsl?raw';
import clouded from './clouded.wgsl?raw';
import uneven from './uneven.wgsl?raw';

const clouds = fitted + clouds_;
/** What clouds take of the light that a scene's own maps have left. */
const THROUGH_BOTH = 'fn leftOf( p: vec3f, toward: vec3f ) -> f32 { return 1 - leftBy( p, toward ) * ( 1 - throughClouds( p, toward ) ); }\n';

/** What the scene lends: how its wind blows (breeze.wgsl says what is asked), and how it goes on the whole, metres a second; the bodies that may hold an energy, by name; the other places that a ring may open onto; the meshes of the things that go where a shape goes; how high its ground is at a place along x and z, which of its meshes have the shapes that pieces are asked for by name, each a metre across, and how far they go from their middle along their own axes, how those are drawn, and the files of the fires that are played back (Played.ts); how it writes down what is solid, where not as render/light/writes.wgsl does. */
export interface Around { breeze?: { code: string; bindings: Bindings }; drift?: () => Vec; bodies?: Readonly<Record<string, Shape>>; views?: Readonly<Record<string, View>>; things?: Readonly<Record<string, readonly number[]>>; ground?: ( x: number, z: number ) => number; fires?: Readonly<Record<string, ArrayBuffer>>; shapes?: Readonly<Record<string, { meshes: readonly number[]; half: Vec }>>; draws?: { layout: readonly object[]; draw( pass: RenderPass, copies: Copies ): void }; writes?: Writes; /** the scene draws what the sun sees into maps of its own (`round`, `cast`), and takes the shade of it from the picture itself: here only clouds do */ casts?: boolean; /** what it shows is not the mean of many frames of one moment: flames and smoke without grain (Light.ts `Vapour`) */ smooth?: boolean; /** it asks for what is fine and fast by itself, over the finished picture (`late`) */ lately?: boolean }

/** What a scene's own maps of what the sun sees leave of its light: `leftBy( p, toward )`, from 0 to 1, and what that is asked with (bindings 27 and 28). */
export interface Maps { code: string; bindings: Bindings }

/** Copies of the scene's meshes, three rows of four numbers each. */
export interface Copies { instances: GpuBuffer; draws: { mesh: number; first: number; count: number }[] }

/** What part of a thing has worn away, and the light its edge gives where it does. */
export interface Wear { thing: string; gone: number; light: Vec }

/** What else moves there just now, beside what happens: it keeps the sun off as the pieces do. `round`: balls that hold it. */
export interface Beside { copies: Copies; round: { at: Vec; far: number }[] }

const { blocks: BLOCKS, releases: RELEASES, stirs: STIRS, places: PLACES, clouds: CLOUDS } = ROOM_FOR, STRIDE = 256, UNEVEN = 64, CAST = 1024, THINGS = 256;
const FINE: Fine = { chips: 96, loose: 6144, parcels: 144, cells: 80, hides: 7.5e-5 };

interface Cells { along: readonly number[]; thick: GpuTexture; lit: GpuTexture; lamps: GpuTexture; glows: GpuTexture }
const textures = ( { thick, lit, lamps, glows }: Cells ) => [ thick, lit, lamps, glows ];

export class Effects {

	readonly specks: Specks;
	readonly copies: Copies;
	private readonly now: GpuBuffer;
	private readonly releases: GpuBuffer;
	private readonly stirs: GpuBuffer;
	private readonly places: GpuBuffer;
	private readonly blocks: Record<'loose' | 'chips' | 'cloud', GpuBuffer>;
	private readonly parcels: GpuBuffer;
	private readonly clouds: GpuBuffer;
	private readonly sun: GpuBuffer;
	private readonly uneven: GpuTexture;
	private readonly cells: Cells[] = [];
	private readonly castBy: GpuBuffer;
	private readonly castmap: GpuTexture;
	private readonly nothing: GpuTexture;
	private readonly clamps: GpuSampler;
	private readonly repeats: GpuSampler;
	private readonly fires = new Map<string, Played>();
	private readonly threads: Threads;
	/** those of the elements that have ever happened, by their names */
	private readonly drawers = new Map<string, Drawer>();
	private readonly behind: Behind;
	/** how long the frame is open */
	private long = 0;
	/** whether the sun sees anything that is not among the scene's own things */
	private casting = false;
	/** balls that hold all of that */
	private rounds: readonly { at: Vec; far: number }[] = [];
	private held: Holding[] = [];
	/** those of them of whose events something is left, and for which seconds that is so: only these are told on */
	private told: readonly Holding[] = [];
	private span = { from: Infinity, to: - Infinity };
	/** and what each event that was told comes to */
	private readonly known = new WeakMap<Happening, Holding[]>();
	private burning: readonly Happening[] = [];
	private moment = 0;
	private happenings: readonly Happening[] = [];
	private shown: { white: Vec; at: Vec }[] = [];
	private beside: Beside | undefined;
	/** where the things are that go somewhere, and how far they reach */
	private whereabouts: { at: Vec; far: number }[] = [];

	constructor( private readonly kit: Kit, private readonly around: Around, private readonly fine: Fine = FINE ) {

		const holds = ( label: string, bytes: number, more = 0 ) => kit.buffer( label, bytes, BUFFER.STORAGE | BUFFER.COPY_DST | more );
		this.specks = new Specks( kit, BLOCKS.loose * BLOCK );
		this.threads = new Threads( kit, around.views );
		this.behind = new Behind( kit );
		this.copies = { instances: holds( 'pieces', ( BLOCKS.chips * BLOCK + THINGS ) * 48, BUFFER.VERTEX ), draws: [] };
		this.now = kit.uniform( 'now', new Float32Array( 4 ) );
		this.releases = holds( 'releases', RELEASES * WORDS * 4 );
		this.stirs = holds( 'stirs', STIRS * 64 );
		this.places = holds( 'places', PLACES * 32 );
		this.blocks = { loose: holds( 'blocks of specks', BLOCKS.loose * 4 ), chips: holds( 'blocks of pieces', BLOCKS.chips * 4 ), cloud: holds( 'blocks of parcels', BLOCKS.cloud * 4 ) };
		this.parcels = holds( 'parcels', BLOCKS.cloud * BLOCK * 64 );
		this.clouds = holds( 'clouds', ( CLOUDS + 1 ) * STRIDE, BUFFER.UNIFORM );
		this.sun = kit.uniform( 'toward the sun', new Float32Array( 4 ) );
		this.castBy = kit.uniform( 'how the sun sees pieces', new Float32Array( 16 ) );
		this.castmap = kit.texture( 'pieces as the sun sees them', 'depth32float', [ CAST, CAST ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.nothing = kit.texture( 'no cloud', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		// (after the last of them one that is nowhere)
		kit.device.queue.writeBuffer( this.clouds, CLOUDS * STRIDE, Float32Array.of( 0, - 1e6, 0, 0.02, 1e-3, 1e-3, 1e-3, 0.0202, 0, 0, 1e-3, 1e-3, 0, 0, 1e-3, 1e-3 ) );
		this.uneven = kit.texture( 'uneven air', 'rgba8unorm', [ UNEVEN, UNEVEN, UNEVEN ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		for ( const [ name, file ] of Object.entries( around.fires ?? {} ) ) this.fires.set( name, new Played( kit, file ) );
		this.clamps = kit.sampler( 'in a cloud', true );
		this.repeats = kit.sampler( 'uneven air', true, 'repeat', 'repeat' );
		kit.computing( 'uneven air', ( pass ) => kit.compute( 'uneven air', uneven ).run( pass, { out: this.uneven }, UNEVEN / 4, UNEVEN / 4, UNEVEN / 4 ) );

	}

	private get drift(): Vec { return this.around.drift?.() ?? [ 0, 0, 0 ]; }

	/** The light that all of it gives to the things round it while a frame is open: the same that `find` is told of. */
	lamps( { from, long }: { from: number; long: number } ): Lamp[] {

		const time = from + long / 2;
		this.tell( time );
		const { around: { ground }, drift } = this, there = this.happenings.filter( ( h ) => time >= h.when && time < overAt( h ) );
		const { drawers } = this, own = ( { held: { what: { of } } }: Holding ) => of !== undefined && drawers.get( of )?.lamps !== undefined;
		return [ ...there.map( ( h ) => lampOf( h, time, drift, ground ) ), ...[ ...drawers.values() ].flatMap( ( drawer ) => drawer.lamps?.( time, long ) ?? [] ), ...this.told.flatMap( ( one ) => [ own( one ) ? null : lampFor( one, time, ground ), one.held.opens && this.around.views?.[ one.held.opens ] ? windowFor( one, time, this.around.views[ one.held.opens ].light ) : null ] ) ].filter( ( lamp ) => lamp !== null );

	}

	/** All that ever happens: what is over, or has not begun, costs nothing. */
	happen( happenings: readonly Happening[] ): void {

		this.happenings = happenings;
		this.held = holdings( happenings, this.around.bodies, this.known );
		this.span = { from: Infinity, to: - Infinity };

	}

	/** Tells the drawers of all that is not over by a second: what is over takes no room from the rest. */
	private tell( time: number ): void {

		if ( time >= this.span.from && time < this.span.to ) return;
		const ends = this.held.flatMap( ( { over, gone } ) => [ over, gone ] ), each = new Map<string, Own[]>();
		this.span = { from: ends.reduce( ( last, t ) => t <= time ? Math.max( last, t ) : last, - Infinity ), to: ends.reduce( ( next, t ) => t > time ? Math.min( next, t ) : next, Infinity ) };
		this.told = this.held.filter( ( { gone } ) => time < gone );
		this.threads.hold( this.told );
		this.told.forEach( ( one, form ) => { const { over, held: { what: { of } } } = one; if ( of !== undefined && time < over ) each.set( of, [ ...( each.get( of ) ?? [] ), { form, one } ] ); } );
		for ( const of of each.keys() ) if ( ! this.drawers.has( of ) ) this.drawers.set( of, this.drawerOf( of ) );
		for ( const [ of, drawer ] of this.drawers ) drawer.hold( each.get( of ) ?? [] );

	}

	private drawerOf( of: string ): Drawer {

		const { kit, threads, around: { breeze: blows, ground, writes: own } } = this, Way = WAYS[ of ];
		if ( ! Way ) throw new Error( `no element is called '${ of }'` );
		return new Way( { kit, writes: own ?? WRITES, told: () => ( { forms: threads.forms, powers: threads.powers } ), breeze: blows ?? { code: breeze, bindings: {} }, ground: ground ?? ( () => 0 ), uneven: { uneven: this.uneven, repeats: this.repeats } } );

	}

	/** What has worn away of the things that hold an energy, or has not come into being yet, at a second. */
	worn( time: number ): Wear[] {

		return this.held.flatMap( ( one ) => {

			const { held: { wears, what: { hot, gives } }, shape: { thing } } = one;
			return wears && thing ? [ { thing, gone: 1 - muchOf( one, time ), light: hot.map( ( h ) => h * gives ) as unknown as Vec } ] : [];

		} );

	}

	/** The things that go where a shape goes: their rows lie behind the pieces'. */
	private going( time: number ): Copies[ 'draws' ] {

		const rows: number[] = [], draws: Copies[ 'draws' ] = [], pieces = BLOCKS.chips * BLOCK;
		this.whereabouts = [];
		for ( const one of this.told ) {

			const { shape: { thing, ways, size }, begins, course } = one, meshes = thing === undefined ? undefined : this.around.things?.[ thing ], since = time - begins;
			if ( ! meshes || ! ways || since < 0 || since > overBy( course ) || rows.length / 12 + ways.length > THINGS ) continue;
			draws.push( ...meshes.map( ( mesh ) => ( { mesh, first: pieces + rows.length / 12, count: ways.length } ) ) );
			ways.forEach( ( _, copy ) => {

				const m = standsAt( one, copy, since );
				rows.push( ...m );
				this.whereabouts.push( { at: [ m[ 3 ], m[ 7 ], m[ 11 ] ], far: 2 * size * one.size } );

			} );

		}
		if ( rows.length > 0 ) this.kit.device.queue.writeBuffer( this.copies.instances, pieces * 48, Float32Array.from( rows ) );
		return draws;

	}

	/** Finds everything as it is while a frame is open that `eye` sees; `ahead`: the middle of what hangs all round the one who looks, by how far off it is; `beside`: what else moves there. */
	find( light: Light, eye: GpuBuffer, { from, long }: { from: number; long: number }, ahead: ( off: number ) => Vec, beside?: Beside ): void {

		const { kit, around, blocks, fine } = this, { queue } = kit.device, time = from + long / 2, there = this.happenings.filter( ( h ) => time >= h.when && time < overAt( h ) );
		this.tell( time );
		this.threads.goOn();
		this.moment = time;
		this.long = long;
		this.beside = beside;
		this.burning = there.filter( ( { kind } ) => kind.plays && this.fires.has( kind.plays.fire ) );
		const { releases, stirs, places, blocks: whose, all, first, clouds: shown } = written( there, fine, ahead, ( h ) => Math.max( this.told.findIndex( ( one ) => one.of === h ), 0 ) ), now = Float32Array.from( [ time, long, 0, 0 ] );
		new Uint32Array( now.buffer )[ 2 ] = stirs.length / 16;
		all.forEach( ( { as, stuff }, i ) => releases.set( as === 'chips' ? around.shapes?.[ stuff.shape ?? '' ]?.half ?? [] : [], i * WORDS + HALF ) );
		queue.writeBuffer( this.now, 0, now );
		queue.writeBuffer( this.sun, 0, Float32Array.from( [ ...light.toward, 0 ] ) );
		for ( const [ buffer, data ] of [ [ this.releases, releases ], [ this.stirs, stirs ], [ this.places, places ], ...( [ 'loose', 'chips', 'cloud' ] as const ).map( ( as ) => [ blocks[ as ], Uint32Array.from( whose[ as ] ) ] as const ) ] as const ) if ( data.length > 0 ) queue.writeBuffer( buffer, 0, data );
		const asks = [ common, floor, around.breeze?.code ?? breeze, air, curled, worn, shape, flight, events ].join( '\n' ), told = { forms: this.threads.forms, eye, now: this.now, releases: this.releases, stirs: this.stirs, places: this.places, ...light.ground, ...around.breeze?.bindings };
		// (specks that were there and are no more)
		kit.submit( 'no specks', ( encoder ) => encoder.clearBuffer( this.specks.all ) );
		kit.computing( 'what flies', ( pass ) => {

			if ( whose.loose.length > 0 ) kit.compute( 'grains', asks + speck + loose ).run( pass, { ...told, blocks: blocks.loose, specks: this.specks.all }, whose.loose.length );
			if ( whose.chips.length > 0 ) kit.compute( 'pieces', asks + chips ).run( pass, { ...told, blocks: blocks.chips, rows: this.copies.instances }, whose.chips.length );

		} );
		this.copies.draws = [ ...this.going( time ), ...all.flatMap( ( { as, stuff, many }, i ) => {

			const shapes = as === 'chips' ? around.shapes?.[ stuff.shape ?? '' ]?.meshes ?? [] : [], n = shapes.length;
			return shapes.map( ( mesh, k ) => ( { mesh, first: first[ i ] + Math.floor( many * k / n ), count: Math.floor( many * ( k + 1 ) / n ) - Math.floor( many * k / n ) } ) ).filter( ( d ) => d.count > 0 );

		} ) ];
		this.gather( shown, whose.cloud.length, asks, told );
		this.threads.find( time, this.drift, ahead( 0 ) );
		// (the nearest that it may look at anything: `ahead` of nothing is the eye itself)
		const moment = { time, long, drift: this.drift, sees: eye, eye: ahead( 0 ), light };
		for ( const drawer of this.drawers.values() ) drawer.find( moment );
		this.castPieces( there, light.toward );

	}

	/** Draws what is solid of the elements among the scene's own things, in the pass that draws those (Drawer.ts `stand`). */
	stand( pass: RenderPass, eye: GpuBuffer ): void { for ( const drawer of this.drawers.values() ) drawer.stand?.( pass, eye ); }

	/** For a scene with maps of its own of what the sun sees (`Around.casts`): balls that hold all that keeps the sun off just now, the pieces with it. */
	round(): readonly { at: Vec; far: number }[] { return this.rounds; }

	/** And what is solid of the elements, drawn into one of those; `sun`: how it sees them (castmap.wgsl `Cast`). The pieces the scene draws itself (`copies`). */
	cast( pass: RenderPass, sun: GpuBuffer ): void { for ( const drawer of this.drawers.values() ) if ( drawer.round?.().length ) drawer.cast?.( pass, { cast_: sun } ); }

	/** Draws the pieces, and what else moves there, as the sun sees them. */
	private castPieces( there: readonly Happening[], toward: Vec ): void {

		const { kit, around: { draws }, copies, beside } = this, own = [ ...this.drawers.values() ].filter( ( drawer ) => drawer.cast ), rounds = own.flatMap( ( drawer ) => drawer.round?.() ?? [] ), numbers = new Float32Array( 16 ), all = [ copies, ...( beside ? [ beside.copies ] : [] ) ].filter( ( c ) => c.draws.length > 0 );
		// (round all that throws pieces about, as far as they may be by then; what comes off a shape, from all along the way that it has gone)
		const pieces = ( r: Release ): boolean => r.of.shape !== undefined || ( r.then?.some( pieces ) ?? false ), round = ( at: Vec, size = 1 ) => ( { at, far: 2.8 * size } );
		const from = [
			...there.filter( ( { kind } ) => kind.lets?.some( pieces ) ).map( ( { at, size } ) => round( at, size ) ),
			...this.told.filter( ( { of, begins, held: { what: { sparks = [] }, lets = [] } } ) => this.moment >= begins && there.includes( of ) && [ ...sparks, ...lets ].some( pieces ) ).flatMap( ( one ) => [ 0, 0.25, 0.5, 0.75, 1 ].flatMap( ( k ) => placesOn( one, one.begins + k * ( this.moment - one.begins ), 4 ).map( ( at ) => round( at, one.size ) ) ) ),
			...this.whereabouts, ...( beside?.round ?? [] ), ...rounds,
		];
		const casting = from.length > 0 && ( ( draws !== undefined && all.length > 0 ) || rounds.length > 0 );
		this.rounds = casting ? from : [];
		// (a scene that has maps of its own asks for it all when it draws those)
		this.casting = casting && ! this.around.casts;
		if ( this.casting ) {

			const middle = [ 0, 1, 2 ].map( ( a ) => ( Math.min( ...from.map( ( f ) => f.at[ a ] ) ) + Math.max( ...from.map( ( f ) => f.at[ a ] ) ) ) / 2 ) as unknown as Vec, far = Math.max( ...from.map( ( f ) => Math.hypot( ...f.at.map( ( v, a ) => v - middle[ a ] ) ) + f.far ) );
			const u = unit( cross( Math.abs( toward[ 1 ] ) > 0.99 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], toward ) ), v = cross( toward, u ), row = ( axis: Vec, k: number, more = 0 ) => [ ...axis.map( ( c ) => c * k ), more - k * axis.reduce( ( sum, c, a ) => sum + c * middle[ a ], 0 ) ];
			numbers.set( [ ...row( u, 1 / far ), ...row( v, 1 / far ), ...row( toward, - 0.5 / far, 0.5 ), 1 ] );

		}
		kit.device.queue.writeBuffer( this.castBy, 0, numbers );
		if ( ! this.casting ) return;
		const step = draws && all.length > 0 ? kit.render( 'pieces as the sun sees them', castmap + castpieces, { fragment: null, buffers: draws.layout.map( ( slot ) => ( { ...slot } ) ), primitive: { cullMode: 'none' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' } } ) : null;
		kit.submit( 'pieces as the sun sees them', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'pieces as the sun sees them', colorAttachments: [], depthStencilAttachment: { view: this.castmap.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1 } } );
			step?.set( pass, { cast_: this.castBy } );
			if ( step ) for ( const list of all ) draws!.draw( pass, list );
			if ( rounds.length > 0 ) for ( const drawer of own ) drawer.cast!( pass, { cast_: this.castBy } );
			pass.end();

		} );

	}

	/** The clouds: where their parcels are, how thick each cell of them is, and what lies between it and the light. */
	private gather( all: Written[ 'clouds' ], blocks: number, asks: string, told: Bindings ): void {

		const { kit, clamps, repeats, fine: { cells: n } } = this, { queue } = kit.device;
		this.shown = all.map( ( { words } ) => ( { white: words.slice( 20, 23 ) as unknown as Vec, at: words.slice( 0, 3 ) as unknown as Vec } ) );
		if ( all.length === 0 ) return;
		all.forEach( ( { rises, first, count, words }, i ) => {

			const data = new Float32Array( 30 );
			// (what goes on rising is drawn out by its eddies; where its cells lie, its parcels say: parcels.wgsl)
			data.set( [ ...words.slice( 20, 23 ), words[ 23 ], ...words.slice( 24, 27 ), 0, 0, 0, 0, rises ? 0 : 1 ], 16 );
			new Uint32Array( data.buffer ).set( [ first, count ], 28 );
			queue.writeBuffer( this.clouds, i * STRIDE, data );

		} );
		// (what rises stands high and narrow, and so do its cells)
		all.forEach( ( { rises }, i ) => {

			const along = rises ? [ 0.9, 2.6, 0.9 ].map( ( k ) => 4 * Math.round( n * k / 4 ) ) : [ n, n, n ], own = this.cells[ i ];
			if ( own?.along.every( ( k, a ) => k === along[ a ] ) ) return;
			if ( own ) textures( own ).forEach( ( t ) => t.destroy() );
			const cells = ( label: string ) => kit.texture( label, 'rgba16float', along, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
			this.cells[ i ] = { along, thick: cells( 'a cloud' ), lit: cells( 'a cloud and its shade' ), lamps: cells( 'a cloud by lamps' ), glows: cells( 'a cloud by what glows' ) };

		} );
		const one = ( i: number ) => ( { buffer: this.clouds, offset: i * STRIDE, size: STRIDE } ), groups = ( i: number ) => this.cells[ i ].along.map( ( k ) => Math.ceil( k / 4 ) ) as [ number, number, number ];
		const moves = asks + clouds + parcels, all_ = { ...told, blocks: this.blocks.cloud, parcels: this.parcels, clouds: this.clouds };
		kit.computing( 'parcels', ( pass ) => kit.compute( 'parcels', moves ).run( pass, all_, blocks ) );
		kit.computing( 'boxes', ( pass ) => kit.compute( 'boxes', moves, 'boxes' ).run( pass, all_, all.length ) );
		kit.computing( 'clouds', ( pass ) => {

			all.forEach( ( _, i ) => kit.compute( 'clouds', asks + clouds + cloud ).run( pass, { ...told, blocks: this.blocks.cloud, cloud: one( i ), parcels: this.parcels, tears: this.uneven, repeats, out: this.cells[ i ].thick }, ...groups( i ) ) );
			all.forEach( ( _, i ) => kit.compute( 'clouds lit', common + clouds + cloudlit ).run( pass, { cloud: one( i ), thick: this.cells[ i ].thick, clamps, out: this.cells[ i ].lit, toward: this.sun }, ...groups( i ) ) );

		} );

	}

	/** The clouds by how far off they are, the nearest first. */
	private nearest( eye: Vec ): { i: number; off: number }[] { return this.shown.map( ( { at }, i ) => ( { i, off: Math.hypot( ...at.map( ( v, a ) => v - eye[ a ] ) ) } ) ).sort( ( a, b ) => a.off - b.off ); }

	/** Takes from a frame's lit things what clouds and pieces keep of the sun's light. A part of `lay`, but where the scene has maps of its own (`Around.casts`): that one asks for it as soon as its things are lit, and says what those maps have taken already: what is dark gets no darker. */
	shade( light: Light, seen: Seen, frame: GpuBuffer, eye: Vec, maps?: Maps ): void {

		const nearest = this.nearest( eye );
		if ( nearest.length > 0 || ! this.around.casts && ( this.copies.draws.length > 0 || this.beside ) || this.casting ) {

			const [ a = CLOUDS, b = CLOUDS ] = nearest.map( ( { i } ) => i ), box = ( i: number ) => ( { buffer: this.clouds, offset: i * STRIDE, size: STRIDE } ), cells = ( i: number ) => this.cells[ i ]?.lit ?? this.nothing;
			const own = maps ? { code: maps.code + THROUGH_BOTH, bindings: maps.bindings } : { code: castmap + shades, bindings: { cast_: this.castBy, pieces: this.castmap } };
			light.casts( { code: clouds + cloudshades + own.code, bindings: { ...own.bindings, clamps: this.clamps, cloudA: box( a ), cellsA: a === CLOUDS ? this.nothing : cells( a ), cloudB: box( b ), cellsB: b === CLOUDS ? this.nothing : cells( b ) } }, seen, frame );

		}

	}

	/** Lays it all over a frame's lit things, the farthest cloud first. */
	lay( light: Light, seen: Seen, frame: GpuBuffer, turn: number, eye: Vec ): void {

		const nearest = this.nearest( eye );
		if ( ! this.around.casts ) this.shade( light, seen, frame, eye );
		light.air( this.specks, seen, turn );
		this.burning.forEach( ( { kind: { plays }, at, seed, size = 1 }, n ) => {

			const { fire, wide, high, bright } = plays!;
			light.wisps( { ...this.fires.get( fire )!.at( n, { at, wide: wide * size, high: high * size, bright, seed }, this.moment ), smooth: this.around.smooth }, seen, frame, turn );

		} );
		for ( const { i } of nearest.reverse() ) {

			const { lit, lamps, glows } = this.cells[ i ], box = { buffer: this.clouds, offset: i * STRIDE, size: STRIDE };
			const [ byLamps, byGlows ] = light.cells( box, lit, [ lamps, glows ], seen, turn );
			const vapour: Vapour = { code: clouds + clouded, lamplit: true, smooth: this.around.smooth, bindings: { cloud: box, cells: lit, lampcells: byLamps ? lamps : this.nothing, glowcells: byGlows ? glows : this.nothing, clamps: this.clamps } };
			light.wisps( vapour, seen, frame, turn );

		}
		// (another place that is seen through a ring hides what lies behind that)
		this.threads.lay( seen, frame, light.mist );
		if ( ! this.around.lately ) this.specks.lay( seen, frame, light.mist );

	}

	/** Lays what is fine and fast, sparks and what is flung, right over a finished picture of any size (light/Specks.ts `late`). */
	late( light: Light, seen: Seen, onto: GpuTexture ): ReturnType<Specks[ 'late' ]> { return this.specks.late( seen, onto, light.mist ); }

	/** Lays over the frame, mist and all, what of the elements is seen through or hangs in the air (Drawer.ts `lay`). */
	upon( light: Light, seen: Seen, frame: GpuBuffer, turn: number, eye: Vec, sees: GpuBuffer ): void {

		const over = { time: this.moment, long: this.long, drift: this.drift, sees, eye, light, seen, frame, turn, behind: () => this.behind.take( frame, seen.width, seen.height ) };
		for ( const drawer of this.drawers.values() ) drawer.lay?.( over );

	}

	destroy(): void {

		for ( const one of [ ...this.fires.values(), ...this.drawers.values(), this.threads, this.behind, this.castBy, this.castmap, this.nothing, this.specks, this.copies.instances, this.now, this.releases, this.stirs, this.places, ...Object.values( this.blocks ), this.parcels, this.clouds, this.sun, this.uneven, ...this.cells.flatMap( textures ) ] ) one.destroy();

	}

}
