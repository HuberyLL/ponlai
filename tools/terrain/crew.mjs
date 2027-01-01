// A crew of worker threads for whoever grows a land: they do their share of the work that packages/terrain/kernel/crew.ts
// names, on the memory that the land's chart lies in. What comes out is the same with any number of them.
//
// `const crew = newCrew( many )` has so many helpers besides the caller; `crew.knows( near )` tells them of a land's part of
// the recipe before growLand( ..., crew ) is called, and `await crew.end()` sends them off.
//
// The caller goes on only when the work is done, without giving way in between, so it has to be a worker thread or a tool that
// waits for nothing else meanwhile. The rows are cut into strips; each takes its own first and then what the others have not
// got to, so one that is slow, or has not begun yet, holds nobody up.
import { MessageChannel, receiveMessageOnPort, Worker, workerData } from 'node:worker_threads';
import { settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { workOf } from '../../packages/terrain/kernel/crew.ts';
import { makers } from '../../packages/terrain/makers.ts';

/** how many rows a strip has: as many as a block of what the rock of a country keeps in mind, so that two seldom work the same out. Of a few each is one */
const STRIP = 32, stripOf = ( from, to ) => to - from < 2 * STRIP ? 1 : STRIP;

/** Does strips of the work until none is left that nobody has taken: `state` holds 1 for each that is taken, then how many are done, then 1 if it went wrong. */
function help( { name, given, from, to, state }, chart, set, own, all ) {

	const work = workOf( name ), strip = stripOf( from, to ), first = Math.floor( from / strip ), strips = state.length - 2;
	for ( let round = 0; round < 2; round ++ ) for ( let s = 0; s < strips; s ++ ) {

		if ( ( round === 0 && s % all !== own ) || Atomics.exchange( state, s, 1 ) ) continue;
		try { work( chart, set, given, Math.max( from, ( first + s ) * strip ), Math.min( to, ( first + s + 1 ) * strip ) ); }
		catch ( e ) { Atomics.store( state, strips + 1, 1 ); throw e; }
		finally { Atomics.add( state, strips, 1 ); Atomics.notify( state, strips ); }

	}

}

export function newCrew( many ) {

	const calls = new Int32Array( new SharedArrayBuffer( 4 ) ), helpers = Array.from( { length: many }, ( _, k ) => {

		const { port1, port2 } = new MessageChannel(), worker = new Worker( new URL( import.meta.url ), { workerData: { helps: { port: port2, calls, own: k + 1, all: many + 1 } }, transferList: [ port2 ] } );
		return { port: port1, worker };

	} );
	const call = ( message ) => { for ( const { port } of helpers ) port.postMessage( message ); Atomics.add( calls, 0, 1 ); Atomics.notify( calls, 0 ); };
	return {
		knows: ( recipe ) => call( { recipe } ),
		share( name, chart, set, given, from, to ) {

			const strip = stripOf( from, to ), strips = Math.ceil( to / strip ) - Math.floor( from / strip ), job = { name, given, from, to, state: new Int32Array( new SharedArrayBuffer( 4 * ( strips + 2 ) ) ) };
			call( { ...job, chart } );
			help( job, chart, set, 0, many + 1 );
			for ( let done; ( done = Atomics.load( job.state, strips ) ) < strips; ) Atomics.wait( job.state, strips, done );
			if ( Atomics.load( job.state, strips + 1 ) ) throw new Error( `one who helped with "${ name }" could not do it: what he says of it stands above` );

		},
		async end() { await Promise.all( helpers.map( ( { port, worker } ) => { port.close(); return worker.terminate(); } ) ); },
	};

}

if ( workerData?.helps ) {

	const { port, calls, own, all } = workerData.helps;
	let recipe = null, held = null;
	for ( ;; ) {

		const seen = Atomics.load( calls, 0 ), got = receiveMessageOnPort( port );
		if ( ! got ) { Atomics.wait( calls, 0, seen ); continue; }
		const { chart, ...job } = got.message;
		if ( job.recipe ) { ( { recipe } = job ); held = null; continue; }
		// ( the chart comes anew each time, on the same memory: what the rock keeps in mind is good as long as the cells are as wide )
		if ( held?.chart.cell !== chart.cell ) held = { chart, set: settingOf( recipe, makers, chart ) };
		else { const { laid } = held.chart; laid.splice( 0, laid.length, ...chart.laid ); Object.assign( held.chart, chart, { laid } ); }
		try { help( job, held.chart, held.set, own, all ); } catch ( e ) { console.error( e ); }

	}

}
