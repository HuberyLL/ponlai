// The trees that are too far away to be drawn whole: pictures of them, taken once from the trees themselves.
//
// Each kind stands for its portrait from 64 ways above it, colours, the ways its leaves face and how far each stands out. A far
// tree is put together from those taken from nearest to where the eye is, each pixel from one of them, so that it goes over from
// one to the next as one walks past ( Brucks, Octahedral Impostors, 2018 ). Which of all of them are in sight is found on
// the graphics card. The sun's widest squares are drawn from the same pictures.
import { BUFFER, Picks, TEXTURE, WGSL, idTarget, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Hiding, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { cross, dot, fromRows, type Matrix, planesOf, unit, type Vec, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import far from './far.wgsl?raw';
import halve from './halve.wgsl?raw';
import portray from './portray.wgsl?raw';
import sift from './sift.wgsl?raw';
import { BEGINS, FARTHEST, NEAREST, PICTURED, type Things } from './Things.ts';
import ways from './ways.wgsl?raw';

/** ways.wgsl; a picture's side, pixels, how many smaller ones go into each way of one, and how many times each sheet is halved */
const WAYS = 8, SIDE = 112, FINE = 4, LEVELS = 5, SHEETS = 32;
/** a picture's third target, how far the wind has moved what is there, for what stands still */
export const STILL = { format: 'rgba16float', writeMask: 0 };
/** smaller than so many pixels round its middle a tree is not drawn */
const LEAST = 0.45;

function wayFrom( i: number, j: number ): Vec {

	const a = ( i + 0.5 ) / WAYS * 2 - 1, b = ( j + 0.5 ) / WAYS * 2 - 1, x = ( a + b ) / 2, z = ( a - b ) / 2;
	return unit( [ x, Math.max( 0, 1 - Math.abs( x ) - Math.abs( z ) ), z ] );

}

interface Crowd { sift: GpuBuffer; seen: GpuBuffer; args: GpuBuffer }

export class Far {

	private readonly kit: Kit;
	private readonly trees: GpuBuffer;
	private readonly balls: GpuBuffer;
	private readonly colours: GpuTexture;
	private readonly faces: GpuTexture;
	private readonly count: number;
	private readonly crowds = new Map<string, Crowd>();
	private readonly nothing: GpuTexture;

	constructor( kit: Kit, things: Things ) {

		this.kit = kit;
		const kinds = [ ...new Set( things.large.map( ( s ) => s.thing ) ) ], numbers = new Float32Array( things.large.length * 8 ), balls = new Float32Array( SHEETS * 4 );
		if ( kinds.length > SHEETS ) throw new RangeError( `world: ${ kinds.length } kinds of far trees, ${ SHEETS } at most` );
		this.count = things.large.length;
		// ( a lot of its own for each, so that no two beside each other are of one green )
		things.large.forEach( ( s, k ) => numbers.set( [ ...s.at, s.size, kinds.indexOf( s.thing ), s.turn, s.wide, ( k * 0.6180339887 ) % 1 ], k * 8 ) );
		kinds.forEach( ( k, sheet ) => { const [ x, y, z, r ] = things.built.things[ k ].ball; balls.set( [ y, r + Math.hypot( x, z ), 0, 0 ], sheet * 4 ); } );
		this.nothing = kit.texture( 'nothing far', 'r32float', [ 1, 1 ], TEXTURE.SAMPLED );
		this.trees = kit.filled( 'trees', numbers );
		this.balls = kit.uniform( 'balls', balls );
		const side = WAYS * SIDE, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		[ this.colours, this.faces ] = [ 'far colours', 'far faces' ].map( ( name ) => kit.texture( name, 'rgba8unorm', [ side, side, Math.max( 2, kinds.length ) ], usage, '2d', LEVELS ) );
		this.portray( things, kinds, balls );

	}

	/** Takes every kind's pictures. */
	private portray( things: Things, kinds: readonly number[], balls: Float32Array ): void {

		const { kit } = this, { detail } = things, side = WAYS * SIDE, fine = side * FINE, { ids, depth, idView, depthView } = idTarget( kit, fine, fine ), picks = new Picks( kit, 'portraits', { queue: 2e6, picks: 8e5, places: 8e5 } ), level = ( t: GpuTexture, k: number ): { texture: GpuTexture; view: GpuView } => ( { texture: t, view: t.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) } );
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
				kit.compute( 'portray', frame + WGSL.format + WGSL.wind + WGSL.ask + WGSL.spread + WGSL.paint + ways + portray, 'main', { ROW: Math.floor( first / WAYS ) } ).run( compute, { portrait, blocks: detail.blocks, places: picks.places, picks: picks.picks, corners: detail.corners, triangles: detail.triangles, ids, sheets: things.sheets, weave: things.weave, skins: things.skins, wind: things.wind, colours: level( this.colours, 0 ), faces: level( this.faces, 0 ) }, side / 8, 2 * SIDE / 8 );
				compute.end();

			} );
			for ( const b of used ) void kit.device.queue.onSubmittedWorkDone().then( () => b.destroy() );

		} );
		kit.computing( 'halve portraits', ( pass ) => {

			for ( let k = 1; k < LEVELS; k ++ ) kit.compute( 'halve', halve ).run( pass, { colours: level( this.colours, k - 1 ), faces: level( this.faces, k - 1 ), lessColours: level( this.colours, k ), lessFaces: level( this.faces, k ) }, Math.ceil( ( side >> k ) / 8 ), Math.ceil( ( side >> k ) / 8 ), Math.max( 2, kinds.length ) );

		} );
		void kit.device.queue.onSubmittedWorkDone().then( () => { ids.destroy(); depth.destroy(); picks.destroy(); } );

	}

	private crowd( name: string ): Crowd {

		const { kit } = this;
		if ( ! this.crowds.has( name ) ) this.crowds.set( name, { sift: kit.buffer( `sift ${ name }`, 224, BUFFER.UNIFORM | BUFFER.COPY_DST ), seen: kit.buffer( `seen ${ name }`, Math.max( 4, this.count * 4 ) ), args: kit.buffer( `far args ${ name }`, 16, BUFFER.STORAGE | BUFFER.INDIRECT | BUFFER.COPY_SRC ) } );
		return this.crowds.get( name )!;

	}

	/** Finds those in sight of a matrix; `whole`: also those that are drawn whole for the eye; `hiding`: the last picture, behind which none is seen. */
	find( encoder: Encoder, name: string, matrix: Matrix, view: View, whole: boolean, hiding: Hiding | null = null ): void {

		const c = this.crowd( name ), { kit, trees, balls } = this, all = { sift: c.sift, trees, balls, seen: c.seen, args: c.args, farthest: hiding?.by.texture ?? this.nothing };
		kit.device.queue.writeBuffer( c.sift, 0, Float32Array.of( ...planesOf( matrix ), ...view.eye, view.focal / PICTURED, view.focal, LEAST, this.count, whole ? 1 : 0, ...( hiding ? [ ...Array.from( hiding.matrix ), ...hiding.wide, hiding.by.width, hiding.by.height, view.near, 1, 0, 0 ] : new Array<number>( 24 ).fill( 0 ) ) ) );
		const pass = encoder.beginComputePass( { label: 'sift' } );
		kit.compute( 'sift clear', sift, 'clear' ).run( pass, all, 1 );
		kit.compute( 'sift', sift, 'main', { NEAREST, FARTHEST, BEGINS } ).run( pass, all, Math.ceil( this.count / 64 ) );
		pass.end();

	}

	draw( pass: RenderPass, name: string, uniform: GpuBuffer, smoothly: GpuSampler, square = - 1, whole = false ): void {

		const { kit, trees, balls, colours, faces } = this, c = this.crowd( name ), depth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' }, how = { PICTURED, NEAREST, FARTHEST, BEGINS, SIDE, LEVELS };
		const step = square < 0 ? kit.render( 'far trees', frame + ways + far, { constants: how, targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, STILL ], depth } ) : kit.render( 'far trees, sun', frame + ways + far, { fragment: 'shade', targets: [], constants: { ...how, SQUARE: square, ALL: whole ? 1 : 0 }, depth: { ...depth, depthBias: - 2, depthBiasSlopeScale: - 2 } } );
		step.set( pass, { frame: uniform, trees, balls, seen: c.seen, colours, faces, smoothly } );
		pass.drawIndirect( c.args, 0 );

	}

}
