import { classifyBy, type ClassRule } from '../../render/index.ts';

// The island's kinds for the kinds' view: which meshes and materials are ground, rock and so on.
//
// For debug/Classes.ts (`flags=classes`), told by the names and userData the meshes and materials are
// given where they are made. On the island's chunks the terrain's material is ground where the
// geometry's normal is within 40 degrees of up, rock elsewhere.

const islandClasses: ClassRule = ( object, material ) => {

	const mud = ( material?.userData ?? {} ) as Record<string, unknown>;
	const name = object?.name ?? '', parent = object?.parent?.name ?? '';
	if ( mud.topY !== undefined || mud.terrainVariant !== undefined ) return name === 'rocks' || name === 'outcrops' ? 'rock' : name === 'seabed' ? 'ground' : 'slope';
	if ( mud.vegetation ) return name.startsWith( 'grass' ) ? 'grass' : 'leaves';
	if ( object?.userData.culms ) return 'wood';
	const mname = material?.name ?? '';
	if ( mname === 'yunpeng' ) return 'leaves';
	if ( mname === 'figure' || mname === 'feathers' || mname === 'weave' || parent.startsWith( 'Hanming' ) ) return 'figure';
	return null;

};

/** Registers the island's kinds with the kinds' view: once, before any material builds. */
export function registerIslandClasses(): void {

	classifyBy( islandClasses );

}
