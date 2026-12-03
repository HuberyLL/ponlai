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
//       [--px 400] [--out dir]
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
//
// What a tile shows. Every size has one frame (small 260 m, medium 340 m, large 480 m across,
// centred on the world's centre), so tiles of a size compare at one scale. The sea is blue, darker
// with depth (white lines at 2.5 m of depth and every 5 m from it); the land is shaded by height (contour lines at 0.25 m
// and every 0.5 m from it), the largest stretch of plateau (the playability check's flat land) bright green, the rest
// of the land dull green to brown. A band along the coast shows its kind: red a sea cliff, yellow a
// beach, purple a grass bank, mixed where the kinds grade into each other. A label in the tile's top
// left corner gives the size's letter and the seed; a red label marks an island that failed a check.
//
// Output: one PNG per island (<size>-<seed>.png) and all of them tiled (tiles.png), with
// index.json (per island: the seed, the candidate played, the recipe, the checks' measures and the
// generation's time) in the output folder; a line per island on stdout. With --stats: per size the
// share of seeds whose island passes every check, the share whose first candidate passes, the mean
// and most candidates drawn, the mean and longest generation time, the farthest land from the
// world's centre and the roughest flat (the level check's measure) over the islands that pass, and
// how often each check failed on a first candidate; written to stats.json.
//
// What a profile shows (--profiles, <size>-<seed>-profiles.png). Each ray from the world's centre is
// cut at its last coast crossing and drawn as height against the distance from that coast point, in
// the coast's kind's colour (as the band above), at true scale (no vertical exaggeration). The upper
// panel runs from 30 m inland to 170 m out (grid every 10 m across, 5 m up and down), the lower one
// the nearshore from 15 m inland to 60 m out (grid every 5 m and 1 m). The dashed white curve is a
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
import { heightAt } from '../../packages/island/world/Heights.ts';

const FRAME = { small: 130, medium: 170, large: 240 };
// the width of the coast's coloured band (m), about four pixels of a 400 px tile
const RING = { small: 3, medium: 4, large: 5 };

function parseArgs( argv ) {

	const o = { sizes: Object.keys( WORLD_SIZES ), seeds: null, raw: false, cols: 6, px: 400, out: null, stats: false, profiles: 0 };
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
		else usage( `unknown option ${ a }` );

	}
	for ( const s of o.sizes ) if ( ! isWorldSize( s ) ) usage( `unknown size ${ s } (small, medium, large)` );
	if ( ! ( o.cols >= 1 ) || ! ( o.px >= 64 ) ) usage( '--cols must be at least 1 and --px at least 64' );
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
		const tile = draw( made, size, opts.px );
		writeFileSync( path.join( out, `${ size }-${ seed }.png` ), encodePng( tile ) );
		if ( opts.profiles > 0 ) writeFileSync( path.join( out, `${ size }-${ seed }-profiles.png` ), encodePng( profiles( made, opts.profiles ) ) );
		tiles.push( tile );
		const c = made.checks;
		index.push( { size, seed, candidate: made.candidate, recipe: made.shape.draw.recipe, ms: Math.round( ms ), checks: c } );
		console.log( `${ size } ${ seed }: ${ made.shape.draw.recipe }, candidate ${ made.candidate }, ${ c.pass ? 'pass' : 'FAIL' }; flat ${ c.flatShare.toFixed( 2 ) }, level ${ c.level.toFixed( 3 ) } m, narrow ${ c.narrow.toFixed( 3 ) }, beach ${ c.beach.toFixed( 0 ) } m, cliff/beach/bank ${ c.shares.map( ( v ) => v.toFixed( 2 ) ).join( '/' ) }; ${ ms.toFixed( 0 ) } ms` );

	}
	const cols = Math.min( opts.cols, tiles.length ), rows = Math.ceil( tiles.length / cols ), px = opts.px, gap = 4;
	const width = cols * px + ( cols - 1 ) * gap, height = rows * px + ( rows - 1 ) * gap;
	const data = new Uint8Array( width * height * 3 ).fill( 255 );
	tiles.forEach( ( t, k ) => {

		const ox = ( k % cols ) * ( px + gap ), oy = Math.floor( k / cols ) * ( px + gap );
		for ( let y = 0; y < px; y ++ ) data.set( t.data.subarray( y * px * 3, ( y + 1 ) * px * 3 ), ( ( oy + y ) * width + ox ) * 3 );

	} );
	writeFileSync( path.join( out, 'tiles.png' ), encodePng( { width, height, data } ) );
	writeFileSync( path.join( out, 'index.json' ), JSON.stringify( index, null, '\t' ) );
	console.log( `wrote ${ path.relative( ROOT, out ) }/ (tiles.png, ${ tiles.length } islands, index.json)` );

}

const mix = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];
const KIND = { cliff: [ 210, 50, 40 ], beach: [ 250, 215, 70 ], bank: [ 150, 70, 200 ] };

function draw( made, size, px ) {

	const half = FRAME[ size ], m = half * 2 / px;
	const dist = made.land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } );
	const maps = {};
	measure( made.shape, made.coast, made.size, maps );
	const s = coastSample();
	const h = new Float32Array( px * px ), d = new Float32Array( px * px );
	const kinds = new Float32Array( px * px * 3 );
	for ( let y = 0; y < px; y ++ ) for ( let x = 0; x < px; x ++ ) {

		const wx = - half + ( x + 0.5 ) * m, wz = - half + ( y + 0.5 ) * m, k = y * px + x;
		const dd = dist.sample( wx, wz );
		sampleCoast( made.coast, wx, wz, s );
		d[ k ] = dd; h[ k ] = heightAt( dd, s, wx, wz );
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
		let c;
		if ( d[ k ] > 0 ) {

			const t = Math.sqrt( Math.min( 1, Math.max( 0, - h[ k ] ) / 50 ) );
			c = mix( [ 160, 220, 225 ], [ 12, 35, 85 ], t );

		} else {

			c = flatAt( wx, wz ) ? [ 120, 200, 90 ] : mix( [ 215, 200, 150 ], [ 95, 125, 75 ], Math.min( 1, Math.max( 0, h[ k ] / 2 ) ) );
			if ( h[ k ] > 2.3 ) c = mix( c, [ 120, 95, 70 ], Math.min( 1, ( h[ k ] - 2.3 ) / 1.5 ) );

		}
		// contours: 0.5 m on land, 5 m at sea, off the plateau's and the deep sea's level
		const step = d[ k ] > 0 ? 5 : 0.5, off = step / 2;
		const right = x + 1 < px ? k + 1 : k, down = y + 1 < px ? k + px : k;
		const level = band( h[ k ] + off, step );
		if ( level !== band( h[ right ] + off, step ) || level !== band( h[ down ] + off, step ) ) c = d[ k ] > 0 ? mix( c, [ 255, 255, 255 ], 0.45 ) : mix( c, [ 20, 30, 20 ], 0.55 );
		// the coast's kind, along the coast's first metres inland
		if ( d[ k ] <= 0 && d[ k ] > - RING[ size ] ) {

			const o = k * 3;
			c = [ 0, 1, 2 ].map( ( i ) => kinds[ o ] * KIND.cliff[ i ] + kinds[ o + 1 ] * KIND.beach[ i ] + kinds[ o + 2 ] * KIND.bank[ i ] );

		}
		data.set( c.map( Math.round ), k * 3 );

	}
	label( data, px, `${ size[ 0 ].toUpperCase() }${ made.seed }`, made.checks.pass ? [ 0, 0, 0 ] : [ 220, 0, 0 ] );
	return { width: px, height: px, data };

}

// ------------------------------------------------------------------ profiles

// the island's cross-sections along n rays from the world's centre, two panels at true scale
function profiles( made, n ) {

	const dist = made.land.signedDistance( { i0: 0, j0: 0, i1: LAND_N, j1: LAND_N } );
	const s = coastSample(), step = 0.25, reach = 260;
	const rays = [];
	for ( let r = 0; r < n; r ++ ) {

		const a = r / n * Math.PI * 2, ux = Math.cos( a ), uz = Math.sin( a );
		// the last coast crossing along the ray
		let cross = - 1, prev = dist.sample( 0, 0 );
		for ( let t = step; t < reach; t += step ) {

			const d = dist.sample( ux * t, uz * t );
			if ( prev <= 0 && d > 0 ) cross = t;
			prev = d;

		}
		if ( cross < 0 ) continue;
		sampleCoast( made.coast, ux * cross, uz * cross, s );
		const colour = [ 0, 1, 2 ].map( ( i ) => s.cliff * KIND.cliff[ i ] + s.beach * KIND.beach[ i ] + s.bank * KIND.bank[ i ] );
		const points = [];
		for ( let x = - 30; x <= 170; x += step ) {

			const t = cross + x, wx = ux * t, wz = uz * t;
			const d = dist.sample( wx, wz );
			sampleCoast( made.coast, wx, wz, s );
			points.push( [ x, heightAt( d, s, wx, wz ) ] );

		}
		rays.push( { colour, points } );

	}
	const dean = [];
	for ( let x = 0; x <= 170; x += step ) dean.push( [ x, - 0.1 * Math.cbrt( x * x ) ] );
	const panels = [
		{ x0: - 30, x1: 170, y0: - 54, y1: 6, gx: 10, gy: 5, ppm: 7 },
		{ x0: - 15, x1: 60, y0: - 11, y1: 4, gx: 5, gy: 1, ppm: 1400 / 75 },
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

// A 3 x 5 pixel font for the label, drawn three times larger.
const GLYPHS = {
	0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
	5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
	S: '111100111001111', M: '101111111101101', L: '100100100100111', '-': '000000111000000',
};
function label( data, px, text, colour ) {

	const scale = 3, x0 = 6, y0 = 6;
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
