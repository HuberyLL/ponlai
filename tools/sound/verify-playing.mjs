// Checks that a browser plays what the sound system has decided ( packages/sound/Speakers.ts ), by the waves that come out: nothing is heard, and no graphics card is asked.
//
// It starts a server and a browser without a window, which works the sounds out faster than they would last ( OfflineAudioContext ), from recordings made in the page. It checks that
// - what is to the right comes louder from the right, what is ahead or behind from both alike;
// - it is as loud as was decided, near and far;
// - a knock 343 m off comes a second later;
// - a sound that goes on does so evenly, though it is put together from pieces of a short recording and the page stands still for a second, and one that is stopped leaves no crack;
// - a soft sound that goes under in a bang comes back as loud as it was;
// - a dozen bangs at once stay under the loudest that a speaker can give;
// - two layers of a piece of music run together to the sample, also where one is heard only later.
//
// Usage:
//   node tools/sound/verify-playing.mjs [--port=N]
//
// Options:
//   --port=N   the server's port (default 6470)
//
// Output: one line for each on stdout, with what was measured; a failed one begins with FAIL.
//
// GPU lock and browser: a browser, no lock: it draws nothing. Run it after a change to Speakers.ts or echo.ts.
//
// Cost: about ten seconds.
//
// Exit codes: 0 all hold; 1 one does not, or the page failed.
import '../kit/help.mjs';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from '../kit/gentle-pages.mjs';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), port = Number( process.argv.find( ( a ) => a.startsWith( '--port=' ) )?.slice( 7 ) ?? 6470 );
const server = await createServer( { root, logLevel: 'error', server: { port, hmr: false, watch: { ignored: [ '**' ] } } } );
let browser = null, code = 0;
try {

	await server.listen();
	browser = await chromium.launch( { headless: true } );
	const page = await browser.newPage();
	page.on( 'pageerror', ( e ) => { console.log( 'FAIL', e.stack ?? e.message ); code = 1; } );
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) console.log( m.text() ); } );
	await page.goto( server.resolvedUrls.local[ 0 ] );
	for ( const [ holds, says ] of await page.evaluate( measures ) ) { console.log( holds ? 'ok  ' : 'FAIL', says ); if ( ! holds ) code = 1; }

} catch ( error ) {

	console.log( String( error.stack ?? error ).slice( 0, 3000 ) );
	code = 1;

} finally {

	await browser?.close().catch( () => {} );
	await server.close();

}
process.exit( code );

/** Runs in the page: what was measured of each, and whether it holds. */
async function measures() {

	const { Hearing, Score, Speakers } = await import( '/packages/sound/index.ts' ), { loudnessOf } = await import( '/packages/sound/Recording.ts' ), { chance } = await import( '/packages/sound/chance.ts' );
	const RATE = 48000, STEP = 768, told = [], tell = ( holds, says ) => told.push( [ holds, says ] ), dB = ( p ) => 10 * Math.log10( Math.max( p, 1e-14 ) );
	const SOUNDS = {
		noise: { group: 'sounds', loud: 70, takes: 1, goes: true }, murmur: { group: 'sounds', loud: 70, takes: 1, goes: true }, tick: { group: 'sounds', loud: 80, takes: 1 }, bang: { group: 'sounds', loud: 118, wide: 3, takes: 1, most: 20 }, tone: { group: 'sounds', loud: 70, takes: 1, goes: true },
		one: { group: 'music', loud: - 20, takes: 1, loops: 1.5 }, other: { group: 'music', loud: - 20, takes: 1, loops: 1.5 },
	};
	// ( a plainer chance is like itself further on, and two pieces of it then add up to more or less than they should )
	const next = chance( 1 ), rnd = () => next() * 2 - 1, recording = ( seconds, of ) => {

		const many = Math.round( seconds * RATE ), sounds = new AudioBuffer( { length: many, sampleRate: RATE, numberOfChannels: 1 } ), data = sounds.getChannelData( 0 );
		for ( let i = 0; i < many; i ++ ) data[ i ] = of( i / RATE );
		return { sounds, ...loudnessOf( [ data ], RATE ) };

	};
	let low = 0;
	const music = Float32Array.from( { length: 1.5 * RATE }, () => 0.3 * rnd() ), there = {
		'noise-1': recording( 3, () => 0.3 * rnd() ), 'murmur-1': recording( 3, () => low += ( rnd() - low ) * 0.06 ), 'tick-1': recording( 0.05, ( t ) => 0.8 * rnd() * Math.exp( - t / 0.01 ) ), 'bang-1': recording( 0.6, ( t ) => rnd() * Math.exp( - t / 0.2 ) ), 'tone-1': recording( 4, ( t ) => 0.5 * Math.sin( 2 * Math.PI * 220 * t ) ),
		'one-1': recording( 1.5, ( t ) => music[ Math.round( t * RATE ) ] ), 'other-1': recording( 1.5, ( t ) => - music[ Math.round( t * RATE ) ] ),
	}, known = ( take ) => there[ take ] ?? null, ear = { at: [ 0, 0, 0 ], ahead: [ 0, 0, - 1 ], right: [ 1, 0, 0 ], up: [ 0, 1, 0 ] };
	/** What comes out of both speakers in so many seconds; `each( hearing, second )` lets things happen; `stands`: from when to when the page stands still. */
	const plays = async ( seconds, each, air = {}, stands = [ 0, 0 ] ) => {

		const context = new OfflineAudioContext( 2, seconds * RATE, RATE ), hearing = new Hearing( SOUNDS, known, [], air ), speakers = new Speakers( context, known );
		// ( what fails in a step would leave the context standing for ever )
		let fails;
		const failed = new Promise( ( _, no ) => { fails = no; } );
		for ( let at = 0; at < seconds * RATE; at += STEP ) context.suspend( at / RATE ).then( () => { if ( at / RATE > stands[ 0 ] && at / RATE < stands[ 1 ] ) return context.resume(); hearing.step( context.currentTime, ear ); each( hearing, context.currentTime ); speakers.step( hearing ); return context.resume(); } ).catch( fails );
		const out = await Promise.race( [ context.startRendering(), failed ] );
		return [ 0, 1 ].map( ( k ) => out.getChannelData( k ) );

	};
	const once = ( does ) => { let done = false; return ( hearing, s ) => { if ( ! done ) { done = true; does( hearing, s ); } }; }, power = ( track, a, b ) => { let sum = 0; for ( let i = Math.round( a * RATE ); i < b * RATE; i ++ ) sum += track[ i ] ** 2; return sum / ( b - a ) / RATE; };

	for ( const [ where, at, least, most ] of [ [ 'right', [ 10, 0, 0 ], 3, 30 ], [ 'left', [ - 10, 0, 0 ], - 30, - 3 ], [ 'ahead', [ 0, 0, - 10 ], - 1.5, 1.5 ], [ 'behind', [ 0, 0, 10 ], - 1.5, 1.5 ] ] ) {

		const [ l, r ] = await plays( 1.5, once( ( h ) => h.begin( 'noise', at ) ) ), more = dB( power( r, 0.5, 1.5 ) ) - dB( power( l, 0.5, 1.5 ) );
		tell( more >= least && more <= most, `${ where }: the right ear hears ${ more.toFixed( 1 ) } dB more` );

	}
	// ( low notes, of which the air takes nothing on the way )
	const over = [];
	for ( const far of [ 4, 16, 64 ] ) {

		let one = null;
		const [ l, r ] = await plays( 2, once( ( h ) => { one = h.begin( 'murmur', [ 0, 0, - far ] ); } ) ), out = loudnessOf( [ l.subarray( RATE ), r.subarray( RATE ) ], RATE ).level;
		over.push( out - one.comes );
		// ( what the browser takes for a head makes some notes louder and others softer )
		tell( Math.abs( over.at( - 1 ) ) < 3.5, `${ far } m ahead: decided ${ one.comes.toFixed( 1 ) } dB, comes out at ${ out.toFixed( 1 ) }` );

	}
	tell( Math.max( ...over ) - Math.min( ...over ) < 0.5, `from near to far that is the same to ${ ( Math.max( ...over ) - Math.min( ...over ) ).toFixed( 2 ) } dB` );
	{

		const [ l ] = await plays( 2, once( ( h ) => h.begin( 'tick', [ 0, 0, - 343 ] ) ) ), peak = l.reduce( ( m, v ) => Math.max( m, Math.abs( v ) ), 0 ), first = l.findIndex( ( v ) => Math.abs( v ) > peak * 0.2 ) / RATE;
		tell( Math.abs( first - 1 ) < 0.04, `343 m off it comes after ${ first.toFixed( 3 ) } s` );

	}
	{

		// ( the page stands still for a second, just when a next piece is due )
		const [ l, r ] = await plays( 16, once( ( h ) => h.begin( 'noise', null ) ), {}, [ 4.6, 5.6 ] ), bits = Array.from( { length: 140 }, ( _, k ) => dB( power( l, 1 + k / 10, 1.1 + k / 10 ) + power( r, 1 + k / 10, 1.1 + k / 10 ) ) ), swing = Math.max( ...bits ) - Math.min( ...bits );
		tell( swing < 1, `put together from pieces, it is even to ${ swing.toFixed( 1 ) } dB` );

	}
	{

		// ( a crack is what is high where there is only a low tone )
		const crack = ( [ l ], a, b ) => { let most = 0; for ( let i = Math.round( a * RATE ); i < b * RATE; i ++ ) most = Math.max( most, Math.abs( l[ i - 1 ] - 2 * l[ i ] + l[ i + 1 ] ) ); return most; };
		let one = null;
		const out = await plays( 3, ( h, s ) => { one ??= h.begin( 'tone', null ); if ( s > 2 ) one.stop( 0.2 ); } ), steady = crack( out, 1, 1.9 ), ends = crack( out, 1.95, 2.9 ), left = dB( power( out[ 0 ], 2.7, 2.9 ) );
		tell( ends < steady * 1.5, `one that is stopped cracks ${ ( ends / steady ).toFixed( 2 ) } times what it is itself` );
		tell( left < - 90, `and leaves ${ left.toFixed( 0 ) } dB` );

	}
	{

		let soft = null, bang = null, under = false;
		const [ l ] = await plays( 9, ( h, s ) => { soft ??= h.begin( 'tone', null, { lift: - 35 } ); if ( s > 2 ) bang ??= h.begin( 'bang', [ 3, 0, 0 ] ); under ||= s > 2 && ! soft.heard; } ), before = dB( power( l, 1, 2 ) ), after = dB( power( l, 8, 9 ) );
		tell( under && Math.abs( after - before ) < 1, `a soft one ${ under ? 'goes under in a bang' : 'is heard beside a bang' } and is ${ ( after - before ).toFixed( 1 ) } dB louder after it` );

	}
	{

		const [ l, r ] = await plays( 1.5, once( ( h ) => { for ( let k = 0; k < 12; k ++ ) h.begin( 'bang', [ 4 * Math.cos( k ), 0, 4 * Math.sin( k ) ] ); } ), { echoes: { near: 1, far: 1 } } ), peak = Math.max( ...[ l, r ].map( ( t ) => t.reduce( ( m, v ) => Math.max( m, Math.abs( v ) ), 0 ) ) );
		tell( peak < 1, `twelve bangs at once have their peak at ${ ( 20 * Math.log10( peak ) ).toFixed( 1 ) } dB` );

	}
	{

		// ( the second layer is the first one turned over: where both run together to the sample, nothing is left )
		let score = null;
		const [ l ] = await plays( 9, ( h, s ) => { score ??= new Score( h, { piece: { layers: [ { sound: 'one', from: 0 }, { sound: 'other', from: 0.5 } ], bar: 1.5, leaves: 1 } } ); score.step( 'piece', s > 2.2 ? 1 : 0 ); } ), alone = dB( power( l, 1, 2 ) ), both = dB( power( l, 8, 9 ) );
		tell( both < alone - 50, `a layer and its opposite, heard from ${ alone.toFixed( 0 ) } dB on, leave ${ both.toFixed( 0 ) } dB` );

	}
	return told;

}
