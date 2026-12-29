// What a key on the page of the open world lets happen, one after the other, before the one who walks there ( packages/world/guests/Happens.ts ).
import type { Kit } from '../../packages/render/detail/index.ts';
import { Happens, type Wanted, type OpenWorld } from '../../packages/world/index.ts';

/** A fire, what a stone does, some spells, and each element once, on the shape that shows it best. */
const LIST: readonly Wanted[ 'kind' ][] = [ 'campfire', 'stoneFalls', 'aura', 'swords', 'gate', 'wyrm', 'phoenix', 'metal@blade', 'wood@ring', 'water@stream', 'earth@wave', 'wind@stream', 'thunder@ball', 'ice@wave', 'poison@ring', 'blaze@ball', 'fire@phoenix' ];

/** The file of the camp fire's flame comes with the app; without it a fire has none. */
export async function flameFile(): Promise<ArrayBuffer | null> {

	const r = await fetch( `${ import.meta.env.BASE_URL }effects/campfire.bin` );
	if ( ! r.ok || ! r.body ) return null;
	const kept = await r.arrayBuffer(), [ a, b ] = new Uint8Array( kept );
	// ( it is kept packed; a server may have unpacked it on the way )
	return a === 0x1f && b === 0x8b ? new Response( new Blob( [ kept ] ).stream().pipeThrough( new DecompressionStream( 'gzip' ) ) ).arrayBuffer() : kept;

}

export class Tries {

	/** what is there just now, by its name */
	name = '';
	private next = 0;
	private happens: Happens | null = null;

	constructor( private readonly kit: Kit, private readonly world: OpenWorld ) {}

	/** The next one of the list begins at the second `now`, where the eye looks; what was there before is gone. */
	async on( now: number ): Promise<void> {

		if ( ! this.world.around ) return;
		const kind = LIST[ this.next ++ % LIST.length ];
		if ( ! this.happens ) this.world.guests.push( this.happens = new Happens( this.kit, this.world, await flameFile() ) );
		this.name = String( kind );
		this.happens.happen( [ { kind, ...( kind === 'campfire' ? {} : { when: now } ) } ] );

	}

}
