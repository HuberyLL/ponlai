// Beasts in the world: a set of them ( render/coat/DrawnBeasts.ts ) as its guest. Whoever puts them there hands over each step of their motion and
// shows them where they are between two of them ( `beasts[ k ].carried` ), before each picture.
import { BUFFER, type ComputePass, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { Burning, DrawnBeasts, type Bare, type Breed, type LaidFile, type OneBeast } from '../../render/index.ts';
import { ablaze, type Kind } from '../../render/effects/index.ts';
import type { Vec, View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import rained from '../rain/rained.wgsl?raw';
import type { OpenWorld } from '../World.ts';
import body from './body.wgsl?raw';
import groom from './groom.wgsl?raw';
import { CAST_DEPTH, type CastMap, GUEST, GUESTS, type Combed, type Guest, type Moment, type Rod } from './Guest.ts';

/** what they are to the light ( render/light/common.wgsl ): solid or thin, and moved by no wind */
const LEAF = 1, METAL = 4, SOLID = 8 + 64, HAIR = 1 << 19;
/** how strongly a skin shines, over what the light counts as 1 ( gloss.wgsl ) */
const SHINES = 0.035 / 0.0674;

export class Beasts implements Guest {

	/** each of them, in the order they were handed over */
	readonly beasts: readonly OneBeast[];
	private readonly drawn: DrawnBeasts;
	private readonly of: readonly [ number, number, number, number, number ];
	/** the part of the picture that each stands in, for the kernel */
	private readonly parts: ReadonlyMap<OneBeast, GpuBuffer>;
	private readonly burning: Burning[] = [];
	private view: View | null = null;
	private weather: { frame: GpuBuffer; roofs: GpuTexture } | Record<string, never> = {};

	constructor( private readonly kit: Kit, world: OpenWorld, bares: readonly Bare[] ) {

		const known = ( kind: number, shine: number ): number => world.around?.known( kind, 1, shine ) ?? 0;
		this.of = [ known( SOLID, SHINES ), known( SOLID | METAL, 1 ), known( SOLID | HAIR, 0 ), known( SOLID & ~ 8 | LEAF, SHINES ), known( SOLID & ~ 8 | LEAF, 0 ) ];
		this.drawn = new DrawnBeasts( kit, { tells: [ frame, rained, GUEST, body ].join( '\n' ), binds: () => this.weather, whats: this.of, targets: GUESTS.targets, depth: GUESTS.depth, castDepth: CAST_DEPTH }, bares );
		this.beasts = this.drawn.beasts;
		this.parts = new Map( this.beasts.map( ( one ) => [ one, kit.buffer( `${ one.bare.name }, where it stands`, 16, BUFFER.UNIFORM | BUFFER.COPY_DST ) ] ) );

	}

	/** Puts scales or feathers on all of a kind. */
	lay( breed: Breed, file: LaidFile ): void { this.drawn.lay( breed, file ); }
	/** What burns of what is laid on one of them, to be told to whoever draws effects ( Happens.ts ), who comes after the beasts among the guests. */
	burns( one: OneBeast, file: LaidFile ): Kind | null {

		if ( ! file.head.burns ) return null;
		const burning = new Burning( file, one.carried );
		this.burning.push( burning );
		return ablaze( burning.fires, one.carried.shape?.large );

	}

	get ready(): boolean { return this.drawn.settled; }
	/** Done once everybody has as much hair as the last picture asked for. */
	settle(): Promise<void> { return this.drawn.settle(); }

	find( { time, view, toward, turn, frame, roofs, wind }: Moment ): void {

		for ( const one of this.burning ) one.at( time );
		this.weather = { frame, roofs };
		this.view = view;
		this.drawn.find( { eye: view.eye, clip: view.clip, near: view.near, focal: view.focal, toward, turn, wind } );

	}

	pick( map?: CastMap, holds?: readonly boolean[] ): void { this.drawn.sift( map && { ...map, holds: holds! } ); }

	stand( pass: RenderPass ): void { this.drawn.stand( pass ); }

	cast( pass: RenderPass, map: CastMap, holds: readonly boolean[] ): void { this.drawn.cast( pass, { ...map, holds } ); }

	comb( pass: ComputePass, { width, height, moves, rests, colours, facing, bodies }: Combed ): void {

		const { eye, clip } = this.view!;
		this.drawn.comb( pass, groom, { moves, rests, colours, facing, bodies }, ( one ) => {

			// ( the eight corners of the cube round it; one of them behind the eye, and it is asked for everywhere )
			const low = [ 1, 1 ], high = [ - 1, - 1 ];
			for ( let k = 0; k < 8; k ++ ) {

				const p = one.middle.map( ( m, a ) => m - eye[ a ] + ( k >> a & 1 ? one.far : - one.far ) ), [ x, y, , w ] = [ 0, 1, 2, 3 ].map( ( r ) => clip[ r ] * p[ 0 ] + clip[ 4 + r ] * p[ 1 ] + clip[ 8 + r ] * p[ 2 ] );
				if ( w < 0.01 ) { low.fill( - 1 ); high.fill( 1 ); break; }
				[ x / w, - y / w ].forEach( ( v, a ) => { low[ a ] = Math.min( low[ a ], v ); high[ a ] = Math.max( high[ a ], v ); } );

			}
			const size = [ width, height ], from = low.map( ( v, a ) => Math.floor( Math.max( v * 0.5 + 0.5, 0 ) * size[ a ] ) ), to = high.map( ( v, a ) => Math.ceil( Math.min( v * 0.5 + 0.5, 1 ) * size[ a ] ) );
			if ( to[ 0 ] <= from[ 0 ] || to[ 1 ] <= from[ 1 ] ) return null;
			const at = this.parts.get( one )!;
			this.kit.device.queue.writeBuffer( at, 0, Uint32Array.of( ...from, 0, 0 ) );
			return { from: at, wide: to[ 0 ] - from[ 0 ], high: to[ 1 ] - from[ 1 ] };

		} );

	}

	bulk( near: ( at: Vec, far: number ) => boolean ): readonly { rods: readonly Rod[]; of: readonly number[] }[] {

		return this.drawn.there.filter( ( { middle, far } ) => near( middle, far ) ).map( ( { limbs, carried } ) => ( { of: this.of, rods: limbs.map( ( { bone, a, b, thick } ) => ( { a: carried.place( bone, a ), b: carried.place( bone, b ), thick } ) ) } ) );

	}

	/** the ends of some feathers do ( feather.wgsl ) */
	readonly glows = true;

	round(): readonly { at: Vec; far: number }[] { return this.drawn.there.map( ( { middle, far } ) => ( { at: [ ...middle ], far } ) ); }

	destroy(): void {

		this.drawn.destroy();
		for ( const one of this.parts.values() ) one.destroy();

	}

}
