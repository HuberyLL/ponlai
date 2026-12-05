// Checks that the sea floor digs no closed hollow deeper than a few metres near the coast.
//
// It answers "does the floor hold any pit near the coast". The floor is the terrain's under the sea
// (packages/island/world/Terrain.ts): the level sand flat round the island, the fall from its edge
// to the deep floor, and the reef along that edge. The flat behind a reef is a closed hollow of a
// few metres and is meant; a change that digs deeper, or lets the floor rise seaward again past
// the reef, leaves closed hollows a diver sees as pits. Run it after a change to Terrain.ts or to
// what it reads (Reef.ts, Beach.ts, the land's distance); `npm run check -- --full` runs it.
//
// Usage:
//   node tools/island/verify-seabed.mjs [--lands 1:medium,...] [--force]
//
// Options:
//   --lands l,...  the lands, as seed:size (1:medium,2:medium,3:medium,4:medium,1:small,1:large)
//   --force        runs even when these inputs passed before
//
// For each land it samples the floor (Terrain.ts `terrainAt` on the terrain's rasters WorldLand.ts
// `worldLand` keeps, with the land lattice's own distance, Terrain.ts `landDistance`, as the world's
// far grid is built) on a 2 m grid over the terrain's reach (Seabed.ts SEA_HALF), the land standing
// as walls, and fills it by priority flood from the grid's edge: a closed hollow is where the filled
// level stands above the floor, a basin the water cannot leave without first rising. A lagoon (water
// the land walls off from the open sea, Terrain.ts) is a basin by design and drains at its lowest
// point, so only a hollow in its floor beyond its own bowl counts. Each hollow's
// depth is its filled level less its lowest floor. Every hollow whose lowest point lies within REACH
// m of the coast must be at most LIMIT m deep. Past REACH lies the deep floor, whose depth is a slow
// noise: broad, gentle basins there are meant.
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files (the script's whole import graph, a comment
// included) prints `skipped, these inputs passed at <commit> on <time>` and exits 0. Failures and
// interrupted runs record nothing.
//
// Output: stdout, per land the count of hollows of 1.5 m or more within REACH and the deepest, then
// a line for each of those hollows: its depth, its lowest point's place, that point's distance to
// the coast and the floor's depth there; a land over LIMIT prints FAIL and the run goes on.
//
// GPU lock and browser: neither (docs/reference/gpu-lock.md); plain node, CPU only.
//
// Cost: a few seconds per land, CPU only; a recorded pass only hashes the sources.
//
// Exit codes: 0 every land held, or the run was skipped; 1 a hollow deeper than LIMIT; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs'; // first among the work: the generator and the floor run here, CPU-heavy
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { SEA_HALF } from '../../packages/island/world/Seabed.ts';
import { landDistance, terrainAt, terrainSample } from '../../packages/island/world/Terrain.ts';
import { verifyCache } from './verify-cache.mjs';

// the deepest a closed hollow may be (m) whose lowest point lies within REACH m of the coast
const LIMIT = 4, REACH = 100;
// the grid's cell (m) and the least depth (m) a hollow is listed with
const C = 2, LISTED = 1.5;

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};

// The filled level of v (priority flood from the cells `edge` marks): each cell's level is the
// highest it must rise to on its lowest way out.
function fill( v, n, edge ) {

	const level = new Float64Array( n * n ).fill( Infinity ), done = new Uint8Array( n * n );
	const heap = [];
	const push = ( k, l ) => {

		heap.push( [ l, k ] );
		let c = heap.length - 1;
		while ( c > 0 ) {

			const p = ( c - 1 ) >> 1;
			if ( heap[ p ][ 0 ] <= heap[ c ][ 0 ] ) break;
			[ heap[ p ], heap[ c ] ] = [ heap[ c ], heap[ p ] ];
			c = p;

		}

	};
	const pop = () => {

		const top = heap[ 0 ], last = heap.pop();
		if ( heap.length ) {

			heap[ 0 ] = last;
			let c = 0;
			for ( ;; ) {

				const a = 2 * c + 1, b = a + 1;
				let m = c;
				if ( a < heap.length && heap[ a ][ 0 ] < heap[ m ][ 0 ] ) m = a;
				if ( b < heap.length && heap[ b ][ 0 ] < heap[ m ][ 0 ] ) m = b;
				if ( m === c ) break;
				[ heap[ m ], heap[ c ] ] = [ heap[ c ], heap[ m ] ];
				c = m;

			}

		}
		return top;

	};
	for ( let k = 0; k < n * n; k ++ ) if ( edge( k ) ) {

		level[ k ] = v[ k ];
		done[ k ] = 1;
		push( k, v[ k ] );

	}
	while ( heap.length ) {

		const [ l, k ] = pop(), i = k % n, j = ( k / n ) | 0;
		for ( const [ a, b ] of [ [ i + 1, j ], [ i - 1, j ], [ i, j + 1 ], [ i, j - 1 ] ] ) {

			if ( a < 0 || b < 0 || a >= n || b >= n ) continue;
			const q = b * n + a;
			if ( done[ q ] ) continue;
			done[ q ] = 1;
			level[ q ] = Math.max( l, v[ q ] );
			push( q, level[ q ] );

		}

	}
	return level;

}

// The closed hollows of one land: each one's depth, lowest point and that point's distance to the
// coast.
function hollows( seed, size ) {

	// (the land's distance as WorldLand.ts takes it for the far grid)
	const { land, grids } = worldLand( seed, size );
	const dist = landDistance( land ), t = terrainSample();
	const R = SEA_HALF - C, n = 2 * R / C + 1;
	const floor = new Float64Array( n * n ), shore = new Float64Array( n * n ), dry = new Uint8Array( n * n );
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = - R + i * C, z = - R + j * C, k = j * n + i, s = dist( x, z );
		shore[ k ] = s;
		if ( s <= 0.5 ) dry[ k ] = 1;
		else floor[ k ] = terrainAt( grids.terrain, s, x, z, t ).height;

	}
	// the land is a wall: its cells stand above any water and never drain it
	for ( let k = 0; k < n * n; k ++ ) if ( dry[ k ] ) floor[ k ] = Infinity;
	const border = ( k ) => {

		const i = k % n, j = ( k / n ) | 0;
		return ! dry[ k ] && ( i === 0 || j === 0 || i === n - 1 || j === n - 1 );

	};
	// a lagoon (water the land walls off from the open sea) is a basin by design: its floor deepens
	// from its own shore inward, so it drains at its lowest point, and only a hollow in its floor
	// beyond that counts
	const outlets = new Uint8Array( n * n ), water = new Uint8Array( n * n );
	const wet = ( starts ) => {

		const part = [], stack = starts.filter( ( k ) => ! water[ k ] );
		for ( const k of stack ) water[ k ] = 1;
		while ( stack.length ) {

			const c = stack.pop(), i = c % n, j = ( c / n ) | 0;
			part.push( c );
			for ( const [ a, b ] of [ [ i + 1, j ], [ i - 1, j ], [ i, j + 1 ], [ i, j - 1 ] ] ) {

				const q = b * n + a;
				if ( a < 0 || b < 0 || a >= n || b >= n || water[ q ] || dry[ q ] ) continue;
				water[ q ] = 1;
				stack.push( q );

			}

		}
		return part;

	};
	const sea = [];
	for ( let k = 0; k < n * n; k ++ ) if ( border( k ) ) sea.push( k );
	wet( sea );
	for ( let k = 0; k < n * n; k ++ ) if ( ! dry[ k ] && ! water[ k ] ) {

		const lagoon = wet( [ k ] );
		outlets[ lagoon.reduce( ( a, b ) => floor[ b ] < floor[ a ] ? b : a ) ] = 1;

	}
	const level = fill( floor, n, ( k ) => border( k ) || outlets[ k ] === 1 );
	const seen = new Uint8Array( n * n ), out = [];
	for ( let k = 0; k < n * n; k ++ ) {

		if ( seen[ k ] || dry[ k ] || level[ k ] - floor[ k ] < 0.05 ) continue;
		const queue = [ k ];
		seen[ k ] = 1;
		let deep = 0, at = k;
		while ( queue.length ) {

			const c = queue.pop(), i = c % n, j = ( c / n ) | 0;
			if ( level[ c ] - floor[ c ] > deep ) {

				deep = level[ c ] - floor[ c ];
				at = c;

			}
			for ( const [ a, b ] of [ [ i + 1, j ], [ i - 1, j ], [ i, j + 1 ], [ i, j - 1 ] ] ) {

				const q = b * n + a;
				if ( a < 0 || b < 0 || a >= n || b >= n || seen[ q ] || dry[ q ] || level[ q ] - floor[ q ] < 0.05 ) continue;
				seen[ q ] = 1;
				queue.push( q );

			}

		}
		if ( shore[ at ] <= REACH ) out.push( { deep, x: - R + ( at % n ) * C, z: - R + ( ( at / n ) | 0 ) * C, off: shore[ at ], floor: - floor[ at ] } );

	}
	return out.sort( ( a, b ) => b.deep - a.deep );

}

const cache = verifyCache( import.meta.url );
cache.check();
const lands = argument( '--lands', '1:medium,2:medium,3:medium,4:medium,1:small,1:large' ).split( ',' );
for ( const label of lands ) if ( ! /^\d+:(small|medium|large)$/.test( label ) ) {

	console.error( `--lands takes seed:size labels, not ${ label }` );
	process.exit( 2 );

}
let failed = false;
for ( const label of lands ) {

	const [ seed, size ] = label.split( ':' );
	const found = hollows( Number( seed ), size ), listed = found.filter( ( h ) => h.deep >= LISTED ), worst = found[ 0 ];
	const over = worst && worst.deep > LIMIT;
	if ( over ) failed = true;
	const place = ( h ) => `${ h.deep.toFixed( 2 ) } m at ( ${ h.x }, ${ h.z } ), ${ h.off.toFixed( 0 ) } m off the coast, floor ${ h.floor.toFixed( 1 ) } m`;
	console.log( `${ over ? 'FAIL' : 'ok  ' } ${ label }: ${ listed.length } closed hollows of ${ LISTED } m or more within ${ REACH } m of the coast; ${ worst ? `deepest ${ place( worst ) }` : 'none' } (at most ${ LIMIT } m)` );
	for ( const h of listed ) console.log( `       ${ place( h ) }` );

}
if ( failed ) process.exit( 1 );
cache.record();
