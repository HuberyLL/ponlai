// A wall of whatever its list says: laid in courses ( Masonry.ts ), or thin, with a skin on either face
// ( Skins.ts ): boards, plaster on a lath, matting. Where it stands and where it opens is the skeleton's.
import { type Stretch, type Structure, type Vec, facesOfWalls } from '../../render/building.ts';
import { type Masonry, masoned } from './Masonry.ts';
import { type Skin, skinned } from './Skins.ts';

/** What covers a wall in front, behind, and where it ends or opens; `thick`: how thick the whole is, about its own middle, if not as thick as the skeleton's. */
export interface Cladding { as: 'skins'; front: Skin; back?: Skin; ends?: Skin; thick?: number }
export type WallKit = Masonry | Cladding;
export const isClad = ( kit: WallKit ): kit is Cladding => 'as' in kit;

export function walled( s: Structure, walls: ReadonlyArray<Stretch & { out?: Vec }>, kit: WallKit ): void {

	if ( ! isClad( kit ) ) { masoned( s, walls, kit ); return; }
	const { front, back = front, ends = back, thick } = kit;
	for ( const face of facesOfWalls( walls.map( ( w ) => ( { ...w, thick: thick ?? w.thick } ) ) ) ) skinned( s, face, face.as === 'front' ? front : face.as === 'back' ? back : ends );

}
