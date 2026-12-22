// Checks the items' pictures: every item the rules register has one drawn from its own model.
//
// An item's picture is the heap it lies in on the island, drawn small on the CPU
// (packages/game/view/ItemThumbs.ts, its header has the rules; the heaps: view/Pieces.ts). The
// interface shows items only as these pictures, so a kind the rules add needs a row in Pieces.ts, or
// it lies and shows as the cloth bundles of a kind not drawn yet. Run it after a change to an item,
// to Pieces.ts or to ItemThumbs.ts; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-item-pictures.mjs
//
// Options: none.
//
// What it asserts, for each item the rules register (sim/content/): its kind has a row of its own in
// Pieces.ts; its picture covers a fair share of the square (between 5 % and 75 % of its pixels) and
// touches none of its edges, so it is neither lost in it nor cut off; and it is the same bytes when
// drawn twice. A kind without a row (the fallback) still draws.
//
// Output: on stdout a line per kind (its share of the square and the time it took), then
// `verify-item-pictures: all checks passed` with the count of assertions. A failed assertion prints
// node's assertion error on stderr.
//
// GPU lock and browser: neither. Cost: a few seconds, CPU only (Vite loads the modules, which
// Node's own type stripping cannot).
//
// Exit codes: 0 every assertion holds; 1 an assertion failed. Arguments are ignored.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { fileURLToPath } from 'node:url';
import { assert, assertions } from '../kit/assert-count.mjs';

const ROOT = fileURLToPath( new URL( '../..', import.meta.url ) );
const { createServer } = await import( 'vite' );
const server = await createServer( {
	root: ROOT, logLevel: 'error', appType: 'custom', clearScreen: false,
	server: { middlewareMode: true, hmr: false, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true, include: [] },
} );
try {

	await server.ssrLoadModule( '/packages/game/sim/content/index.ts' );
	const { itemKinds } = await server.ssrLoadModule( '/packages/game/sim/registry.ts' );
	const { thumbPixels } = await server.ssrLoadModule( '/packages/game/view/ItemThumbs.ts' );
	const { hasPiece } = await server.ssrLoadModule( '/packages/game/view/Pieces.ts' );
	const kinds = itemKinds().map( ( k ) => k.id );
	assert.ok( kinds.length > 0, 'the rules register items' );
	const check = ( kind ) => {

		const t0 = performance.now(), { width, height, data } = thumbPixels( kind );
		const ms = performance.now() - t0;
		let covered = 0, edge = 0;
		for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) {

			const a = data[ ( y * width + x ) * 4 + 3 ];
			if ( a > 0 ) covered ++;
			if ( a > 0 && ( x === 0 || y === 0 || x === width - 1 || y === height - 1 ) ) edge ++;

		}
		const share = covered / ( width * height );
		console.log( `${ kind.padEnd( 10 ) } ${ ( share * 100 ).toFixed( 1 ).padStart( 5 ) } % of the square  ${ ms.toFixed( 1 ).padStart( 6 ) } ms` );
		assert.ok( share > 0.05 && share < 0.75, `${ kind }: its picture covers ${ ( share * 100 ).toFixed( 1 ) } % of the square, outside 5-75 %` );
		assert.equal( edge, 0, `${ kind }: its picture touches the square's edge` );
		assert.ok( Buffer.from( thumbPixels( kind ).data ).equals( Buffer.from( data ) ), `${ kind }: drawn twice, its picture differs` );

	};
	for ( const kind of kinds ) {

		assert.ok( hasPiece( kind ), `${ kind }: no row in packages/game/view/Pieces.ts, so it shows as cloth bundles; add one` );
		check( kind );

	}
	// the fallback, for a kind with no row
	check( 'verify-unknown-kind' );
	console.log( `verify-item-pictures: all checks passed (${ assertions() } assertions)` );

} finally {

	await server.close();

}
