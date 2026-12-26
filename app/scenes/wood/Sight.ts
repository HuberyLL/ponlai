// The wood's things as the eye sees them, drawn by the detail system: for each pixel which triangle of which block it shows
// (sight.wgsl asks that triangle for the rest). What stands behind something else is hardly ever drawn.
import { BUFFER, Depths, Picks, TEXTURE, type Bindings, type Encoder, type GpuBuffer, type GpuTexture, type Hiding, type Seen } from '../../../packages/render/detail/index.ts';
import { EVERYTHING, type Plane, type Vec } from '../../../packages/render/light/index.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import type { Fine } from './Fine.ts';
import type { Place } from './Place.ts';
import finely from './finely.wgsl?raw';
import holes from './holes.wgsl?raw';
import wind from './wind.wgsl?raw';

const MOVING = [ common, wind, finely, holes ].join( '\n' );
/** How much of it all there is room for (Detail.ts `Room`). */
const ROOM = { queue: 2 ** 21, picks: 2 ** 20, places: 2 ** 20, late: 2 ** 20 };
/** So far may a surface lie from the finest, pixels. */
const LIMIT = 1;
/** So far may a breeze as strong as 1 take anything from where it rests, and rain, metres (wind.wgsl). */
const STRAYS = 0.17, DRUMMED = 0.02;

/** Where the eye is, and what it sees: the matrix to its picture with the frame's shift in it, its edges, how high half the picture is a metre away, and how wide. */
export interface Look { eye: Vec; toClip: readonly number[]; planes: readonly Plane[]; near: number; high: number; wide: number }

export class Sight {

	/** what each pixel shows; nothing: all bits set */
	readonly ids: GpuTexture;
	private readonly picks: Picks;
	private readonly by: Depths;
	private readonly looks: readonly GpuBuffer[];
	private readonly motion: { code: string; draws: string; bindings: Bindings };
	private readonly numbers: { own: GpuBuffer; holes: GpuBuffer };
	/** for each material the layer of the picture that says where its holes are, and one more; 0 for none */
	private readonly layers = new Uint32Array( 256 );
	/** what the last picture showed: what it hid is asked for last */
	private hiding: Hiding | null = null;

	constructor( private readonly fine: Fine, private readonly place: Place, readonly width: number, readonly height: number ) {

		const { kit, file } = fine, { materials } = place.file, own = new Uint32Array( 256 );
		file.materials.forEach( ( { of }, i ) => {

			own[ i ] = of;
			this.layers[ i ] = materials[ of ].skin?.holes ? ( materials[ of ].skin!.sheet ?? 0 ) + 1 : 0;

		} );
		this.ids = kit.texture( 'what is seen', 'r32uint', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.picks = new Picks( kit, 'eye', ROOM );
		this.by = new Depths( kit, width, height );
		this.looks = [ 1, 2 ].map( ( go ) => kit.buffer( `eye, go ${ go }`, 96, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		this.numbers = { own: kit.filled( 'which materials', own, BUFFER.UNIFORM ), holes: kit.filled( 'which have holes', this.layers, BUFFER.UNIFORM ) };
		this.motion = { code: MOVING, draws: '', bindings: { ...place.sway.bindings as object, holes: this.numbers.holes, eaten: place.paints.sheets, weaves: kit.sampler( 'weaves', true, 'repeat', 'repeat', 8 ) } as Bindings };

	}

	/** Draws which triangles are seen, and how deep they lie; both pictures begin anew. */
	draw( to: Encoder, depth: GpuTexture, { eye, toClip, planes, near, high, wide }: Look ): void {

		const { fine: { detail, kit }, place, picks, by, looks, ids, height } = this, standing = this.fine.standing( EVERYTHING );
		const strays = STRAYS * place.breeze.strength + ( place.weather.rains > 0 ? DRUMMED : 0 ), seen: Seen = { planes: [ ...planes, [ 0, 0, 0, 1 ] ].flat(), eye, focal: height / 2 / high, limit: LIMIT, near };
		kit.device.queue.writeBuffer( this.numbers.holes, 0, place.real ? this.layers : new Uint32Array( 256 ) );
		looks.forEach( ( look, i ) => {

			kit.device.queue.writeBuffer( look, 0, Float32Array.of( ...toClip, ...eye, 1 ) );
			kit.device.queue.writeBuffer( look, 80, Uint32Array.of( ...picks.begins( i === 0 ? 1 : 2 ), 0, 0 ) );

		} );
		const drawing = ( go: 1 | 2 ) => {

			const load = go === 1 ? 'clear' : 'load';
			const pass = to.beginRenderPass( { label: 'what is seen', colorAttachments: [ { view: ids.createView(), clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: load, storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthClearValue: 0, depthLoadOp: load, depthStoreOp: 'store' } } );
			detail.draw( pass, picks, looks[ go - 1 ], true, go, 0, { motion: this.motion } );
			pass.end();

		}, shown: Hiding = { by, matrix: toClip, wide: [ 1 / wide, 1 / high ] };
		// (the first picture of all has nothing to go by: it takes everything in view at once)
		if ( this.hiding ) detail.pick( to, picks, standing, [ { ...seen, behind: this.hiding } ], 1, strays );
		else detail.pick( to, picks, standing, [ seen ], 0, strays );
		drawing( 1 );
		by.take( to, depth );
		detail.pick( to, picks, standing, [ { ...seen, behind: shown } ], 2, strays );
		drawing( 2 );
		by.take( to, depth );
		this.hiding = shown;

	}

	/** What sight.wgsl asks. */
	get bindings(): Bindings {

		const { fine: { detail }, picks, ids, numbers } = this;
		return { ids, blocks: detail.blocks, places: picks.places, picks: picks.picks, corners: detail.corners, triangles: detail.triangles, own: numbers.own } as Bindings;

	}

	/** How much the last picture took; an error where there was no room for it. */
	count(): Promise<{ blocks: number; places: number; triangles: number }> { return this.picks.count(); }

	destroy(): void {

		this.picks.destroy();
		for ( const one of [ this.ids, this.by.texture, ...this.looks, this.numbers.own, this.numbers.holes ] ) one.destroy();

	}

}
