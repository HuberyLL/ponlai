import * as THREE from 'three/webgpu';
import { People, pose, posed, readPerson, readShared } from '../../render/index.ts';

// Detailed people (render/people/) set down on the island by the address (`people=`), to be judged on
// its land, in its light and from the game's camera. They keep still: nothing moves their bones yet, and
// the game's own islanders are others (Villagers.ts).

/** The people an address names, `x,z,heading,who` each (metres; degrees, 0 looks along z; `who` alone or
 * `who:posture`, render/people/Poses.ts), joined by `;`. */
export async function placePeople( spots: string, ground: ( x: number, z: number ) => number ): Promise<THREE.Group> {

	const places = spots.split( ';' ).filter( Boolean ).map( ( spot ) => {

		const [ x, z, heading = '0', who = 'p05' ] = spot.split( ',' );
		return { x: Number( x ), z: Number( z ), heading: Number( heading ), ...posed( who ) };

	} );
	const names = [ ...new Set( places.map( ( p ) => p.who ) ) ];
	const [ shared, persons ] = await Promise.all( [ readShared(), Promise.all( names.map( readPerson ) ) ] );
	const people = new People( shared, persons ), all = new THREE.Group();
	all.name = 'people';
	for ( const { x, z, heading, who, as } of places ) {

		const k = names.indexOf( who ), one = people.person( k );
		pose( one, as, persons[ k ].numbers.height );
		one.position.set( x, ground( x, z ), z );
		one.rotation.y = THREE.MathUtils.degToRad( heading );
		all.add( one );

	}
	return all;

}
