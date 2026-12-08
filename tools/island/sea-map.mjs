// Draws the sea's life on a map from above: where each kind of the floor's life and the swimmers lies, over how the coast faces the swell.
//
// It answers "where does the sea's life lie, how far out does it reach, and does it follow the
// sea's conditions", from the layout itself rather than from a frame, where the water hides the
// deeper floor: a top-down map of the square the life is laid out in, out past the reef's bodies
// (packages/island/life/SeaHabitat.ts `reefBox`), north up, with
//   - the background: how much the coast near by faces the swell (`SeaHabitat.reefFacing`, dark
//     sheltered, pale facing it), the reef's bodies in brown and the land in grey
//   - a dot for every colony of the floor's life by kind (`FloorLife.places`), and a white point
//     for every swimmer at the scene time (`SeaLife.places`)
//   - the camera
// and prints the counts of each kind. It judges nothing. With `--half` it draws a window of the
// floor instead, to see how the colonies lie together (in stands, along the depths); `--kinds`
// keeps only some kinds on it. `--animals` keeps the animals alone: the floor's animals (no
// seagrass, weed or coral) and every swimmer, each kind in a hue of its own and the large ones
// larger, with each kind's count.
//
// With `--swimmers` it answers "where may each kind of swimmer go, and where do its groups swim"
// instead: a panel per kind of swimmer (half `--size` on a side) over the same background, with
// the water its course is made in tinted (SeaKinds.ts `course.water`: the kinds without a course,
// the whale shark and the jellies, have none), each of its groups' routes as a line (where it
// starts after a load or a jump), its home as a ring (a reef kind's home, where it shelters by
// night, as a square) with the reach it roams in dashed round it, and the panel's title
// giving the groups, the members, the clearance its routes keep from the water's edge and their
// least bend.
//
// With `--hours a-b` it answers "where do the fish spend their time, and is the shallows' water
// used evenly": it runs the sea's life afresh in the page from hour a to hour b by the census's
// clock (SeaMotion.ts `SeaLifeMotion`, the sun's elevation from sky/DayCycle.ts, as
// tools/island/verify-sea-life.mjs `--ecology` runs it), sampled every `--sample` scene seconds,
// and draws a panel for every kind together and one per kind (its water faint in its hue): the
// land grey, the shallows (the sea behind the reef's crest) teal over sand and brown over the reef's
// rock (SeaHabitat.ts `reefInside`), the sea past it dark, and each
// `--cell` square tinted by the share of samples a drawn fish of the panel's was in it, pale yellow
// seldom to red at FULL or more. Each panel's title gives the groups, the share of the shallows'
// cells visited and the fish's time by the shore's distance (BANDS); the counts printed add the
// shallows' area by the same bands. The panel of every kind outlines the census's squares of the
// shallows (EVEN_CELL), red where fish were in fewer than EVEN_LEAST of the samples, and its title
// gives the share that were not (the census counts the day's samples alone). It needs the dev
// server (the page imports the modules).
//
// With `--tracks a-b` it answers "how does a group of each kind move over the hours: does it roam,
// circle or hold one place": the same fresh run, and a panel per kind for one of its groups
// (`--group`, counted in the kind's own order) with the path its members' centre swam, sampled
// every `--sample` scene seconds (2), from blue at hour a through yellow to red at hour b, dashed
// where the group is not drawn (in its reef by night), a white dot at each hour. Each panel is
// zoomed to its path (at least TRACK_HALF on a side of the centre) over the same land, shallows and
// sea as `--hours`, with the kind's water faint; its title gives the window's width, the distance
// swum, how far the end lies from the start and the most the group strayed from its start.
//
// Usage:
//   node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1]
//     [--half m --centre x,z] [--kinds a,b | --animals | --swimmers all|a,b | --hours a-b [--cell 4] [--sample 10]
//     | --tracks a-b [--group 0] [--sample 2]]
//
// Options:
//   url          the server (default http://127.0.0.1:5190/, the dev server)
//   --q query    the page's query (default `paused&t=12&dpr=1`); the swimmers are placed at its time
//   --out file   the PNG (artifacts/captures/sea-map-<time>.png)
//   --size n     the map's side in pixels (1400)
//   --every n    draws every n-th colony (1)
//   --half m     draws the square of half width m metres round `--centre` (the whole laid-out
//                square if not given)
//   --centre x,z the window's centre in world metres (0,0)
//   --kinds a,b  draws only these kinds of the floor's life, by name (all); no swimmers then
//   --animals    draws the animals alone, each kind in its own hue (above)
//   --swimmers all|a,b  a panel per kind of swimmer, all or those whose names start so (above)
//   --hours a-b  where the fish swam from hour a to hour b (above; 8-16 is the day's light)
//   --cell m     --hours: the cells' side (4 m)
//   --sample s   --hours, --tracks: the scene seconds between samples (10, 2)
//   --tracks a-b one group's path per kind from hour a to hour b (above)
//   --group k    --tracks: which of each kind's groups (0, the first)
//
// It loads the page through tools/kit/probe.mjs (a shared slot of the GPU lock) and draws the map
// in the page, on a canvas of its own, from the page's debug handle (`P.floorLife`, `P.seaLife`).
// Exit codes: 0 drawn, 1 the page or the drawing failed, 2 a usage error.

import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'Usage: node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1] [--half m --centre x,z] [--kinds a,b | --animals | --swimmers all|a,b | --hours a-b [--cell 4] [--sample 10] | --tracks a-b [--group 0] [--sample 2]] (--help: the manual)';
// `--hours`: the census's clock (tools/island/verify-sea-life.mjs: scene time CENSUS_FROM at hour
// 0, CENSUS_DAY seconds a day), stepped FRAME seconds at a time from LEAD seconds before the first
// hour (a run's start lies on its route); the shore's distance bands (m); the share of samples
// drawn in full red; the census's squares of the shallows, their side, the share of the time a square
// has fish in by its standard, the margin round the reef's box its grid starts at and the floor the
// water it counts lies under (verify-sea-life EVEN_CELL, EVEN_LEAST, ECO_MARGIN, ECO_FLOOR)
const CENSUS_FROM = 600, CENSUS_DAY = 1440, FRAME = 0.25, LEAD = 60, BANDS = [ 10, 20, 40 ], FULL = 0.3;
const EVEN_CELL = 16, EVEN_LEAST = 0.25, EVEN_MARGIN = 20, EVEN_FLOOR = - 0.65;
// `--tracks`: the least half width of a panel's window (m)
const TRACK_HALF = 15;
const args = process.argv.slice( 2 );
const opt = { url: 'http://127.0.0.1:5190/', q: 'paused&t=12&dpr=1', out: '', size: 1400, every: 1, half: 0, centre: [ 0, 0 ], kinds: null, animals: false, swimmers: null, hours: null, tracks: null, group: 0, cell: 4, sample: 0 };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--q' ) opt.q = args[ ++ i ];
	else if ( a === '--out' ) opt.out = args[ ++ i ];
	else if ( a === '--size' ) opt.size = Number( args[ ++ i ] );
	else if ( a === '--every' ) opt.every = Number( args[ ++ i ] );
	else if ( a === '--half' ) opt.half = Number( args[ ++ i ] );
	else if ( a === '--centre' ) opt.centre = String( args[ ++ i ] ).split( ',' ).map( Number );
	else if ( a === '--kinds' ) opt.kinds = String( args[ ++ i ] ).split( ',' );
	else if ( a === '--animals' ) opt.animals = true;
	else if ( a === '--swimmers' ) opt.swimmers = String( args[ ++ i ] ).split( ',' );
	else if ( a === '--hours' ) opt.hours = String( args[ ++ i ] ).split( '-' ).map( Number );
	else if ( a === '--tracks' ) opt.tracks = String( args[ ++ i ] ).split( '-' ).map( Number );
	else if ( a === '--group' ) opt.group = Number( args[ ++ i ] );
	else if ( a === '--cell' ) opt.cell = Number( args[ ++ i ] );
	else if ( a === '--sample' ) opt.sample = Number( args[ ++ i ] );
	else if ( ! a.startsWith( '--' ) ) opt.url = a;
	else {

		console.error( `unknown option ${ a }\n${ USAGE }` );
		process.exit( 2 );

	}

}
if ( ! ( opt.size > 0 && opt.every >= 1 && opt.q !== undefined && opt.half >= 0 && opt.centre.length === 2 && opt.centre.every( Number.isFinite ) && [ opt.kinds, opt.animals, opt.swimmers, opt.hours, opt.tracks ].filter( Boolean ).length <= 1
	&& [ opt.hours, opt.tracks ].every( ( h ) => ! h || ( h.length === 2 && h[ 0 ] >= 0 && h[ 1 ] > h[ 0 ] && h[ 1 ] <= 24 ) )
	&& Number.isInteger( opt.group ) && opt.group >= 0 && opt.cell > 0 && opt.sample >= 0 ) ) {

	console.error( USAGE );
	process.exit( 2 );

}
opt.sample ||= opt.tracks ? 2 : 10;
const time = Number( new URLSearchParams( opt.q ).get( 't' ) ?? 12 );
const out = opt.out || path.join( 'artifacts', 'captures', `sea-map-${ Date.now() }.png` );

// The drawing, in the page: returns the PNG as a data URL and the counts.
const draw = `(async () => {
	const swimmers = ${ JSON.stringify( opt.swimmers ) }, tracks = ${ JSON.stringify( opt.tracks ) }, which = ${ opt.group }, TRACK_HALF = ${ TRACK_HALF };
	const hours = ${ JSON.stringify( opt.hours ) }, cellM = ${ opt.cell }, sample = ${ opt.sample };
	const FROM = ${ CENSUS_FROM }, DAY = ${ CENSUS_DAY }, FRAME = ${ FRAME }, LEAD = ${ LEAD }, BANDS = ${ JSON.stringify( BANDS ) }, FULL = ${ FULL };
	const EVEN_CELL = ${ EVEN_CELL }, EVEN_LEAST = ${ EVEN_LEAST }, EVEN_MARGIN = ${ EVEN_MARGIN }, EVEN_FLOOR = ${ EVEN_FLOOR }, JELLIES = 'moon jellies';
	const S = swimmers || hours || tracks ? Math.round( ${ opt.size } / 2 ) : ${ opt.size }, every = ${ opt.every }, time = ${ time }, half = ${ opt.half }, cx = ${ opt.centre[ 0 ] }, cz = ${ opt.centre[ 1 ] }, only = ${ JSON.stringify( opt.kinds ) }, animals = ${ opt.animals };
	const E = P.seaLife.habitat;
	const range = half > 0 ? half : Math.max( ...Object.values( E.reefBox ).map( Math.abs ), 120 ) + 10;
	const sc = S / ( 2 * range ), X = ( x ) => S / 2 + ( x - cx ) * sc, Y = ( z ) => S / 2 - ( z - cz ) * sc;
	const cell = half > 0 ? 2 * range / 280 : Math.max( 2, Math.round( 2 * range / 200 ) );
	const background = ( g ) => {
		for ( let z = cz - range; z < cz + range; z += cell ) for ( let x = cx - range; x < cx + range; x += cell ) {
			if ( E.coast( x, z ) < 0 ) g.fillStyle = '#5a5a5a';
			else if ( E.reefInside( x, z ) > 0 ) g.fillStyle = '#4a3a2a';
			else { const w = E.reefFacing( x, z ); g.fillStyle = 'rgb(' + Math.round( 12 + 40 * w ) + ',' + Math.round( 28 + 70 * w ) + ',' + Math.round( 48 + 110 * w ) + ')'; }
			g.fillRect( X( x ), Y( z + cell ), cell * sc + 1, cell * sc + 1 );
		}
	};
	const png = async ( c ) => {
		const blob = await c.convertToBlob( { type: 'image/png' } );
		const bytes = new Uint8Array( await blob.arrayBuffer() );
		let s = ''; for ( let k = 0; k < bytes.length; k += 32768 ) s += String.fromCharCode( ...bytes.subarray( k, k + 32768 ) );
		return btoa( s );
	};
	if ( tracks ) {
		// one group's path per kind over the hours: a fresh run of the sea's life (the census's clock),
		// its members' centre sampled every \`sample\` scene seconds
		const { SeaLifeMotion, nightShare } = await import( '/packages/island/life/SeaLife.ts' );
		const { sunElevationAt } = await import( '/packages/render/sky/DayCycle.ts' );
		const M = new SeaLifeMotion( E ), waters = M.kindWaters();
		const hourAt = ( t ) => 24 * ( t - FROM ) / DAY, t0 = FROM + tracks[ 0 ] / 24 * DAY, t1 = FROM + tracks[ 1 ] / 24 * DAY;
		// each kind's chosen group: its index among all the groups (the order groupPlaces keeps)
		const first = M.groupPlaces( t0 - LEAD ), picks = [];
		for ( const w of waters ) {
			const mine = first.map( ( g, i ) => g.name === w.name ? i : - 1 ).filter( ( i ) => i >= 0 );
			if ( mine.length ) picks.push( { name: w.name, water: w.water, index: mine[ Math.min( which, mine.length - 1 ) ], of: mine.length, members: first[ mine[ 0 ] ].xz.length / 2, path: [] } );
		}
		let next = t0;
		for ( let t = t0 - LEAD, k = 0; t <= t1; t += FRAME, k ++ ) {
			const e = sunElevationAt( hourAt( t ) % 24 );
			M.advance( t, nightShare( e ), e );
			if ( k % 200 === 0 ) await new Promise( ( r ) => setTimeout( r, 0 ) );
			if ( t < next ) continue;
			next += sample;
			const all = M.groupPlaces( t );
			for ( const p of picks ) {
				const g = all[ p.index ];
				let x = 0, z = 0; for ( let i = 0; i < g.xz.length; i += 2 ) { x += g.xz[ i ]; z += g.xz[ i + 1 ]; }
				p.path.push( { t, x: 2 * x / g.xz.length, z: 2 * z / g.xz.length, drawn: g.drawn } );
			}
		}
		const cols = 3, rows = Math.ceil( picks.length / cols ), T = 50;
		const sheet = new OffscreenCanvas( cols * S, rows * ( S + T ) ), g = sheet.getContext( '2d' );
		g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, sheet.width, sheet.height );
		// blue at the start, yellow halfway, red at the end
		const hueAt = ( f ) => f < 0.5 ? 'rgb(' + Math.round( 60 + 390 * f ) + ',' + Math.round( 140 + 180 * f ) + ',' + Math.round( 255 - 400 * f ) + ')' : 'rgb(255,' + Math.round( 230 - 400 * ( f - 0.5 ) ) + ',' + Math.round( 55 - 80 * ( f - 0.5 ) ) + ')';
		const out = {};
		picks.forEach( ( p, k ) => {
			const ox = ( k % cols ) * S, oy = Math.floor( k / cols ) * ( S + T ) + T, P0 = p.path[ 0 ], Pn = p.path.at( - 1 );
			const xs = p.path.map( ( q ) => q.x ), zs = p.path.map( ( q ) => q.z );
			const mx = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, mz = ( Math.min( ...zs ) + Math.max( ...zs ) ) / 2;
			const h = Math.max( TRACK_HALF, 0.55 * Math.max( Math.max( ...xs ) - Math.min( ...xs ), Math.max( ...zs ) - Math.min( ...zs ) ) );
			const s2 = S / ( 2 * h ), U = ( x ) => ( x - mx + h ) * s2, V = ( z ) => ( mz + h - z ) * s2, step = 2 * h / 160;
			g.save(); g.translate( ox, oy ); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
			for ( let z = mz - h; z < mz + h; z += step ) for ( let x = mx - h; x < mx + h; x += step ) {
				const d = E.coast( x, z ), sh = d > 0 && E.crest( x, z ) <= 0;
				g.fillStyle = d <= 0 ? '#5a5a5a' : sh ? ( E.reefInside( x, z ) > 0 ? '#5e4a36' : '#1f5a66' ) : '#0a1626';
				g.fillRect( U( x ), V( z + step ), step * s2 + 1, step * s2 + 1 );
				if ( d > 0 && p.water && p.water( x, z ) ) { g.fillStyle = '#ffffff'; g.globalAlpha = 0.12; g.fillRect( U( x ), V( z + step ), step * s2 + 1, step * s2 + 1 ); g.globalAlpha = 1; }
			}
			g.lineWidth = 2.5; g.lineCap = 'round';
			let swum = 0, far = 0;
			for ( let i = 1; i < p.path.length; i ++ ) {
				const a = p.path[ i - 1 ], b = p.path[ i ];
				swum += Math.hypot( b.x - a.x, b.z - a.z ); far = Math.max( far, Math.hypot( b.x - P0.x, b.z - P0.z ) );
				g.strokeStyle = hueAt( i / ( p.path.length - 1 ) ); g.setLineDash( b.drawn ? [] : [ 4, 5 ] );
				g.beginPath(); g.moveTo( U( a.x ), V( a.z ) ); g.lineTo( U( b.x ), V( b.z ) ); g.stroke();
			}
			g.setLineDash( [] ); g.fillStyle = '#ffffff';
			for ( let hr = Math.ceil( tracks[ 0 ] ); hr <= tracks[ 1 ]; hr ++ ) {
				const q = p.path.reduce( ( best, q ) => Math.abs( hourAt( q.t ) - hr ) < Math.abs( hourAt( best.t ) - hr ) ? q : best );
				g.beginPath(); g.arc( U( q.x ), V( q.z ), 3.5, 0, Math.PI * 2 ); g.fill();
				g.font = '13px sans-serif'; g.fillText( String( hr ), U( q.x ) + 6, V( q.z ) - 6 );
			}
			g.lineWidth = 2; g.strokeStyle = hueAt( 0 ); g.beginPath(); g.arc( U( P0.x ), V( P0.z ), 8, 0, Math.PI * 2 ); g.stroke();
			g.strokeStyle = hueAt( 1 ); g.strokeRect( U( Pn.x ) - 7, V( Pn.z ) - 7, 14, 14 );
			g.restore();
			const end = Math.hypot( Pn.x - P0.x, Pn.z - P0.z );
			out[ p.name ] = { group: Math.min( which, p.of - 1 ) + ' of ' + p.of, members: p.members, 'swum (m)': Math.round( swum ), 'end from start (m)': Math.round( end ), 'farthest from start (m)': Math.round( far ), 'window (m)': Math.round( 2 * h ) };
			g.font = '17px sans-serif'; g.fillStyle = '#ffffff';
			g.fillText( p.name + ': group ' + Math.min( which, p.of - 1 ) + ' of ' + p.of + ', ' + p.members + ' members; window ' + Math.round( 2 * h ) + ' m', ox + 10, oy - 28 );
			g.fillStyle = '#a0b0c8';
			g.fillText( 'swam ' + Math.round( swum ) + ' m; end ' + Math.round( end ) + ' m from start, farthest ' + Math.round( far ) + ' m', ox + 10, oy - 8 );
		} );
		out.hours = tracks.join( '-' ); out.samples = picks[ 0 ]?.path.length ?? 0;
		return { png: await png( sheet ), counts: out };
	}
	if ( hours ) {
		// where the fish swam over the hours: a fresh run of the sea's life (the census's clock), the
		// share of samples each cell held a drawn fish, for every kind together and per kind
		const { SeaLifeMotion, nightShare } = await import( '/packages/island/life/SeaLife.ts' );
		const { sunElevationAt } = await import( '/packages/render/sky/DayCycle.ts' );
		const M = new SeaLifeMotion( E ), waters = M.kindWaters(), names = waters.map( ( k ) => k.name );
		const n = Math.ceil( 2 * range / cellM ), N = n * n, at = ( x, z ) => {
			const i = Math.floor( ( x - cx + range ) / cellM ), j = Math.floor( ( z - cz + range ) / cellM );
			return i < 0 || j < 0 || i >= n || j >= n ? - 1 : j * n + i;
		};
		// the shallows: the sea behind the reef's crest; the coast's distance of each cell
		const shallow = new Uint8Array( N ), shore = new Float32Array( N ), rock = new Uint8Array( N );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {
			const x = cx - range + ( i + 0.5 ) * cellM, z = cz - range + ( j + 0.5 ) * cellM, d = E.coast( x, z );
			shore[ j * n + i ] = d;
			if ( d > 0 && E.crest( x, z ) <= 0 ) shallow[ j * n + i ] = 1;
			if ( E.reefInside( x, z ) > 0 ) rock[ j * n + i ] = 1;
		}
		const hourAt = ( t ) => 24 * ( t - FROM ) / DAY, t0 = FROM + hours[ 0 ] / 24 * DAY, t1 = FROM + hours[ 1 ] / 24 * DAY;
		const counts = names.map( () => new Uint32Array( N ) ), all = new Uint32Array( N ), seen = names.map( () => new Set() ), any = new Set();
		// the census's squares (EVEN_CELL a side from its grid's corner, the reef's box less its margin;
		// those half shallows or more) and the samples each held a fish (the jellies left out)
		const ex0 = E.reefBox.x0 - EVEN_MARGIN, ez0 = E.reefBox.z0 - EVEN_MARGIN;
		const en = Math.ceil( ( E.reefBox.x1 - E.reefBox.x0 + 2 * EVEN_MARGIN ) / EVEN_CELL ) + 1, em = Math.ceil( ( E.reefBox.z1 - E.reefBox.z0 + 2 * EVEN_MARGIN ) / EVEN_CELL ) + 1;
		const square = ( x, z ) => { const i = Math.floor( ( x - ex0 ) / EVEN_CELL ), j = Math.floor( ( z - ez0 ) / EVEN_CELL ); return i < 0 || j < 0 || i >= en || j >= em ? - 1 : j * en + i; };
		const squareShallows = new Uint32Array( en * em ), squareHits = new Uint32Array( en * em ), hitNow = new Set();
		for ( let z = ez0 + 1; z < ez0 + em * EVEN_CELL; z += 2 ) for ( let x = ex0 + 1; x < ex0 + en * EVEN_CELL; x += 2 ) if ( E.coast( x, z ) > 0 && E.crest( x, z ) <= 0 && E.floor( x, z ) < EVEN_FLOOR ) squareShallows[ square( x, z ) ] ++;
		let samples = 0, next = t0;
		for ( let t = t0 - LEAD, k = 0; t <= t1; t += FRAME, k ++ ) {
			const e = sunElevationAt( hourAt( t ) % 24 );
			M.advance( t, nightShare( e ), e );
			if ( k % 200 === 0 ) await new Promise( ( r ) => setTimeout( r, 0 ) );
			if ( t < next ) continue;
			next += sample; samples ++;
			seen.forEach( ( s ) => s.clear() ); any.clear(); hitNow.clear();
			for ( const g of M.groupPlaces( t ) ) {
				if ( ! g.drawn ) continue;
				const s = seen[ names.indexOf( g.name ) ];
				for ( let i = 0; i < g.xz.length; i += 2 ) {
					const c = at( g.xz[ i ], g.xz[ i + 1 ] ); if ( c >= 0 ) { s.add( c ); any.add( c ); }
					if ( g.name !== JELLIES ) { const q = square( g.xz[ i ], g.xz[ i + 1 ] ); if ( q >= 0 ) hitNow.add( q ); }
				}
			}
			seen.forEach( ( s, k ) => { for ( const c of s ) counts[ k ][ c ] ++; } );
			for ( const c of any ) all[ c ] ++;
			for ( const q of hitNow ) squareHits[ q ] ++;
		}
		// per map: the shallows visited, and the fish's time (cell-samples) and the shallows' area by the
		// coast's distance (BANDS)
		const band = ( d ) => { let b = 0; while ( b < BANDS.length && d >= BANDS[ b ] ) b ++; return b; };
		const area = new Array( BANDS.length + 1 ).fill( 0 );
		let shallows = 0;
		for ( let c = 0; c < N; c ++ ) if ( shallow[ c ] ) { shallows ++; area[ band( shore[ c ] ) ] ++; }
		const stats = ( h ) => {
			const time = new Array( BANDS.length + 1 ).fill( 0 );
			let visited = 0, total = 0;
			for ( let c = 0; c < N; c ++ ) if ( h[ c ] ) { time[ band( shore[ c ] ) ] += h[ c ]; total += h[ c ]; if ( shallow[ c ] ) visited ++; }
			return { visited: visited / shallows, time: time.map( ( v ) => v / Math.max( 1, total ) ) };
		};
		const bandNames = BANDS.map( ( b, k ) => ( k ? BANDS[ k - 1 ] : 0 ) + '-' + b ).concat( BANDS.at( - 1 ) + '+' );
		const pct = ( a ) => a.map( ( v ) => Math.round( 100 * v ) ).join( '/' );
		const base = new OffscreenCanvas( S, S ), bg = base.getContext( '2d' );
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {
			const c = j * n + i;
			bg.fillStyle = shore[ c ] <= 0 ? '#5a5a5a' : shallow[ c ] ? ( rock[ c ] ? '#5e4a36' : '#1f5a66' ) : '#0a1626';
			bg.fillRect( X( cx - range + i * cellM ), Y( cz - range + ( j + 1 ) * cellM ), cellM * sc + 1, cellM * sc + 1 );
		}
		const maps = [ { name: 'every kind', h: all, water: null, groups: M.groupPlaces( t1 ).length } ].concat( names.map( ( name, k ) => ( { name, h: counts[ k ], water: waters[ k ].water, groups: M.groupPlaces( t1 ).filter( ( g ) => g.name === name ).length } ) ) );
		const cols = 3, rows = Math.ceil( maps.length / cols ), T = 50, hues = [ '#ffffff', '#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#b8f2e6', '#ff9f1c', '#c77dff', '#90be6d', '#ffafcc', '#a0c4ff' ];
		const sheet = new OffscreenCanvas( cols * S, rows * ( S + T ) ), g = sheet.getContext( '2d' );
		g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, sheet.width, sheet.height );
		const out = {};
		maps.forEach( ( m, k ) => {
			const ox = ( k % cols ) * S, oy = Math.floor( k / cols ) * ( S + T ) + T;
			g.save(); g.translate( ox, oy ); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
			g.drawImage( base, 0, 0 );
			if ( m.water ) {
				// the kind's water, faint
				g.fillStyle = hues[ k % hues.length ]; g.globalAlpha = 0.25;
				for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {
					const x = cx - range + ( i + 0.5 ) * cellM, z = cz - range + ( j + 0.5 ) * cellM;
					if ( shore[ j * n + i ] > 0 && m.water( x, z ) ) g.fillRect( X( x - cellM / 2 ), Y( z + cellM / 2 ), cellM * sc + 1, cellM * sc + 1 );
				}
			}
			// the share of samples a fish was in the cell: pale yellow seldom, red at FULL or more
			for ( let c = 0; c < N; c ++ ) {
				if ( ! m.h[ c ] ) continue;
				const v = Math.min( 1, Math.sqrt( m.h[ c ] / samples / FULL ) ), i = c % n, j = ( c - i ) / n;
				g.globalAlpha = 0.45 + 0.55 * v;
				g.fillStyle = 'rgb(255,' + Math.round( 235 - 185 * v ) + ',' + Math.round( 120 - 90 * v ) + ')';
				g.fillRect( X( cx - range + i * cellM ), Y( cz - range + ( j + 1 ) * cellM ), cellM * sc + 1, cellM * sc + 1 );
			}
			g.globalAlpha = 1;
			// every kind's: the census's squares, outlined pale where fish were in EVEN_LEAST of the
			// samples or more, red where fewer
			let squares = 0, full = 0;
			if ( k === 0 ) for ( let q = 0; q < en * em; q ++ ) {
				if ( squareShallows[ q ] < ( EVEN_CELL / 2 ) ** 2 / 2 ) continue;
				const i = q % en, j = ( q - i ) / en, ok = squareHits[ q ] / samples >= EVEN_LEAST;
				squares ++; if ( ok ) full ++;
				g.strokeStyle = ok ? 'rgba(200,240,255,0.45)' : '#ff2a2a'; g.lineWidth = ok ? 1 : 3;
				g.strokeRect( X( ex0 + i * EVEN_CELL ) + 1.5, Y( ez0 + ( j + 1 ) * EVEN_CELL ) + 1.5, EVEN_CELL * sc - 3, EVEN_CELL * sc - 3 );
			}
			g.restore();
			const s = stats( m.h );
			out[ m.name ] = { groups: m.groups, visited: Math.round( 100 * s.visited ), time: pct( s.time ) };
			if ( k === 0 ) out.squares = { squares, withFish: Math.round( 100 * full / Math.max( 1, squares ) ) };
			g.font = '17px sans-serif'; g.fillStyle = hues[ k % hues.length ];
			g.fillText( m.name + ': ' + m.groups + ' groups; ' + ( k === 0 ? Math.round( 100 * full / Math.max( 1, squares ) ) + ' % of ' + squares + ' squares (' + EVEN_CELL + ' m) with fish ' + EVEN_LEAST * 100 + ' % of the time or more; red: less' : Math.round( 100 * s.visited ) + ' % of the shallows visited' ), ox + 10, oy - 28 );
			g.fillStyle = '#a0b0c8';
			g.fillText( 'time by shore distance ' + bandNames.join( ', ' ) + ' m: ' + pct( s.time ) + ' %', ox + 10, oy - 8 );
		} );
		out[ 'the shallows by shore distance (area %)' ] = pct( area.map( ( v ) => v / shallows ) );
		out.samples = samples;
		return { png: await png( sheet ), counts: out };
	}
	if ( swimmers ) {
		// a panel per kind of swimmer: its course's water, its groups' routes and homes
		const L = P.seaLife, kinds = L.kinds.filter( ( K ) => swimmers[ 0 ] === 'all' || swimmers.some( ( o ) => K.name.startsWith( o ) ) );
		const base = new OffscreenCanvas( S, S ); background( base.getContext( '2d' ) );
		const hues = [ '#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#b8f2e6', '#ff9f1c', '#c77dff', '#90be6d', '#f8f9fa', '#ffafcc', '#a0c4ff' ];
		const panels = kinds.length + 1, cols = Math.min( 3, panels ), rows = Math.ceil( panels / cols ), T = 44;
		const c = new OffscreenCanvas( cols * S, rows * ( S + T ) ), g = c.getContext( '2d' );
		g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, c.width, c.height );
		const q = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 }, counts = {};
		{
			// every kind together: the census's shallows (behind the crest, the floor under EVEN_FLOOR)
			// teal where some group may come (its kind's water, within its reach of its home: the
			// kinds with ways; the rest, within REACHED of a route), orange where some kind's water
			// lies but no group's reach, red where no kind's water lies (the jellies left out, as the
			// census leaves them)
			const REACHED = 4, w = cell / 2;
			const own = L.kinds.filter( ( K ) => K.course && K.name !== JELLIES ).map( ( K ) => {
				const course = K.course.water( E ), mine = L.groups.filter( ( h ) => h.kind === K );
				const homes = K.ways ? mine.filter( ( h ) => h.home ).map( ( h ) => h.home ) : [];
				const reach = K.ways ? Math.max( K.ways.range, K.ways.roam ?? 0 ) : 0, points = [];
				if ( ! K.ways ) for ( const h of mine ) for ( let s = 0; s <= h.path.length; s += 2 ) { h.path.at( s, q ); points.push( { x: q.x, z: q.z } ); }
				return { water: ( x, z ) => E.coast( x, z ) >= 0 && course( x, z ), near: ( x, z ) => homes.some( ( o ) => Math.hypot( x - o.x, z - o.z ) <= reach ) || points.some( ( o ) => Math.hypot( x - o.x, z - o.z ) <= REACHED ) };
			} );
			const ex0 = E.reefBox.x0 - EVEN_MARGIN, ez0 = E.reefBox.z0 - EVEN_MARGIN;
			const en = Math.ceil( ( E.reefBox.x1 - E.reefBox.x0 + 2 * EVEN_MARGIN ) / EVEN_CELL ) + 1, em = Math.ceil( ( E.reefBox.z1 - E.reefBox.z0 + 2 * EVEN_MARGIN ) / EVEN_CELL ) + 1;
			const square = ( x, z ) => { const i = Math.floor( ( x - ex0 ) / EVEN_CELL ), j = Math.floor( ( z - ez0 ) / EVEN_CELL ); return i < 0 || j < 0 || i >= en || j >= em ? - 1 : j * en + i; };
			const sqAll = new Uint32Array( en * em ), sqNear = new Uint32Array( en * em );
			const depths = [ - 1, - 2, - 5 ], depthNames = [ '0-1', '1-2', '2-5', '5+' ], shoreNames = [ '0-10', '10-20', '20-40', '40+' ];
			const band = ( v, edges ) => { let b = 0; while ( b < edges.length && v < edges[ b ] ) b ++; return b; };
			const area = { shallows: 0, near: 0, water: 0, none: 0 }, noneByDepth = [ 0, 0, 0, 0 ], noneByShore = [ 0, 0, 0, 0 ], farByShore = [ 0, 0, 0, 0 ];
			g.save(); g.translate( 0, T ); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
			g.drawImage( base, 0, 0 );
			for ( let z = cz - range; z < cz + range; z += w ) for ( let x = cx - range; x < cx + range; x += w ) {
				const d = E.coast( x, z ), f = E.floor( x, z );
				if ( ! ( d > 0 && E.crest( x, z ) <= 0 && f < EVEN_FLOOR ) ) continue;
				const inWater = own.filter( ( o ) => o.water( x, z ) ), near = inWater.some( ( o ) => o.near( x, z ) ), a = w * w, sq = square( x, z );
				area.shallows += a;
				if ( sq >= 0 ) { sqAll[ sq ] ++; if ( near ) sqNear[ sq ] ++; }
				const sb = d < 10 ? 0 : d < 20 ? 1 : d < 40 ? 2 : 3;
				if ( near ) { area.near += a; g.fillStyle = '#2ec4b6'; g.globalAlpha = 0.55; }
				else if ( inWater.length ) { area.water += a; farByShore[ sb ] += a; g.fillStyle = '#ff9f1c'; g.globalAlpha = 0.85; }
				else { area.none += a; noneByDepth[ band( f, depths ) ] += a; noneByShore[ sb ] += a; g.fillStyle = '#ff3b3b'; g.globalAlpha = 0.85; }
				g.fillRect( X( x ), Y( z + w ), w * sc + 1, w * sc + 1 );
			}
			g.globalAlpha = 1; g.restore();
			const pct = ( v ) => Math.round( 100 * v / Math.max( 1, area.shallows ) );
			let squares = 0, reached = 0;
			for ( let k = 0; k < en * em; k ++ ) if ( 2 * sqAll[ k ] * w * w >= EVEN_CELL * EVEN_CELL ) { squares ++; if ( sqNear[ k ] * 2 >= sqAll[ k ] ) reached ++; }
			counts[ 'every kind' ] = {
				'shallows (m2)': Math.round( area.shallows ), 'reached %': pct( area.near ), 'water out of reach %': pct( area.water ), "no kind's water %": pct( area.none ),
				'no water by floor depth (m, % of the shallows)': Object.fromEntries( depthNames.map( ( n, b ) => [ n, pct( noneByDepth[ b ] ) ] ) ),
				'no water by shore distance (m, %)': Object.fromEntries( shoreNames.map( ( n, b ) => [ n, pct( noneByShore[ b ] ) ] ) ),
				'out of reach by shore distance (m, %)': Object.fromEntries( shoreNames.map( ( n, b ) => [ n, pct( farByShore[ b ] ) ] ) ),
				'census squares half reached or more': reached + ' of ' + squares,
			};
			g.font = '17px sans-serif'; g.fillStyle = '#ffffff';
			g.fillText( 'every kind: ' + pct( area.near ) + ' % of the shallows reached, ' + pct( area.water ) + ' % out of reach, ' + pct( area.none ) + ' % in no water', 10, T - 24 );
			g.fillStyle = '#a0b0c8';
			g.fillText( 'teal reached, orange water out of reach, red in no kind of water; squares ' + reached + ' of ' + squares, 10, T - 6 );
		}
		kinds.forEach( ( K, k0 ) => {
			const k = k0 + 1, ox = ( k % cols ) * S, oy = Math.floor( k / cols ) * ( S + T ) + T, hue = hues[ k0 % hues.length ];
			const mine = L.groups.filter( ( h ) => h.kind === K );
			g.save(); g.translate( ox, oy ); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
			g.drawImage( base, 0, 0 );
			if ( K.course ) {
				// faint: the kind's water in the sea; strong: what is left of it clear of its edge by the
				// clearance (probed on a ring of 8), where a route may run
				const course = K.course.water( E ), water = ( x, z ) => E.coast( x, z ) >= 0 && course( x, z ), w = cell / 2, need = mine[ 0 ]?.need ?? 0;
				g.fillStyle = hue;
				for ( let z = cz - range; z < cz + range; z += w ) for ( let x = cx - range; x < cx + range; x += w ) {
					if ( ! water( x, z ) ) continue;
					let clear = true;
					for ( let k = 0; k < 8 && clear; k ++ ) clear = water( x + need * Math.cos( k * Math.PI / 4 ), z + need * Math.sin( k * Math.PI / 4 ) );
					g.globalAlpha = clear ? 0.6 : 0.22;
					g.fillRect( X( x ), Y( z + w ), w * sc + 1, w * sc + 1 );
				}
				g.globalAlpha = 1;
			}
			g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
			for ( const h of mine ) {
				g.beginPath();
				for ( let s = 0; s <= h.path.length; s += 0.5 ) { h.path.at( s, q ); if ( s === 0 ) g.moveTo( X( q.x ), Y( q.z ) ); else g.lineTo( X( q.x ), Y( q.z ) ); }
				g.stroke();
				if ( h.home ) {
					g.strokeStyle = hue; g.lineWidth = 2;
					if ( h.home.reef && K.night === 'shelter' ) g.strokeRect( X( h.home.x ) - 5, Y( h.home.z ) - 5, 10, 10 );
					else { g.beginPath(); g.arc( X( h.home.x ), Y( h.home.z ), 5, 0, Math.PI * 2 ); g.stroke(); }
					if ( K.ways ) {
						// dashed: the reach it roams in round its home
						g.lineWidth = 1; g.setLineDash( [ 4, 4 ] ); g.beginPath();
						g.arc( X( h.home.x ), Y( h.home.z ), Math.max( K.ways.range, K.ways.roam ?? 0 ) * sc, 0, Math.PI * 2 ); g.stroke();
						g.setLineDash( [] );
					}
					g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
				}
			}
			g.restore();
			const members = mine.reduce( ( n, h ) => n + h.members.length, 0 );
			counts[ K.name ] = { groups: mine.length, members };
			g.font = '17px sans-serif'; g.fillStyle = hue;
			g.fillText( K.name + ': ' + mine.length + ( mine.length === 1 ? ' group, ' : ' groups, ' ) + members + ( members === 1 ? ' member' : ' members' ), ox + 10, oy - 24 );
			g.fillStyle = '#a0b0c8';
			g.fillText( mine[ 0 ]?.need !== undefined ? 'clear of the edge ' + mine[ 0 ].need.toFixed( 2 ) + ' m, least bend ' + mine[ 0 ].least.toFixed( 2 ) + ' m' + ( K.night ? ', by night: ' + K.night : '' ) : 'no course: its own route' + ( K.night ? ', by night: ' + K.night : '' ), ox + 10, oy - 6 );
		} );
		return { png: await png( c ), counts };
	}
	const floor = P.floorLife.places( every ), swim = P.seaLife.places( time );
	const c = new OffscreenCanvas( S + 360, S ), g = c.getContext( '2d' );
	g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, S + 360, S );
	background( g );
	const colours = { enhalus: '#3cc85a', 'table coral': '#4fd1c5', 'branching coral': '#c878aa', sargassum: '#e0b030' };
	// (--animals: each kind of animal its own hue, the floor's and the swimmers'; the large swimmers
	// drawn larger)
	const plants = Object.keys( colours ), hues = { 'giant clams': '#ffffff', 'sea cucumbers': '#ff9e7a', 'sea stars': '#ff5ca8', 'horned sea stars': '#ffd6a5', 'green chromis': '#7cf29a', parrotfish: '#2ec4ff', mullet: '#c0c8d8', silversides: '#c77dff', fusiliers: '#ff3b5c', 'moon jellies': '#ffe066', 'green turtles': '#00c49a', 'eagle rays': '#ff8c00', 'whale shark': '#a0e7ff', 'blacktip sharks': '#4361ee', 'giant trevally': '#ff4dff' };
	const spare = [ '#e9ff70', '#8ecae6', '#f7aef8', '#b5e48c' ], hueOf = {};
	if ( animals ) [ ...Object.keys( floor ).filter( ( k ) => ! plants.includes( k ) ), ...Object.keys( swim ) ].forEach( ( k, i ) => { hueOf[ k ] = hues[ k ] ?? spare[ i % spare.length ]; } );
	g.save(); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
	const dot = Math.max( 2.4, 0.25 * sc );
	for ( const [ kind, list ] of Object.entries( floor ) ) {
		if ( only && ! only.includes( kind ) ) continue;
		if ( animals && plants.includes( kind ) ) continue;
		g.fillStyle = animals ? hueOf[ kind ] : colours[ kind ] ?? '#ffffff';
		for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ) - dot / 2, Y( list[ k + 1 ] ) - dot / 2, dot, dot );
	}
	g.fillStyle = '#ffffff';
	if ( animals ) for ( const [ kind, list ] of Object.entries( swim ) ) {
		const K = P.seaLife.kinds.find( ( K ) => K.name === kind ), d = ! K || K.scale[ 1 ] <= 1 ? 2.5 : K.scale[ 1 ] > 5 ? 13 : 8;
		g.fillStyle = hueOf[ kind ];
		for ( let k = 0; k < list.length; k += 2 ) { g.beginPath(); g.arc( X( list[ k ] ), Y( list[ k + 1 ] ), d / 2, 0, Math.PI * 2 ); g.fill(); }
	} else if ( ! only ) for ( const list of Object.values( swim ) ) for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ), Y( list[ k + 1 ] ), 1, 1 );
	const cam = P.camera.position;
	if ( animals ) { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.arc( X( cam.x ), Y( cam.z ), 8, 0, Math.PI * 2 ); g.stroke(); }
	else { g.fillStyle = '#ffe000'; g.beginPath(); g.arc( X( cam.x ), Y( cam.z ), 6, 0, Math.PI * 2 ); g.fill(); }
	g.restore();
	g.font = '18px sans-serif'; let y = 30;
	const counts = animals
		? Object.fromEntries( Object.keys( hueOf ).map( ( k ) => [ k, ( floor[ k ] ?? swim[ k ] ).length / 2 ] ) )
		: { ...P.floorLife.counts(), 'reef homes': E.heads.length, swimmers: Object.values( P.seaLife.counts() ).reduce( ( a, b ) => a + b, 0 ) };
	for ( const [ kind, n ] of Object.entries( counts ) ) {
		g.fillStyle = animals ? hueOf[ kind ] : colours[ kind ] ?? '#ffffff'; g.fillRect( S + 20, y - 12, 14, 14 );
		g.fillStyle = '#e0e0e0'; g.fillText( kind + '  ' + n, S + 44, y ); y += 28;
	}
	g.fillStyle = '#a0b0c8';
	for ( const line of [ '', 'background: the coast facing the swell', '(dark sheltered, pale facing), reef brown, land grey', ...( animals ? [ 'white ring: the camera', 'large dots: the swimmers over 1 m' ] : [ 'yellow: the camera' ] ), 'half width ' + Math.round( range ) + ' m' ] ) { g.fillText( line, S + 20, y ); y += 24; }
	return { png: await png( c ), counts };
})()`;

const probe = spawnSync( process.execPath, [ 'tools/kit/probe.mjs', opt.url, '--q', opt.q, '--timeout', opt.hours || opt.tracks ? '900000' : '240000', '--frames', '3', '--eval', draw ], { encoding: 'utf8', maxBuffer: 1 << 28 } );
let report;
try {

	report = JSON.parse( probe.stdout );

} catch {

	console.error( probe.stdout?.slice( 0, 2000 ), probe.stderr?.slice( 0, 2000 ) );
	process.exit( 1 );

}
const steps = report.queries?.[ 0 ]?.steps ?? [];
const value = steps.find( ( s ) => s.eval )?.value;
if ( ! value?.png ) {

	console.error( JSON.stringify( report.queries?.[ 0 ]?.errors ?? report, null, 1 ).slice( 0, 2000 ), JSON.stringify( steps.map( ( s ) => ( { ...s, eval: undefined } ) ) ).slice( 0, 2000 ) );
	process.exit( 1 );

}
mkdirSync( path.dirname( out ), { recursive: true } );
writeFileSync( out, Buffer.from( value.png, 'base64' ) );
console.log( out );
console.log( JSON.stringify( value.counts ) );
