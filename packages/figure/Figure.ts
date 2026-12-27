import * as THREE from 'three/webgpu';
import { People, readPerson, readShared } from '../render/index.ts';
import type { MotionChoice, Rig } from '../motion/index.ts';
import type { Sex } from './Ages.ts';
import { rigOf } from './Body.ts';
import { loadMotions } from './Motions.ts';

// People who move: the detailed people (packages/render/people/), each with the rig a performer poses
// (packages/motion) and the library of motion of their sex.
//
// Whoever shows them has a performer pose the rig, sets `group` where the performer has the body, and lets
// their clothes have the time that passed (`pass`), once before each frame.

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

export interface Figures {
	/** in the order they were asked for */
	readonly figures: readonly FigureBody[];
	/** Lets time pass for what hangs from them. */
	pass( seconds: number ): void;
	dispose(): void;
}

/** Loads people by their files' names. They share their materials, so all who are seen together are loaded together.
 * `further`: with the ways seldom asked for. */
export async function loadFigures( names: readonly string[], further = false ): Promise<Figures> {

	const [ shared, persons ] = await Promise.all( [ readShared(), Promise.all( names.map( readPerson ) ) ] ), people = new People( shared, persons );
	const figures = await Promise.all( persons.map( async ( person, i ): Promise<FigureBody> => {

		const { name, sex: is, age, height } = person.numbers, sex = is === 'man' ? 'male' : 'female';
		const body = people.person( i ), group = new THREE.Group(), rig = rigOf( body, shared, person );
		group.name = `figure ${ name }`;
		group.add( body );
		return { name, group, rig, height, sex, age, motions: await loadMotions( sex ), further: further ? await loadMotions( sex, true ) : null };

	} ) );
	return { figures, pass: ( seconds ) => people.pass( seconds ), dispose: () => people.dispose() };

}
