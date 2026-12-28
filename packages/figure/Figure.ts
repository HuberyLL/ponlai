import * as THREE from 'three/webgpu';
import type { PersonFile, SharedFile } from '../render/index.ts';
import type { MotionChoice, Rig } from '../motion/index.ts';
import type { Sex } from './Ages.ts';
import { rigOf } from './Body.ts';
import { loadMotions, type Further } from './Motions.ts';

// People who move: the detailed people (packages/render/people/), each with the rig a performer poses
// (packages/motion) and the library of motion of their sex.
//
// Whoever shows them has a performer pose the rig and sets `group` where the performer has the body, once before each frame.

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

/** What draws them: gives each once, by their place among the files, as a group with their bones in it. */
export interface Draws { person( index: number ): THREE.Group }

/** People by their files, each ready to be moved. `further`: which of the ways seldom asked for they are loaded with. */
export const figuresOf = ( drawn: Draws, shared: SharedFile, persons: readonly PersonFile[], further: Further = 'none' ): Promise<FigureBody[]> => Promise.all( persons.map( async ( person, i ) => {

	const { name, sex: is, age, height } = person.numbers, sex = is === 'man' ? 'male' : 'female';
	const body = drawn.person( i ), group = new THREE.Group(), rig = rigOf( body, shared, person );
	group.name = `figure ${ name }`;
	group.add( body );
	return { name, group, rig, height, sex, age, motions: await loadMotions( sex ), further: further === 'none' ? null : await loadMotions( sex, further ) };

} ) );
