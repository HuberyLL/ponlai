// The people of a page: who they are, moved by the motion library, and what the world draws of them.
import type * as THREE from 'three/webgpu';
import { standIns, type FigureBody, type Further, type StandIn } from '../../packages/figure/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Shapes, type OpenWorld } from '../../packages/world/index.ts';

/** what a stand-in is of: a plain grey clay, so nobody takes it for a person */
const CLAY = [ 0.32, 0.27, 0.23 ] as const;

export class Folk {

	readonly figures: readonly FigureBody[];
	private readonly bodies: readonly StandIn[];
	private readonly shapes: Shapes;
	private readonly away = new Set<FigureBody>();

	private constructor( kit: Kit, world: OpenWorld, bodies: readonly StandIn[] ) {

		this.figures = this.bodies = bodies;
		this.shapes = new Shapes( kit, bodies.flatMap( ( { limbs } ) => limbs.map( ( limb ) => ( { shape: limb, colour: CLAY, rough: 0.7, casts: true } ) ) ), world.around );
		world.guests.push( this.shapes );

	}

	/** `further`: the ways seldom asked for that they are to know. */
	static async open( kit: Kit, world: OpenWorld, further: Further ): Promise<Folk> { return new Folk( kit, world, await standIns( [ 'male', 'female' ], further ) ); }

	/** Whether one is seen at all. */
	see( who: FigureBody, seen: boolean ): void { if ( seen ) this.away.delete( who ); else this.away.add( who ); }

	/** Has the world draw them as their bones are now, `seconds` after they last were; their groups stand where they are to be seen. */
	show( _seconds: number ): void {

		let k = 0;
		for ( const body of this.bodies ) {

			body.group.updateWorldMatrix( true, true );
			for ( const { bone } of body.limbs ) {

				const one = this.shapes.shown[ k ++ ];
				one.matrix.set( ( bone as THREE.Bone ).matrixWorld.elements );
				one.whole = this.away.has( body ) ? 0 : 1;

			}

		}

	}

}
