// What keeps the rain off: how high crowns, stones and roofs reach over each place round the eye, along the way that the rain falls
// ( rained.wgsl asks it ). Two maps as the light has them ( render/light/Rain.ts ) are drawn anew when the eye has gone some metres on,
// one in a picture, and turned into heights.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { mapLevels, Rain, unit, type Casters, type Vec } from '../../render/light/index.ts';
import common from '../../render/light/common.wgsl?raw';
import rain from '../../render/light/rain.wgsl?raw';
import code from './roofs.wgsl?raw';

/** how wide the square is, metres ( rained.wgsl `ROOFS` ), on how many texels; and how far the maps reach round the middle */
const WIDE = 96, MANY = 1024, REACH = 56;
/** so high over the ground stand the places that ask, so far may the land rise and fall round there, and so far over them may what they ask for stand, metres */
const TALL = 6, RELIEF = 24, OVER = 45;

export class Roofs {

	/** x: up to which height crowns reach, y: what else lies there and the ground, metres */
	readonly heights: GpuTexture;
	/** the corner of the square, along the ways of the rain laid on the height 0 */
	corner: readonly [ number, number ] = [ 0, 0 ];
	private readonly maps: Rain | null;
	private readonly numbers: GpuBuffer;
	private stands = false;

	/** `casters`: what stands there, as the light round the eye knows it; without it nothing is told. `lean`: metres aside for each that the rain falls. */
	constructor( private readonly kit: Kit, casters: Casters | null, private readonly lean: readonly [ number, number ] ) {

		this.heights = kit.texture( 'rain, what it meets', 'rg32float', [ MANY, MANY ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.numbers = kit.buffer( 'rain, what it meets, numbers', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.maps = casters && new Rain( kit, casters, { size: 2048, levels: mapLevels( [ REACH ], TALL, RELIEF ), over: OVER, slack: ( REACH - WIDE / 2 ) / REACH / 2 } );

	}

	/** Whether it tells of what stands round the eye. */
	get tells(): boolean { return this.stands; }

	/** What it told is worth nothing any more. */
	forget(): void {

		this.stands = false;
		this.maps?.forget();

	}

	/** Goes on with the eye: `middle`, a place on the ground near it. */
	follow( middle: Vec ): void {

		const { kit, maps, lean } = this;
		if ( ! maps || ! maps.follow( unit( [ - lean[ 0 ], 1, - lean[ 1 ] ] ), middle ) ) return;
		// ( both maps stand about there: the square between them that both hold )
		const gap = WIDE / MANY, at = [ middle[ 0 ] + lean[ 0 ] * middle[ 1 ], middle[ 2 ] + lean[ 1 ] * middle[ 1 ] ].map( ( v ) => ( Math.round( v / gap ) - MANY / 2 ) * gap );
		this.corner = [ at[ 0 ], at[ 1 ] ];
		kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.of( ...at, ...lean, gap, middle[ 1 ], 0, 0 ) );
		kit.computing( 'rain, what it meets', ( pass ) => kit.compute( 'rain, what it meets', [ common, rain, code ] ).run( pass, { roofing: this.numbers, into: this.heights, ...maps.bindings }, MANY / 8, MANY / 8 ) );
		this.stands = true;

	}

}
