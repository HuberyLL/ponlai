import { classifyBy, type ClassRule } from '../../render/index.ts';

// The island's kinds for the kinds' view: which meshes and materials are ground, rock and so on.
//
// For debug/Classes.ts (`flags=classes`), told by the names the meshes and materials are given where they are made. On the island's chunks the terrain's material is ground where the
// geometry's normal is within 40 degrees of up, rock elsewhere.

const islandClasses: ClassRule = ( object, material ) => {

	const name = object?.name ?? '', parent = object?.parent?.name ?? '', mname = material?.name ?? '';
	if ( mname === 'plain land' ) return name === 'seabed' ? 'ground' : 'slope';
	if ( mname === 'plain stones' || mname === 'plain outcrops' ) return 'rock';
	if ( mname === 'plain plant' ) return 'leaves';
	if ( mname === 'figure' || mname === 'feathers' || mname === 'weave' || parent.startsWith( 'Hanming' ) ) return 'figure';
	return null;

};

/** Registers the island's kinds with the kinds' view: once, before any material builds. */
export function registerIslandClasses(): void {

	classifyBy( islandClasses );

}
