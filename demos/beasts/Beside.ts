// Somebody who stands on the beasts' page beside one of them: nothing else tells how large it is.
import * as THREE from 'three/webgpu';
import type { Kit } from '../../packages/render/detail/index.ts';
import { pose, posed, readPerson, readShared, type PersonFile, type SharedFile } from '../../packages/render/index.ts';
import { People, type OpenWorld } from '../../packages/world/index.ts';

class Beside extends People {

	private readonly group = new THREE.Group();

	constructor( kit: Kit, world: OpenWorld, shared: SharedFile, file: PersonFile, as: ReturnType<typeof posed>[ 'as' ] ) {

		super( kit, world, shared, [ file ] );
		const body = this.person( 0 );
		pose( body, as, file.numbers.height );
		this.group.add( body );

	}

	/** `yaw`: which way they look, 0 along z. */
	stands( at: readonly [ number, number, number ], yaw: number ): void {

		this.group.position.set( ...at );
		this.group.rotation.y = yaw;

	}

}

/** `who`: a person's file, `p05`, or `p05:sit` for how they hold themselves ( render/people/Poses.ts ). */
export async function beside( kit: Kit, world: OpenWorld, who: string ): Promise<Beside> {

	const { who: name, as } = posed( who ), [ shared, file ] = await Promise.all( [ readShared(), readPerson( name ) ] );
	return new Beside( kit, world, shared, file, as );

}
