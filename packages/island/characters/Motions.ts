import { MotionChoice, readLibrary, type RigNames } from '../../motion/index.ts';
import { fetchAsset } from '../../render/index.ts';
import type { Sex } from './Ages.ts';

// What the islanders' figures move by: the library of motion of each sex, and which bones of the kit's
// rig are a person's joints.
//
// The library is people's captured motion (tools/motion/README.md; CREDITS.md): a man's or a woman's
// own, and work both share. It is read once, however many islanders move by it. Each sex has a further
// set, and both share one of feats, of the ways no job of the game asks for yet: the motion preview shows
// them, and the game does not load them.

const SHARED = 'work';
const SETS: Readonly<Record<Sex, string>> = { male: 'man', female: 'woman' };
const FURTHER: Readonly<Record<Sex, readonly string[]>> = { male: [ 'man.more', 'feats' ], female: [ 'woman.more', 'feats' ] };
const file = ( set: string ) => fetchAsset( `characters/motions/${ set }.motion` ).then( ( answer ) => {

	if ( ! answer.ok ) throw new Error( `characters/motions/${ set }.motion: ${ answer.status }` );
	return answer.arrayBuffer();

} );

const loaded = new Map<string, Promise<MotionChoice>>();

/** The moments a figure of a sex moves by; `further`: with its further set. */
export function loadMotions( sex: Sex, further = false ): Promise<MotionChoice> {

	const sets = [ SETS[ sex ], SHARED, ...further ? FURTHER[ sex ] : [] ], key = sets.join();
	let motions = loaded.get( key );
	if ( ! motions ) {

		loaded.set( key, motions = Promise.all( sets.map( file ) ).then( readLibrary ).then( ( library ) => new MotionChoice( library ) ) );
		// a load that failed is tried again by the next figure, not kept as every figure's failure
		motions.catch( () => loaded.delete( key ) );

	}
	return motions;

}

const sided = ( s: 'L' | 'R', side: 'left' | 'right' ) => ( {
	[ `${ side }Shoulder` ]: `Shoulder${ s }`, [ `${ side }UpperArm` ]: `UpperArm${ s }`, [ `${ side }LowerArm` ]: `LowerArm${ s }`, [ `${ side }Hand` ]: `Wrist${ s }`,
	[ `${ side }UpperLeg` ]: `UpperLeg${ s }`, [ `${ side }LowerLeg` ]: `LowerLeg${ s }`, [ `${ side }Foot` ]: `Foot${ s }`,
} );

/** (a finger's first bone lies in the palm; a thumb has none) */
const fingers = ( s: 'L' | 'R' ) => [ [ 1, 2, 3 ].map( ( i ) => `Thumb${ i }${ s }` ), ...[ 'Index', 'Middle', 'Ring', 'Pinky' ].map( ( f ) => [ 2, 3, 4 ].map( ( i ) => `${ f }${ i }${ s }` ) ) ];

/** The kit's rig (GLTFLoader drops the dot from its names: Foot.L -> FootL). Its abdomen moves with the
 * hips, as the lowest of a back's joints nearly does. Its foot turns about the back of its sole, and
 * is a hand's breadth shorter than a person's: it stands with its middle where a person's is. */
export const KIT_RIG: RigNames = {
	bones: { hips: 'Body', spine: 'Torso', chest: 'Chest', neck: 'Neck', head: 'Head', ...sided( 'L', 'left' ), ...sided( 'R', 'right' ) },
	foot: { ahead: - 0.03, ball: 0.163, tip: 0.215 },
	fingers: { left: fingers( 'L' ), right: fingers( 'R' ) },
};
