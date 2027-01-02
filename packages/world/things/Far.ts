// What is too far away to be drawn whole: pictures of it, taken once from the things themselves.
//
// Each kind stands for its portrait from 64 ways above it: how much of a place its leaves fill and in what colour, the ways they
// face and how far that agrees, how far they stand out and stray, what they let through, how they shine. A speck of a far one shows
// one of the four taken from nearest to where the eye is ( Brucks, Octahedral Impostors, 2018 ), and of the leaves there a single
// one, both by lots ( far.wgsl ): what is lit is a leaf as near by, not the mean of many, which would neither shine nor stand in the sun.
// Which of all of them are in sight is found on the graphics card. The sun's widest squares are drawn from the same pictures.
//
// Some of them are there for ever. Where a world is sown as one goes ( Things.ts `Sows` ) the others come and go, a patch of ground at a time: the card has
// room for so many handfuls, a patch takes as many as it needs, wherever there are any, and a list says which of them are in use.
import { BUFFER, Picks, TEXTURE, WGSL, idTarget, type Bindings, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { cross, dot, fromRows, type Matrix, planesOf, unit, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import rained from '../rain/rained.wgsl?raw';
import behind from './behind.wgsl?raw';
import far from './far.wgsl?raw';
import halve from './halve.wgsl?raw';
import portray from './portray.wgsl?raw';
import sift from './sift.wgsl?raw';
import stand from './stand.wgsl?raw';
import { HANDFUL, TOLD, toldOf } from './format.ts';
import own from './own.wgsl?raw';
import type { SownMap } from './Sown.ts';
import sown from './sown.wgsl?raw';
import { BEGINS, type Pictured, type Things, wholeTill } from './Things.ts';
import ways from './ways.wgsl?raw';

/** ways.wgsl; how many smaller pixels go into each way of a picture's one, how many times each sheet is halved, and how many there may be */
const WAYS = 8, FINE = 4, LEVELS = 5, SHEETS = 256;
/** smaller than so many pixels round its middle nothing is drawn */
const SMALLEST = 0.45;
/** no more groups than this side by side: the card allows 65535 */
const ROW = 1024;

function wayFrom( i: number, j: number ): Vec {

	const a = ( i + 0.5 ) / WAYS * 2 - 1, b = ( j + 0.5 ) / WAYS * 2 - 1, x = ( a + b ) / 2, z = ( a - b ) / 2;
	return unit( [ x, Math.max( 0, 1 - Math.abs( x ) - Math.abs( z ) ), z ] );

}

interface Crowd { sift: GpuBuffer; seen: GpuBuffer; args: GpuBuffer }

export class Far {

	private readonly kit: Kit;
	readonly how: Pictured;
	private readonly stands: GpuBuffer;
	private readonly balls: GpuBuffer;
	private readonly colours: GpuTexture;
	private readonly faces: GpuTexture;
	private readonly looks: GpuTexture;
	/** the colours as light: so the card blends them */
	private readonly light: { texture: GpuTexture; view: GpuView };
	/** how many there is room for */
	private readonly room: number;
	/** the handfuls that are in use, and those that are free */
	private readonly used: number[] = [];
	private readonly free: number[] = [];
	private readonly where = new Map<number, number>();
	private readonly handfuls: GpuBuffer;
	private changed = true;
	private readonly sown: SownMap;
	private readonly crowds = new Map<string, Crowd>();

	constructor( kit: Kit, things: Things, how: Pictured ) {

		this.kit = kit;
		this.how = how;
		const { things: built } = things.built, { kinds } = how, balls = new Float32Array( SHEETS * 4 ), sheets: number[] = [], fixed = Math.ceil( how.ones.count / HANDFUL );
		if ( kinds.length > SHEETS ) throw new RangeError( `world: ${ kinds.length } kinds have pictures, ${ SHEETS } at most` );
		kinds.forEach( ( thing, sheet ) => {

			const [ x, y, z, r ] = built[ thing ].ball, { until, farthest } = wholeTill( built[ thing ], how );
			sheets[ thing ] = sheet;
			// ( below 0: made by people, and each of its kind of one colour )
			balls.set( [ y, r + Math.hypot( x, z ), built[ thing ].made ? - until : until, farthest ], sheet * 4 );

		} );
		this.sown = how.sown;
		this.sown.kept = fixed * HANDFUL;
		this.room = Math.max( 1, fixed + Math.ceil( how.room / HANDFUL ) );
		for ( let k = this.room - 1; k >= fixed; k -- ) this.free.push( k );
		for ( let k = 0; k < fixed; k ++ ) { this.where.set( k, k ); this.used.push( k ); }
		this.handfuls = kit.buffer( `far ${ how.name }, handfuls`, this.room * 4 );
		this.stands = kit.buffer( `far ${ how.name }, stands`, this.room * HANDFUL * TOLD * 4 );
		if ( fixed ) kit.device.queue.writeBuffer( this.stands, 0, toldOf( how.ones, sheets, built.map( ( t ) => t.ball[ 3 ] * 2 ) ) );
		this.balls = kit.uniform( 'balls', balls );
		const side = WAYS * how.side, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, many = Math.max( 2, kinds.length );
		[ this.faces, this.looks ] = [ 1, 2 ].map( ( half ) => kit.texture( `far ${ how.name }, ${ half === 1 ? 'faces' : 'looks' }`, 'rgba8unorm', [ side / half, side / half, many ], usage, '2d', LEVELS ) );
		this.colours = kit.device.createTexture( { label: `far ${ how.name }, colours`, format: 'rgba8unorm', viewFormats: [ 'rgba8unorm-srgb' ], size: [ side, side, many ], usage, mipLevelCount: LEVELS } );
		this.light = { texture: this.colours, view: this.asLight( 0, LEVELS ) };
		this.portray( things, kinds, balls );
		how.pool = this;

	}

	/** Puts those of a patch there, as `toldOf` has them, and says which handfuls they are; null where there is no room for them. */
	give( told: Float32Array<ArrayBuffer> ): number[] | null {

		const each = HANDFUL * TOLD, many = told.length / each, { free, used, where, stands, kit: { device: { queue } } } = this;
		if ( many > free.length ) return null;
		const taken = free.splice( free.length - many, many ).sort( ( a, b ) => a - b );
		// ( those side by side in one piece )
		for ( let k = 0, first = 0; k < many; k ++ ) {

			where.set( taken[ k ], used.push( taken[ k ] ) - 1 );
			if ( taken[ k + 1 ] === taken[ k ] + 1 ) continue;
			queue.writeBuffer( stands, taken[ first ] * each * 4, told, first * each, ( k + 1 - first ) * each );
			first = k + 1;

		}
		this.changed = true;
		return taken;

	}

	/** Takes them away again. */
	take( handfuls: readonly number[] ): void {

		const { free, used, where } = this;
		for ( const k of handfuls ) {

			const at = where.get( k )!, last = used.pop()!;
			if ( last !== k ) { used[ at ] = last; where.set( last, at ); }
			where.delete( k );

		}
		// ( the last is given first: what one has given back is filled again in its order )
		for ( let k = handfuls.length - 1; k >= 0; k -- ) free.push( handfuls[ k ] );
		this.changed = true;

	}

	private asLight( level: number, levels: number ): GpuView {

		return this.colours.createView( { dimension: '2d-array', format: 'rgba8unorm-srgb', usage: TEXTURE.SAMPLED, baseMipLevel: level, mipLevelCount: levels } );

	}

	/** Takes every kind's pictures. */
	private portray( things: Things, kinds: readonly number[], balls: Float32Array ): void {

		const { kit, how: { side: SIDE } } = this, { detail } = things, side = WAYS * SIDE, fine = side * FINE, { ids, depth, idView, depthView } = idTarget( kit, fine, fine ), picks = new Picks( kit, 'portraits', { queue: 2e6, picks: 8e5, places: 8e5 } ), level = ( t: GpuTexture, k: number ): { texture: GpuTexture; view: GpuView } => ( { texture: t, view: t.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) } );
		things.blow( [ 1, 0 ], 0, 0 );
		kinds.forEach( ( kind, sheet ) => {

			const middle: Vec = [ 0, balls[ sheet * 4 ], 0 ], reach = balls[ sheet * 4 + 1 ], portrait = kit.uniform( 'portrait', Float32Array.of( ...middle, reach, side, sheet, FINE, 0 ) ), standing = [ { root: kind, rows: [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] } ], used: GpuBuffer[] = [ portrait ];
			for ( let first = 0; first < WAYS * WAYS; first += 16 ) kit.submit( 'portrait', ( encoder ) => {

				const views = Array.from( { length: 16 }, ( _, k ) => {

					const i = ( first + k ) % WAYS, j = Math.floor( ( first + k ) / WAYS ), to = wayFrom( i, j ), across = unit( cross( [ 0, 1, 0 ], to ) ), up = cross( to, across ), at = [ ( i + 0.5 ) / WAYS * 2 - 1, 1 - ( j + 0.5 ) / WAYS * 2 ];
					const row = ( v: Vec, o: number ): number[] => [ v[ 0 ] / reach / WAYS, v[ 1 ] / reach / WAYS, v[ 2 ] / reach / WAYS, o - dot( v, middle ) / reach / WAYS ];
					return { to, matrix: fromRows( [ row( across, at[ 0 ] ), row( up, at[ 1 ] ), [ ...to.map( ( v ) => v / reach / 2.2 ), 0.5 - dot( to, middle ) / reach / 2.2 ], [ 0, 0, 0, 1 ] ] ) };

				} );
				detail.pick( encoder, picks, standing, views.map( ( { to } ) => ( { eye: middle.map( ( v, k ) => v + to[ k ] * reach * 50 ), focal: 1, limit: 0, flat: 2 * reach / SIDE / FINE * 1.5 } ) ) );
				const pass = encoder.beginRenderPass( { colorAttachments: [ { view: idView, clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: depthView, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				views.forEach( ( { to, matrix }, v ) => {

					const look = kit.buffer( 'portrait look', 96, BUFFER.UNIFORM | BUFFER.COPY_DST );
					used.push( look );
					kit.device.queue.writeBuffer( look, 0, Float32Array.of( ...matrix, ...to, 0 ) );
					kit.device.queue.writeBuffer( look, 80, Uint32Array.of( ...picks.begins( 1, v, 16 ), 0, 0 ) );
					detail.draw( pass, picks, look, true, 1, v );

				} );
				pass.end();
				// ( two rows of the sheet at a time )
				const compute = encoder.beginComputePass( { label: 'portrait' } );
				for ( const [ entry, half ] of [ [ 'main', 1 ], [ 'rest', 2 ] ] as const ) kit.compute( `portray, ${ entry }`, [ frame, WGSL.format, WGSL.wind, WGSL.ask, WGSL.spread, WGSL.paint, ways, portray ], entry, { ROW: Math.floor( first / WAYS ) } ).run( compute, { portrait, blocks: detail.blocks, places: picks.places, picks: picks.picks, corners: detail.corners, triangles: detail.triangles, ids, sheets: things.sheets, weave: things.weave, skins: things.skins, wind: things.wind, colours: level( this.colours, 0 ), faces: level( this.faces, 0 ), looks: level( this.looks, 0 ) }, side / half / 8, Math.ceil( 2 * SIDE / half / 8 ) );
				compute.end();

			} );
			for ( const b of used ) void kit.device.queue.onSubmittedWorkDone().then( () => b.destroy() );

		} );
		kit.computing( 'halve portraits', ( pass ) => {

			for ( let k = 1; k < LEVELS; k ++ ) {

				const both = { colours: { texture: this.colours, view: this.asLight( k - 1, 1 ) }, faces: level( this.faces, k - 1 ), looks: level( this.looks, k - 1 ), lessColours: level( this.colours, k ), lessFaces: level( this.faces, k ), lessLooks: level( this.looks, k ), halved: level( this.colours, k ), halvedFaces: level( this.faces, k ) }, many = Math.max( 2, kinds.length );
				kit.compute( 'halve', halve ).run( pass, both, Math.ceil( ( side >> k ) / 8 ), Math.ceil( ( side >> k ) / 8 ), many );
				kit.compute( 'halve, rest', halve, 'rest' ).run( pass, both, Math.ceil( ( side >> k + 1 ) / 8 ), Math.ceil( ( side >> k + 1 ) / 8 ), many );

			}

		} );
		void kit.device.queue.onSubmittedWorkDone().then( () => { ids.destroy(); depth.destroy(); picks.destroy(); } );

	}

	private crowd( name: string ): Crowd {

		const { kit } = this;
		if ( ! this.crowds.has( name ) ) this.crowds.set( name, { sift: kit.buffer( `sift ${ this.how.name } ${ name }`, 128, BUFFER.UNIFORM | BUFFER.COPY_DST ), seen: kit.buffer( `seen ${ this.how.name } ${ name }`, this.room * HANDFUL * 4 ), args: kit.buffer( `far args ${ this.how.name } ${ name }`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_SRC ) } );
		return this.crowds.get( name )!;

	}

	/** Finds those in sight of a matrix, and not hidden by what is in the picture `before` them; `whole`: also those that are drawn whole for the eye. */
	find( encoder: Encoder, name: string, matrix: Matrix, view: View, whole: boolean, before: Bindings ): void {

		const c = this.crowd( name ), { kit, stands, balls, handfuls, used, how: { nearest: NEAREST } } = this, all = { sift: c.sift, stands, handfuls, balls, seen: c.seen, args: c.args, ...before, ...this.sown.lies };
		if ( this.changed ) kit.device.queue.writeBuffer( handfuls, 0, Uint32Array.from( used ) );
		this.changed = false;
		kit.device.queue.writeBuffer( c.sift, 0, Float32Array.of( ...planesOf( matrix ), ...view.eye, 0, view.focal, SMALLEST, used.length, whole ? 1 : 0 ) );
		const groups = Math.max( 1, used.length ), pass = encoder.beginComputePass( { label: 'sift' } );
		kit.compute( 'sift clear', [ behind, stand, own, sown, sift ], 'clear' ).run( pass, all, 1 );
		kit.compute( 'sift', [ behind, stand, own, sown, sift ], 'main', { NEAREST, BEGINS } ).run( pass, all, Math.min( ROW, groups ), Math.ceil( groups / ROW ) );
		pass.end();

	}

	draw( pass: RenderPass, name: string, uniform: GpuBuffer, smoothly: GpuSampler, square = - 1, whole = false ): void {

		const { kit, stands, balls, light, faces, looks, how: { nearest: NEAREST, side: SIDE } } = this, c = this.crowd( name ), depth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' }, how = { NEAREST, BEGINS, SIDE, LEVELS };
		const step = square < 0 ? kit.render( 'far trees', [ frame, ways, own, stand, sown, rained, far ], { constants: how, targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, { format: 'rgba16float' }, { format: 'r32uint' } ], depth } ) : kit.render( 'far trees, sun', [ frame, ways, own, stand, sown, rained, far ], { fragment: 'shade', targets: [], constants: { ...how, SQUARE: square, ALL: whole ? 1 : 0 }, depth: { ...depth, depthBias: - 2, depthBiasSlopeScale: - 2 } } );
		step.set( pass, { frame: uniform, stands, balls, seen: c.seen, colours: light, faces, looks, smoothly, ...this.sown.lies } );
		pass.drawIndirect( c.args, 0 );

	}

}
