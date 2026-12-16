// Reads a .cpuprofile: where a function's time goes, and who calls it.
//
// It answers "what under this function takes the time" and "from where is it called" for a profile
// that probe.mjs or profile-frame.mjs wrote with `--cpu-profile` (V8's sampling profiler through the
// DevTools protocol), without opening DevTools. The summary those tools print lists the busiest
// functions; this splits one of them.
//
// Usage:
//   node tools/kit/read-cpuprofile.mjs <file.cpuprofile> [--under name]... [--callers name]...
//       [--top 15] [--depth 4]
//   node tools/kit/read-cpuprofile.mjs load.cpuprofile --under createWorld --callers noise3
//
// Options:
//   --under name    ms under each direct callee of the function: every sample with it on the stack,
//                   given to the callee below its outermost call (`(self)`: in the function itself)
//   --callers name  ms of the function by the chain of callers above it, `--depth` frames long
//   --top n         rows per table (15)
//   --depth n       the callers' chain's frames, the function's own included (4)
//
// A name matches a frame's function name exactly (`createWorld`, `SeaLife`, a class's constructor by
// its class). A row reads `ms name file:line`. Without --under or --callers it prints the busy ms
// and the functions with the most self and total ms (the summary probe.mjs records,
// tools/kit/cpuprofile.mjs). A production build's names are minified: profile the dev server
// (`tools/kit/serve.mjs dev`) for readable ones.
//
// Exit codes: 0 printed; 2 a bad option or an unreadable file.
import './help.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { summariseProfile } from './cpuprofile.mjs';

const args = process.argv.slice( 2 );
const under = [], callers = [];
let file = null, top = 15, depth = 4;
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ], v = args[ i + 1 ];
	if ( a === '--under' && v ) { under.push( v ); i ++; }
	else if ( a === '--callers' && v ) { callers.push( v ); i ++; }
	else if ( a === '--top' && Number( v ) > 0 ) { top = Number( v ); i ++; }
	else if ( a === '--depth' && Number( v ) > 0 ) { depth = Number( v ); i ++; }
	else if ( ! a.startsWith( '--' ) && file === null ) file = a;
	else {

		console.error( `read-cpuprofile: unknown or incomplete option ${ a } (--help)` );
		process.exit( 2 );

	}

}
let profile;
try {

	profile = JSON.parse( fs.readFileSync( file ?? '', 'utf8' ) );

} catch ( error ) {

	console.error( `read-cpuprofile: cannot read ${ file ?? '(no file given)' }: ${ error.message }` );
	process.exit( 2 );

}

const nodes = new Map( profile.nodes.map( ( n ) => [ n.id, n ] ) );
const parent = new Map();
for ( const n of profile.nodes ) for ( const c of n.children ?? [] ) parent.set( c, n.id );
const label = ( n ) => {

	const f = n.callFrame;
	return `${ f.functionName || '(anonymous)' } ${ f.url ? `${ path.basename( f.url.split( '?' )[ 0 ] ) }:${ f.lineNumber + 1 }` : '' }`.trim();

};
// each sample's stack, innermost first, with its ms
const samples = profile.samples.map( ( id, i ) => {

	const stack = [];
	for ( let at = id; at !== undefined; at = parent.get( at ) ) stack.push( nodes.get( at ) );
	return { stack, ms: ( profile.timeDeltas[ i + 1 ] ?? 0 ) / 1000 };

} );
const table = ( title, map ) => {

	const rows = [ ...map ].sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
	console.log( title );
	for ( const [ name, ms ] of rows.slice( 0, top ) ) console.log( `  ${ String( Math.round( ms ) ).padStart( 6 ) }  ${ name }` );

};

if ( under.length === 0 && callers.length === 0 ) {

	const s = summariseProfile( profile, 1, { top } );
	console.log( `busy ${ Math.round( s.busy ) } ms, idle ${ Math.round( s.idle ) } ms` );
	table( 'self', s.self.map( ( r ) => [ r.name, r.ms ] ) );
	table( 'total', s.total.map( ( r ) => [ r.name, r.ms ] ) );

}
for ( const name of under ) {

	const by = new Map();
	let total = 0;
	for ( const { stack, ms } of samples ) {

		const k = stack.findLastIndex( ( n ) => n.callFrame.functionName === name );
		if ( k < 0 ) continue;
		total += ms;
		const key = k > 0 ? label( stack[ k - 1 ] ) : '(self)';
		by.set( key, ( by.get( key ) ?? 0 ) + ms );

	}
	table( `${ Math.round( total ) } ms under ${ name }`, by );

}
for ( const name of callers ) {

	const by = new Map();
	let total = 0;
	for ( const { stack, ms } of samples ) {

		const k = stack.findIndex( ( n ) => n.callFrame.functionName === name );
		if ( k < 0 ) continue;
		total += ms;
		const key = stack.slice( k, k + depth ).filter( ( n ) => n.callFrame.functionName !== '(root)' ).map( label ).join( ' < ' );
		by.set( key, ( by.get( key ) ?? 0 ) + ms );

	}
	table( `${ Math.round( total ) } ms in ${ name }, by its callers`, by );

}
