// Where the spells of the beasts' page are ( Spells.ts ): a ball that shines for each light, in the colour of what it is of. It stands in for
// how they look, which is the effects' affair, so that one sees what a move is for.
import { BUFFER, type GpuBuffer, type Kit, type RenderPass } from '../../packages/render/detail/index.ts';
import { GUESTS, type Guest, type Moment } from '../../packages/world/index.ts';
import type { Essence } from '../../game/content/index.ts';
import frame from '../../packages/world/picture/frame.wgsl?raw';
import writes from '../../packages/world/guests/writes.wgsl?raw';
import type { Light } from './Spells.ts';
import code from './lights.wgsl?raw';

/** the most of them, and the corners of one, as lights.wgsl counts them */
const MOST = 6000, CORNERS = 20 * 10 * 6;
/** how each shines */
const SHINES: Readonly<Record<Essence, readonly [ number, number, number ]>> = {
	metal: [ 1, 0.7, 0.22 ], wood: [ 0.2, 1, 0.28 ], water: [ 0.1, 0.42, 1 ], fire: [ 1, 0.13, 0.01 ], blaze: [ 1, 0.42, 0.04 ], earth: [ 0.72, 0.4, 0.16 ], wind: [ 0.4, 1, 0.85 ], thunder: [ 0.5, 0.25, 1 ], ice: [ 0.4, 0.8, 1 ], poison: [ 0.42, 0.72, 0.04 ],
};

export class Lights implements Guest {

	readonly glows = true;
	/** how brightly all of them do, beside a white card in the sun */
	bright = 0.4;
	private readonly kit: Kit;
	private readonly told: () => readonly Light[];
	private readonly lights: GpuBuffer;
	private readonly numbers = new Float32Array( MOST * 8 );
	private many = 0;

	constructor( kit: Kit, told: () => readonly Light[] ) {

		this.kit = kit;
		this.told = told;
		this.lights = kit.buffer( 'the lights of spells', MOST * 32, BUFFER.STORAGE | BUFFER.COPY_DST );

	}
	get idle(): boolean { return this.many === 0; }

	find( _: Moment ): void {

		const lights = this.told().slice( 0, MOST );
		this.many = lights.length;
		lights.forEach( ( { at, r, of, bright }, k ) => this.numbers.set( [ ...at, r, ...SHINES[ of ].map( ( c ) => c * this.bright * bright ), 0 ], k * 8 ) );
		if ( this.many ) this.kit.device.queue.writeBuffer( this.lights, 0, this.numbers, 0, this.many * 8 );

	}
	stand( pass: RenderPass, { frame: uniform }: Moment ): void {

		if ( ! this.many ) return;
		this.kit.render( 'the lights of spells', [ frame, writes, code ], { targets: GUESTS.targets, depth: GUESTS.depth, primitive: { cullMode: 'none' } } ).set( pass, { frame: uniform, lights: this.lights } );
		pass.draw( CORNERS, this.many );

	}
	destroy(): void { this.lights.destroy(); }

}
