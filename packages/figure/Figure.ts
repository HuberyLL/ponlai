import * as THREE from 'three/webgpu';
import { readPerson, readShared, type Drawing, type PersonFile, type SharedFile } from '../render/index.ts';
import type { MotionChoice, Rig } from '../motion/index.ts';
import type { Sex } from './Ages.ts';
import { rigOf } from './Body.ts';
import { loadMotions } from './Motions.ts';

// People who move: the detailed people (packages/render/people/), each with the rig a performer poses
// (packages/motion) and the library of motion of their sex.
//
// Whoever shows them says what draws them, for one the world's guest (packages/world/guests/People.ts), has a
// performer pose the rig and sets `group` where the performer has the body, once before each frame.

export interface FigureBody {
	readonly name: string;
	/** where they stand and which way they face is the owner's to set */
	readonly group: THREE.Group;
	/** their bones as a person's joints, which a performer poses */
	readonly rig: Rig;
	/** what they move by; and with the ways seldom asked for, if those were loaded */
	readonly motions: MotionChoice;
	readonly further: MotionChoice | null;
	/** feet to crown as they stand (m) */
	readonly height: number;
	readonly sex: Sex;
	readonly age: number;
}

/** Loads people by their files' names, in the order they are asked for. `draws` makes what draws them: all who are seen
 * together are drawn by one. `further`: with the ways seldom asked for. */
export async function loadFigures( names: readonly string[], draws: ( shared: SharedFile, files: readonly PersonFile[] ) => Drawing, further = false ): Promise<FigureBody[]> {

	const [ shared, persons ] = await Promise.all( [ readShared(), Promise.all( names.map( readPerson ) ) ] ), people = draws( shared, persons );
	return Promise.all( persons.map( async ( person, i ): Promise<FigureBody> => {

		const { name, sex: is, age, height } = person.numbers, sex = is === 'man' ? 'male' : 'female';
		const body = people.person( i ), group = new THREE.Group(), rig = rigOf( body, shared, person );
		group.name = `figure ${ name }`;
		group.add( body );
		return { name, group, rig, height, sex, age, motions: await loadMotions( sex ), further: further ? await loadMotions( sex, true ) : null };

	} ) );

}
