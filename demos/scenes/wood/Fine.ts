// The wood's things as the detail system draws them: all that stands there at every hour, for the maps of what casts shade
// (packages/render/light/ByDetail.ts) and for the eye (Sight.ts).
//
// A tool outside the repository cuts the place into them (things.json says what is what). They are four, as the light asks
// for them: the ground, what is firm, what is low and what is high.
import { Detail, Picks, type GpuBuffer, type Kit, type Standing } from '../../../packages/render/detail/index.ts';
import type { Packed } from '../../../packages/render/detail/data.ts';
import { ByDetail, type Which } from '../../../packages/render/light/index.ts';

interface FineFile { form: number; roots: ( Packed[ 'roots' ][ number ] & { kind: Which[ number ] } )[]; materials: ( Packed[ 'materials' ][ number ] & { of: number } )[] }

/** How much room there is for what an eye sees. */
const EYES = { queue: 2 ** 21, picks: 2 ** 20, places: 2 ** 20, late: 2 ** 20 };

export class Fine extends ByDetail {

	private seen: Picks | null = null;

	private constructor( readonly kit: Kit, readonly file: FineFile, readonly detail: Detail, readonly kinds: GpuBuffer ) {

		super( kit, { detail, kinds, standing: ( which ) => standingOf( file, which ) } );

	}

	/** `kinds`: what each of the place's materials is (common.wgsl). Null where a place has no such things. */
	static async load( kit: Kit, address: string, kinds: readonly number[] ): Promise<Fine | null> {

		const answer = await fetch( `${ address }place/things.json` );
		if ( ! answer.ok ) return null;
		const file = await answer.json() as FineFile, [ nodes, blocks, parts, corners, triangles ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'corners', 'triangles' ].map( ( name ) => fetch( `${ address }place/things-${ name }.bin` ).then( ( r ) => r.arrayBuffer() ) ) );
		const packed: Packed = { ...file, nodes, blocks, parts, corners: new Uint32Array( corners ), triangles: new Uint32Array( triangles ) };
		return new Fine( kit, file, new Detail( kit, packed ), kit.filled( 'what the materials are', Uint32Array.from( file.materials, ( m ) => kinds[ m.of ] ) ) );

	}

	/** For the eye's pictures, one after another: what one has picked is drawn before the next picks. */
	get eyes(): Picks { return this.seen ??= new Picks( this.kit, 'eye', EYES ); }

	/** What stands there of some kinds. */
	standing( which: Which ): Standing[] { return standingOf( this.file, which ); }

}

function standingOf( file: FineFile, which: Which ): Standing[] {

	return file.roots.flatMap( ( { kind }, root ) => which.includes( kind ) ? [ { root, rows: [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] } ] : [] );

}
