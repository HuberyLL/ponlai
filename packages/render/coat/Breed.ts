// What all beasts of one kind have in common on the graphics card: their skin as its model was made, what that looks like, their hair, and
// the scales or feathers laid on them. A herd has it once, so that one more of them costs the bones of one and no more: how each stands,
// how large it is built and what of its hair a picture shows are its own ( DrawnBeasts.ts ).
import { BUFFER, type GpuBuffer, type Kit } from '../detail/index.ts';
import type { Bare } from './DrawnBeasts.ts';
import { limbsOf, type Limb } from './Bulk.ts';
import type { Shaped } from './Carried.ts';
import { SKIN_ROW, type CoatHead, type CoatSource } from './CoatFile.ts';
import { Grown } from './Grown.ts';
import { indexOf, undress, type Dress, type Laid } from './Laid.ts';
import { skinUnder, type LaidFile } from './LaidFile.ts';

const VERTICES = BUFFER.VERTEX | BUFFER.COPY_DST;
/** what bare parts look like as long as no file tells: hide, horn, eye, tongue, feather, fin ( linear ), and how smooth an eye is */
const CLAY = [ [ 0.3, 0.27, 0.24 ], [ 0.2, 0.17, 0.13 ], [ 0.03, 0.03, 0.03 ], [ 0.4, 0.14, 0.12 ], [ 0.4, 0.3, 0.2 ], [ 0.4, 0.3, 0.2 ] ] as const, HORN = 1, EYE = 2, WET = 0.1;

/** (what goes to the card goes in fours of bytes) */
export const evened = ( data: ArrayBufferView ): ArrayBufferView => {

	if ( data.byteLength % 4 === 0 ) return data;
	const out = new Uint8Array( Math.ceil( data.byteLength / 4 ) * 4 );
	out.set( new Uint8Array( data.buffer, data.byteOffset, data.byteLength ) );
	return out;

};

export class Breed {

	/** what its strands are drawn from; none: it has no hair */
	coat: CoatHead | null = null;
	grown: Grown | null = null;
	/** the scales it has, and the feathers */
	readonly dresses: [ Dress | null, Dress | null ] = [ null, null ];
	readonly limbs: readonly Limb[];
	/** how far one of such a build reaches past its joints ( OneBeast ) */
	readonly reach = new Map<Shaped | null, number>();
	readonly buffers: Record<'place' | 'normal' | 'bone' | 'share' | 'look' | 'index', GpuBuffer>;
	/** what its skin looks like without its scales, and with them */
	private skin: Uint8Array;
	private readonly unders: [ Uint8Array | null, Uint8Array | null ] = [ null, null ];

	constructor( private readonly kit: Kit, readonly bare: Bare ) {

		const { name, at, position, normal, bone, share, kind } = bare, vertices = ( what: string, data: ArrayBufferView ): GpuBuffer => kit.filled( `${ name }, ${ what }`, evened( data ), VERTICES );
		this.limbs = limbsOf( bare, at.length );
		const look = this.skin = new Uint8Array( kind.length * SKIN_ROW );
		const rows = CLAY.map( ( c, k ) => [ ...c.map( ( v ) => Math.round( Math.sqrt( v ) * 255 ) ), 255, 0, k === EYE ? WET * 255 : 180, 0, k === HORN ? 255 : 0 ] );
		for ( let i = 0; i < kind.length; i ++ ) { const row = rows[ kind[ i ] ] ?? rows[ 0 ]; for ( let k = 0; k < SKIN_ROW; k ++ ) look[ i * SKIN_ROW + k ] = row[ k ]; }
		this.buffers = { place: vertices( 'places', position ), normal: vertices( 'ways', normal ), bone: vertices( 'bones of the skin', bone ), share: vertices( 'shares', share ), look: vertices( 'look', look ), index: indexOf( kit, `${ name }, index`, bare ) };

	}

	/** Puts on what grows on it, a thin part of it at first ( `DrawnBeasts.grow` ), and what its skin looks like. */
	async wears( source: CoatSource ): Promise<void> {

		const { kit, bare: { name, kind } } = this, { head, skin } = source, look = Uint8Array.from( skin );
		if ( skin.length !== kind.length * SKIN_ROW ) throw new Error( `the coat of ${ name } was grown on another body: grow it again` );
		// ( an eye is wet, whatever its colour was painted like )
		for ( let i = 0; i < kind.length; i ++ ) if ( kind[ i ] === EYE ) look[ i * SKIN_ROW + 5 ] = WET * 255;
		this.skin = look;
		this.looks();
		if ( head.pieces >= 2 ** 24 ) throw new Error( `${ name } has more hair than a pixel can tell apart` );
		const grown = head.pieces > 0 ? new Grown( kit, source ) : null;
		await grown?.to( grown.wants( 0 ) );
		this.grown?.destroy();
		this.grown = grown;
		this.coat = head;

	}

	/** Puts its scales on, and the plates of its belly; or its feathers. */
	lay( laid: Laid, file: LaidFile ): void {

		const { bare: { name, kind }, dresses } = this, which = file.head.feathers ? 1 : 0, old = dresses[ which ];
		if ( file.under.length !== kind.length * SKIN_ROW ) throw new Error( `what is laid on ${ name } was laid on another body: lay it again` );
		if ( old ) undress( old );
		dresses[ which ] = laid.dress( file );
		this.unders[ which ] = file.under;
		this.looks();

	}

	private looks(): void { this.kit.device.queue.writeBuffer( this.buffers.look, 0, this.unders.reduce<Uint8Array>( ( skin, under ) => under ? skinUnder( skin, under ) : skin, this.skin ) ); }

	destroy(): void {

		for ( const one of [ ...Object.values( this.buffers ), this.grown ] ) one?.destroy();
		for ( const dress of this.dresses ) if ( dress ) undress( dress );

	}

}
