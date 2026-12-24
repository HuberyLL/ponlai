// Turns on this machine, first come, first served, for work of which only so much may run at once.
//
// A request is an empty file named `<time>-<pid>` in the queue's folder. It is the process's place
// in the line until it goes, and a dead process's file is removed by whoever looks next, so a tool
// that was killed never blocks the others.
//
// A module; it prints nothing.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function alive( pid ) {

	try { process.kill( pid, 0 ); return true; } catch ( error ) { return error.code === 'EPERM'; }

}

const pidOf = ( ticket ) => Number( ticket.split( '-' )[ 1 ] );

/** The live requests in the folder `queue`, oldest first; other processes' alone with `others`. */
export function tickets( queue, { others = false } = {} ) {

	let names = [];
	try { names = readdirSync( queue ).sort(); } catch { /* nobody has asked yet */ }
	return names.filter( ( name ) => {

		if ( alive( pidOf( name ) ) ) return ! others || pidOf( name ) !== process.pid;
		rmSync( path.join( queue, name ), { force: true } );
		return false;

	} );

}

/** Joins the line in the folder `queue` and waits until this request is the oldest and `free()`
 * holds; `onWait( ahead )` is called once if that takes more than three seconds. Resolves to a
 * function that leaves the line: until then the next one waits. The process's exit leaves it too. */
export async function takeTurn( queue, { free = () => true, onWait = () => {} } = {} ) {

	const name = `${ Date.now() }-${ process.pid }`, file = path.join( queue, name ), started = Date.now();
	mkdirSync( queue, { recursive: true } );
	writeFileSync( file, '' );
	const leave = () => { rmSync( file, { force: true } ); process.off( 'exit', leave ); };
	process.on( 'exit', leave );
	for ( let said = false; ; ) {

		const line = tickets( queue );
		if ( line[ 0 ] === name && free() ) return leave;
		if ( ! said && Date.now() - started > 3000 ) { said = true; onWait( line.indexOf( name ) ); }
		await new Promise( ( resolve ) => setTimeout( resolve, 400 ) );

	}

}
