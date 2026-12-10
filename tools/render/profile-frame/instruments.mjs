// tools/render/profile-frame.mjs's Xcode Instruments recording (`--instruments`): a trace of each
// scene's measured window, recorded by `xcrun xctrace` attached to the run's Chrome GPU process, with
// the GPU's work named by our passes (docs/reference/profile-frame.md, Instruments).
//
// - The page loads with `?profile=labels`: the frame profiler gives each render and compute pass its
//   label as its GPU label, and Chrome runs with Dawn's `use_user_defined_labels_in_backend`, so the
//   Metal encoders in the trace carry the names the profile's tables use.
// - `metal` records the Metal System Trace template (each encoder's time on the GPU; the shader
//   stages and memory traffic are in Instruments' own views), `hitches` the Animation Hitches
//   template (when frames reached the display). The trace files are kept beside the run's results,
//   one per scene, for Instruments to open.
// - xctrace starts recording a second or two after it is launched, so the trace starts a little
//   into the window and runs as long as the window. A trace is large (gigabytes for a few seconds
//   at 4K) and slow to write: keep the window to a few seconds (`--seconds`).
// - A trace that could not be recorded (xctrace missing, the attach refused) is reported with
//   xctrace's own message, and the run goes on: the profile's own timestamps still split the frame
//   by pass, and `--scales` splits it into the part that follows the pixel count.

import { execFile, execFileSync } from 'node:child_process';
import path from 'node:path';
import { state } from './state.mjs';
import { progress } from './guard.mjs';

export const TEMPLATES = { metal: 'Metal System Trace', hitches: 'Animation Hitches' };

// the run's Chrome GPU process: the descendant of its browser process started as the GPU process
function gpuProcess() {

	const procs = execFileSync( 'ps', [ '-A', '-o', 'pid=,ppid=,command=' ], { encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 24 } ).split( '\n' )
		.map( ( line ) => line.trim().match( /^(\d+)\s+(\d+)\s+(.*)$/ ) ).filter( Boolean ).map( ( [ , pid, ppid, command ] ) => ( { pid: Number( pid ), ppid: Number( ppid ), command } ) );
	const tree = new Set( [ state.runChromePid ] );
	for ( let grew = true; grew; ) {

		grew = false;
		for ( const p of procs ) if ( tree.has( p.ppid ) && ! tree.has( p.pid ) ) { tree.add( p.pid ); grew = true; }

	}
	return procs.find( ( p ) => tree.has( p.pid ) && p.command.includes( '--type=gpu-process' ) )?.pid ?? null;

}

// Records `template` for `seconds` into `<out>/<scene><suffix>-<template>.trace` (the suffix tells a
// repeat's windows apart: xctrace adds a run to a trace that exists); resolves to { file, seconds }
// or { error } once xctrace has written the file.
export function recordTrace( template, out, scene, seconds, suffix = '' ) {

	const pid = state.runChromePid ? gpuProcess() : null;
	if ( ! pid ) return Promise.resolve( { error: 'no Chrome GPU process found under the run\'s browser' } );
	const file = path.join( out, `${ scene }${ suffix }-${ template }.trace` );
	const args = [ 'xctrace', 'record', '--template', TEMPLATES[ template ], '--attach', String( pid ), '--time-limit', `${ Math.max( 1, Math.round( seconds ) ) }s`, '--output', file, '--no-prompt' ];
	// After its time limit xctrace processes what it recorded before it writes the file: minutes for
	// a few seconds of a 4K frame (a 5 s Metal System Trace took over two), so the wait reports
	// progress to the hang guard instead of timing out
	const alive = setInterval( progress, 10000 );
	return new Promise( ( resolve ) => execFile( 'xcrun', args, { maxBuffer: 1 << 24 }, ( error, stdout, stderr ) => {

		clearInterval( alive );
		resolve( error ? { error: ( stderr || stdout || error.message ).trim().split( '\n' ).slice( - 3 ).join( ' ' ) } : { file, pid } );

	} ) );

}

// One table of `xctrace export`'s XML: its columns (by mnemonic) and its rows, each value the
// column element's text (a number's raw value, a label's text), or null where the row has none.
// xctrace writes each value once with an id and refers to it after (`ref`).
export function parseTable( xml ) {

	const columns = [ ...xml.matchAll( /<mnemonic>([^<]*)<\/mnemonic>/g ) ].map( ( m ) => m[ 1 ] );
	const values = new Map(), rows = [];
	let row = null;
	const stack = [];
	for ( const m of xml.matchAll( /<(\/?)([\w-]+)((?:\s+[\w-]+="[^"]*"|\s+[\w-]+='[^']*')*)\s*(\/?)>|([^<]+)/g ) ) {

		const [ , close, tag, attrs, empty, text ] = m;
		if ( text !== undefined ) {

			if ( stack.length ) stack[ stack.length - 1 ].text += text;
			continue;

		}
		if ( tag === 'row' ) {

			if ( close ) rows.push( row );
			row = close ? null : [];
			continue;

		}
		if ( ! row ) continue;
		if ( close ) {

			const e = stack.pop();
			if ( e.id ) values.set( e.id, e.text );
			if ( stack.length === 0 ) row.push( e.text );
			continue;

		}
		const id = attrs.match( /\bid="(\d+)"/ )?.[ 1 ], ref = attrs.match( /\bref="(\d+)"/ )?.[ 1 ];
		if ( empty ) {

			if ( stack.length === 0 ) row.push( tag === 'sentinel' ? null : ref ? values.get( ref ) ?? null : '' );
			else if ( ref ) stack[ stack.length - 1 ].text += values.get( ref ) ?? '';
			continue;

		}
		stack.push( { id, text: '' } );

	}
	return { columns, rows };

}

const unescape = ( text ) => text.replace( /&lt;/g, '<' ).replace( /&gt;/g, '>' ).replace( /&quot;/g, '"' ).replace( /&apos;/g, '\'' ).replace( /&amp;/g, '&' );

// The GPU time by pass from a Metal System Trace, per frame: { frames, passes: [ { pass, vertex,
// fragment, compute, encoders } ] } (ms per frame by the GPU's channel, sorted by their sum), or
// { error }. A GPU interval is joined to its encoder through the submission it ran in
// (metal-gpu-submission-to-command-buffer-id), and named by the encoder's label less Dawn's prefix.
// `fps`: the window's frame rate, to turn the trace's span into frames.
export async function tracePasses( file, fps ) {

	const table = ( schema ) => new Promise( ( resolve, reject ) => execFile( 'xcrun', [ 'xctrace', 'export', '--input', file, '--xpath', `/trace-toc/run[@number="1"]/data/table[@schema="${ schema }"]` ], { maxBuffer: 1 << 30 }, ( error, stdout, stderr ) => {

		if ( error ) reject( new Error( ( stderr || error.message ).trim().split( '\n' ).slice( - 2 ).join( ' ' ) ) );
		else resolve( parseTable( stdout ) );

	} ) );
	try {

		const [ intervals, submissions, encoders ] = await Promise.all( [ table( 'metal-gpu-intervals' ), table( 'metal-gpu-submission-to-command-buffer-id' ), table( 'metal-application-encoders-list' ) ] );
		return passTimes( intervals, submissions, encoders, fps );

	} catch ( error ) {

		return { error: error.message };

	}

}

// the join and the sums of tracePasses, from the three parsed tables
export function passTimes( intervals, submissions, encoders, fps ) {

	const col = ( t, name ) => {

		const i = t.columns.indexOf( name );
		if ( i < 0 ) throw new Error( `the trace's tables have no column ${ name }` );
		return i;

	};
	const label = new Map();
	// Dawn's encoders: its passes by our labels, its copies as numbered blit commands
	for ( const r of encoders.rows ) label.set( r[ col( encoders, 'encoder-id' ) ], unescape( r[ col( encoders, 'encoder-label' ) ] ?? '' ).replace( /^Dawn_(Render|Compute)PassEncoder_?/, '' ).replace( /^Blit Command \d+$/, 'copies (blit)' ) || '(unlabelled)' );
	// a submission is one encoder's work, but a few hold two (coalesced): their time is listed
	// apart, not given to either pass
	const encodersOf = new Map();
	for ( const r of submissions.rows ) {

		const id = r[ col( submissions, 'gpu-submission-id' ) ];
		const set = encodersOf.get( id ) ?? new Set();
		set.add( r[ col( submissions, 'encoder-id' ) ] );
		encodersOf.set( id, set );

	}
	for ( const set of encodersOf.values() ) if ( set.size > 1 ) label.set( set, '(several passes)' );
	const encoderOf = new Map( [ ...encodersOf ].map( ( [ id, set ] ) => [ id, set.size > 1 ? set : [ ...set ][ 0 ] ] ) );
	const [ start, duration, channel, submission ] = [ 'start', 'duration', 'channel-name', 'gpu-submission-id' ].map( ( name ) => col( intervals, name ) );
	const sums = new Map();
	let first = Infinity, last = - Infinity, unmatched = 0;
	for ( const r of intervals.rows ) {

		const t = Number( r[ start ] ), d = Number( r[ duration ] );
		first = Math.min( first, t );
		last = Math.max( last, t + d );
		const encoder = encoderOf.get( r[ submission ] );
		const name = encoder !== undefined ? label.get( encoder ) : undefined;
		if ( name === undefined ) {

			unmatched += d;
			continue;

		}
		const s = sums.get( name ) ?? { pass: name, vertex: 0, fragment: 0, compute: 0, encoders: new Set() };
		const kind = String( r[ channel ] ).toLowerCase();
		if ( kind in s ) s[ kind ] += d;
		s.encoders.add( encoder );
		sums.set( name, s );

	}
	const frames = ( last - first ) / 1e9 * fps;
	const ms = ( ns ) => Math.round( ns / 1e6 / frames * 1000 ) / 1000;
	const passes = [ ...sums.values() ].map( ( s ) => ( { pass: s.pass, vertex: ms( s.vertex ), fragment: ms( s.fragment ), compute: ms( s.compute ), encoders: Math.round( s.encoders.size / frames * 10 ) / 10 } ) )
		.sort( ( a, b ) => ( b.vertex + b.fragment + b.compute ) - ( a.vertex + a.fragment + a.compute ) );
	return { frames: Math.round( frames ), seconds: Math.round( ( last - first ) / 1e7 ) / 100, unmatched: ms( unmatched ), passes };

}
