// What else uses the GPU (macOS with an Apple GPU): its utilisation, each process's share of its
// time, and the idle check before a measurement (waitForIdleGpu). The GPU lock's implementation
// (gpu-lock-impl.mjs) re-exports these, and tools take them through the lock's entry
// (tools/kit/gpu-lock.mjs); profile-frame's load timeline samples gpuClients (load-timeline.mjs).
// Elsewhere the utilisation and the clients are null and the idle check passes without a reading.

import { execFile } from 'node:child_process';

/** The GPU's "Device Utilization %" from the IOAccelerator's statistics, or null where unknown. */
export function gpuUtilisation() {

	if ( process.platform !== 'darwin' ) return Promise.resolve( null );
	return new Promise( ( resolve ) => {

		execFile( 'ioreg', [ '-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator' ], { timeout: 5000 }, ( error, stdout ) => {

			const values = [ ...( stdout ?? '' ).matchAll( /"Device Utilization %"=(\d+)/g ) ].map( ( m ) => Number( m[ 1 ] ) );
			resolve( error || values.length === 0 ? null : Math.max( ...values ) );

		} );

	} );

}

// GPU time per process: the Apple GPU driver keeps each client's accumulated GPU time (ns) in the
// I/O registry, so two snapshots name whatever else is rendering. ioreg lists a client's
// properties alphabetically, its "AppUsage" before its "IOUserClientCreator", so the time is
// attributed per client node (from one "+-o" line to the next): read line by line it went to the
// client listed before, and named the wrong process (another app's idle client) for a busy one.
function gpuTimes() {

	return new Promise( ( resolve ) => {

		execFile( 'ioreg', [ '-r', '-c', 'AGXDeviceUserClient', '-l', '-w', '0' ], { timeout: 5000, maxBuffer: 1 << 26 }, ( error, stdout ) => {

			if ( error ) return resolve( null );
			const times = new Map();
			let creator = null, ns = 0;
			const flush = () => {

				if ( creator ) times.set( creator, ( times.get( creator ) ?? 0 ) + ns );
				creator = null;
				ns = 0;

			};
			for ( const line of stdout.split( '\n' ) ) {

				if ( line.includes( '+-o ' ) ) { flush(); continue; }
				const c = line.match( /"IOUserClientCreator" = "pid (\d+), ([^"]*)"/ );
				if ( c ) { creator = `${ c[ 2 ] } (pid ${ c[ 1 ] })`; continue; }
				if ( line.includes( '"AppUsage"' ) ) ns += [ ...line.matchAll( /"accumulatedGPUTime"=(\d+)/g ) ].reduce( ( a, m ) => a + Number( m[ 1 ] ), 0 );

			}
			flush();
			resolve( times );

		} );

	} );

}

/** The processes that used the GPU over `seconds`, busiest first: [ { name, percent } ] (macOS
 * with an Apple GPU; null elsewhere), the `limit` busiest (profile-frame's load timeline takes
 * them all). */
export async function gpuClients( seconds = 2, limit = 6 ) {

	if ( process.platform !== 'darwin' ) return null;
	const a = await gpuTimes();
	const t0 = process.hrtime.bigint();
	await new Promise( ( resolve ) => setTimeout( resolve, seconds * 1000 ) );
	const b = await gpuTimes();
	const elapsed = Number( process.hrtime.bigint() - t0 );
	if ( ! a || ! b ) return null;
	return [ ...b ].map( ( [ name, ns ] ) => ( { name, percent: + ( ( ns - ( a.get( name ) ?? 0 ) ) / elapsed * 100 ).toFixed( 1 ) } ) )
		.filter( ( c ) => c.percent >= 0.5 ).sort( ( x, y ) => y.percent - x.percent ).slice( 0, limit );

}

/** Samples the utilisation for `seconds` (every 0.25 s): { mean, max, samples }. */
export async function sampleGpuUtilisation( seconds = 3 ) {

	const samples = [];
	const end = Date.now() + seconds * 1000;
	while ( Date.now() < end ) {

		const value = await gpuUtilisation();
		if ( value === null ) return null;
		samples.push( value );
		await new Promise( ( resolve ) => setTimeout( resolve, 250 ) );

	}
	const mean = samples.reduce( ( a, b ) => a + b, 0 ) / samples.length;
	return { mean: + mean.toFixed( 1 ), max: Math.max( ...samples ), samples: samples.length };

}

/** The share of the GPU's time (%) that clients other than WindowServer and `own` (a Set of pids:
 * the caller's own processes) took over `seconds`: { sum, clients, excluded }, or null where the
 * clients are unknown. WindowServer composites the screen every run shares (a full-screen run's own
 * window), as the load timeline leaves it out (load-timeline.mjs). */
export async function otherGpuShare( seconds = 2, own = new Set() ) {

	const all = await gpuClients( seconds, Infinity );
	if ( all === null ) return null;
	const pidOf = ( c ) => Number( c.name.match( /\(pid (\d+)\)$/ )?.[ 1 ] );
	const mine = ( c ) => own.has( pidOf( c ) ) || /^WindowServer\b/.test( c.name );
	const clients = all.filter( ( c ) => ! mine( c ) );
	return { sum: Math.round( clients.reduce( ( a, c ) => a + c.percent, 0 ) * 10 ) / 10, clients, excluded: all.filter( mine ) };

}

/** Checks that nothing else is rendering before a measurement (call it while holding the lock,
 * so none of our own runs are): the share of the GPU's time the other clients take (otherGpuShare;
 * `own()` gives the caller's pids, read at each sample) must be at most `threshold` %, or it
 * warns and waits up to `wait` seconds for it to fall. Returns { idle: { mean, max, samples },
 * contended, waitedMs, samples: [...], clients, excluded, by: 'clients' }.
 *
 * Not the GPU's utilisation ("Device Utilization %"): that is the time the GPU was busy, not the
 * work done, and a light app keeps the GPU at its lowest clock, where little work fills much time.
 * Measured with a card game open: the utilisation read 11-46 % at about a fifth of the top clock
 * while the game drew a few percent of the GPU's capacity, and once a run loaded the GPU (and it
 * clocked up) the clients outside the run took 0.7 % of its time. A client that really competes
 * keeps its share under load, so the share judges contention where the utilisation refused runs
 * for nothing. Where the clients are unknown (not macOS with an Apple GPU) there is no check. */
export async function waitForIdleGpu( { threshold = 15, seconds = 3, wait = 60, log = console.error, own = () => new Set() } = {} ) {

	const started = Date.now();
	const history = [];
	for ( ;; ) {

		const share = await otherGpuShare( seconds, own() );
		if ( share === null ) return { idle: null, contended: false, waitedMs: 0, samples: history, note: 'GPU clients unavailable', by: 'clients' };
		const sample = { mean: share.sum, max: share.sum, samples: 1 };
		history.push( sample );
		const result = { idle: sample, contended: false, waitedMs: Date.now() - started, samples: history, clients: share.clients, excluded: share.excluded, by: 'clients' };
		if ( share.sum <= threshold ) return result;
		const who = `: ${ share.clients.slice( 0, 6 ).map( ( c ) => `${ c.name } ${ c.percent } %` ).join( ', ' ) }`;
		if ( result.waitedMs > wait * 1000 ) {

			log( `[gpu-lock] the GPU's other clients still take ${ share.sum } % of its time after ${ Math.round( result.waitedMs / 1000 ) } s${ who }: contended` );
			return { ...result, contended: true };

		}
		if ( history.length === 1 ) log( `[gpu-lock] the GPU's other clients take ${ share.sum } % of its time${ who } (WindowServer and the caller left out); waiting up to ${ wait } s` );

	}

}
