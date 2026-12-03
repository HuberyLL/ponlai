// Draws the islands that seeds and sizes make, seen from above, and measures how often they pass the playability checks.
//
// It answers "what island does this seed make at this size, and how often do seeds fail the
// playability checks", without the game or a GPU: it runs the world's generator in node
// (packages/island/world/Playability.ts `generateIsland`) and draws each island's height map
// (Heights.ts) from above. Use it to tune the island's shape, its coast's rules and its profiles
// over many seeds at once.
//
// Usage:
//   node tools/island/top-view.mjs [--size small,medium,large] [--seeds 1..12] [--raw] [--cols 6]
//       [--px 400] [--out dir] [--profiles n] [--frame f] [--land]
//   node tools/island/top-view.mjs --stats [--size ...] [--seeds 1..100]
//
// Options:
//   --size a,b     the world sizes (small,medium,large)
//   --seeds list   the seeds: a range a..b, a list a,b,c or both (1..12; with --stats 1..100)
//   --raw          draws each seed's own first candidate, before the checks pick one
//   --cols n       tiles per row in the tiled image (6)
//   --px n         each tile's side in pixels (400)
//   --out dir      the output folder (artifacts/top-view/<UTC stamp>)
//   --stats        draws nothing: runs every seed through the checks and reports per size
//   --profiles n   also draws each island's cross-sections along n rays from the world's centre (16)
//   --frame f      widens every size's frame by this factor (1), to show the floor out to the deep
//   --land         draws the land alone: each tile framed on its island's land, the land coloured
//                  by height (0 to 4.5 m, a legend and a 20 m bar at the foot), shaded by a light from
//                  the upper left with the slope tripled, contours every 0.25 m (each metre
//                  stronger), the coast's kind along it, the sea plain; the profiles show the coast's
//                  band alone (30 m inland to 10 m out, true scale). Each tile has its own scale.
//
// What a tile shows. Every size has one frame (small 260 m, medium 340 m, large 480 m across,
// centred on the world's centre; --frame widens them), so tiles of a size compare at one scale. The
// sea is blue, darker with depth, with white contours at 2, 5, 10, 15, 20, 30, 40 and 50 m of depth
// (5, 10 and 20 m drawn stronger), and a legend of the depth's colours and the contours' depths along
// the tile's foot; the land is shaded by height (contour lines at 0.25 m
// and every 0.5 m from it), the largest stretch of plateau (the playability check's flat land) bright green, the rest
// of the land dull green to brown. A band along the coast shows its kind: red a sea cliff, yellow a
// beach, purple a grass bank, mixed where the kinds grade into each other. A label in the tile's top
// left corner gives the size's letter and the seed; a red label marks an island that failed a check.
// The sea floor is the world's (Seabed.ts `seaFloor`, as the far grid is built from the land
// lattice's own distance: WorldLand.ts), so the island's solid and the near tiles' fine distance
// are not drawn.
//
// Output: one PNG per island (<size>-<seed>.png), the islands tiled (tiles.png), with
// index.json (per island: the seed, the candidate played, the recipe, the checks' measures and the
// generation's time) in the output folder; a line per island on stdout. With --stats: per size the
// share of seeds whose island passes every check, the share whose first candidate passes, the mean
// and most candidates drawn, the mean and longest generation time, the farthest land from the
// world's centre and the roughest flat (the level check's measure) over the islands that pass, and
// how often each check failed on a first candidate; written to stats.json. Per island a line on
// stdout also measures the floor: the share of the sea within 60 m of the coast in depth
// bands (under 5 m, 5 to 20 m, over 20 m), the distance out from the coast at which the floor first
// passes 10 m and 20 m of depth (10th, 50th and 90th percentile over the coast), and the 16 m cells
// (the world's chunks) of the frame by what they hold: land within 26 m, floor above -1.6 m and
// floor above -20 m or land within 26 m (the world's chunks, SeabedTile.ts `floorCells`, near
// enough).
//
// What a profile shows (--profiles, <size>-<seed>-profiles.png). Each ray from the world's centre
// finds its last coast crossing; the profile runs from that coast point along the coast's normal,
// following the land's distance's gradient out to sea and back inland (so it crosses the floor's
// bands square, as a survey line would, and does not slant across a headland's or a bay's), and is
// drawn as height against the length along that path, in
// the coast's kind's colour (as the band above), at true scale (no vertical exaggeration). The upper
// panel runs from 30 m inland to 170 m out (grid every 10 m across, 5 m up and down), the lower one
// the nearshore from 15 m inland to 90 m out (grid every 5 m and 1 m). The dashed white curve is a
// fine sand's equilibrium beach profile (Dean's, depth 0.1 x^(2/3)) for comparison; the blue line
// is the sea's level. The axes' numbers are metres.
//
// Cost: CPU only, no lock, no browser; about 1-3 s per island (the large size the slowest). --stats
// over 100 seeds of the three sizes takes some minutes.
//
// Exit codes: 0 done; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs'; // first: the generator runs here, CPU-heavy
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { encodePng } from '../kit/png.mjs';
import { ROOT } from '../kit/root.mjs';
import { LAND, LAND_N } from '../../packages/island/world/LandLattice.ts';
import { LAND_RADIUS, WORLD_SIZES, isWorldSize } from '../../packages/island/world/IslandShape.ts';
import { candidate, candidateSeed, generateIsland, measure, CHECKS } from '../../packages/island/world/Playability.ts';
import { coastSample, sampleCoast } from '../../packages/island/world/CoastField.ts';
import { landTop } from '../../packages/island/world/Heights.ts';
import { buildSeaGrid, seaFloor } from '../../packages/island/world/Seabed.ts';

const FRAME = { small: 130, medium: 170, large: 240 };
// the width of the coast's coloured band (m), about four pixels of a 400 px tile
const RING = { small: 3, medium: 4, large: 5 };

function parseArgs( argv ) {

	const o = { sizes: Object.keys( WORLD_SIZES ), seeds: null, raw: false, cols: 6, px: 400, out: null, stats: false, profiles: 0, frame: 1, land: false };
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ], v = () => { if ( i + 1 >= argv.length ) usage( `${ a } needs a value` ); return argv[ ++ i ]; };
		if ( a === '--size' ) o.sizes = v().split( ',' );
		else if ( a === '--seeds' ) o.seeds = seedList( v() );
		else if ( a === '--raw' ) o.raw = true;
		else if ( a === '--cols' ) o.cols = Number( v() );
		else if ( a === '--px' ) o.px = Number( v() );
		else if ( a === '--out' ) o.out = v();
		else if ( a === '--stats' ) o.stats = true;
		else if ( a === '--profiles' ) o.profiles = Number( v() );
		else if ( a === '--frame' ) o.frame = Number( v() );
		else if ( a === '--land' ) o.land = true;
		else usage( `unknown option ${ a }` );

	}
	for ( const s of o.sizes ) if ( ! isWorldSize( s ) ) usage( `unknown size ${ s } (small, medium, large)` );
	if ( ! ( o.cols >= 1 ) || ! ( o.px >= 64 ) ) usage( '--cols must be at least 1 and --px at least 64' );
	if ( ! ( o.frame >= 0.5 && o.frame <= 3 ) ) usage( '--frame must be between 0.5 and 3' );
	o.seeds ??= seedList( o.stats ? '1..100' : '1..12' );
	return o;

}

function seedList( text ) {

	const seeds = [];
	for ( const part of text.split( ',' ) ) {

		const m = /^(-?\d+)\.\.(-?\d+)$/.exec( part );
		if ( m ) for ( let s = Number( m[ 1 ] ); s <= Number( m[ 2 ] ); s ++ ) seeds.push( s );
		else if ( /^-?\d+$/.test( part ) ) seeds.push( Number( part ) );
		else usage( `bad seed list ${ text }` );

	}
	return seeds;

}

function usage( message ) {

	console.error( `top-view: ${ message }; see --help` );
	process.exit( 2 );

}

const opts = parseArgs( process.argv.slice( 2 ) );
const stamp = new Date().toISOString().replace( /[:.]/g, '-' );
const out = path.resolve( ROOT, opts.out ?? path.join( 'artifacts', 'top-view', stamp ) );
mkdirSync( out, { recursive: true } );

function island( seed, size ) {

	const t = performance.now();
	const made = opts.raw ? { seed, size, candidate: 0, tries: 1, ...candidate( candidateSeed( seed, 0 ), size ) } : generateIsland( seed, size );
	return { made, ms: performance.now() - t };

}

// ------------------------------------------------------------------ stats

function runStats() {

	const report = {};
	for ( const size of opts.sizes ) {

		let pass = 0, first = 0, tries = 0, most = 0, total = 0, longest = 0;
		const failed = { flat: 0, level: 0, pieces: 0, narrow: 0, beach: 0, mixed: 0, fits: 0 };
		let levelMost = 0, radiusMost = 0;
		for ( const seed of opts.seeds ) {

			const { made, ms } = island( seed, size );
			if ( made.checks.pass ) pass ++;
			if ( made.candidate === 0 && made.checks.pass ) first ++;
			tries += made.tries; most = Math.max( most, made.tries );
			total += ms; longest = Math.max( longest, ms );
			if ( made.checks.pass ) { levelMost = Math.max( levelMost, made.checks.level ); radiusMost = Math.max( radiusMost, made.checks.radius ); }
			// the first candidate's failures (one more run of it when it was not played)
			const c = made.candidate === 0 ? made.checks : candidate( candidateSeed( seed, 0 ), size ).checks;
			const sorted = [ ...c.shares ].sort( ( a, b ) => b - a );
			if ( c.flatShare < CHECKS.flatShare[ size ] ) failed.flat ++;
			if ( c.level > CHECKS.level ) failed.level ++;
			if ( c.pieces !== 1 ) failed.pieces ++;
			if ( c.narrow > CHECKS.narrow ) failed.narrow ++;
			if ( c.beach < CHECKS.beachLength ) failed.beach ++;
			if ( ! ( sorted[ 0 ] <= CHECKS.dominant && sorted[ 1 ] >= CHECKS.second ) ) failed.mixed ++;
			if ( ! ( c.radius <= LAND_RADIUS ) ) failed.fits ++;
			console.log( `${ size } ${ seed }: candidate ${ made.candidate } of ${ made.tries }, ${ made.checks.pass ? 'pass' : 'FAIL' }, ${ ms.toFixed( 0 ) } ms` );

		}
		const n = opts.seeds.length;
		report[ size ] = {
			seeds: n, pass: pass / n, firstPass: first / n, meanTries: tries / n, mostTries: most,
			meanMs: Math.round( total / n ), longestMs: Math.round( longest ), mostLevel: levelMost, mostRadius: radiusMost, firstFailures: failed,
		};

	}
	writeFileSync( path.join( out, 'stats.json' ), JSON.stringify( report, null, '\t' ) );
	for ( const [ size, r ] of Object.entries( report ) ) {

		console.log( `${ size }: ${ ( 100 * r.pass ).toFixed( 0 ) }% pass (first candidate ${ ( 100 * r.firstPass ).toFixed( 0 ) }%), candidates mean ${ r.meanTries.toFixed( 2 ) } most ${ r.mostTries }, time mean ${ r.meanMs } ms longest ${ r.longestMs } ms, farthest land ${ r.mostRadius.toFixed( 0 ) } m, roughest flat ${ r.mostLevel.toFixed( 3 ) } m; first-candidate failures ${ JSON.stringify( r.firstFailures ) }` );

	}
	console.log( `wrote ${ path.relative( ROOT, path.join( out, 'stats.json' ) ) }` );

}

// ------------------------------------------------------------------ views

function runViews() {

	const tiles = [], index = [];
	for ( const size of opts.sizes ) for ( const seed of opts.seeds ) {

		const { made, ms } = island( seed, size );
		const ground = groundOf( made ), at = heightOf( ground );
		const tile = opts.land ? drawLand( made, ground, at, size, opts.px ) : draw( made, ground, at, size, opts.px );
		writeFileSync( path.join( out, `${ size }-${ seed }.png` ), encodePng( tile ) );
		if ( opts.profiles > 0 ) writeFileSync( path.join( out, `${ size }-${ seed }-profiles.png` ), encodePng( profiles( made, ground, at, opts.profiles ) ) );
		tiles.push( tile );
		console.log( `${ size } ${ seed } floor: ${ tile.measures }` );
		const c = made.checks;
		index.push( { size, seed, candidate: made.candidate, recipe: made.shape.draw.recipe, ms: Math.round( ms ), checks: c, floor: tile.measures } );
		console.log( `${ size } ${ seed }: ${ made.shape.draw.recipe }, candidate ${ made.candidate }, ${ c.pass ? 'pass' : 'FAIL' }; flat ${ c.flatShare.toFixed( 2 ) }, level ${ c.level.toFixed( 3 ) } m, narrow ${ c.narrow.toFixed( 3 ) }, beach ${ c.beach.toFixed( 0 ) } m, cliff/beach/bank ${ c.shares.map( ( v ) => v.toFixed( 2 ) ).join( '/' ) }; ${ ms.toFixed( 0 ) } ms` );

	}
	writeFileSync( path.join( out, 'tiles.png' ), encodePng( tiled( tiles, opts.cols ) ) );
	writeFileSync( path.join( out, 'index.json' ), JSON.stringify( index, null, '\t' ) );
	console.log( `wrote ${ path.relative( ROOT, out ) }/ (tiles.png, ${ index.length } islands, index.json)` );

}

// tiles of one side, in rows of `cols`, 4 px apart on white
function tiled( list, cols ) {

	cols = Math.min( cols, list.length );
	const rows = Math.ceil( list.length / cols ), px = list[ 0 ].width, gap = 4;
	const width = cols * px + ( cols - 1 ) * gap, height = rows * px + ( rows - 1 ) * gap;
	const data = new Uint8Array( width * height * 3 ).fill( 255 );
	list.forEach( ( t, k ) => {

		const ox = ( k % cols ) * ( px + gap ), oy = Math.floor( k / cols ) * ( px + gap );
		for ( let y = 0; y < px; y ++ ) data.set( t.data.subarray( y * px * 3, ( y + 1 ) * px * 3 ), ( ( oy + y ) * width + ox ) * 3 );

	} );
	return { width, height, data };

}

const mix = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const KIND = { cliff: [ 210, 50, 40 ], beach: [ 250, 215, 70 ], bank: [ 150, 70, 200 ] };
// the sea's colour at a depth (m), and the contours' depths (the strong ones drawn stronger)
const seaColour = ( depth ) => mix( [ 160, 220, 225 ], [ 12, 35, 85 ], Math.sqrt( Math.min( 1, Math.max( 0, depth ) / 50 ) ) );
const CONTOURS = [ 2, 5, 10, 15, 20, 30, 40, 50 ], STRONG = new Set( [ 5, 10, 20 ] );
const contourOf = ( depth ) => { let k = 0; while ( k < CONTOURS.length && depth >= CONTOURS[ k ] ) k ++; return k; };

// The land's distance to the coast (m, negative inland), continued past the lattice's edge as the
// world does (WorldLand.ts), and the coast field.
function groundOf( made ) {

	const lattice = made.land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } ), H = LAND.half;
	const dist = ( x, z ) => lattice.sample( x, z ) + Math.hypot( Math.max( - H - x, 0, x - H ), Math.max( - H - z, 0, z - H ) );
	return { dist, coast: made.coast, sea: buildSeaGrid( made.coast, dist ), s: coastSample() };

}

// The height map at ( x, z ): the land as Heights.ts draws it, the sea floor as the world's far grid
// is built (Seabed.ts `seaFloor` on the land lattice's own distance).
function heightOf( ground ) {

	const { dist, coast, sea, s } = ground;
	return ( x, z ) => {

		const d = dist( x, z );
		return d <= 0 ? landTop( - d, sampleCoast( coast, x, z, s ), x, z ) : seaFloor( coast, sea, dist, x, z );

	};

}

function draw( made, ground, at, size, px ) {

	const half = FRAME[ size ] * opts.frame, m = half * 2 / px;
	const maps = {};
	measure( made.shape, made.coast, made.size, maps );
	const s = ground.s;
	const h = new Float32Array( px * px ), d = new Float32Array( px * px );
	const kinds = new Float32Array( px * px * 3 );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const wx = - half + ( x + 0.5 ) * m, wz = - half + ( y + 0.5 ) * m, k = y * px + x;
		d[ k ] = ground.dist( wx, wz ); h[ k ] = at( wx, wz );
		sampleCoast( made.coast, wx, wz, s );
		kinds[ k * 3 ] = s.cliff; kinds[ k * 3 + 1 ] = s.beach; kinds[ k * 3 + 2 ] = s.bank;

	}
	const flatAt = ( wx, wz ) => {

		const i = Math.floor( ( wx - maps.x0 ) / maps.cell ), j = Math.floor( ( wz - maps.z0 ) / maps.cell );
		return i >= 0 && j >= 0 && i < maps.nx && j < maps.nz && maps.flat[ j * maps.nx + i ] === 1;

	};
	const data = new Uint8Array( px * px * 3 );
	const band = ( v, step ) => Math.floor( v / step );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const k = y * px + x, wx = - half + ( x + 0.5 ) * m, wz = - half + ( y + 0.5 ) * m;
		const right = x + 1 < px ? k + 1 : k, down = y + 1 < px ? k + px : k;
		let c;
		if ( d[ k ] > 0 ) {

			c = seaColour( - h[ k ] );
			// contours at the listed depths
			const level = contourOf( - h[ k ] );
			if ( level !== contourOf( - h[ right ] ) || level !== contourOf( - h[ down ] ) ) {

				const depth = CONTOURS[ Math.min( level, contourOf( - h[ right ] ), contourOf( - h[ down ] ) ) ];
				c = mix( c, [ 255, 255, 255 ], STRONG.has( depth ) ? 0.85 : 0.4 );

			}

		} else {

			c = flatAt( wx, wz ) ? [ 120, 200, 90 ] : mix( [ 215, 200, 150 ], [ 95, 125, 75 ], Math.min( 1, Math.max( 0, h[ k ] / 2 ) ) );
			if ( h[ k ] > 2.3 ) c = mix( c, [ 120, 95, 70 ], Math.min( 1, ( h[ k ] - 2.3 ) / 1.5 ) );
			// contours every 0.5 m, off the plateau's level
			const level = band( h[ k ] + 0.25, 0.5 );
			if ( level !== band( h[ right ] + 0.25, 0.5 ) || level !== band( h[ down ] + 0.25, 0.5 ) ) c = mix( c, [ 20, 30, 20 ], 0.55 );

		}
		// the coast's kind, along the coast's first metres inland
		if ( d[ k ] <= 0 && d[ k ] > - RING[ size ] * opts.frame ) {

			const o = k * 3;
			c = [ 0, 1, 2 ].map( ( i ) => kinds[ o ] * KIND.cliff[ i ] + kinds[ o + 1 ] * KIND.beach[ i ] + kinds[ o + 2 ] * KIND.bank[ i ] );

		}
		data.set( c.map( Math.round ), k * 3 );

	}
	label( data, px, `${ size[ 0 ].toUpperCase() }${ made.seed }`, made.checks.pass ? [ 0, 0, 0 ] : [ 220, 0, 0 ] );
	legend( data, px, m );
	return { width: px, height: px, data, measures: measures( ground, at, half ) };

}

// the land's colour at a height (m): from the waterline's sand through the plateau's greens to the
// cliffs' tops
const LAND_RAMP = [ [ 0, [ 225, 210, 160 ] ], [ 1, [ 190, 200, 120 ] ], [ 2, [ 110, 170, 80 ] ], [ 3, [ 140, 130, 80 ] ], [ 4.5, [ 120, 90, 70 ] ] ];
const landColour = ( h ) => {

	if ( h <= LAND_RAMP[ 0 ][ 0 ] ) return LAND_RAMP[ 0 ][ 1 ];
	for ( let i = 1; i < LAND_RAMP.length; i ++ ) if ( h <= LAND_RAMP[ i ][ 0 ] ) return mix( LAND_RAMP[ i - 1 ][ 1 ], LAND_RAMP[ i ][ 1 ], ( h - LAND_RAMP[ i - 1 ][ 0 ] ) / ( LAND_RAMP[ i ][ 0 ] - LAND_RAMP[ i - 1 ][ 0 ] ) );
	return LAND_RAMP[ LAND_RAMP.length - 1 ][ 1 ];

};

// The land alone (--land): the frame fitted to the island's land with LAND_MARGIN m round it, the
// land coloured by height (LAND_RAMP), shaded by a light from the upper left (the height's slope
// tripled, so the coast band's steps show), contours every 0.25 m (each metre stronger), the
// coast's kind along its first metres inland, the sea a plain pale blue a little darker with depth.
const LAND_MARGIN = 8;
function drawLand( made, ground, at, size, px ) {

	// the land's box, from a 1 m scan of the size's frame
	let x0 = Infinity, x1 = - Infinity, z0 = Infinity, z1 = - Infinity;
	const f = FRAME[ size ];
	for ( let z = - f; z <= f; z += 1 ) for ( let x = - f; x <= f; x += 1 ) if ( ground.dist( x, z ) <= 0 ) {

		x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); z0 = Math.min( z0, z ); z1 = Math.max( z1, z );

	}
	const half = Math.max( x1 - x0, z1 - z0 ) / 2 + LAND_MARGIN, cx = ( x0 + x1 ) / 2, cz = ( z0 + z1 ) / 2, m = half * 2 / px;
	const s = ground.s;
	const h = new Float32Array( px * px ), d = new Float32Array( px * px ), kinds = new Float32Array( px * px * 3 );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const wx = cx - half + ( x + 0.5 ) * m, wz = cz - half + ( y + 0.5 ) * m, k = y * px + x;
		d[ k ] = ground.dist( wx, wz ); h[ k ] = at( wx, wz );
		sampleCoast( made.coast, wx, wz, s );
		kinds[ k * 3 ] = s.cliff; kinds[ k * 3 + 1 ] = s.beach; kinds[ k * 3 + 2 ] = s.bank;

	}
	const data = new Uint8Array( px * px * 3 ), ring = Math.max( 1.5, 3 * m );
	const band = ( v, step ) => Math.floor( v / step );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const k = y * px + x, right = x + 1 < px ? k + 1 : k, down = y + 1 < px ? k + px : k;
		let c;
		if ( d[ k ] > 0 ) c = mix( [ 205, 225, 232 ], [ 120, 160, 190 ], Math.min( 1, Math.max( 0, - h[ k ] ) / 10 ) );
		else {

			c = landColour( h[ k ] );
			// the light from the upper left: the slope's run toward it, tripled
			const left = x > 0 ? k - 1 : k, up = y > 0 ? k - px : k;
			const gx = ( h[ right ] - h[ left ] ) / ( ( right - left ) * m || 1 ), gz = ( h[ down ] - h[ up ] ) / ( ( ( down - up ) / px ) * m || 1 );
			const shade = Math.max( 0.45, Math.min( 1.35, 1 + 3 * ( gx + gz ) * 0.5 ) );
			c = c.map( ( v ) => Math.min( 255, v * shade ) );
			const level = band( h[ k ], 0.25 );
			if ( level !== band( h[ right ], 0.25 ) || level !== band( h[ down ], 0.25 ) ) c = mix( c, [ 30, 40, 30 ], level % 4 === 0 ? 0.6 : 0.3 );
			if ( d[ k ] > - ring ) {

				const o = k * 3;
				c = [ 0, 1, 2 ].map( ( i ) => kinds[ o ] * KIND.cliff[ i ] + kinds[ o + 1 ] * KIND.beach[ i ] + kinds[ o + 2 ] * KIND.bank[ i ] );

			}

		}
		data.set( c.map( Math.round ), k * 3 );

	}
	label( data, px, `${ size[ 0 ].toUpperCase() }${ made.seed }`, made.checks.pass ? [ 0, 0, 0 ] : [ 220, 0, 0 ] );
	landLegend( data, px, m );
	return { width: px, height: px, data, measures: `land box ${ ( x1 - x0 ).toFixed( 0 ) } x ${ ( z1 - z0 ).toFixed( 0 ) } m` };

}

// The land legend along the tile's foot: the heights' colours from 0 to 4.5 m, each metre marked,
// and a scale bar of 20 m.
function landLegend( data, px, m ) {

	const scale = px >= 800 ? 2 : 1, w = Math.min( px - 16, 360 * scale ), x0 = 8, h = 10 * scale, y0 = px - h - 14 * scale - 8;
	const put = ( x, y, c ) => { if ( x >= 0 && y >= 0 && x < px && y < px ) data.set( c, ( y * px + x ) * 3 ); };
	for ( let y = y0 - 4; y < px - 4; y ++ ) for ( let x = x0 - 4; x < x0 + w + 4; x ++ ) put( x, y, [ 255, 255, 255 ] );
	const bar = w - 90 * scale, top = 4.5;
	for ( let x = 0; x < bar; x ++ ) {

		const c = landColour( top * x / ( bar - 1 ) ).map( Math.round );
		for ( let y = 0; y < h; y ++ ) put( x0 + x, y0 + y, c );

	}
	for ( let v = 0; v <= 4; v ++ ) {

		const x = x0 + Math.round( ( bar - 1 ) * v / top );
		for ( let y = - 2; y < h + 2; y ++ ) put( x, y0 + y, [ 0, 0, 0 ] );
		text( data, px, Math.max( x0, x - 2 * scale ), y0 + h + 3 * scale, String( v ), [ 0, 0, 0 ], scale );

	}
	text( data, px, x0 + bar + 4 * scale, y0 + h + 3 * scale, 'M', [ 0, 0, 0 ], scale );
	const sx = x0 + bar + 14 * scale, sw = Math.round( 20 / m );
	if ( sx + sw < x0 + w + 4 ) {

		for ( let x = sx; x < sx + sw; x ++ ) for ( let y = 0; y < 3 * scale; y ++ ) put( x, y0 + 2 * scale + y, [ 0, 0, 0 ] );
		text( data, px, sx, y0 + h + 3 * scale, '20M', [ 0, 0, 0 ], scale );

	}

}

// The legend along the tile's foot: the sea's colours from 0 to 50 m with the contours' depths
// marked and numbered, and a scale bar of 50 m.
function legend( data, px, m ) {

	const scale = px >= 800 ? 2 : 1, w = Math.min( px - 16, 520 * scale ), x0 = 8, h = 10 * scale, y0 = px - h - 14 * scale - 8;
	const put = ( x, y, c ) => { if ( x >= 0 && y >= 0 && x < px && y < px ) data.set( c, ( y * px + x ) * 3 ); };
	for ( let y = y0 - 4; y < px - 4; y ++ ) for ( let x = x0 - 4; x < x0 + w + 4; x ++ ) put( x, y, [ 255, 255, 255 ] );
	const bar = w - 70 * scale;
	for ( let x = 0; x < bar; x ++ ) {

		const c = seaColour( 50 * x / ( bar - 1 ) ).map( Math.round );
		for ( let y = 0; y < h; y ++ ) put( x0 + x, y0 + y, c );

	}
	for ( const depth of [ 0, ...CONTOURS ] ) {

		const x = x0 + Math.round( ( bar - 1 ) * depth / 50 );
		for ( let y = - 2; y < h + 2; y ++ ) put( x, y0 + y, STRONG.has( depth ) ? [ 0, 0, 0 ] : [ 90, 90, 90 ] );
		const t = String( depth ), tw = t.length * 4 * scale;
		text( data, px, Math.min( x0 + bar - tw, Math.max( x0, x - tw / 2 ) ), y0 + h + 3 * scale, t, [ 0, 0, 0 ], scale );

	}
	text( data, px, x0 + bar + 4 * scale, y0 + h + 3 * scale, 'M', [ 0, 0, 0 ], scale );
	// 50 m to scale
	const sx = x0 + bar + 14 * scale, sw = Math.round( 50 / m );
	if ( sx + sw < x0 + w + 4 ) {

		for ( let x = sx; x < sx + sw; x ++ ) for ( let y = 0; y < 3 * scale; y ++ ) put( x, y0 + 2 * scale + y, [ 0, 0, 0 ] );
		text( data, px, sx, y0 + h + 3 * scale, '50M', [ 0, 0, 0 ], scale );

	}

}

// The floor's measures over the frame: the sea within 60 m of the coast by depth band, how far out
// the floor passes 10 m and 20 m of depth (sampled along the coast), and the 16 m cells by content.
function measures( ground, at, half ) {

	const step = 1;
	let near = 0, shallow = 0, mid = 0;
	for ( let z = - half; z < half; z += step ) for ( let x = - half; x < half; x += step ) {

		const d = ground.dist( x + 0.5, z + 0.5 );
		if ( d <= 0 || d > 60 ) continue;
		const depth = - at( x + 0.5, z + 0.5 );
		near ++;
		if ( depth < 5 ) shallow ++; else if ( depth < 20 ) mid ++;

	}
	// along the coast: from coast points 2 m apart (cells within 0.5 m of the coast on a 2 m grid),
	// march out along the distance's gradient
	const reach10 = [], reach20 = [], e = 1;
	for ( let z = - half; z < half; z += 2 ) for ( let x = - half; x < half; x += 2 ) {

		const d0 = ground.dist( x, z );
		if ( d0 <= 0 || d0 > 1 ) continue;
		const gx = ( ground.dist( x + e, z ) - ground.dist( x - e, z ) ) / ( 2 * e ), gz = ( ground.dist( x, z + e ) - ground.dist( x, z - e ) ) / ( 2 * e );
		const g = Math.hypot( gx, gz ) || 1;
		let r10 = - 1, r20 = - 1;
		for ( let t = 0; t < 250 && r20 < 0; t += 1 ) {

			const px = x + gx / g * t, pz = z + gz / g * t;
			if ( ground.dist( px, pz ) <= 0 ) break; // back over land: no open line out
			const depth = - at( px, pz );
			if ( r10 < 0 && depth >= 10 ) r10 = t;
			if ( depth >= 20 ) r20 = t;

		}
		if ( r10 >= 0 ) reach10.push( r10 );
		if ( r20 >= 0 ) reach20.push( r20 );

	}
	const pct = ( list, q ) => { const s = [ ...list ].sort( ( a, b ) => a - b ); return s.length ? s[ Math.min( s.length - 1, Math.floor( q * s.length ) ) ] : NaN; };
	const tri = ( list ) => [ 0.1, 0.5, 0.9 ].map( ( q ) => pct( list, q ).toFixed( 0 ) ).join( '/' );
	// the 16 m cells: sampled every 2 m inside each
	let chunks = 0, shelf = 0, detail = 0;
	const c0 = Math.floor( - half / 16 ), c1 = Math.ceil( half / 16 );
	for ( let cj = c0; cj < c1; cj ++ ) for ( let ci = c0; ci < c1; ci ++ ) {

		let landNear = false, above = false, seen = false;
		for ( let v = 1; v < 16; v += 2 ) for ( let u = 1; u < 16; u += 2 ) {

			const x = ci * 16 + u, z = cj * 16 + v, d = ground.dist( x, z );
			if ( d < 26 + 1.5 ) landNear = true;
			if ( d > 0 ) {

				const h = at( x, z );
				if ( h > - 1.6 ) above = true;
				if ( h > - 20 ) seen = true;

			}

		}
		if ( landNear ) chunks ++;
		if ( above ) shelf ++;
		if ( seen || landNear ) detail ++;

	}
	return `sea within 60 m: under 5 m ${ ( 100 * shallow / near ).toFixed( 0 ) }%, 5-20 m ${ ( 100 * mid / near ).toFixed( 0 ) }%, over 20 m ${ ( 100 * ( near - shallow - mid ) / near ).toFixed( 0 ) }%; `
		+ `out to 10 m deep ${ tri( reach10 ) } m, to 20 m ${ tri( reach20 ) } m (10th/50th/90th); `
		+ `16 m cells: land within 26 m ${ chunks }, floor above -1.6 m ${ shelf }, floor above -20 m or land near ${ detail }`;

}

// ------------------------------------------------------------------ profiles

// The path from ( x, z ) along the land distance's gradient, `length` m (back up it when negative),
// as points every `step` m.
function normalPath( dist, x, z, length, step ) {

	const e = 0.5, out = [ [ x, z ] ], sign = Math.sign( length );
	for ( let t = step; t <= Math.abs( length ); t += step ) {

		const gx = dist( x + e, z ) - dist( x - e, z ), gz = dist( x, z + e ) - dist( x, z - e ), g = Math.hypot( gx, gz ) || 1;
		x += sign * step * gx / g; z += sign * step * gz / g;
		out.push( [ x, z ] );

	}
	return out;

}

// the island's cross-sections along the coast's normals at n coast points (each ray from the
// world's centre's last coast crossing), two panels at true scale
function profiles( made, ground, at, n ) {

	const dist = ground.dist;
	const s = coastSample(), step = 0.25, reach = 260;
	const rays = [];
	for ( let r = 0; r < n; r ++ ) {

		const a = r / n * Math.PI * 2, ux = Math.cos( a ), uz = Math.sin( a );
		// the last coast crossing along the ray
		let cross = - 1, prev = dist( 0, 0 );
		for ( let t = step; t < reach; t += step ) {

			const d = dist( ux * t, uz * t );
			if ( prev <= 0 && d > 0 ) cross = t;
			prev = d;

		}
		if ( cross < 0 ) continue;
		sampleCoast( made.coast, ux * cross, uz * cross, s );
		const colour = [ 0, 1, 2 ].map( ( i ) => s.cliff * KIND.cliff[ i ] + s.beach * KIND.beach[ i ] + s.bank * KIND.bank[ i ] );
		const inland = normalPath( dist, ux * cross, uz * cross, - 30, step ).reverse(), out = normalPath( dist, ux * cross, uz * cross, 170, step );
		const points = [ ...inland.map( ( [ x, z ], i ) => [ ( i - inland.length + 1 ) * step, at( x, z ) ] ), ...out.slice( 1 ).map( ( [ x, z ], i ) => [ ( i + 1 ) * step, at( x, z ) ] ) ];
		rays.push( { colour, points } );

	}
	const dean = [];
	for ( let x = 0; x <= 170; x += step ) dean.push( [ x, - 0.1 * Math.cbrt( x * x ) ] );
	// (--land: one panel of the coast's band alone, 30 m inland to 10 m out, at true scale)
	const panels = opts.land ? [ { x0: - 30, x1: 10, y0: - 3, y1: 5, gx: 5, gy: 1, ppm: 1400 / 40 } ] : [
		{ x0: - 30, x1: 170, y0: - 60, y1: 6, gx: 10, gy: 5, ppm: 7 },
		{ x0: - 15, x1: 90, y0: - 12, y1: 4, gx: 5, gy: 1, ppm: 1400 / 105 },
	];
	const width = 1400 + 60, gap = 30;
	const heights = panels.map( ( p ) => Math.round( ( p.y1 - p.y0 ) * p.ppm ) + 30 );
	const height = heights.reduce( ( a, b ) => a + b ) + gap;
	const data = new Uint8Array( width * height * 3 ).fill( 28 );
	const put = ( x, y, c ) => { if ( x >= 0 && y >= 0 && x < width && y < height ) data.set( c, ( y * width + x ) * 3 ); };
	let top = 0;
	panels.forEach( ( p, k ) => {

		const ox = 50, oy = top + 10;
		const px = ( x ) => Math.round( ox + ( x - p.x0 ) * p.ppm ), py = ( y ) => Math.round( oy + ( p.y1 - y ) * p.ppm );
		const line = ( pts, c, dashed = false ) => {

			for ( let i = 1; i < pts.length; i ++ ) {

				if ( dashed && Math.floor( i / 6 ) % 2 ) continue;
				const [ ax, ay ] = pts[ i - 1 ], [ bx, by ] = pts[ i ];
				if ( bx < p.x0 || ax > p.x1 ) continue;
				const xa = px( ax ), ya = py( Math.max( p.y0, Math.min( p.y1, ay ) ) ), xb = px( bx ), yb = py( Math.max( p.y0, Math.min( p.y1, by ) ) );
				const m = Math.max( Math.abs( xb - xa ), Math.abs( yb - ya ), 1 );
				for ( let j = 0; j <= m; j ++ ) {

					const x = Math.round( xa + ( xb - xa ) * j / m ), y = Math.round( ya + ( yb - ya ) * j / m );
					put( x, y, c ); put( x + 1, y, c ); put( x, y + 1, c );

				}

			}

		};
		for ( let x = Math.ceil( p.x0 / p.gx ) * p.gx; x <= p.x1; x += p.gx ) {

			for ( let y = py( p.y1 ); y <= py( p.y0 ); y ++ ) put( px( x ), y, x === 0 ? [ 120, 120, 120 ] : [ 60, 60, 60 ] );
			if ( x % ( p.gx * 2 ) === 0 ) text( data, width, px( x ) - 6, py( p.y0 ) + 6, String( x ), [ 200, 200, 200 ], 2 );

		}
		for ( let y = Math.ceil( p.y0 / p.gy ) * p.gy; y <= p.y1; y += p.gy ) {

			for ( let x = px( p.x0 ); x <= px( p.x1 ); x ++ ) put( x, py( y ), [ 60, 60, 60 ] );
			text( data, width, 4, py( y ) - 5, String( y ), [ 200, 200, 200 ], 2 );

		}
		line( [ [ p.x0, 0 ], [ p.x1, 0 ] ], [ 70, 140, 230 ] );
		for ( const r of rays ) line( r.points, r.colour.map( Math.round ) );
		line( dean, [ 255, 255, 255 ], true );
		top += heights[ k ] + gap;

	} );
	return { width, height, data };

}

function text( data, width, x0, y0, s, colour, scale ) {

	[ ...s ].forEach( ( ch, n ) => {

		const g = GLYPHS[ ch ];
		if ( ! g ) return;
		for ( let r = 0; r < 5; r ++ ) for ( let q = 0; q < 3; q ++ ) if ( g[ r * 3 + q ] === '1' ) {

			for ( let a = 0; a < scale; a ++ ) for ( let b = 0; b < scale; b ++ ) {

				const x = x0 + ( n * 4 + q ) * scale + b, y = y0 + r * scale + a;
				if ( x >= 0 && x < width && y >= 0 ) data.set( colour, ( y * width + x ) * 3 );

			}

		}

	} );

}

// A 3 x 5 pixel font for the label, drawn three times larger (six on a tile of 800 px or more).
const GLYPHS = {
	0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
	5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
	S: '111100111001111', M: '101111111101101', L: '100100100100111', '-': '000000111000000',
	A: '010101111101101', B: '110101110101110', C: '011100100100011', N: '110101101101101', ' ': '000000000000000',
};
function label( data, px, text, colour ) {

	const scale = px >= 800 ? 6 : 3, x0 = 6, y0 = 6;
	for ( let y = y0 - 3; y < y0 + 5 * scale + 3; y ++ ) for ( let x = x0 - 3; x < x0 + text.length * 4 * scale + 3; x ++ ) data.set( [ 255, 255, 255 ], ( y * px + x ) * 3 );
	[ ...text ].forEach( ( ch, n ) => {

		const g = GLYPHS[ ch ];
		if ( ! g ) return;
		for ( let r = 0; r < 5; r ++ ) for ( let q = 0; q < 3; q ++ ) if ( g[ r * 3 + q ] === '1' ) {

			for ( let a = 0; a < scale; a ++ ) for ( let b = 0; b < scale; b ++ ) data.set( colour, ( ( y0 + r * scale + a ) * px + x0 + ( n * 4 + q ) * scale + b ) * 3 );

		}

	} );

}

if ( opts.stats ) runStats(); else runViews();
