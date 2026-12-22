// Draws the islands that seeds and sizes make, seen from above, measures their terrain and how often they pass the playability checks.
//
// It answers "what island does this seed make at this size, what lies on its ground and its sea
// floor, and how often do seeds fail the playability checks", without the game or a GPU: it runs
// the world's generator in node (packages/island/world/Playability.ts `generateIsland`, which keeps
// the first candidate that passes the checks, as the world does) and draws the kept island's
// terrain (packages/island/world/Terrain.ts: the ground, its sand and the sea's bed round it) from
// above. Use it to tune the island's shape, its coast and its floor over many seeds at once.
//
// Usage:
//   node tools/island/top-view.mjs [--size small,medium,large] [--seeds 1..12] [--raw] [--around]
//       [--cols 6] [--px 400] [--out dir] [--profiles n] [--frame f] [--land] [--resources]
//   node tools/island/top-view.mjs --stats [--size ...] [--seeds 1..100] [--raw] [--around]
//
// Options:
//   --size a,b     the world sizes (small,medium,large)
//   --seeds list   the seeds: a range a..b, a list a,b,c or both (1..12; with --stats 1..100)
//   --raw          takes each seed's own first candidate, whichever checks it fails
//   --around       draws a beach all the way round every island: the kept candidate's terrain drawn
//                  again (Terrain.ts `drawTerrain( seed, shape, true )`), the checks the generator's
//   --cols n       tiles per row in the tiled sheets (6)
//   --px n         each tile's side in pixels (400)
//   --out dir      the output folder (artifacts/top-view/<UTC stamp>)
//   --profiles n   also draws each island's cross-sections along n rays from the world's centre
//   --frame f      widens every size's frame by this factor (1, from 0.5 to 3), to show the floor
//                  out to the deep
//   --land         frames each tile on its island's land with 12 m round it (the shore and the
//                  shallows), each tile at its own scale; the profiles show the coast's band alone
//   --resources    also places the land's plants and outcrops (WorldLand.ts `worldLand`, as the
//                  world does) and draws them on the surfaces (below); not with --raw or --around
//   --stats        draws nothing: measures every island and reports per size
//
// The frames. Every size has one frame (small 180 m, medium 210 m, large 240 m across, centred on
// the world's centre; --frame widens them), so tiles of a size compare at one scale.
//
// The sheets, tiled in rows of --cols, each tile labelled with the size's letter, the seed and the
// recipe's first letter (R round, L long, C crescent, B branched, T teardrop), in red when
// the island failed a playability check:
// - tiles.png (and <size>-<seed>.png per island), the surfaces: each pixel coloured by `surfaceOf`
//   (turf green, bank olive, rock face grey-brown, dry sand pale, wet sand darker; under the sea
//   bare sand a pale sandy blue darkening with depth to 50 m, rock that blue greyed, a reef
//   body (Reef.ts) a dark olive brown under the water over its top, its edge darker), shaded by a light from the upper left (the slope doubled on land), contours on
//   land at 0.25 m and every 0.5 m from it (thin, dark) and under the sea at 1, 2, 5, 10, 20, 30
//   and 40 m of depth (white; 5, 10 and 20 m stronger), the waterline as a dark line. A legend
//   along the foot: the surfaces' swatches, numbered in `SURFACES`' order, then the reef's, and a
//   scale bar of 50 m (--land 20 m). --resources adds the roster (Resources.ts): culms dark green
//   dots, pines dark, palms teal, shrubs green, each stone a grey disc of its width (a block rimmed
//   white), the land's middle a red cross, the game's start a red ring; and prints per island its
//   counts of stones and how far from the middle the nearest outcrop and the start lie (index.json).
// - relief.png, the ground's shape alone: a grey hillshade of the height (light from the upper
//   left, vertical exaggeration 3 on land and under the sea), the sea tinted blue, the waterline
//   dark, no contours; it shows creases.
// - coast.png, the coast's parameters: land pale grey, sea white; along the land side of the
//   waterline (3 px) the coast's shares mixed (beach yellow, cliff red, the rest, the bank,
//   purple); a black arrow from the land's centre along the beach's direction and a blue one along
//   the swell; under the sea the shallows' edge (the depth the floor is seen to) as a dark blue
//   line, the reef's bodies brown and the seagrass's cover green, from pale (a cover of 0.2) to
//   dark where the meadow is full (0.4), and straw yellow under that, where lone tufts stand.
//
// The profiles (--profiles, <size>-<seed>-profiles.png). Each ray from the world's centre finds its
// last coast crossing; the profile runs from there along the coast's normal, following the land
// distance's gradient out to sea and inland (square to the floor's bands, as a survey line), drawn
// as the height against the length along it, coloured by the coast's shares there (as coast.png),
// at true scale. The upper panel runs from 30 m inland to 170 m out (grid 10 m across, 5 m up), the
// lower the nearshore from 15 m inland to 90 m out (grid 5 m and 1 m); with --land one panel from
// 15 m inland to 25 m out, -4 to 3 m. The dashed white curve is a fine sand's equilibrium beach
// profile (Dean's, depth 0.1 x^(2/3)); the blue line is the sea's level. The axes are in metres.
//
// Measures, four lines per island on stdout and in index.json:
// - the island: the recipe, the candidate kept and how many were drawn, whether it passed, and the
//   checks' measures (Playability.ts: the flat land's area, the largest plateau stretch's, the most the
//   ground rises and falls under a house on the plateau, the land's pieces, the land's share in
//   narrows, the land's deepest point, the farthest land from the centre), and the generation's time;
// - the terrain: the land's area (m^2), the equivalent radius R, whether the beach runs all round,
//   whether the island has no beach (`bare`), how much of a bay the island has, the beach's direction ( dx, dz ), the coast's share drawn as
//   beach; then on a 0.5 m grid: the flat share (land points within 0.15 m of the plateau's level),
//   the mean beach and cliff shares within 0.25 m of the waterline, each land surface's area, and
//   the crease (the 99.9th percentile and the largest |h(p+e) - 2 h(p) + h(p-e)| / e, e = 0.5 m,
//   both axes) on the land (more than 1 m inland), the shore (within 1 m of the waterline) and the
//   sea (1 to 80 m out). Along the waterline (traced by marching squares on a 1 m grid of the
//   land's distance and sampled every 1 m along each closed line): the separate stretches whose
//   beach share passes 0.5, their count and lengths (the design gives one stretch per island), the
//   50th and 90th percentile of how far inland the ground first comes within 0.15 m of the
//   plateau's level (marching inland along the distance's gradient in 0.25 m steps, up to 20 m;
//   ">20" where it never does), and the largest |height| and the median height at the samples
//   within 0.05 m of the waterline. The slope `surfaceOf` reads is by central differences 0.5 m
//   either side;
// - the floor, over the size's frame: the share of the sea within 60 m of the coast in depth bands
//   (under 5 m, 5 to 20 m, over 20 m), the distance out from the coast at which the floor first
//   passes 10 m and 20 m of depth (10th, 50th and 90th percentile over the coast), and the world's
//   chunks (SeabedTile.ts `floorCells` on the far grid, built as WorldLand.ts builds it);
// - the reef, over the size's frame on a 0.5 m grid: the share of the shallows (the floor above 10 m
//   of depth, inside the shallows' edge) its bodies take, over all of it, off the rock and off the
//   beach (the beach's share blurred wide under and over a half) and where the coast faces the
//   swell; the bodies' count (connected over the grid's four neighbours), the 50th and 90th
//   percentile and the largest of their widths (the diameter of a disc of a body's area), the
//   span of the body with the most area (the longer side of its box along the axes) and the mean
//   depth of their tops; and, over 360 rays from the world's centre, the share of the directions
//   in which a reef body lies between the ray's last coast crossing and the shallows' edge, with
//   the widest run of directions that has none (360: no reef; 0: a closed ring).
// After the islands, per size on stdout and in stats.json: the mean, least and most of the flat
// land's area (the checks'), of the land's area and of the flat share (the terrain line's),
// the mean beach share, the islands with more than one beach stretch, the worst waterline and the
// worst crease per zone; the share of seeds whose island passes every check, the share whose first
// candidate passes, the mean and most candidates drawn, the mean and longest generation time, the
// farthest land and the roughest flat (the level check's measure) over the islands that pass, and
// how often each check failed on a first candidate; and per recipe, how many of the islands it drew
// and how many of them passed (with --raw, how often a recipe is drawn and how often playable).
// Each island's kind (`kind` in index.json, on its terrain line) is `rock` with no beach stretch,
// `sand` with beach along at least 97% of its waterline, else `beaches`; each size and all sizes
// together count the islands of each kind.
//
// Output: in the output folder, the sheets (tiles.png, relief.png, coast.png), one PNG per island
// (<size>-<seed>.png, and its profiles with --profiles), index.json and stats.json (--stats: the
// two JSON files alone).
//
// Cost: CPU only, no lock, no browser; about a second per island (the large size and a seed that
// draws several candidates the slowest), more with a wide --frame, a large --px or --resources (a
// few seconds an island). --stats over 100 seeds of the three sizes takes some minutes.
// Exit codes: 0 done; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs'; // first: the generator runs here, CPU-heavy
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { encodePng } from '../kit/png.mjs';
import { ROOT } from '../kit/root.mjs';
import { LAND_RADIUS, WORLD_SIZES, isWorldSize } from '../../packages/island/world/IslandShape.ts';
import { candidate, candidateSeed, generateIsland, CHECKS } from '../../packages/island/world/Playability.ts';
import { buildTerrain, drawTerrain, surfaceOf, SURFACES, TERRAIN_HALF, terrainAt, terrainSample, terrainShapeOf } from '../../packages/island/world/Terrain.ts';
import { reefAt, reefSample } from '../../packages/island/world/Reef.ts';
import { buildFarGrid } from '../../packages/island/world/Bathymetry.ts';
import { floorCells } from '../../packages/island/world/SeabedTile.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { middleOf, setGroveLand } from '../../packages/island/world/BambooGroves.ts';
import { islandRecordOf } from '../../packages/game/sim/grid.ts';

const FRAME = { small: 90, medium: 105, large: 120 };

function parseArgs( argv ) {

	const o = { sizes: Object.keys( WORLD_SIZES ), seeds: null, raw: false, around: false, cols: 6, px: 400, out: null, stats: false, profiles: 0, frame: 1, land: false, resources: false };
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ], v = () => { if ( i + 1 >= argv.length ) usage( `${ a } needs a value` ); return argv[ ++ i ]; };
		if ( a === '--size' ) o.sizes = v().split( ',' );
		else if ( a === '--seeds' ) o.seeds = seedList( v() );
		else if ( a === '--raw' ) o.raw = true;
		else if ( a === '--around' ) o.around = true;
		else if ( a === '--cols' ) o.cols = Number( v() );
		else if ( a === '--px' ) o.px = Number( v() );
		else if ( a === '--out' ) o.out = v();
		else if ( a === '--stats' ) o.stats = true;
		else if ( a === '--profiles' ) o.profiles = Number( v() );
		else if ( a === '--frame' ) o.frame = Number( v() );
		else if ( a === '--land' ) o.land = true;
		else if ( a === '--resources' ) o.resources = true;
		else usage( `unknown option ${ a }` );

	}
	for ( const s of o.sizes ) if ( ! isWorldSize( s ) ) usage( `unknown size ${ s } (small, medium, large)` );
	if ( ! ( o.cols >= 1 ) || ! ( o.px >= 64 ) ) usage( '--cols must be at least 1 and --px at least 64' );
	if ( ! ( o.frame >= 0.5 && o.frame <= 3 ) ) usage( '--frame must be between 0.5 and 3' );
	if ( o.resources && ( o.raw || o.around ) ) usage( '--resources places on the world\'s own island: not with --raw or --around' );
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

// The world's island of a seed and a size (--raw: the seed's own first candidate; --around: its
// terrain drawn again with a beach all round), and its sampler (one shared sample).
function island( seed, size ) {

	const t0 = performance.now();
	const made = opts.raw ? { seed, size, candidate: 0, tries: 1, ...candidate( candidateSeed( seed, 0 ), size ) } : generateIsland( seed, size );
	const ms = performance.now() - t0;
	const grids = opts.around ? buildTerrain( terrainShapeOf( made.shape ), drawTerrain( candidateSeed( seed, made.candidate ), made.shape, true ), made.dist ) : made.terrain;
	const dist = made.dist, s = terrainSample(), r = reefSample();
	const sample = ( x, z ) => terrainAt( grids, dist( x, z ), x, z, s );
	// (the reef there, from the terrain's sample there: it overwrites the shared sample)
	const reef = ( x, z ) => { const d = dist( x, z ); return reefAt( grids, terrainAt( grids, d, x, z, s ), d, x, z, r ); };
	return {
		seed, size, candidate: made.candidate, tries: made.tries, draws: made.draws, checks: made.checks, land: made.land, shape: made.shape,
		draw: grids.draw, grids, dist, sample, reef, at: ( x, z ) => sample( x, z ).height, ms,
	};

}

// The checks a candidate's measures fail (Playability.ts `measure`).
function failedChecks( c ) {

	const failed = [];
	if ( c.level > CHECKS.level ) failed.push( 'level' );
	if ( c.pieces !== 1 ) failed.push( 'pieces' );
	if ( c.narrow > CHECKS.narrow ) failed.push( 'narrow' );
	if ( ! ( c.radius <= LAND_RADIUS ) ) failed.push( 'fits' );
	if ( ! ( c.deep >= CHECKS.deep ) ) failed.push( 'deep' );
	if ( c.walks !== 1 ) failed.push( 'walks' );
	return failed;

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
// the coast's shares' colours: the cliff's, the beach's and the rest's (the bank)
const KIND = { cliff: [ 210, 50, 40 ], beach: [ 250, 215, 70 ], bank: [ 150, 70, 200 ] };
const kindColour = ( cliff, beach, bank ) => [ 0, 1, 2 ].map( ( i ) => cliff * KIND.cliff[ i ] + beach * KIND.beach[ i ] + bank * KIND.bank[ i ] );

// The floor's measures over the frame: the sea within 60 m of the coast by depth band, how far out
// the floor passes 10 m and 20 m of depth (sampled along the coast), and the world's chunks.
function floorMeasures( t, half ) {

	const step = 1, dist = t.dist, at = t.at;
	let near = 0, shallow = 0, mid = 0;
	for ( let z = - half; z < half; z += step ) for ( let x = - half; x < half; x += step ) {

		const d = dist( x + 0.5, z + 0.5 );
		if ( d <= 0 || d > 60 ) continue;
		const depth = - at( x + 0.5, z + 0.5 );
		near ++;
		if ( depth < 5 ) shallow ++; else if ( depth < 20 ) mid ++;

	}
	// along the coast: from coast points 2 m apart (cells within 0.5 m of the coast on a 2 m grid),
	// march out along the distance's gradient
	const reach10 = [], reach20 = [], e = 1;
	for ( let z = - half; z < half; z += 2 ) for ( let x = - half; x < half; x += 2 ) {

		const d0 = dist( x, z );
		if ( d0 <= 0 || d0 > 1 ) continue;
		const gx = ( dist( x + e, z ) - dist( x - e, z ) ) / ( 2 * e ), gz = ( dist( x, z + e ) - dist( x, z - e ) ) / ( 2 * e );
		const g = Math.hypot( gx, gz ) || 1;
		let r10 = - 1, r20 = - 1;
		for ( let s = 0; s < 250 && r20 < 0; s += 1 ) {

			const px = x + gx / g * s, pz = z + gz / g * s;
			if ( dist( px, pz ) <= 0 ) break; // back over land: no open line out
			const depth = - at( px, pz );
			if ( r10 < 0 && depth >= 10 ) r10 = s;
			if ( depth >= 20 ) r20 = s;

		}
		if ( r10 >= 0 ) reach10.push( r10 );
		if ( r20 >= 0 ) reach20.push( r20 );

	}
	const pct = ( list, q ) => { const s = [ ...list ].sort( ( a, b ) => a - b ); return s.length ? s[ Math.min( s.length - 1, Math.floor( q * s.length ) ) ] : NaN; };
	const tri = ( list ) => [ 0.1, 0.5, 0.9 ].map( ( q ) => pct( list, q ).toFixed( 0 ) ).join( '/' );
	// the world's chunks, from the far grid as WorldLand.ts builds it
	const s = terrainSample(), far = buildFarGrid( ( x, z ) => terrainAt( t.grids, dist( x, z ), x, z, s ).height );
	return `sea within 60 m: under 5 m ${ ( 100 * shallow / near ).toFixed( 0 ) }%, 5-20 m ${ ( 100 * mid / near ).toFixed( 0 ) }%, over 20 m ${ ( 100 * ( near - shallow - mid ) / near ).toFixed( 0 ) }%; `
		+ `out to 10 m deep ${ tri( reach10 ) } m, to 20 m ${ tri( reach20 ) } m (10th/50th/90th); chunks ${ floorCells( t.land, far ).length }`;

}

// The reef's measures over the frame, on a 0.5 m grid: the share of the shallows (the sea floor
// above 10 m of depth, inside the shallows' edge) that reef bodies take, over all of it, off the
// rock and off the beach (the beach's share blurred wide under and over a half) and where the coast
// faces the swell; and the bodies (connected over the grid's four neighbours): their count, the
// 50th and 90th percentile and the largest of their widths (the diameter of a disc of the body's
// area, m), the span of the body with the most area (the longer side of its box along the axes, m)
// and the mean depth of their tops; and the share of the directions from the world's centre (360
// rays, sampled every metre) in which a body lies between the ray's last coast crossing and the
// shallows' edge, with the widest run of directions that has none (degrees).
function reefMeasures( t, half ) {

	const G = 0.5, n = Math.round( 2 * half / G ), on = new Uint8Array( n * n );
	const count = { all: [ 0, 0 ], rock: [ 0, 0 ], beach: [ 0, 0 ], swell: [ 0, 0 ] };
	let topSum = 0;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const x = - half + ( i + 0.5 ) * G, z = - half + ( j + 0.5 ) * G;
		if ( t.dist( x, z ) <= 0 ) continue;
		const s = t.sample( x, z ), wide = s.wide, shallows = - s.height < 10 && s.edge < 0;
		const r = t.reef( x, z ), body = r.inside > 0;
		if ( body ) { on[ j * n + i ] = 1; topSum += - r.top; }
		if ( ! shallows ) continue;
		for ( const key of [ 'all', wide < 0.5 ? 'rock' : 'beach', ...( r.facing > 0.5 ? [ 'swell' ] : [] ) ] ) { count[ key ][ 0 ] ++; if ( body ) count[ key ][ 1 ] ++; }

	}
	// the bodies: flood fills over the grid
	const widths = [], stack = [];
	let cells = 0, most = 0, span = 0;
	for ( let k0 = 0; k0 < n * n; k0 ++ ) {

		if ( on[ k0 ] !== 1 ) continue;
		let area = 0, i0 = n, i1 = 0, j0 = n, j1 = 0;
		on[ k0 ] = 2; stack.push( k0 );
		while ( stack.length ) {

			const k = stack.pop(), i = k % n, j = ( k / n ) | 0;
			area ++;
			i0 = Math.min( i0, i ); i1 = Math.max( i1, i ); j0 = Math.min( j0, j ); j1 = Math.max( j1, j );
			for ( const q of [ i > 0 ? k - 1 : - 1, i < n - 1 ? k + 1 : - 1, k - n, k + n ] ) if ( q >= 0 && q < n * n && on[ q ] === 1 ) { on[ q ] = 2; stack.push( q ); }

		}
		cells += area;
		widths.push( 2 * Math.sqrt( area * G * G / Math.PI ) );
		if ( area > most ) { most = area; span = ( Math.max( i1 - i0, j1 - j0 ) + 1 ) * G; }

	}
	widths.sort( ( a, b ) => a - b );
	// the directions: along each ray, what lies past its last coast crossing, out to the shallows' edge
	const RAYS = 360, has = new Uint8Array( RAYS );
	let rays = 0;
	for ( let a = 0; a < RAYS; a ++ ) {

		const ux = Math.cos( a / RAYS * 2 * Math.PI ), uz = Math.sin( a / RAYS * 2 * Math.PI );
		let coast = - 1;
		for ( let r = 0; r < half; r ++ ) if ( t.dist( r * ux, r * uz ) <= 0 ) coast = r;
		if ( coast < 0 ) continue;
		rays ++;
		for ( let r = coast + 1; r < half && t.sample( r * ux, r * uz ).edge < 0; r ++ ) if ( t.reef( r * ux, r * uz ).inside > 0 ) { has[ a ] = 1; break; }

	}
	let fronted = 0, gap = 0, run = 0;
	for ( let a = 0; a < 2 * RAYS; a ++ ) {

		if ( a < RAYS ) fronted += has[ a ];
		run = has[ a % RAYS ] ? 0 : run + 1;
		gap = Math.max( gap, Math.min( run, RAYS ) );

	}
	const pct = ( k ) => count[ k ][ 0 ] ? `${ ( 100 * count[ k ][ 1 ] / count[ k ][ 0 ] ).toFixed( 0 ) }%` : 'none';
	return `reef in the shallows ${ pct( 'all' ) } (off the rock ${ pct( 'rock' ) }, off the beach ${ pct( 'beach' ) }, facing the swell ${ pct( 'swell' ) }); `
		+ `${ widths.length } bodies, width 50th/90th/largest ${ [ pctOf( widths, 0.5 ), pctOf( widths, 0.9 ), widths[ widths.length - 1 ] ?? NaN ].map( ( v ) => v.toFixed( 0 ) ).join( '/' ) } m, the largest spans ${ span.toFixed( 0 ) } m, tops ${ cells ? ( topSum / cells ).toFixed( 1 ) : '-' } m deep on average; `
		+ `reef in ${ rays ? ( 100 * fronted / rays ).toFixed( 0 ) : '-' }% of the directions from the centre, widest gap ${ gap * 360 / RAYS } degrees`;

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

// The profiles' panels: the floor and the nearshore; the coast's band alone (--land), all at true
// scale.
const PANELS = {
	wide: [
		{ x0: - 30, x1: 170, y0: - 60, y1: 6, gx: 10, gy: 5, ppm: 7 },
		{ x0: - 15, x1: 90, y0: - 12, y1: 4, gx: 5, gy: 1, ppm: 1400 / 105 },
	],
	land: [ { x0: - 15, x1: 25, y0: - 4, y1: 3, gx: 5, gy: 1, ppm: 1400 / 40 } ],
};

// the island's cross-sections along the coast's normals at n coast points (each ray from the
// world's centre's last coast crossing), each in `colourAt`'s colour at its coast point
function profiles( dist, at, n, colourAt, panels ) {

	const step = 0.25, reach = 260;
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
		const colour = colourAt( ux * cross, uz * cross );
		const inland = normalPath( dist, ux * cross, uz * cross, - 30, step ).reverse(), out = normalPath( dist, ux * cross, uz * cross, 170, step );
		const points = [ ...inland.map( ( [ x, z ], i ) => [ ( i - inland.length + 1 ) * step, at( x, z ) ] ), ...out.slice( 1 ).map( ( [ x, z ], i ) => [ ( i + 1 ) * step, at( x, z ) ] ) ];
		rays.push( { colour, points } );

	}
	const dean = [];
	for ( let x = 0; x <= 170; x += step ) dean.push( [ x, - 0.1 * Math.cbrt( x * x ) ] );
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
	R: '110101110101101', G: '011100101101011', T: '111010010010010',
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

// ------------------------------------------------------------------ the sheets

// the land's surfaces' colours; under the sea a pale, sandy shallow tone darkening with depth, so
// the shallows read, greyed over rock
const SURFACE_COLOUR = { turf: [ 112, 168, 84 ], bank: [ 150, 150, 88 ], rockFace: [ 128, 118, 108 ], drySand: [ 232, 214, 160 ], wetSand: [ 196, 176, 128 ] };
const shoalColour = ( depth ) => mix( [ 170, 224, 214 ], [ 12, 35, 85 ], Math.sqrt( Math.min( 1, Math.max( 0, depth ) / 50 ) ) );
function surfaceColour( surface, depth ) {

	if ( SURFACE_COLOUR[ surface ] ) return SURFACE_COLOUR[ surface ];
	const sea = shoalColour( depth );
	return surface === 'seaRock' ? mix( sea, [ 50, 58, 60 ], 0.65 ) : sea;

}
// a reef body's top: a dark olive brown under the water over it
const reefColour = ( depth ) => mix( [ 62, 54, 32 ], shoalColour( depth ), Math.min( 0.7, 0.12 + 0.07 * Math.max( 0, depth ) ) );
const SEA_CONTOURS = [ 1, 2, 5, 10, 20, 30, 40 ];
const seaContourOf = ( depth ) => { let k = 0; while ( k < SEA_CONTOURS.length && depth >= SEA_CONTOURS[ k ] ) k ++; return k; };
// the --land frame's margin round the land (m): the shore and the shallows
const LAND_MARGIN = 12;
// the relief's light, from the upper left (-x, -z) and above
const LIGHT = ( () => { const v = [ - 1, 1.2, - 1 ], l = Math.hypot( ...v ); return v.map( ( c ) => c / l ); } )();

function frameOf( t ) {

	if ( ! opts.land ) return { cx: 0, cz: 0, half: FRAME[ t.size ] * opts.frame };
	const b = t.shape.land.bounds();
	return { cx: ( b.xMin + b.xMax ) / 2, cz: ( b.zMin + b.zMax ) / 2, half: Math.max( b.xMax - b.xMin, b.zMax - b.zMin ) / 2 + LAND_MARGIN };

}

// The terrain on a tile's pixels: the samples' fields, the height's gradient on the pixel grid,
// the slope by central differences 0.5 m either side (the pixel grid's own where its pixel is at
// most 0.5 m) and the surface (an index into SURFACES).
function terrainFields( t, { cx, cz, half }, px ) {

	const m = half * 2 / px, n = px * px, x0 = cx - half, z0 = cz - half;
	const f = { px, m, x0, z0, surface: new Uint8Array( n ) };
	for ( const key of [ 'd', 'h', 'sandTop', 'meadow', 'plateau', 'beach', 'cliff', 'edge', 'reef', 'reefTop', 'gx', 'gz', 'slope' ] ) f[ key ] = new Float32Array( n );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const k = y * px + x, wx = x0 + ( x + 0.5 ) * m, wz = z0 + ( y + 0.5 ) * m;
		const d = t.dist( wx, wz ), s = terrainAt( t.grids, d, wx, wz, terrainFields.s );
		f.d[ k ] = d; f.h[ k ] = s.height; f.sandTop[ k ] = s.sandTop; f.meadow[ k ] = s.meadow; f.plateau[ k ] = s.plateau;
		f.beach[ k ] = s.beach; f.cliff[ k ] = s.cliff; f.edge[ k ] = s.edge;
		const r = reefAt( t.grids, s, d, wx, wz, terrainFields.r );
		f.reef[ k ] = r.inside; f.reefTop[ k ] = r.top;

	}
	const h = f.h, q = terrainSample();
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const k = y * px + x, xl = Math.max( 0, x - 1 ), xr = Math.min( px - 1, x + 1 ), yu = Math.max( 0, y - 1 ), yd = Math.min( px - 1, y + 1 );
		f.gx[ k ] = ( h[ y * px + xr ] - h[ y * px + xl ] ) / ( ( xr - xl ) * m );
		f.gz[ k ] = ( h[ yd * px + x ] - h[ yu * px + x ] ) / ( ( yd - yu ) * m );
		// (`surfaceOf` reads the slope only on rock above the waterline)
		if ( f.sandTop[ k ] <= 0.5 && h[ k ] >= 0.15 ) {

			if ( m <= 0.5 ) f.slope[ k ] = Math.hypot( f.gx[ k ], f.gz[ k ] );
			else {

				const wx = x0 + ( x + 0.5 ) * m, wz = z0 + ( y + 0.5 ) * m;
				f.slope[ k ] = Math.hypot( t.at( wx + 0.5, wz ) - t.at( wx - 0.5, wz ), t.at( wx, wz + 0.5 ) - t.at( wx, wz - 0.5 ) );

			}

		}
		q.height = h[ k ]; q.sandTop = f.sandTop[ k ]; q.plateau = f.plateau[ k ];
		f.surface[ k ] = SURFACES.indexOf( surfaceOf( q, f.slope[ k ] ) );

	}
	return f;

}
terrainFields.s = terrainSample();
terrainFields.r = reefSample();

// the pixel's right and down neighbours (itself at the tile's edge)
const neighbours = ( px, k ) => [ k % px + 1 < px ? k + 1 : k, k + px < px * px ? k + px : k ];
const crosses = ( a, k, r, dn, v = 0 ) => ( a[ k ] <= v ) !== ( a[ r ] <= v ) || ( a[ k ] <= v ) !== ( a[ dn ] <= v );

// Sheet 1: the surfaces, hillshaded, with contours and the waterline.
function drawSurfaces( t, f ) {

	const { px, m, d, h, gx, gz, surface, reef, reefTop } = f;
	const data = new Uint8Array( px * px * 3 );
	// (off the plateau's level, whose swell would draw its own 2 m contour all over the flat)
	const band = ( v ) => Math.floor( ( v + 0.25 ) / 0.5 );
	for ( let k = 0; k < px * px; k ++ ) {

		const [ r, dn ] = neighbours( px, k ), land = d[ k ] <= 0;
		let c = surfaceColour( SURFACES[ surface[ k ] ], - h[ k ] );
		const shade = Math.max( 0.45, Math.min( 1.35, 1 + ( land ? 2 : 1 ) * ( gx[ k ] + gz[ k ] ) * 0.5 ) );
		c = c.map( ( v ) => Math.min( 255, v * shade ) );
		if ( ! land && reef[ k ] > 0 ) {

			// a reef body: its top by its depth, its edge dark (the side's shade)
			c = mix( reefColour( - reefTop[ k ] ), [ 16, 40, 66 ], 0.55 * ( 1 - Math.min( 1, reef[ k ] / 0.6 ) ) );

		} else if ( land ) {

			if ( ( d[ r ] <= 0 && band( h[ k ] ) !== band( h[ r ] ) ) || ( d[ dn ] <= 0 && band( h[ k ] ) !== band( h[ dn ] ) ) ) c = mix( c, [ 20, 30, 20 ], 0.45 );

		} else {

			const level = seaContourOf( - h[ k ] ), lr = seaContourOf( - h[ r ] ), ld = seaContourOf( - h[ dn ] );
			if ( level !== lr || level !== ld ) {

				const depth = SEA_CONTOURS[ Math.min( level, lr, ld ) ];
				c = mix( c, [ 255, 255, 255 ], depth === 5 || depth === 10 || depth === 20 ? 0.85 : 0.4 );

			}

		}
		if ( crosses( d, k, r, dn ) ) c = [ 25, 25, 25 ];
		data.set( c.map( Math.round ), k * 3 );

	}
	islandLabel( data, t );
	footLegend( data, px, m, [ ...SURFACES.map( ( name ) => surfaceColour( name, 2 ) ), reefColour( 2 ) ] );
	return { width: px, height: px, data };

}

// Sheet 2: the ground's shape alone, a grey hillshade at three times the height.
function drawRelief( t, f ) {

	const { px, m, d, gx, gz } = f;
	const data = new Uint8Array( px * px * 3 );
	for ( let k = 0; k < px * px; k ++ ) {

		const [ r, dn ] = neighbours( px, k );
		const nx = - 3 * gx[ k ], nz = - 3 * gz[ k ], l = Math.hypot( nx, 1, nz );
		const g = 25 + 230 * Math.max( 0, ( nx * LIGHT[ 0 ] + LIGHT[ 1 ] + nz * LIGHT[ 2 ] ) / l );
		let c = d[ k ] <= 0 ? [ g, g, g ] : [ g * 0.8, g * 0.9, Math.min( 255, g * 1.02 + 10 ) ];
		if ( crosses( d, k, r, dn ) ) c = [ 20, 20, 20 ];
		data.set( c.map( Math.round ), k * 3 );

	}
	islandLabel( data, t );
	footLegend( data, px, m, [] );
	return { width: px, height: px, data };

}

// Sheet 3: the coast's shares along the waterline, the beach's and the swell's directions, and under
// the sea the shallows' edge, the meadows and the reef's bodies.
function drawCoast( t, f, centre ) {

	const { px, m, d, beach, cliff, edge, meadow, reef } = f;
	const data = new Uint8Array( px * px * 3 );
	for ( let k = 0; k < px * px; k ++ ) {

		const [ r, dn ] = neighbours( px, k );
		let c;
		if ( d[ k ] > 0 ) {

			c = [ 255, 255, 255 ];
			if ( meadow[ k ] > 0.2 ) c = mix( [ 150, 205, 150 ], [ 40, 130, 60 ], Math.min( 1, ( meadow[ k ] - 0.2 ) / 0.2 ) );
			else if ( meadow[ k ] > 0.02 ) c = mix( c, [ 225, 215, 120 ], Math.min( 1, meadow[ k ] / 0.16 ) );
			if ( reef[ k ] > 0 ) c = [ 122, 70, 40 ];
			if ( ( d[ r ] > 0 && ( edge[ k ] < 0 ) !== ( edge[ r ] < 0 ) ) || ( d[ dn ] > 0 && ( edge[ k ] < 0 ) !== ( edge[ dn ] < 0 ) ) ) c = [ 20, 40, 150 ];

		} else if ( d[ k ] > - 3 * m ) c = kindColour( cliff[ k ], beach[ k ], Math.max( 0, 1 - beach[ k ] - cliff[ k ] ) );
		else c = [ 215, 215, 215 ];
		data.set( c.map( Math.round ), k * 3 );

	}
	const ox = ( centre[ 0 ] - f.x0 ) / m, oy = ( centre[ 1 ] - f.z0 ) / m, length = 0.9 * t.grids.R / m;
	arrow( data, px, ox, oy, t.grids.rule.dx, t.grids.rule.dz, length, [ 0, 0, 0 ] );
	arrow( data, px, ox, oy, t.draw.swell[ 0 ], t.draw.swell[ 1 ], 0.75 * length, [ 30, 80, 230 ] );
	islandLabel( data, t );
	footLegend( data, px, m, [] );
	return { width: px, height: px, data };

}

function segment( data, px, ax, ay, bx, by, colour ) {

	const n = Math.ceil( Math.max( Math.abs( bx - ax ), Math.abs( by - ay ), 1 ) );
	for ( let j = 0; j <= n; j ++ ) {

		const x = Math.round( ax + ( bx - ax ) * j / n ), y = Math.round( ay + ( by - ay ) * j / n );
		for ( let a = 0; a < 2; a ++ ) for ( let b = 0; b < 2; b ++ ) if ( x + b >= 0 && y + a >= 0 && x + b < px && y + a < px ) data.set( colour, ( ( y + a ) * px + x + b ) * 3 );

	}

}

function arrow( data, px, x, y, dx, dz, length, colour ) {

	const ex = x + dx * length, ey = y + dz * length, head = Math.max( 6, 0.15 * length );
	segment( data, px, x, y, ex, ey, colour );
	for ( const a of [ 2.6, - 2.6 ] ) {

		const c = Math.cos( a ), s = Math.sin( a );
		segment( data, px, ex, ey, ex + ( dx * c - dz * s ) * head, ey + ( dx * s + dz * c ) * head, colour );

	}

}

// the tile's label: the size's letter, the seed and the recipe's first letter; red when the island
// failed a playability check
function islandLabel( data, t ) {

	label( data, Math.round( Math.sqrt( data.length / 3 ) ), `${ t.size[ 0 ].toUpperCase() }${ t.seed }${ t.shape.draw.recipe[ 0 ].toUpperCase() }`, t.checks.pass ? [ 0, 0, 0 ] : [ 220, 0, 0 ] );

}

// The legend along a tile's foot: colour swatches numbered from 1, then a scale bar (50 m, 20 m with
// --land).
function footLegend( data, px, m, swatches ) {

	const scale = px >= 800 ? 2 : 1, sw = 12 * scale, gap = 4 * scale, h = 10 * scale, x0 = 8, y0 = px - h - 14 * scale - 8;
	const metres = opts.land ? 20 : 50, bar = Math.round( metres / m ), name = `${ metres }M`;
	const put = ( x, y, c ) => { if ( x >= 0 && y >= 0 && x < px && y < px ) data.set( c, ( y * px + x ) * 3 ); };
	const sx = x0 + swatches.length * ( sw + gap ) + ( swatches.length ? 4 * scale : 0 ), w = sx - x0 + Math.max( bar, name.length * 4 * scale );
	for ( let y = y0 - 4; y < px - 4; y ++ ) for ( let x = x0 - 4; x < x0 + w + 4; x ++ ) put( x, y, [ 255, 255, 255 ] );
	swatches.forEach( ( colour, i ) => {

		const x1 = x0 + i * ( sw + gap ), c = colour.map( Math.round );
		for ( let y = 0; y < h; y ++ ) for ( let x = 0; x < sw; x ++ ) put( x1 + x, y0 + y, x === 0 || y === 0 || x === sw - 1 || y === h - 1 ? [ 60, 60, 60 ] : c );
		text( data, px, x1 + sw / 2 - 2 * scale, y0 + h + 3 * scale, String( i + 1 ), [ 0, 0, 0 ], scale );

	} );
	for ( let x = sx; x < sx + bar; x ++ ) for ( let y = 0; y < 3 * scale; y ++ ) put( x, y0 + 2 * scale + y, [ 0, 0, 0 ] );
	text( data, px, sx, y0 + h + 3 * scale, name, [ 0, 0, 0 ], scale );

}

// ------------------------------------------------------------------ the terrain's measures

// The waterline: the land distance's zero contour on a 1 m grid over the land's box, by marching
// squares, as closed lines of points every 1 m along them.
function waterlines( dist, b ) {

	const x0 = Math.floor( b.xMin ) - 4, z0 = Math.floor( b.zMin ) - 4, nx = Math.ceil( b.xMax ) + 4 - x0 + 1, nz = Math.ceil( b.zMax ) + 4 - z0 + 1;
	const v = new Float32Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) v[ j * nx + i ] = dist( x0 + i, z0 + j );
	// an edge's key: 2 k for the edge from node k to its right, 2 k + 1 to the node below
	const point = ( key ) => {

		const k = key >> 1, i = k % nx, j = ( k - i ) / nx, a = v[ k ], b = key & 1 ? v[ k + nx ] : v[ k + 1 ], s = a / ( a - b );
		return key & 1 ? [ x0 + i, z0 + j + s ] : [ x0 + i + s, z0 + j ];

	};
	const links = new Map();
	const link = ( a, b ) => { for ( const [ p, q ] of [ [ a, b ], [ b, a ] ] ) { if ( ! links.has( p ) ) links.set( p, [] ); links.get( p ).push( q ); } };
	for ( let j = 0; j < nz - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const k = j * nx + i, c = [ v[ k ], v[ k + 1 ], v[ k + nx + 1 ], v[ k + nx ] ].map( ( d ) => d <= 0 );
		// top, right, bottom, left
		const e = [ 2 * k, 2 * ( k + 1 ) + 1, 2 * ( k + nx ), 2 * k + 1 ], cut = [ c[ 0 ] !== c[ 1 ], c[ 1 ] !== c[ 2 ], c[ 3 ] !== c[ 2 ], c[ 0 ] !== c[ 3 ] ];
		const on = [ 0, 1, 2, 3 ].filter( ( n ) => cut[ n ] );
		if ( on.length === 2 ) link( e[ on[ 0 ] ], e[ on[ 1 ] ] );
		else if ( on.length === 4 ) {

			// a saddle: the centre's side decides which corners are cut off
			const centre = ( v[ k ] + v[ k + 1 ] + v[ k + nx + 1 ] + v[ k + nx ] ) / 4 <= 0;
			if ( centre === c[ 0 ] ) { link( e[ 0 ], e[ 1 ] ); link( e[ 2 ], e[ 3 ] ); } else { link( e[ 0 ], e[ 3 ] ); link( e[ 1 ], e[ 2 ] ); }

		}

	}
	const seen = new Set(), lines = [];
	for ( const start of links.keys() ) {

		if ( seen.has( start ) ) continue;
		const loop = [];
		let prev = - 1, cur = start;
		do {

			seen.add( cur ); loop.push( point( cur ) );
			const [ a, b ] = links.get( cur ), next = a !== prev ? a : b;
			prev = cur; cur = next;

		} while ( cur !== start && loop.length <= links.size );
		// resampled every 1 m along the closed line
		const pts = [];
		let along = 0, next = 0;
		for ( let n = 0; n < loop.length; n ++ ) {

			const [ ax, az ] = loop[ n ], [ bx, bz ] = loop[ ( n + 1 ) % loop.length ], l = Math.hypot( bx - ax, bz - az );
			while ( next <= along + l ) { const s = l > 0 ? ( next - along ) / l : 0; pts.push( [ ax + ( bx - ax ) * s, az + ( bz - az ) * s ] ); next += 1; }
			along += l;

		}
		if ( pts.length > 1 ) lines.push( pts );

	}
	return lines;

}

// the stretches of a closed line's samples (1 m apart) that pass `above`: their count and the
// lengths (m), longest first
function runsOf( values, above ) {

	const on = values.map( ( v ) => v > above ), n = on.length, first = on.indexOf( false );
	if ( first < 0 ) return [ n ];
	const lengths = [];
	let len = 0;
	for ( let j = 1; j <= n; j ++ ) {

		if ( on[ ( first + j ) % n ] ) len ++;
		else if ( len > 0 ) { lengths.push( len ); len = 0; }

	}
	return lengths.sort( ( a, b ) => b - a );

}

const pctOf = ( sorted, q ) => sorted.length ? sorted[ Math.min( sorted.length - 1, Math.floor( q * sorted.length ) ) ] : NaN;

// The terrain's measures (see the header), on a 0.5 m grid over the land's box and 82 m round it,
// and along the waterline.
function terrainMeasures( t ) {

	const G = 0.5, b = t.shape.land.bounds(), lim = TERRAIN_HALF - 4, out = 82;
	const x0 = Math.max( - lim, Math.floor( ( b.xMin - out ) / G ) * G ), z0 = Math.max( - lim, Math.floor( ( b.zMin - out ) / G ) * G );
	const nx = Math.floor( ( Math.min( lim, b.xMax + out ) - x0 ) / G ) + 1, nz = Math.floor( ( Math.min( lim, b.zMax + out ) - z0 ) / G ) + 1;
	const n = nx * nz, d = new Float32Array( n ), h = new Float32Array( n ), sandTop = new Float32Array( n ), meadow = new Float32Array( n ), plateau = new Float32Array( n );
	const beach = new Float32Array( n ), cliff = new Float32Array( n );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const k = j * nx + i, s = t.sample( x0 + i * G, z0 + j * G );
		d[ k ] = t.dist( x0 + i * G, z0 + j * G ); h[ k ] = s.height; sandTop[ k ] = s.sandTop; meadow[ k ] = s.meadow; plateau[ k ] = s.plateau;
		beach[ k ] = s.beach; cliff[ k ] = s.cliff;

	}
	let land = 0, flat = 0, cx = 0, cz = 0, shore = 0, beachSum = 0, cliffSum = 0;
	const surfaces = { turf: 0, bank: 0, rockFace: 0, drySand: 0, wetSand: 0 };
	const crease = { land: [], shore: [], sea: [] }, q = terrainSample();
	for ( let j = 1; j < nz - 1; j ++ ) for ( let i = 1; i < nx - 1; i ++ ) {

		const k = j * nx + i, x = x0 + i * G, z = z0 + j * G;
		if ( d[ k ] <= 0 ) {

			land ++; cx += x; cz += z;
			if ( h[ k ] > plateau[ k ] - 0.15 ) flat ++;
			q.height = h[ k ]; q.sandTop = sandTop[ k ]; q.meadow = meadow[ k ]; q.plateau = plateau[ k ];
			const name = surfaceOf( q, Math.hypot( h[ k + 1 ] - h[ k - 1 ], h[ k + nx ] - h[ k - nx ] ) / ( 2 * G ) );
			if ( name in surfaces ) surfaces[ name ] += G * G;

		}
		if ( Math.abs( d[ k ] ) < 0.25 ) { shore ++; beachSum += beach[ k ]; cliffSum += cliff[ k ]; }
		const zone = d[ k ] < - 1 ? crease.land : d[ k ] <= 1 ? crease.shore : d[ k ] < 80 ? crease.sea : null;
		if ( zone ) zone.push( Math.abs( h[ k + 1 ] - 2 * h[ k ] + h[ k - 1 ] ) / G, Math.abs( h[ k + nx ] - 2 * h[ k ] + h[ k - nx ] ) / G );

	}
	const creases = {};
	for ( const [ zone, list ] of Object.entries( crease ) ) {

		const sorted = Float64Array.from( list ).sort();
		creases[ zone ] = { p999: pctOf( sorted, 0.999 ), max: sorted.length ? sorted[ sorted.length - 1 ] : NaN };

	}
	// along the waterline: the beach's stretches, the band's width inland, the waterline's height
	const lines = waterlines( t.dist, b ), bands = [];
	let stretches = [], waterline = 0, never = 0;
	const onLine = [];
	const e = 0.25;
	for ( const pts of lines ) {

		const shares = [];
		for ( const [ x, z ] of pts ) {

			const s = t.sample( x, z );
			shares.push( s.beach );
			if ( Math.abs( t.dist( x, z ) ) < 0.05 ) { waterline = Math.max( waterline, Math.abs( s.height ) ); onLine.push( s.height ); }
			// inland along the distance's gradient until the ground comes within 0.15 m of the plateau
			let px = x, pz = z, reached = Infinity;
			for ( let step = 0.25; step <= 20; step += 0.25 ) {

				const gx = t.dist( px + e, pz ) - t.dist( px - e, pz ), gz = t.dist( px, pz + e ) - t.dist( px, pz - e ), g = Math.hypot( gx, gz ) || 1;
				px -= 0.25 * gx / g; pz -= 0.25 * gz / g;
				const s2 = t.sample( px, pz );
				if ( s2.height >= s2.plateau - 0.15 ) { reached = step; break; }

			}
			if ( reached === Infinity ) never ++;
			bands.push( reached );

		}
		stretches.push( ...runsOf( shares, 0.5 ) );

	}
	stretches = stretches.sort( ( a, b ) => b - a );
	const sortedBands = Float64Array.from( bands ).sort();
	return {
		flatShare: flat / land, centre: [ cx / land, cz / land ],
		coast: { beach: beachSum / shore, cliff: cliffSum / shore },
		lines: lines.length, coastLength: bands.length, beachRuns: stretches.length, beachStretches: stretches,
		band: { p50: pctOf( sortedBands, 0.5 ), p90: pctOf( sortedBands, 0.9 ), never },
		waterline, waterlineMedian: pctOf( Float64Array.from( onLine ).sort(), 0.5 ), waterlinePoints: onLine.length, crease: creases, surfaces,
	};

}

// ------------------------------------------------------------------ the run

function run() {

	const sheets = { tiles: [], relief: [], coast: [] }, index = [];
	const fx = ( v, n = 2 ) => Number.isFinite( v ) ? v.toFixed( n ) : '>20';
	for ( const size of opts.sizes ) for ( const seed of opts.seeds ) {

		const t = island( seed, size ), r = terrainMeasures( t );
		// (--resources: the world's placement on this island, the middle it keeps clear of and the game's start)
		const placed = opts.resources ? placeResources( seed, size ) : null;
		// the first candidate's failures (one more run of it when it was not kept)
		const firstFailed = failedChecks( t.candidate === 0 ? t.checks : candidate( candidateSeed( seed, 0 ), size ).checks );
		if ( ! opts.stats ) {

			const f = terrainFields( t, frameOf( t ), opts.px );
			const tile = drawSurfaces( t, f );
			if ( placed ) drawResources( tile, f, placed );
			sheets.tiles.push( tile ); sheets.relief.push( drawRelief( t, f ) ); sheets.coast.push( drawCoast( t, f, r.centre ) );
			writeFileSync( path.join( out, `${ size }-${ seed }.png` ), encodePng( tile ) );
			if ( opts.profiles > 0 ) {

				const colourAt = ( x, z ) => { const s = t.sample( x, z ); return kindColour( s.cliff, s.beach, Math.max( 0, 1 - s.beach - s.cliff ) ); };
				writeFileSync( path.join( out, `${ size }-${ seed }-profiles.png` ), encodePng( profiles( t.dist, t.at, opts.profiles, colourAt, opts.land ? PANELS.land : PANELS.wide ) ) );

			}

		}
		const rule = t.grids.rule, c = t.checks;
		const sea = floorMeasures( t, FRAME[ size ] * opts.frame ), reef = reefMeasures( t, FRAME[ size ] * opts.frame );
		const entry = {
			size, seed, recipe: t.shape.draw.recipe, candidate: t.candidate, tries: t.tries, draws: t.draws, checks: c, firstFailed, ms: Math.round( t.ms ),
			area: t.shape.area, R: t.grids.R, around: t.draw.around, bare: rule.length === 0, bay: rule.bay, beachDirection: [ rule.dx, rule.dz ], fraction: t.draw.fraction, ...r, sea, reef,
		};
		entry.kind = kindOf( entry );
		if ( placed ) {

			entry.outcrops = placed.measures;
			const o = placed.measures;
			console.log( `${ size } ${ seed } outcrops: ${ o.outcrops }, ${ o.blocks } blocks, ${ o.pieces } pieces, ${ o.units } units, the nearest ${ o.nearest.toFixed( 1 ) } m from the middle, the start ${ o.start.toFixed( 1 ) } m from it` );

		}
		index.push( entry );
		const k = r.crease;
		console.log( `${ size } ${ seed }: ${ entry.recipe }, candidate ${ t.candidate } of ${ t.tries } (drawn ${ t.draws } times), ${ c.pass ? 'pass' : 'FAIL' } (${ c.passed } checks passed); `
			+ `checks: flat land ${ c.flat.toFixed( 0 ) } m2, level ${ c.level.toFixed( 3 ) } m, pieces ${ c.pieces }, narrow ${ c.narrow.toFixed( 3 ) }, deep ${ c.deep.toFixed( 1 ) } m, radius ${ c.radius.toFixed( 1 ) } m, walks ${ c.walks }; generated in ${ entry.ms } ms` );
		console.log( `${ size } ${ seed } terrain: ${ entry.kind } island, area ${ entry.area.toFixed( 0 ) } m2, R ${ entry.R.toFixed( 1 ) } m, around ${ entry.around }, bare ${ entry.bare }, bay ${ entry.bay.toFixed( 2 ) }, beach toward (${ rule.dx.toFixed( 2 ) }, ${ rule.dz.toFixed( 2 ) }), fraction ${ entry.fraction.toFixed( 2 ) }; `
			+ `flat ${ r.flatShare.toFixed( 3 ) }, coast beach ${ r.coast.beach.toFixed( 2 ) } cliff ${ r.coast.cliff.toFixed( 2 ) }, beach stretches ${ r.beachRuns }${ r.beachRuns > 1 ? ' (MORE THAN ONE)' : '' } of ${ r.beachStretches.join( '+' ) || 0 } m in ${ r.coastLength } m (${ r.lines } line${ r.lines > 1 ? 's' : '' }), `
			+ `band 50th/90th ${ fx( r.band.p50 ) }/${ fx( r.band.p90 ) } m (${ r.band.never } never), waterline ${ r.waterline.toFixed( 3 ) } m (median height ${ r.waterlineMedian.toFixed( 3 ) } m over ${ r.waterlinePoints } points), `
			+ `crease 99.9th/max land ${ fx( k.land.p999 ) }/${ fx( k.land.max ) } shore ${ fx( k.shore.p999 ) }/${ fx( k.shore.max ) } sea ${ fx( k.sea.p999 ) }/${ fx( k.sea.max ) }; `
			+ `surfaces m2 ${ Object.entries( r.surfaces ).map( ( [ name, v ] ) => `${ name } ${ v.toFixed( 0 ) }` ).join( ', ' ) }` );
		console.log( `${ size } ${ seed } floor: ${ sea }` );
		console.log( `${ size } ${ seed } reef: ${ reef }` );

	}
	if ( ! opts.stats ) for ( const [ name, list ] of Object.entries( sheets ) ) writeFileSync( path.join( out, `${ name }.png` ), encodePng( tiled( list, opts.cols ) ) );
	writeFileSync( path.join( out, 'index.json' ), JSON.stringify( index, null, '\t' ) );
	const report = {};
	for ( const size of opts.sizes ) {

		const list = index.filter( ( e ) => e.size === size ), n = list.length, passed = list.filter( ( e ) => e.checks.pass );
		const flats = list.map( ( e ) => e.flatShare ), worst = ( zone, key ) => Math.max( ...list.map( ( e ) => e.crease[ zone ][ key ] ) );
		const firstFailures = { level: 0, pieces: 0, narrow: 0, fits: 0, deep: 0, walks: 0 };
		const flatLand = list.map( ( e ) => e.checks.flat );
		for ( const e of list ) for ( const name of e.firstFailed ) firstFailures[ name ] ++;
		// how many islands each recipe drew and how many of them passed (with --raw, each seed's own
		// first candidate: how often a recipe is drawn and how often it is playable)
		const recipes = {};
		for ( const e of list ) { const c = recipes[ e.recipe ] ??= { drawn: 0, passed: 0 }; c.drawn ++; if ( e.checks.pass ) c.passed ++; }
		const r = report[ size ] = {
			recipes,
			seeds: n, flat: { mean: flats.reduce( ( a, v ) => a + v, 0 ) / n, least: Math.min( ...flats ), most: Math.max( ...flats ) },
			flatLand: { mean: flatLand.reduce( ( a, v ) => a + v, 0 ) / n, least: Math.min( ...flatLand ), most: Math.max( ...flatLand ) },
			land: { mean: list.reduce( ( a, e ) => a + e.area, 0 ) / n, least: Math.min( ...list.map( ( e ) => e.area ) ), most: Math.max( ...list.map( ( e ) => e.area ) ) },
			kinds: kindCounts( list ), beachShare: list.reduce( ( a, e ) => a + e.coast.beach, 0 ) / n, moreThanOneBeach: list.filter( ( e ) => e.beachRuns > 1 ).map( ( e ) => e.seed ),
			worstWaterline: Math.max( ...list.map( ( e ) => e.waterline ) ),
			worstCrease: Object.fromEntries( [ 'land', 'shore', 'sea' ].map( ( zone ) => [ zone, { p999: worst( zone, 'p999' ), max: worst( zone, 'max' ) } ] ) ),
			pass: passed.length / n, firstPass: list.filter( ( e ) => e.firstFailed.length === 0 ).length / n,
			meanTries: list.reduce( ( a, e ) => a + e.tries, 0 ) / n, mostTries: Math.max( ...list.map( ( e ) => e.tries ) ),
			meanDraws: list.reduce( ( a, e ) => a + e.draws, 0 ) / n, mostDraws: Math.max( ...list.map( ( e ) => e.draws ) ),
			meanMs: Math.round( list.reduce( ( a, e ) => a + e.ms, 0 ) / n ), longestMs: Math.max( ...list.map( ( e ) => e.ms ) ),
			mostRadius: Math.max( 0, ...passed.map( ( e ) => e.checks.radius ) ), mostLevel: Math.max( 0, ...passed.map( ( e ) => e.checks.level ) ), firstFailures,
		};
		const w = r.worstCrease;
		console.log( `${ size }: flat land m2 mean ${ r.flatLand.mean.toFixed( 0 ) } least ${ r.flatLand.least.toFixed( 0 ) } most ${ r.flatLand.most.toFixed( 0 ) }; `
			+ `land m2 mean ${ r.land.mean.toFixed( 0 ) } least ${ r.land.least.toFixed( 0 ) } most ${ r.land.most.toFixed( 0 ) }; `
			+ `flat mean ${ r.flat.mean.toFixed( 3 ) } least ${ r.flat.least.toFixed( 3 ) } most ${ r.flat.most.toFixed( 3 ) }; beach share mean ${ r.beachShare.toFixed( 2 ) }; `
			+ `by kind ${ Object.entries( r.kinds ).map( ( [ name, v ] ) => `${ name } ${ v }` ).join( ', ' ) }; `
			+ `more than one beach stretch ${ r.moreThanOneBeach.join( ',' ) || 'none' }; worst waterline ${ r.worstWaterline.toFixed( 3 ) } m; `
			+ `worst crease 99.9th/max land ${ fx( w.land.p999 ) }/${ fx( w.land.max ) } shore ${ fx( w.shore.p999 ) }/${ fx( w.shore.max ) } sea ${ fx( w.sea.p999 ) }/${ fx( w.sea.max ) }` );
		console.log( `${ size }: ${ ( 100 * r.pass ).toFixed( 0 ) }% pass (first candidate ${ ( 100 * r.firstPass ).toFixed( 0 ) }%), candidates mean ${ r.meanTries.toFixed( 2 ) } most ${ r.mostTries }, draws to fit the flat land mean ${ r.meanDraws.toFixed( 2 ) } most ${ r.mostDraws }, `
			+ `time mean ${ r.meanMs } ms longest ${ r.longestMs } ms, farthest land ${ r.mostRadius.toFixed( 0 ) } m, roughest flat ${ r.mostLevel.toFixed( 3 ) } m; first-candidate failures ${ JSON.stringify( firstFailures ) }` );
		console.log( `${ size }: recipes (passed/drawn) ${ Object.entries( recipes ).map( ( [ name, c ] ) => `${ name } ${ c.passed }/${ c.drawn }` ).join( ', ' ) }` );

	}
	const all = kindCounts( index );
	report.all = { islands: index.length, kinds: all };
	console.log( `all sizes: ${ index.length } islands, by kind ${ Object.entries( all ).map( ( [ name, v ] ) => `${ name } ${ v } (${ ( 100 * v / Math.max( 1, index.length ) ).toFixed( 0 ) }%)` ).join( ', ' ) }` );
	writeFileSync( path.join( out, 'stats.json' ), JSON.stringify( report, null, '\t' ) );
	console.log( `wrote ${ path.relative( ROOT, out ) }/ (${ opts.stats ? '' : 'tiles.png, relief.png, coast.png, ' }${ index.length } islands, index.json, stats.json)` );

}

// The world's placement on the island of `seed` and `size` (WorldLand.ts `worldLand`), the land's
// middle, the game's start on it and the outcrops' measures (--resources).
function placeResources( seed, size ) {

	const w = worldLand( seed, size );
	setGroveLand( w.grids.terrain );
	const middle = middleOf(), start = islandRecordOf( w ).start, outcrops = w.placed.outcrops, stones = outcrops.flatMap( ( o ) => o.stones );
	return {
		roster: w.placed.resources, outcrops, middle, start,
		measures: {
			outcrops: outcrops.length, blocks: stones.filter( ( q ) => q.block ).length, pieces: stones.filter( ( q ) => ! q.block ).length,
			units: stones.reduce( ( n, q ) => n + q.units, 0 ), nearest: Math.min( ...outcrops.map( ( o ) => Math.hypot( o.x - middle.x, o.z - middle.z ) ) ), start: Math.hypot( start.x - middle.x, start.z - middle.z ),
		},
	};

}

// The roster over a surfaces tile (see the header: --resources).
function drawResources( tile, f, placed ) {

	const { px, m, x0, z0 } = f, data = tile.data;
	const put = ( x, y, c ) => { if ( x >= 0 && y >= 0 && x < px && y < px ) data.set( c, ( y * px + x ) * 3 ); };
	// a disc of radius `r` (m, at least a pixel) at ( x, z ), its rim `rim` when given
	const disc = ( x, z, r, c, rim = null ) => {

		const cx = ( x - x0 ) / m - 0.5, cy = ( z - z0 ) / m - 0.5, R = Math.max( 0.75, r / m );
		for ( let y = Math.floor( cy - R ); y <= Math.ceil( cy + R ); y ++ ) for ( let i = Math.floor( cx - R ); i <= Math.ceil( cx + R ); i ++ ) {

			const d = Math.hypot( i - cx, y - cy );
			if ( d <= R ) put( i, y, rim && d > R - 1 ? rim : c );

		}

	};
	const COLOUR = { pine: [ 20, 60, 30 ], palm: [ 30, 150, 140 ], shrub: [ 70, 170, 60 ] };
	for ( const r of placed.roster ) {

		if ( r.kind === 'bamboo' ) for ( const b of r.blocks ) disc( b.x, b.z, 0, [ 10, 70, 20 ] );
		else if ( COLOUR[ r.kind ] ) disc( r.x, r.z, r.kind === 'shrub' ? 0.6 : 1.2, COLOUR[ r.kind ] );

	}
	for ( const o of placed.outcrops ) for ( const q of o.stones ) disc( q.x, q.z, q.size / 2, [ 150, 150, 145 ], q.block ? [ 255, 255, 255 ] : null );
	const sx = Math.round( ( placed.middle.x - x0 ) / m - 0.5 ), sy = Math.round( ( placed.middle.z - z0 ) / m - 0.5 );
	for ( let k = - 4; k <= 4; k ++ ) { put( sx + k, sy, [ 220, 0, 0 ] ); put( sx, sy + k, [ 220, 0, 0 ] ); }
	// (the start: a ring of 5 pixels' radius)
	const wx = ( placed.start.x - x0 ) / m - 0.5, wy = ( placed.start.z - z0 ) / m - 0.5;
	for ( let a = 0; a < 64; a ++ ) put( Math.round( wx + 5 * Math.cos( a * Math.PI / 32 ) ), Math.round( wy + 5 * Math.sin( a * Math.PI / 32 ) ), [ 220, 0, 0 ] );

}

// The island's kind by its measured coast: rock all round (no beach stretch), sand all round (beach
// along at least 97% of the waterline: a round's end taper leaves a few metres) or beaches.
function kindOf( e ) {

	if ( e.beachRuns === 0 ) return 'rock';
	return e.beachStretches.reduce( ( a, v ) => a + v, 0 ) >= 0.97 * e.coastLength ? 'sand' : 'beaches';

}

// how many islands of each kind a list holds
function kindCounts( list ) {

	const c = { rock: 0, beaches: 0, sand: 0 };
	for ( const e of list ) c[ e.kind ] ++;
	return c;

}

run();
