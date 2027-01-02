// What the card knows of how far a crowd that is sown as one goes has come in ( sown.wgsl ).
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';

/** so many patches each way are told of: more than lie within twice the reach */
const MANY = 32;

export class SownMap {

	/** how far it is sown, metres; 0: all of it is always there */
	reach: number;
	/** how many of them, the first of all, are not sown and there for ever ( Far.ts ) */
	kept = 0;
	readonly lies: Bindings;
	private readonly told: GpuBuffer;
	private readonly map: GpuTexture;
	private readonly there = new Uint8Array( MANY * MANY );
	private changed = true;

	constructor( private readonly kit: Kit, name: string, reach: number, private readonly side: number, /** whether it is as far up and down as along */ private readonly upward: boolean ) {

		if ( 2 * ( reach + 2 * side ) > MANY * side ) throw new RangeError( `things: ${ reach } m of ${ name } are more than ${ MANY } patches of ${ side } m hold` );
		this.reach = reach;
		this.told = kit.buffer( `sowing, ${ name }`, 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.map = kit.texture( `sown, ${ name }`, 'r8unorm', [ MANY, MANY ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.lies = { sowing: this.told, sownThere: this.map };
		kit.device.queue.writeBuffer( this.told, 0, new Float32Array( 8 ) );

	}

	/** `i`, `j`: a patch by its corner, which lies at so many sides from the world's middle; `much`: 0 to 1. */
	set( i: number, j: number, much: number ): void {

		const wrap = ( v: number ): number => ( v % MANY + MANY ) % MANY, at = wrap( j ) * MANY + wrap( i ), v = Math.round( much * 255 );
		if ( this.there[ at ] === v ) return;
		this.there[ at ] = v;
		this.changed = true;

	}

	/** Tells the card, for the next picture. */
	tell( [ x, y, z ]: readonly number[] ): void {

		if ( ! this.reach ) return;
		const { queue } = this.kit.device;
		queue.writeBuffer( this.told, 0, Float32Array.of( x, y, z, this.reach, this.side, this.upward ? 1 : 0, this.kept ) );
		if ( this.changed ) queue.writeTexture( { texture: this.map }, this.there, { bytesPerRow: MANY }, [ MANY, MANY, 1 ] );
		this.changed = false;

	}

}
