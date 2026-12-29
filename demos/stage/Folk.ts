// The people of a page: who they are, moved by the motion library, and what the world draws of them. They are the detailed people whose files
// are there; no release holds those yet, and whoever has none sees plain bodies in their place, which move as they would.
import { figuresOf, standIns, type FigureBody, type Further, type StandIn } from '../../packages/figure/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { readPerson, readShared, type PersonFile, type SharedFile } from '../../packages/render/index.ts';
import { People, Shapes, type OpenWorld } from '../../packages/world/index.ts';

/** what a stand-in is of: a plain grey clay, so nobody takes it for a person */
const CLAY = [ 0.32, 0.27, 0.23 ] as const;
/** who is there where nobody else is named */
export const MAN = 'p10', WOMAN = 'p03';

export class Folk {

	private constructor( readonly figures: readonly FigureBody[], /** Has the world draw them as they stand and are bent now. */ readonly show: () => void, /** Whether one is seen at all. */ readonly see: ( who: FigureBody, seen: boolean ) => void ) {}

	/** `who` and who is `beside` them, by their files' names; null: a man beside a woman, and a woman beside a man. `further`: the ways seldom asked for that they are to know. */
	static async open( kit: Kit, world: OpenWorld, who: string, beside: string | null, further: Further ): Promise<Folk> {

		const files = await filesOf( who, beside ).catch( ( error: Error ) => { console.warn( `${ error.message }: plain bodies stand in for the people` ); return null; } );
		return files ? Folk.detailed( kit, world, files, further ) : Folk.plain( kit, world, await standIns( [ 'male', 'female' ], further ) );

	}

	private static async detailed( kit: Kit, world: OpenWorld, { shared, persons }: { shared: SharedFile; persons: PersonFile[] }, further: Further ): Promise<Folk> {

		const people = new People( kit, world, shared, persons ), figures = await figuresOf( people, shared, persons, further );
		world.guests.push( people );
		return new Folk( figures, () => { for ( const { group } of figures ) group.updateWorldMatrix( true, true ); }, ( who, seen ) => { who.group.children[ 0 ].visible = seen; } );

	}

	private static plain( kit: Kit, world: OpenWorld, bodies: readonly StandIn[] ): Folk {

		const shapes = new Shapes( kit, bodies.flatMap( ( { limbs } ) => limbs.map( ( limb ) => ( { shape: limb, colour: CLAY, rough: 0.7, casts: true } ) ) ), world.around );
		world.guests.push( shapes );
		return new Folk( bodies, () => {

			let k = 0;
			for ( const { group, limbs } of bodies ) {

				group.updateWorldMatrix( true, true );
				for ( const { bone } of limbs ) {

					const one = shapes.shown[ k ++ ];
					one.matrix.set( bone.matrixWorld.elements );
					one.whole = group.visible ? 1 : 0;

				}

			}

		}, ( who, seen ) => { who.group.visible = seen; } );

	}

}

async function filesOf( who: string, beside: string | null ): Promise<{ shared: SharedFile; persons: PersonFile[] }> {

	const [ shared, first ] = await Promise.all( [ readShared(), readPerson( who ) ] );
	return { shared, persons: [ first, await readPerson( beside ?? ( first.numbers.sex === 'man' ? WOMAN : MAN ) ) ] };

}
