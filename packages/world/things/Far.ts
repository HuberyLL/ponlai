// What is too far away to be drawn whole: pictures of it, taken once from the things themselves.
//
// Each kind stands for its portrait from 64 ways above it: how much of a place its leaves fill and in what colour, the ways they
// face and how far that agrees, how far they stand out and stray, what they let through, how they shine. A speck of a far one shows
// one of the four taken from nearest to where the eye is ( Brucks, Octahedral Impostors, 2018 ), and of the leaves there a single
// one, both by lots ( far.wgsl ): what is lit is a leaf as near by, not the mean of many, which would neither shine nor stand in the sun.
// Which of all of them are in sight is found on the graphics card. The sun's widest squares are drawn from the same pictures.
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
import { ONE } from './format.ts';
import own from './own.wgsl?raw';
import { BEGINS, type Pictured, sizeOf, type Things, turnOf, wholeTill } from './Things.ts';
import ways from './ways.wgsl?raw';

/** ways.wgsl; how many smaller pixels go into each way of a picture's one, how many times each sheet is halved, and how many there may be */
const WAYS = 8, FINE = 4, LEVELS = 5, SHEETS = 128;
/** smaller than so many pixels round its middle nothing is drawn */
const SMALLEST = 0.45;
/** no more groups than this side by side: the card allows 65535 */
const ROW = 1024;
/** how many numbers tell of one ( stand.wgsl ) */
const TOLD = 8;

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
	readonly count: number;
	private readonly crowds = new Map<string, Crowd>();

	constructor( kit: Kit, things: Things, how: Pictured ) {

		this.kit = kit;
		this.how = how;
		const u = new Uint32Array( how.crowd ), f = new Float32Array( how.crowd ), count = u.length / ONE, sheets = new Map<number, number>(), numbers = new Float32Array( Math.max( 1, count ) * TOLD ), words = new Uint32Array( numbers.buffer ), balls = new Float32Array( SHEETS * 4 ), { things: built } = things.built;
		for ( let o = 0, k = 0; k < count; k ++, o += ONE ) {

			const word = u[ o + 3 ], thing = word & 255, size = sizeOf( word ), lean = ( v: number ): number => ( v & 255 ) / 127.5 - 1, nx = lean( u[ o + 4 ] ), nz = lean( u[ o + 4 ] >>> 8 ), level = Math.hypot( nx, nz ) < 0.02, short = ( v: number ): number => Math.round( v * 32767 ) & 0xffff;
			if ( ! sheets.has( thing ) ) sheets.set( thing, sheets.size );
			numbers.set( [ f[ o ], f[ o + 1 ], f[ o + 2 ], size, 0, turnOf( word ), built[ thing ].ball[ 3 ] * size * 2 ], k * TOLD );
			words[ k * TOLD + 4 ] = sheets.get( thing )!;
			words[ k * TOLD + 7 ] = level ? 0 : short( nx ) | short( nz ) << 16;

		}
		if ( sheets.size > SHEETS ) throw new RangeError( `world: ${ sheets.size } kinds have pictures, ${ SHEETS } at most` );
		this.count = count;
		for ( const [ thing, sheet ] of sheets ) { const [ x, y, z, r ] = built[ thing ].ball; const { until, farthest } = wholeTill( built[ thing ], how ); 

			// ( below 0: made by people, and each of its kind of one colour )
			balls.set( [ y, r + Math.hypot( x, z ), built[ thing ].made ? - until : until, farthest ], sheet * 4 );

		}
		this.stands = kit.filled( `far ${ how.name }, stands`, numbers );
		this.balls = kit.uniform( 'balls', balls );
		const side = WAYS * how.side, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, many = Math.max( 2, sheets.size );
		[ this.faces, this.looks ] = [ 1, 2 ].map( ( half ) => kit.texture( `far ${ how.name }, ${ half === 1 ? 'faces' : 'looks' }`, 'rgba8unorm', [ side / half, side / half, many ], usage, '2d', LEVELS ) );
		this.colours = kit.device.createTexture( { label: `far ${ how.name }, colours`, format: 'rgba8unorm', viewFormats: [ 'rgba8unorm-srgb' ], size: [ side, side, many ], usage, mipLevelCount: LEVELS } );
		this.light = { texture: this.colours, view: this.asLight( 0, LEVELS ) };
		this.portray( things, [ ...sheets.keys() ], balls );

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
				for ( const [ entry, half ] of [ [ 'main', 1 ], [ 'rest', 2 ] ] as const ) kit.compute( `portray, ${ entry }`, frame + WGSL.format + WGSL.wind + WGSL.ask + WGSL.spread + WGSL.paint + ways + portray, entry, { ROW: Math.floor( first / WAYS ) } ).run( compute, { portrait, blocks: detail.blocks, places: picks.places, picks: picks.picks, corners: detail.corners, triangles: detail.triangles, ids, sheets: things.sheets, weave: things.weave, skins: things.skins, wind: things.wind, colours: level( this.colours, 0 ), faces: level( this.faces, 0 ), looks: level( this.looks, 0 ) }, side / half / 8, Math.ceil( 2 * SIDE / half / 8 ) );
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
		if ( ! this.crowds.has( name ) ) this.crowds.set( name, { sift: kit.buffer( `sift ${ this.how.name } ${ name }`, 128, BUFFER.UNIFORM | BUFFER.COPY_DST ), seen: kit.buffer( `seen ${ this.how.name } ${ name }`, Math.max( 4, this.count * 4 ) ), args: kit.buffer( `far args ${ this.how.name } ${ name }`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_SRC ) } );
		return this.crowds.get( name )!;

	}

	/** Finds those in sight of a matrix, and not hidden by what is in the picture `before` them; `whole`: also those that are drawn whole for the eye. */
	find( encoder: Encoder, name: string, matrix: Matrix, view: View, whole: boolean, before: Bindings ): void {

		const c = this.crowd( name ), { kit, stands, balls, how: { nearest: NEAREST } } = this, all = { sift: c.sift, stands, balls, seen: c.seen, args: c.args, ...before };
		kit.device.queue.writeBuffer( c.sift, 0, Float32Array.of( ...planesOf( matrix ), ...view.eye, 0, view.focal, SMALLEST, this.count, whole ? 1 : 0 ) );
		const groups = Math.max( 1, Math.ceil( this.count / 64 ) ), pass = encoder.beginComputePass( { label: 'sift' } );
		kit.compute( 'sift clear', behind + stand + sift, 'clear' ).run( pass, all, 1 );
		kit.compute( 'sift', behind + stand + sift, 'main', { NEAREST, BEGINS } ).run( pass, all, Math.min( ROW, groups ), Math.ceil( groups / ROW ) );
		pass.end();

	}

	draw( pass: RenderPass, name: string, uniform: GpuBuffer, smoothly: GpuSampler, square = - 1, whole = false ): void {

		const { kit, stands, balls, light, faces, looks, how: { nearest: NEAREST, side: SIDE } } = this, c = this.crowd( name ), depth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' }, how = { NEAREST, BEGINS, SIDE, LEVELS };
		const step = square < 0 ? kit.render( 'far trees', frame + ways + own + stand + rained + far, { constants: how, targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, { format: 'rgba16float' }, { format: 'r32uint' } ], depth } ) : kit.render( 'far trees, sun', frame + ways + own + stand + rained + far, { fragment: 'shade', targets: [], constants: { ...how, SQUARE: square, ALL: whole ? 1 : 0 }, depth: { ...depth, depthBias: - 2, depthBiasSlopeScale: - 2 } } );
		step.set( pass, { frame: uniform, stands, balls, seen: c.seen, colours: light, faces, looks, smoothly } );
		pass.drawIndirect( c.args, 0 );

	}

}
