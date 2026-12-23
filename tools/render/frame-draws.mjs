// Counts what a frame draws at a view: triangles, instances and draws by pass and by kind of thing.
//
// It answers "what makes this frame heavy, and what did my change add to it" with counts, so it does
// not need the GPU alone: other pages may render beside it. Every draw of the settled view is counted
// where three.js hands it to the GPU (`watchDraws`, assemble/SceneHandles.ts), the draws whose counts live on the GPU (the
// culled plants', the meadow's) by reading their arguments back after the frame, which
// `renderer.info` leaves out. A pass is the frame graph's, or the shadow map drawn outside it; a kind
// is the object's name without its numbers. It also times the way to the view: the seconds and the
// frames from the scene jump to the settled picture, which every picture of the scene costs. The
// table is a frame that draws every pass; a resting one keeps some (post/HeldDraws.ts), and its
// total stands beside.
//
// Usage:
//   node tools/render/frame-draws.mjs [url] [--views a,b] [--view "name:query[::js]"]... [--views-file f.json] [options]
//   node tools/render/frame-draws.mjs http://127.0.0.1:5190/ --view "first:seed=4&size=large&weather=fair&hour=12"
//   node tools/render/frame-draws.mjs --compare before.json after.json
//
// Options:
//   url              the server (default http://127.0.0.1:5190/)
//   --views, --view, --views-file   the views, as tools/kit/parity/capture-set.mjs takes them
//   --q "extra"      options for every view (`tune=...`, `quality=high`)
//   --size WxH@dpr   the page (1920x1080@1)
//   --frames n       settled frames counted (4); a pass drawn in some of them shows its share
//   --top n          kinds listed for each view (40)
//   --by pass|kind   how the table is grouped (pass)
//   --times          the GPU time of each pass too (`?profile`); on a busy machine only their shares mean
//                    anything (tools/render/profile-frame.mjs measures a change of time)
//   --script         the page's functions with the most time of their own, over 30 frames after the count
//   --memory         the page's GPU textures and buffers, and the arrays its geometries keep
//   --json file      writes every row there; --compare reads two such files and prints what changed
//
// Triangles are those submitted: the vertex stage runs for each, seen or not. A paused page draws the
// same passes as a running one but for the clouds' march; what runs once in many frames (the sky's
// bakes, the refracted sun) may be missing from the frames counted.
//
// Lock: a shared slot of the GPU lock and one of the machine's open pages. Cost: a page load, then a
// jump and a rest per view.
// Exit codes: 0 counted, 1 a view failed, 2 a usage error.
import '../kit/help.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { startCpuProfile } from '../kit/cpuprofile.mjs';
import PROJECT from '../project.mjs';

const USAGE = 'usage: node tools/render/frame-draws.mjs [url] [--views a,b] [--view "name:query[::js]"]... [--views-file f] [--q extra] [--size WxH@dpr] [--frames n] [--top n] [--by pass|kind] [--times] [--script] [--memory] [--json f] | --compare a.json b.json (--help: the manual)';
const usage = ( why ) => {

	console.error( `${ why }\n${ USAGE }` );
	process.exit( 2 );

};
const argv = process.argv.slice( 2 ), o = { view: [], size: '1920x1080@1', frames: '4', top: '40', by: 'pass', q: '' };
let url = PROJECT.url;
for ( let i = 0; i < argv.length; i ++ ) {

	const a = argv[ i ];
	if ( ! a.startsWith( '--' ) ) { url = a; continue; }
	const k = a.slice( 2 );
	if ( k === 'times' || k === 'memory' || k === 'script' ) o[ k ] = true;
	else if ( k === 'compare' ) o.compare = [ argv[ ++ i ], argv[ ++ i ] ];
	else if ( k === 'view' ) o.view.push( argv[ ++ i ] );
	else if ( [ 'views', 'views-file', 'q', 'size', 'frames', 'top', 'by', 'json' ].includes( k ) ) o[ k ] = argv[ ++ i ];
	else usage( `unknown option ${ a }` );

}
const size = o.size?.match( /^(\d+)x(\d+)(?:@([\d.]+))?$/ );
if ( ! size || ! ( Number( o.frames ) > 0 ) || ! [ 'pass', 'kind' ].includes( o.by ) ) usage( 'bad option' );

const n = ( v ) => v >= 1e6 ? `${ ( v / 1e6 ).toFixed( v >= 1e7 ? 1 : 2 ) } M` : v >= 1e4 ? `${ ( v / 1e3 ).toFixed( 0 ) } k` : v >= 100 ? v.toFixed( 0 ) : `${ Math.round( v * 10 ) / 10 }`;
const sumBy = ( rows, key ) => {

	const out = new Map();
	for ( const r of rows ) {

		const k = key( r ), s = out.get( k ) ?? { key: k, draws: 0, instances: 0, triangles: 0 };
		for ( const f of [ 'draws', 'instances', 'triangles' ] ) s[ f ] += r[ f ];
		out.set( k, s );

	}
	return [ ...out.values() ].sort( ( a, b ) => b.triangles - a.triangles );

};
const line = ( label, r, all, indent = '' ) => `${ ( indent + label ).padEnd( 56 ) } ${ n( r.draws ).padStart( 7 ) } ${ n( r.instances ).padStart( 9 ) } ${ n( r.triangles ).padStart( 9 ) } ${ ( r.triangles / all * 100 ).toFixed( 1 ).padStart( 6 ) } %`;

if ( o.compare ) {

	if ( ! o.compare[ 1 ] ) usage( '--compare takes two files' );
	const [ a, b ] = o.compare.map( ( f ) => JSON.parse( readFileSync( f, 'utf8' ) ) );
	for ( const view of Object.keys( b ) ) {

		if ( ! a[ view ] ) continue;
		const total = ( v ) => v.rows.reduce( ( s, r ) => s + r.triangles, 0 );
		console.log( `\n${ view }: ${ n( total( a[ view ] ) ) } -> ${ n( total( b[ view ] ) ) } triangles, settled in ${ a[ view ].seconds } s -> ${ b[ view ].seconds } s` );
		for ( const f of [ 'pass', 'kind' ] ) {

			const x = new Map( sumBy( a[ view ].rows, ( r ) => r[ f ] ).map( ( r ) => [ r.key, r ] ) ), y = new Map( sumBy( b[ view ].rows, ( r ) => r[ f ] ).map( ( r ) => [ r.key, r ] ) );
			const d = [ ...new Set( [ ...x.keys(), ...y.keys() ] ) ].map( ( k ) => [ k, x.get( k )?.triangles ?? 0, y.get( k )?.triangles ?? 0 ] ).filter( ( [ , p, q ] ) => Math.abs( p - q ) > 1e4 ).sort( ( p, q ) => Math.abs( q[ 2 ] - q[ 1 ] ) - Math.abs( p[ 2 ] - p[ 1 ] ) );
			console.log( `  by ${ f }:` );
			for ( const [ k, p, q ] of d.slice( 0, Number( o.top ) ) ) console.log( `    ${ k.padEnd( 52 ) } ${ n( p ).padStart( 9 ) } -> ${ n( q ).padStart( 9 ) }` );

		}

	}
	process.exit( 0 );

}

const { selectViews, viewQuery } = await import( '../kit/parity/adhoc.mjs' );
const { viewTable: { viewEval } } = await import( '../kit/parity/tables.mjs' );
const { acquireGpuLock, releaseGpuLock } = await import( '../kit/gpu-lock.mjs' );
const { launchCapture, reservePage, waitForScene, waitForSettled, waitForStable } = await import( '../kit/capture-browser.mjs' );
const { reviewUrl } = await import( '../kit/page-query.mjs' );
if ( ! o.views && ! o.view.length && ! o[ 'views-file' ] ) usage( 'no view' );
let names;
try { names = selectViews( { views: o.views, view: o.view, 'views-file': o[ 'views-file' ] } ); } catch ( error ) { usage( error.message ); }

// In the page: the draws counted while `on`, by pass and kind.
function install( handle ) {

	const s = window[ handle ], rows = new Map(), read = [];
	const count = window.__DRAWS__ = { on: false, frames: 0, rows, read };
	const clean = ( text ) => text.replace( /[-+]?\b\d[\d.,]*\b/g, '#' ).replace( /(-depth|-mirror)$/, '' ).replace( /\s+/g, ' ' ).trim();
	let pass = null;
	const hooks = s.pipeline?.graph?.hooks;
	if ( hooks ) {

		const begin = hooks.onPassBegin, end = hooks.onPassEnd;
		hooks.onPassBegin = ( p, f ) => { pass = p.label; begin?.( p, f ); };
		hooks.onPassEnd = ( p, f ) => { pass = null; end?.( p, f ); };

	}
	s.watchDraws( ( r ) => {

		if ( count.on ) {

			const { object, context, camera } = r, target = context.renderTarget;
			const map = context.depthTexture?.name || context.textures?.[ 0 ]?.name || target?.texture?.name || 'canvas';
			const ortho = camera?.isOrthographicCamera && ! object.isQuadMesh;
			const where = ortho && pass === null ? `shadow ${ map }${ context.activeCubeFace ? ` layer ${ context.activeCubeFace }` : '' }` : pass ?? `outside: ${ map }`;
			let named = object;
			while ( named && ! named.name ) named = named.parent;
			let kind = clean( object.name || named?.name || r.material?.name || object.type );
			const root = object.parent?.name;
			if ( object.userData.plantDraw !== undefined && root ) kind = `${ clean( root ) } | ${ kind }`;
			const key = `${ where }\u0000${ kind }`;
			let row = rows.get( key );
			if ( ! row ) rows.set( key, row = { pass: where, kind, draws: 0, instances: 0, triangles: 0 } );
			const indirect = r.geometry.indirect, triangles = object.isMesh !== false && ! object.isPoints && ! object.isLine;
			if ( indirect ) {

				const at = r.geometry.indirectOffset ?? 0;
				for ( const offset of Array.isArray( at ) ? at : [ at ] ) read.push( { row, indirect, offset, triangles } );

			} else {

				row.draws ++;
				row.instances += r.instanceCount;
				if ( triangles ) row.triangles += r.vertexCount / 3 * r.instanceCount;

			}

		}

	} );
	// the arguments as the frame left them
	count.resolve = async () => {

		// (each copy is submitted as its call is made, so all of them are of this frame)
		const values = new Map( await Promise.all( [ ...new Set( read.map( ( r ) => r.indirect ) ) ].map( async ( indirect ) => [ indirect, new Uint32Array( await s.renderer.getArrayBufferAsync( indirect ) ) ] ) ) );
		for ( const { row, indirect, offset, triangles } of read ) {

			const v = values.get( indirect ), k = offset / 4;
			row.draws ++;
			row.instances += v[ k + 1 ];
			if ( triangles ) row.triangles += v[ k ] / 3 * v[ k + 1 ];

		}
		read.length = 0;

	};

}

// Before the page's scripts: every texture and buffer it makes, by label.
function watchMemory() {

	const live = window.__MEMORY__ = new Map();
	let id = 0;
	const bytes = { r8: 1, rg8: 2, rgba8: 4, bgra8: 4, r16: 2, rg16: 4, rgba16: 8, r32: 4, rg32: 8, rgba32: 16, depth16: 2 };
	const perTexel = ( f ) => /^bc[14]|^etc2-rgb8|^eac-r11/.test( f ) ? 0.5 : /^(bc|etc2|eac|astc-4x4)/.test( f ) ? 1 : bytes[ /^[a-z]+\d+/.exec( f )?.[ 0 ] ] ?? 4;
	const wrap = ( name, describe ) => {

		const make = GPUDevice.prototype[ name ];
		GPUDevice.prototype[ name ] = function ( d ) {

			const made = make.call( this, d ), key = id ++, destroy = made.destroy.bind( made );
			live.set( key, { kind: name.slice( 6 ).toLowerCase(), label: d.label || '(no name)', ...describe( d ) } );
			made.destroy = () => { live.delete( key ); destroy(); };
			return made;

		};

	};
	wrap( 'createBuffer', ( d ) => ( { bytes: d.size, what: '' } ) );
	wrap( 'createTexture', ( d ) => {

		const [ w, h, l ] = Array.isArray( d.size ) ? [ d.size[ 0 ], d.size[ 1 ] ?? 1, d.size[ 2 ] ?? 1 ] : [ d.size.width, d.size.height ?? 1, d.size.depthOrArrayLayers ?? 1 ];
		let texels = 0;
		for ( let m = 0; m < ( d.mipLevelCount ?? 1 ); m ++ ) texels += Math.max( 1, w >> m ) * Math.max( 1, h >> m ) * ( d.dimension === '3d' ? Math.max( 1, l >> m ) : l );
		return { bytes: texels * perTexel( d.format ) * ( d.sampleCount ?? 1 ), what: `${ w }x${ h }x${ l } ${ d.format }` };

	} );

}

const readMemory = async ( page ) => {

	const cdp = await page.context().newCDPSession( page );
	await cdp.send( 'HeapProfiler.collectGarbage' );
	const heap = await cdp.send( 'Runtime.getHeapUsage' );
	const seen = await page.evaluate( ( handle ) => {

		const groups = {}, arrays = {}, buffers = new Set();
		const add = ( to, key, bytes ) => { const g = to[ key ] ??= { n: 0, bytes: 0 }; g.n ++; g.bytes += bytes; };
		for ( const m of window.__MEMORY__.values() ) add( groups, `${ m.kind } ${ m.label.replace( /\d+/g, '#' ) }${ m.bytes > 8e6 && m.what ? ` ${ m.what }` : '' }`, m.bytes );
		window[ handle ].scene.traverse( ( o ) => {

			const g = o.geometry;
			if ( ! g ) return;
			let bytes = 0;
			for ( const a of [ ...Object.values( g.attributes ), g.index ] ) {

				const buffer = ( a?.data ?? a )?.array?.buffer;
				if ( buffer && ! buffers.has( buffer ) ) { buffers.add( buffer ); bytes += buffer.byteLength; }

			}
			if ( bytes ) add( arrays, ( o.name || o.parent?.name || o.type ).replace( /[-+]?\b\d[\d.,]*\b/g, '#' ), bytes );

		} );
		return { groups, arrays };

	}, PROJECT.page.handle );
	return { heap: heap.usedSize, arrayBuffers: heap.backingStorageSize ?? 0, ...seen };

};

const common = [ `debug&paused&t=12&aa=taa&dpr=${ size[ 3 ] ?? 1 }`, o.times ? 'profile' : '', o.q ].filter( Boolean ).join( '&' );
const queries = names.map( ( name ) => {

	const own = new Set( o.q.split( '&' ).map( ( p ) => p.split( '=' )[ 0 ] ) );
	const q = viewQuery( name, common );
	return q.split( '&' ).filter( ( p, i, all ) => ! own.has( p.split( '=' )[ 0 ] ) || all.findIndex( ( x ) => x.split( '=' )[ 0 ] === p.split( '=' )[ 0 ] ) === i ).join( '&' );

} );
const timeout = 600000, results = {};
let failed = false;
await reservePage( { url } );
await acquireGpuLock( `frame draws ${ names[ 0 ] }`, { shared: true } );
const { page, close } = await launchCapture( { viewport: { width: Number( size[ 1 ] ), height: Number( size[ 2 ] ) }, deviceScaleFactor: Number( size[ 3 ] ?? 1 ), url } );
try {

	page.setDefaultTimeout( timeout );
	page.on( 'pageerror', ( e ) => console.error( `pageerror: ${ e.message }` ) );
	if ( o.memory ) await page.addInitScript( watchMemory );
	const load = async ( q ) => {

		await page.goto( reviewUrl( `${ url }?${ q }` ), { waitUntil: 'domcontentloaded', timeout } );
		await page.waitForFunction( ( p ) => window[ p.handle ] && window[ p.diagnostics ], PROJECT.page, { timeout, polling: 500 } );
		await waitForScene( page, { frames: 2, timeout } );
		await page.evaluate( install, PROJECT.page.handle );

	};
	const loading = Date.now();
	await load( queries[ 0 ] );
	console.log( `loaded in ${ ( ( Date.now() - loading ) / 1000 ).toFixed( 1 ) } s` );
	for ( let i = 0; i < names.length; i ++ ) {

		try {

			let from = await page.evaluate( ( h ) => window[ h ].renderer.info.frame, PROJECT.page.handle ), start = Date.now();
			const jumped = i === 0 || await page.evaluate( async ( { h, q } ) => { try { await window[ h ].establishScene( q ); window[ h ].loop.start(); return true; } catch ( e ) { if ( /reload the page/.test( e.message ) ) return false; throw e; } }, { h: PROJECT.page.handle, q: queries[ i ] } );
			if ( ! jumped ) {

				await load( queries[ i ] );
				from = 0;
				start = Date.now();

			}
			const js = viewEval( names[ i ] );
			if ( js ) await page.evaluate( js );
			await waitForScene( page, { frames: 2, timeout } );
			await waitForSettled( page, { timeout } );
			await waitForStable( page, { timeout } );
			const seconds = ( Date.now() - start ) / 1000;
			const got = await page.evaluate( async ( { h, frames } ) => {

				const s = window[ h ], c = window.__DRAWS__;
				const settledAt = s.renderer.info.frame;
				window.__PONLAI_PROFILE__?.reset?.();
				let ticks = 0;
				// (every pass drawn, as in a moving scene: post/HeldDraws.ts)
				s.flags.heldDraws = false;
				s.loop.start();
				const step = () => new Promise( ( resolve ) => {

					const f = s.renderer.info.frame, look = () => s.renderer.info.frame > f ? resolve() : requestAnimationFrame( look );
					look();

				} );
				const counted = async () => {

					c.rows.clear();
					ticks = 0;
					for ( let k = 0; k < frames; k ++ ) {

						c.on = true;
						const at = s.renderer.info.frame;
						await step();
						c.on = false;
						ticks += s.renderer.info.frame - at;
						await c.resolve();

					}
					return [ ...c.rows.values() ].map( ( r ) => ( { ...r, draws: r.draws / ticks, instances: r.instances / ticks, triangles: r.triangles / ticks } ) );

				};
				await step();
				const rows = await counted();
				delete s.flags.heldDraws;
				// the frames of the temporal rest, which a picture is made of
				let resting = null;
				if ( s.taa ) {

					s.taa.restart();
					for ( let k = 0; k < 400 && ! ( s.taa.rest.index > 1 ); k ++ ) await step();
					if ( s.taa.rest.index > 1 ) resting = ( await counted() ).reduce( ( sum, r ) => sum + r.triangles, 0 );

				}
				const from = performance.now(), f0 = s.renderer.info.frame;
				for ( let k = 0; k < 20; k ++ ) await step();
				await s.gpuDone();
				const ms = ( performance.now() - from ) / ( s.renderer.info.frame - f0 );
				const P = window.__PONLAI_PROFILE__;
				if ( P ) await new Promise( ( r ) => setTimeout( r, 500 ) );
				const records = P?.take?.() ?? null;
				await s.loop.stop();
				return { settledAt, ms, rows, resting, records };

			}, { h: PROJECT.page.handle, frames: Number( o.frames ) } );
			const { rows } = got;
			const view = results[ names[ i ] ] = { query: queries[ i ], jump: i > 0 && jumped, seconds: Number( seconds.toFixed( 1 ) ), frames: got.settledAt - from, frameMs: Number( got.ms.toFixed( 1 ) ), resting: got.resting, rows };
			const total = sumBy( rows, () => '' )[ 0 ];
			console.log( `\n${ names[ i ] }: ${ n( total.triangles ) } triangles, ${ n( total.instances ) } instances, ${ n( total.draws ) } draws a frame; ${ view.jump ? 'jump' : 'after the load' } to settled ${ view.seconds } s, ${ view.frames } frames; a settled frame ${ view.frameMs } ms on the machine as it is${ got.resting === null ? '' : `, ${ n( got.resting ) } triangles while it rests` }` );
			console.log( `${ o.by.padEnd( 56 ) } ${ 'draws'.padStart( 7 ) } ${ 'instances'.padStart( 9 ) } ${ 'triangles'.padStart( 9 ) } ${ 'share'.padStart( 8 ) }` );
			let left = Number( o.top );
			const other = o.by === 'pass' ? 'kind' : 'pass';
			for ( const g of sumBy( rows, ( r ) => r[ o.by ] ) ) {

				if ( left <= 0 || g.triangles < total.triangles * 1e-4 ) break;
				console.log( line( g.key, g, total.triangles ) );
				for ( const r of sumBy( rows.filter( ( x ) => x[ o.by ] === g.key ), ( x ) => x[ other ] ) ) if ( r.triangles > total.triangles * 0.002 && left -- > 0 ) console.log( line( r.key, r, total.triangles, '    ' ) );

			}
			if ( got.records ) {

				const list = ( Array.isArray( got.records ) ? got.records : got.records.frames ?? [] ).filter( ( r ) => r.gpu > 0 );
				const sums = {};
				for ( const r of list ) for ( const [ k, v ] of Object.entries( r.groups ) ) sums[ k ] = ( sums[ k ] ?? 0 ) + v / list.length;
				view.gpu = sums;
				const all = Object.values( sums ).reduce( ( a, b ) => a + b, 0 ), js = list.map( ( r ) => r.js ).sort( ( a, b ) => a - b );
				console.log( `GPU ${ all.toFixed( 1 ) } ms a frame over ${ list.length } frames, script ${ js[ js.length >> 1 ]?.toFixed( 1 ) } ms (shares only, unless the machine was idle)` );
				for ( const [ k, v ] of Object.entries( sums ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 25 ) ) console.log( `    ${ k.padEnd( 40 ) } ${ v.toFixed( 2 ).padStart( 8 ) } ms ${ ( v / all * 100 ).toFixed( 1 ).padStart( 6 ) } %` );

			}
			if ( o.script ) {

				const profile = await startCpuProfile( page );
				const over = await page.evaluate( async ( h ) => {

					const s = window[ h ], f0 = s.renderer.info.frame;
					s.loop.start();
					while ( s.renderer.info.frame < f0 + 30 ) await new Promise( ( resolve ) => requestAnimationFrame( resolve ) );
					await s.loop.stop();
					return s.renderer.info.frame - f0;

				}, PROJECT.page.handle );
				const file = path.resolve( o.json ? path.dirname( o.json ) : 'artifacts', `${ names[ i ] }.cpuprofile` );
				view.script = ( await profile.stop() ).write( file, over );
				console.log( `\nscript over ${ over } frames (${ file })` );
				for ( const [ title, list ] of Object.entries( view.script ) ) if ( Array.isArray( list ) ) { console.log( `  ${ title }` ); for ( const f of list ) console.log( `    ${ JSON.stringify( f ) }` ); }

			}

		} catch ( error ) {

			failed = true;
			console.error( `${ names[ i ] } failed: ${ error.message }` );

		}

	}
	if ( o.memory ) {

		const m = await readMemory( page ), mb = ( b ) => `${ ( b / 1048576 ).toFixed( 0 ).padStart( 6 ) } MB`;
		const sum = ( start ) => Object.entries( m.groups ).filter( ( [ k ] ) => k.startsWith( start ) ).reduce( ( s, [ , g ] ) => s + g.bytes, 0 );
		results[ names[ 0 ] ].memory = m;
		console.log( `\nmemory: script heap ${ mb( m.heap ) }, array buffers ${ mb( m.arrayBuffers ) }, GPU textures ${ mb( sum( 'texture' ) ) }, GPU buffers ${ mb( sum( 'buffer' ) ) }, geometry arrays kept ${ mb( Object.values( m.arrays ).reduce( ( s, g ) => s + g.bytes, 0 ) ) }` );
		for ( const [ title, groups ] of [ [ 'GPU', m.groups ], [ 'geometry arrays', m.arrays ] ] ) {

			console.log( title );
			for ( const [ k, g ] of Object.entries( groups ).sort( ( a, b ) => b[ 1 ].bytes - a[ 1 ].bytes ).slice( 0, 30 ) ) console.log( `  ${ mb( g.bytes ) } ${ String( g.n ).padStart( 5 ) }  ${ k }` );

		}

	}
	if ( o.json ) {

		mkdirSync( path.dirname( path.resolve( o.json ) ), { recursive: true } );
		writeFileSync( o.json, JSON.stringify( results, null, '\t' ) );

	}

} catch ( error ) {

	failed = true;
	console.error( error.message );

} finally {

	releaseGpuLock();
	await close();

}
process.exit( failed ? 1 : 0 );
