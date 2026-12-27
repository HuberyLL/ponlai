// Lives in the sample village in a folder until it is killed, and says after which changes it was told that they are kept.
//
// verify-state.mjs starts it and kills it; it is no check of its own.
//
// Usage:
//   node tools/state/live-on.mjs <folder> <hour>
//
// Options: none. Output: the number of each change that is kept, a line each. Exit codes: 0 the hour is reached.
import '../kit/help.mjs';
import * as state from '../../packages/state/index.ts';
import { ITEM, PERSON } from '../../packages/state/sample/shared.ts';
import { Village, VILLAGE } from '../../packages/state/sample/village.ts';
import { FolderStore } from './folder.mjs';
import { live } from './story.mjs';

const [ folder, until ] = process.argv.slice( 2 ), store = new FolderStore( folder ), setting = { store, name: 'village', vocabularies: [ PERSON, ITEM, state.GATE, VILLAGE ] };
const there = ( await store.list( 'worlds/village/save-' ).catch( () => [] ) ).length > 0;
const world = there ? await state.World.open( setting ) : await state.World.create( setting );
const village = world.n > 1 ? await Village.wake( world ) : Village.found( world, { seed: 'one', people: 5, areas: [ { x0: - 1, z0: - 1, x1: 1, z1: 1, land: 'plain' } ] } );
let times = 0;
await live( village, Number( until ), state, async () => {

	if ( ++ times % 9 === 0 ) await world.save(); else await world.kept();
	process.stdout.write( `${ world.n }\n` );

} );
await world.close();
