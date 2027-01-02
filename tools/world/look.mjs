#!/usr/bin/env node
// Pictures of the open world: node tools/world/look.mjs [--out=dir] '<job>' ['<job>' …] or @jobs.json
//
// A job is demos/open/Boot.ts's `Job` as JSON, with a name: { "name": "bay", "x": 0, "z": 1500, "over": 1.7, "turn": 0,
// "lift": 0, "hour": 9, "width": 1920, "height": 1080 }. The pictures go to artifacts/world/out/<name>.png, and what each
// answered is printed. { "name": "trees", "peek": "far trees, colours", "layer": 0, "level": 0 } prints a texture of the world's instead.
// With "keep": n it is a film: the eye goes on to the job's "to", past the views of "via" if there are any, in "frames" pictures, every n-th is kept as <name>/m<k>.png, and as
// s<k>.png once more after standing there, but for "stands": false; "quick": n lets n seconds of the world go by from one picture to the next, for a day in a few minutes. The sky goes on by half a second at most. "js" is run in the page before a job, to turn a part off.
// With "stops": n it is measured how steady the picture is on that way ( demos/open/Ruler.ts ): the share, in hundredths, that leaps by more
// than 2, 4, 8, 16 and 32 of 255 from one stop to the next; <name>/where.png shows where, and with "keep" also the two worst.
// With "by": [ "upscaler", "truth" ] the way to "to" is gone once as it is shown and once with what that is measured against ( packages/world/picture/Gathers.ts ), every
// "keep"-th kept as <name>/<way>/<number>.png; the truth is the plain mean of "means" pictures that stand still, and none before "from" is kept.
// With "halves": true the way to "to" is gone in steps of 1/30 s with a picture made in between ( packages/world/picture/Between.ts ) and once more in steps of 1/60 s, where that one is
// drawn: how far it is off ( the mean, one pixel in a hundred, one in a thousand, of 255 ), beside a plain blend and the older picture again. Every "keep"-th is kept, "off" four times as strong.
// With "beside": { "beast": "phoenix", "off": [ 3, 1, 2 ] } the eye goes along with a beast ( --with=beasts ), so far to its left, over it and ahead of it.
// "clock": true tells how long the graphics card takes for each pass, by its own clock. Where every job is one, the card is taken alone.
// With "without": [ "shade: ", "march: |light: fog" ] what each of these adds to a picture too: the passes whose labels begin so are left out of every other picture.
// "flows": true tells how long a picture takes while one follows on another, as on the page, and with "without" what each part costs there: that is what
// a page's rate follows. The card works more slowly where it waits between two pictures, as it does under "clock", which tells where the time goes.
// "again": "shade|sunned" does what is submitted under names that begin so over and over and tells the least time it takes: the one number that is good on a shared card.
// With "host": true beside "flows", what the browser's own process spends on each submit and write of a picture, what is made anew for each, and where the script spends its time.
// "held": true tells what the world holds of the card's memory once the picture is there, by the names of its buffers and textures; a number: only so many of the largest. And what the page keeps in arrays.
// "paces": true runs the page's own loop for "seconds" ( demos/stage/Loop.ts ), with "between": true too, and tells how evenly the pictures come on the screen and how long after they were asked for.
// --with=<part of the page's address>, such as balls, puts there what the page can put there ( demos/open/Boot.ts ).
// --far leaves out the light round the eye ( packages/world/light/Around.ts ): all is lit as what lies far off.
// --headed opens a window on the real screen, for "paces" alone: a browser without one has a beat of its own ( docs/reference/gpu-lock.md, Headed runs ).
// It starts its own server and takes the GPU lock. --browser=<path> runs another browser than the kit's, in a profile of its own.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { WORLD } from '../../packages/world/data.ts';
import { chromium } from '../kit/gentle-pages.mjs';
import { LAUNCH_ARGS, launchCapture, reservePage } from '../kit/capture-browser.mjs';
import { announceHeadedRun, requireDisplayAllowed } from '../kit/display-gate.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';

const args = process.argv.slice( 2 ), root = path.resolve( new URL( '../../', import.meta.url ).pathname ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => { const [ name, value = true ] = a.slice( 2 ).split( /=(.*)/s ); return [ name, value ]; } ) );
if ( given.help !== undefined || ! args.length ) {

	console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 26 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) );
	process.exit( 0 );

}
const jobs = args.filter( ( a ) => ! a.startsWith( '--' ) ).flatMap( ( a ) => a[ 0 ] === '@' ? JSON.parse( readFileSync( a.slice( 1 ), 'utf8' ) ) : [ JSON.parse( a ) ] ), out = path.resolve( root, given.out ?? 'artifacts/world/out' );
// ( without a place the page would wait for ever for the ground that it stands on )
const lost = jobs.filter( ( j ) => ! j.peek && ! ( Number.isFinite( j.x ) && Number.isFinite( j.z ) ) );
if ( lost.length ) {

	console.error( `look: say "x" and "z" of ${ lost.map( ( j ) => j.name ).join( ', ' ) }` );
	process.exit( 2 );

}
// ( nothing is watched: `watch: null` would leave what the project's own settings say, and a long run then fills its memory with what lies in artifacts/ )
const server = await createServer( { root, logLevel: 'error', server: { port: Number( given.port ?? 6460 ), hmr: false, watch: { ignored: [ '**' ] } } } );
let code = 0, browser = null;
try {

	await server.listen();
	const url = `${ server.resolvedUrls.local[ 0 ] }world.html?tool&world=${ given.world ?? WORLD }${ 'far' in given ? '&far' : '' }${ given.with ? `&${ given.with }` : '' }`;
	if ( 'headed' in given ) requireDisplayAllowed( 'look.mjs --headed' );
	await reservePage( { url } );
	await acquireGpuLock( 'open world', { shared: ! jobs.every( ( j ) => j.clock || j.flows || j.paces ), timeout: 7200 } );
	if ( 'headed' in given ) {

		requireDisplayAllowed( 'look.mjs --headed' );
		await announceHeadedRun( { label: 'open world', scenes: new Set( jobs.map( ( { x, z } ) => `${ x } ${ z }` ) ).size, minutes: Math.ceil( 1 + jobs.length * 0.15 ) } );

	}
	// ( where it is told how evenly pictures come, they come by the screen's own beat )
	const switches = jobs.some( ( j ) => j.paces ) ? LAUNCH_ARGS.filter( ( a ) => ! /vsync|frame-rate/.test( a ) ) : LAUNCH_ARGS;
	// ( the place among the open pages is held all the same )
	browser = given.browser ? await chromium.launchPersistentContext( path.join( root, 'artifacts/world/browser' ), { headless: true, executablePath: given.browser, args: switches, viewport: { width: 640, height: 360 } } ) : await launchCapture( { viewport: { width: 640, height: 360 }, url, args: switches, headless: ! ( 'headed' in given ) } );
	const page = browser.page ?? browser.pages()[ 0 ];
	console.log( await page.evaluate( () => navigator.userAgent.replace( /.*(Chrome\S+).*/, '$1' ) ) );
	page.on( 'console', ( m ) => { if ( m.type() === 'error' || m.type() === 'info' && m.text() !== 'steady' ) console.log( `[${ m.type() }]`, m.text().slice( 0, 6000 ) ); } );
	page.on( 'pageerror', ( e ) => console.log( '[page]', e.stack ?? e.message ) );
	if ( jobs.some( ( j ) => j.held ) ) await page.addInitScript( counts );
	await page.goto( url, { waitUntil: 'domcontentloaded', timeout: 240000 } );
	await page.waitForFunction( () => window.__WORLD__?.ready, null, { timeout: 240000 } );
	let into = out;
	await page.exposeFunction( '__TAKE__', ( name, png ) => { const file = path.join( into, `${ name }.png` ); mkdirSync( path.dirname( file ), { recursive: true } ); writeFileSync( file, Buffer.from( png, 'base64' ) ); } );
	for ( const job of jobs ) {

		if ( job.js ) await page.evaluate( job.js );
		if ( job.clock ) {

			const told = Object.entries( await page.evaluate( ( j ) => window.__WORLD__.time( j ), job ) ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
			console.log( job.name, told.map( ( [ k, v ] ) => `${ k } ${ v.toFixed( 2 ) }` ).join( '; ' ) );
			continue;

		}
		if ( job.again ) {

			console.log( job.name, Object.entries( await page.evaluate( ( j ) => window.__WORLD__.again( j ), job ) ).map( ( [ k, v ] ) => `${ k } ${ v }` ).join( '; ' ) );
			continue;

		}
		if ( job.flows ) {

			const within = job.host ? await page.context().newCDPSession( page ) : null;
			await within?.send( 'Profiler.enable' );
			// ( what the world does while it comes is another matter )
			if ( within ) page.on( 'console', ( m ) => { if ( m.text() === 'steady' ) void within.send( 'Profiler.start' ); } );
			const { flows, least, most, script, submits, writes, sends, ...adds } = await page.evaluate( ( j ) => window.__WORLD__.flows( j ), job );
			if ( within ) console.log( busiest( ( await within.send( 'Profiler.stop' ) ).profile ) );
			console.log( job.name, `flows ${ flows.toFixed( 2 ) } ( ${ least.toFixed( 2 ) } to ${ most.toFixed( 2 ) } ); script ${ script.toFixed( 2 ) }, submits ${ submits.toFixed( 1 ) }, writes ${ writes.toFixed( 1 ) }, goes to the card ${ sends.toFixed( 1 ) } times`, Object.entries( adds ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ k, v ] ) => `; ${ k } ${ v.toFixed( 2 ) }` ).join( '' ) );
			continue;

		}
		if ( job.held ) {

			await page.evaluate( ( j ) => window.__WORLD__.shoot( j ).then( () => 0 ), job );
			const held = await page.evaluate( () => window.__HELD__() ), all = held.reduce( ( a, [ , n ] ) => a + n, 0 );
			console.log( job.name, `holds ${ ( all / 1e6 ).toFixed( 0 ) } MB of the card's memory:`, held.sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, job.held === true ? 60 : job.held ).map( ( [ k, n, many ] ) => `${ k } ${ ( n / 1e6 ).toFixed( 1 ) }${ many > 1 ? ` (${ many })` : '' }` ).join( '; ' ) );
			// ( and the page itself, without its workers, once what nobody needs any more is gone )
			const within = await page.context().newCDPSession( page );
			await within.send( 'HeapProfiler.collectGarbage' );
			const { usedSize, backingStorageSize } = await within.send( 'Runtime.getHeapUsage' );
			console.log( job.name, `keeps ${ ( usedSize / 1e6 ).toFixed( 0 ) } MB of its own, ${ ( backingStorageSize / 1e6 ).toFixed( 0 ) } MB in arrays` );
			await within.detach();
			continue;

		}
		if ( job.by ) {

			const t0 = Date.now();
			into = path.join( out, job.name );
			console.log( job.name, await page.evaluate( ( j ) => window.__WORLD__.beside( j ), job ), `pictures, ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		if ( job.paces ) {

			console.log( job.name, Object.entries( await page.evaluate( ( j ) => window.__WORLD__.paces( j ), job ) ).map( ( [ k, v ] ) => `${ k } ${ v }` ).join( '; ' ) );
			continue;

		}
		if ( job.halves ) {

			const t0 = Date.now();
			into = path.join( out, job.name );
			console.log( job.name.padEnd( 14 ), Object.entries( await page.evaluate( ( j ) => window.__WORLD__.halves( j ), job ) ).map( ( [ k, v ] ) => `${ k } ${ v.map( ( n, i ) => n.toFixed( i ? 0 : 2 ) ).join( ' ' ) }` ).join( ' | ' ), `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		if ( job.stops ) {

			const t0 = Date.now(), { shares, where, worst, at, missing } = await page.evaluate( ( j ) => window.__WORLD__.measure( j ), job ), to = path.join( out, job.name ), of = ( k, pick ) => pick( shares.map( ( s ) => s[ k ] ) ).toFixed( 3 );
			mkdirSync( to, { recursive: true } );
			writeFileSync( path.join( to, 'where.png' ), Buffer.from( where, 'base64' ) );
			worst.forEach( ( p, k ) => writeFileSync( path.join( to, `worst${ k }.png` ), Buffer.from( p, 'base64' ) ) );
			writeFileSync( path.join( to, 'shares.json' ), JSON.stringify( shares ) );
			console.log( job.name.padEnd( 16 ), 'mean', [ 0, 1, 2, 3, 4 ].map( ( k ) => of( k, ( v ) => v.reduce( ( a, b ) => a + b, 0 ) / v.length ) ).join( ' ' ), '| most', [ 0, 1, 2, 3, 4 ].map( ( k ) => of( k, ( v ) => Math.max( ...v ) ) ).join( ' ' ), `${ worst.length ? `| worst stop ${ at }` : '' }${ missing ? `, ${ missing } on their way` : '' } ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		if ( job.keep ) {

			const t0 = Date.now();
			into = path.join( out, job.name );
			console.log( job.name, JSON.stringify( await page.evaluate( ( j ) => window.__WORLD__.film( j ), job ) ), `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		const t0 = Date.now(), { png, ...told } = await page.evaluate( ( j ) => j.peek ? window.__WORLD__.peek( j.peek, j.layer, j.level ) : window.__WORLD__.shoot( j ), job ), file = path.join( out, `${ job.name }.png` );
		mkdirSync( path.dirname( file ), { recursive: true } );
		writeFileSync( file, Buffer.from( png, 'base64' ) );
		console.log( job.name, JSON.stringify( told ), `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

	}

} catch ( error ) {

	console.log( String( error.stack ?? error ).slice( 0, 4000 ) );
	code = 1;

} finally {

	// ( a browser that hangs never says that it has closed, and would keep the card from all others: it is killed as this process ends )
	await Promise.race( [ browser?.close().catch( () => {} ), new Promise( ( done ) => { setTimeout( done, 45000 ); } ) ] );
	releaseGpuLock();
	void server.close();
	process.exit( code );

}

/** Runs in the page before all else: adds up by their names what buffers and textures take, for as long as they are there. */
function counts() {

	const held = new Map(), { requestDevice } = GPUAdapter.prototype;
	const each = { r8: 1, rg8: 2, rgba8: 4, bgra8: 4, r16: 2, rg16: 4, rgba16: 8, r32: 4, rg32: 8, rgba32: 16, rgb10a2: 4, rg11b10u: 4, rgb9e5u: 4, depth16: 2, depth24: 4, depth32: 4, stencil8: 1 };
	const sizeOf = ( t ) => {

		const blocks = /^(bc|etc|eac|astc)/.test( t.format ), one = blocks ? ( /^bc[14]|^eac-r11|^etc2-rgb8(un|a1)/.test( t.format ) ? 8 : 16 ) : each[ /^[a-z]+\d+(?:[a-z]\d*)*?(?=unorm|snorm|uint|sint|float|plus|fl|un|$|-)/.exec( t.format )?.[ 0 ] ] ?? 4;
		let sum = 0;
		for ( let l = 0; l < t.mipLevelCount; l ++ ) {

			const w = Math.max( t.width >> l, 1 ), h = Math.max( t.height >> l, 1 ), d = t.dimension === '3d' ? Math.max( t.depthOrArrayLayers >> l, 1 ) : t.depthOrArrayLayers;
			sum += ( blocks ? Math.ceil( w / 4 ) * Math.ceil( h / 4 ) : w * h ) * d * one * t.sampleCount;

		}
		return sum;

	};
	const watch = ( made, n ) => {

		const name = made.label || 'nameless', add = ( by, many ) => { const [ a, b ] = held.get( name ) ?? [ 0, 0 ]; held.set( name, [ a + by, b + many ] ); }, { destroy } = made;
		let there = true;
		add( n, 1 );
		made.destroy = () => { if ( there ) add( - n, - 1 ); there = false; destroy.call( made ); };
		return made;

	};
	GPUAdapter.prototype.requestDevice = async function ( how ) {

		const device = await requestDevice.call( this, how ), { createBuffer, createTexture } = device;
		device.createBuffer = ( d ) => watch( createBuffer.call( device, d ), d.size );
		device.createTexture = ( d ) => { const t = createTexture.call( device, d ); return watch( t, sizeOf( t ) ); };
		return device;

	};
	window.__HELD__ = () => [ ...held ].map( ( [ k, [ n, many ] ] ) => [ k, n, many ] );

}

/** Where the script spends its time, hundredths of all of it: by itself, and with all that it calls. */
function busiest( { nodes, samples, timeDeltas } ) {

	const by = new Map( nodes.map( ( n ) => [ n.id, { ...n, own: 0 } ] ) ), above = new Map( nodes.flatMap( ( n ) => ( n.children ?? [] ).map( ( c ) => [ c, n.id ] ) ) ), own = new Map(), all = new Map();
	const name = ( { callFrame: { functionName, url, lineNumber } } ) => `${ functionName || '-' } ${ url.replace( /.*\//, '' ).replace( /\?.*/, '' ) }:${ lineNumber + 1 }`, add = ( to, k, v ) => to.set( k, ( to.get( k ) ?? 0 ) + v );
	samples.forEach( ( id, k ) => { by.get( id ).own += timeDeltas[ k ]; } );
	let sum = 0;
	for ( const n of by.values() ) if ( n.own && ! /^\((idle|program|root)\)/.test( n.callFrame.functionName ) ) {

		sum += n.own;
		add( own, name( n ), n.own );
		const seen = new Set();
		for ( let id = n.id; id !== undefined; id = above.get( id ) ) { const k = name( by.get( id ) ); if ( ! seen.has( k ) ) add( all, k, n.own ); seen.add( k ); }

	}
	const told = ( of ) => [ ...of ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 45 ).map( ( [ k, v ] ) => `${ ( v / sum * 100 ).toFixed( 1 ) } ${ k }` ).join( '; ' );
	return `by itself: ${ told( own ) }\nwith what it calls: ${ told( all ) }`;

}
