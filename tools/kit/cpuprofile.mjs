// The page's main-thread profile, the `--cpu-profile` of tools/render/profile-frame.mjs (over each
// scene's window) and of tools/kit/probe.mjs (over a load): the page's JavaScript sampled by V8's
// profiler through the DevTools protocol, written as a .cpuprofile (open it in DevTools' Performance
// panel or speedscope) and summed per function: self time (samples in the function itself) and
// total time (samples with it on the stack), per frame of the window. The sampling slows the page's JavaScript a little; read its frame times from a run
// without it (docs/reference/profile-frame.md, CPU profile).

import fs from 'node:fs';
import path from 'node:path';

// the sampling interval (µs) and how many functions each table keeps
const INTERVAL = 200, TOP = 25;

/** Starts sampling `page`'s main thread; `stop()` ends it and returns `write( file, frames, options )`,
 * which writes the profile and returns its summary per frame of the window (`options.top`: how many
 * functions each table keeps). The session follows the page across a navigation within its process
 * (tools/kit/probe.mjs samples a load from the blank page on). */
export async function startCpuProfile( page ) {

	const cdp = await page.context().newCDPSession( page );
	await cdp.send( 'Profiler.enable' );
	await cdp.send( 'Profiler.setSamplingInterval', { interval: INTERVAL } );
	await cdp.send( 'Profiler.start' );
	return {

		async stop() {

			const { profile } = await cdp.send( 'Profiler.stop' );
			await cdp.detach();
			return {

				write( file, frames, options ) {

					fs.writeFileSync( file, JSON.stringify( profile ) );
					return { file: path.basename( file ), ...summariseProfile( profile, frames, options ) };

				},

			};

		},

	};

}

// Self and total ms per frame by function (name, file's base name and line), from a V8 CPU profile.
// A function on the stack twice counts once in its total.
export function summariseProfile( profile, frames, { top: count = TOP } = {} ) {

	const nodes = new Map( profile.nodes.map( ( n ) => [ n.id, n ] ) );
	const parent = new Map();
	for ( const n of profile.nodes ) for ( const c of n.children ?? [] ) parent.set( c, n.id );
	const key = ( n ) => {

		const f = n.callFrame;
		return `${ f.functionName || '(anonymous)' } ${ f.url ? `${ path.basename( f.url.split( '?' )[ 0 ] ) }:${ f.lineNumber + 1 }` : '' }`.trim();

	};
	const self = new Map(), total = new Map();
	let sampled = 0, idle = 0;
	profile.samples.forEach( ( id, i ) => {

		const dt = ( profile.timeDeltas[ i + 1 ] ?? 0 ) / 1000;
		const n = nodes.get( id );
		const name = key( n );
		if ( name === '(idle)' || name === '(program)' ) {

			idle += dt;
			return;

		}
		sampled += dt;
		self.set( name, ( self.get( name ) ?? 0 ) + dt );
		const seen = new Set();
		for ( let at = id; at !== undefined; at = parent.get( at ) ) {

			const k = key( nodes.get( at ) );
			if ( seen.has( k ) || k === '(root)' ) continue;
			seen.add( k );
			total.set( k, ( total.get( k ) ?? 0 ) + dt );

		}

	} );
	const per = ( ms ) => Math.round( ms / Math.max( frames, 1 ) * 1000 ) / 1000;
	const top = ( map ) => [ ...map ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, count ).map( ( [ name, ms ] ) => ( { name, ms: per( ms ) } ) );
	return { frames, busy: per( sampled ), idle: per( idle ), self: top( self ), total: top( total ) };

}
