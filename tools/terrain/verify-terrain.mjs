// Checks what the terrain generator (packages/terrain/) promises: no special cases, no seams, nothing left hanging, the same ground every time.
//
// Usage:
//   node tools/terrain/verify-terrain.mjs                     every check
//   node tools/terrain/verify-terrain.mjs --prove             the checks on planted faults
//   node tools/terrain/verify-terrain.mjs --digest <recipe>   one recipe's digest, worked out from nothing
//
// What it checks, each a failure when broken:
// 1. The kernel names no landform, no process and no kind of rock.
// 2. Two areas that overlap agree to the last bit where they do, for every recipe, and a part is the
//    same whichever parts were grown before it.
// 3. `floating` is `pillars` with two events added and one law changed, and up to the first of those
//    events both are the same ground to the last bit.
// 4. Where what nothing holds falls, nothing hangs: every stone of a stretch of towers, and of a roof
//    that stands between two pits, sampled each metre, is joined to the ground. A single sample may be
//    a bump whose root is thinner than that.
// 5. What an eruption lays is all there, to the hundredth part, is rock of its own kind, and has the
//    rock from before under it.
// `--prove` plants the fault that each of them is for and fails unless the check finds it.
//
// Output: a line per check, then the digest of each recipe: the first level and six parts. Two
// machines that print the same digests grow the same ground.
//
// GPU lock and browser: neither. Cost: about two minutes.
//
// Exit codes: 0 everything passes; 1 a failure (listed) or a bad option.
import '../kit/help.mjs';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { growGround, growPart, growWorld, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { solidAt, spanAt } from '../../packages/terrain/kernel/ground.ts';
import { cellAt } from '../../packages/terrain/kernel/chart.ts';
import { makers } from '../../packages/terrain/makers.ts';
import * as recipes from '../../packages/terrain/recipes/index.ts';
import { growArea, growFirst } from './grow.mjs';

const KERNEL = new URL( '../../packages/terrain/kernel/', import.meta.url ), [ option, asked ] = process.argv.slice( 2 ), prove = option === '--prove';
if ( option && ! prove && ! ( option === '--digest' && recipes[ asked ] ) ) {

	console.error( `verify-terrain: bad option '${ process.argv.slice( 2 ).join( ' ' ) }' ( --prove, --digest ${ Object.keys( recipes ).join( '|' ) } )` );
	process.exit( 1 );

}
let failed = 0;
const say = ( good, text ) => { console.log( `${ good ? 'pass' : 'FAIL' }  ${ text }` ); if ( ! good ) failed ++; };
// with --prove a check has to find the fault planted for it
const expect = ( faults, text ) => prove ? say( faults.length > 0, `finds a planted fault: ${ text }` ) : say( faults.length === 0, faults.length ? `${ text }: ${ faults.slice( 0, 4 ).join( '; ' ) }` : text );

const digest = ( ...arrays ) => arrays.reduce( ( h, a ) => h.update( new Uint8Array( a.buffer, a.byteOffset, a.byteLength ) ), createHash( 'sha1' ) ).digest( 'hex' ).slice( 0, 12 );

if ( option === '--digest' ) {

	// not from the first levels that are kept: another machine may have written those
	const w = growWorld( recipes[ asked ], makers ), ids = [ ...new Set( w.parts ) ].filter( ( id ) => id >= 0 ).filter( ( _, k ) => k % 97 === 5 ).slice( 0, 6 );
	console.log( `${ asked }: first level ${ digest( w.chart.rock, w.chart.flow, w.parts ) }, ${ ids.length } parts ${ digest( ...ids.flatMap( ( id ) => { const { chart } = growPart( w, id ); return [ chart.rock, chart.low, ...( chart.blocks ? [ chart.blocks.top, chart.blocks.foot ] : [] ) ]; } ) ) }` );
	process.exit( 0 );

}
const digests = prove ? [] : Object.keys( recipes ).map( ( name ) => promisify( execFile )( process.execPath, [ fileURLToPath( import.meta.url ), '--digest', name ] ) );

// 1. names
{

	const LANDFORMS = 'mountain|hill|ridge|peak|valley|canyon|gorge|river|lake|island|isle|coast|beach|cliff|plateau|mesa|pillar|tower|cave|arch|dune|volcano|crater|glacier|float|fantasy|magic|real', NAMES = new RegExp( `(${ LANDFORMS }|${ [ ...Object.keys( makers.processes ), ...Object.keys( makers.rocks ) ].filter( ( n ) => n !== 'break' ).join( '|' ) })`, 'i' );
	const faults = [];
	for ( const f of readdirSync( KERNEL ) ) {

		// what the code says, without its comments and its number types
		let code = readFileSync( new URL( f, KERNEL ), 'utf8' ).replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /\/\/.*$/gm, '' ).replace( /\bFloat(32|64)Array\b/g, '' );
		if ( prove && f === 'evaluate.ts' ) code += '\nif ( recipe.floating ) skip();';
		for ( const line of code.split( '\n' ) ) { const m = line.match( NAMES ); if ( m ) faults.push( `${ f } says "${ m[ 0 ] }" in: ${ line.trim() }` ); }

	}
	expect( faults, 'the kernel names no landform, no process and no kind of rock' );

}

// 2. areas and order
const AREAS = { mountains: [ - 400, - 300, 0, 100 ], pillars: [ 1900, 700, 2300, 1100 ], floating: [ 1900, 500, 2900, 1300 ], caves: [ - 1250, - 2010, - 950, - 1710 ], volcano: [ - 100, - 100, 300, 300 ], caldera: [ 0, 0, 400, 400 ] };
const toArea = ( [ x0, z0, x1, z1 ] ) => ( { x0, z0, x1, z1 } );
for ( const [ name, recipe ] of Object.entries( recipes ) ) {

	let a = toArea( AREAS[ name ] ?? [ - 200, - 200, 200, 200 ] ), b = { x0: a.x0 + 100, z0: a.z0 + 60, x1: a.x1 + 100, z1: a.z1 + 60 }, hangs = null;
	if ( ! recipe.laws.fall ) {

		// where something hangs, one area ends in the middle of it: of all in the area, the one nearest to its middle
		const { world, parts } = await growArea( recipe, a ), far = ( { at: [ x, , z ] } ) => Math.hypot( x - ( a.x0 + a.x1 ) / 2, z - ( a.z0 + a.z1 ) / 2 );
		hangs = growGround( world, a, parts ).pieces.sort( ( p, q ) => far( p ) - far( q ) )[ 0 ];
		if ( ! hangs || far( hangs ) > 300 ) { say( false, `${ name }: nothing hangs in the area the check looks at, so it would say nothing` ); continue; }
		const [ x, , z ] = hangs.at;
		a = toArea( [ x - 250, z - 150, x + 10, z + 150 ] );
		b = toArea( [ x - 120, z - 110, x + 170, z + 210 ] );

	}
	const grounds = [];
	for ( const area of [ a, b ] ) {

		const { world, parts } = await growArea( recipe, area );
		// the fault: the second area is put together without a third of its parts
		grounds.push( growGround( world, area, prove && area === b ? parts.filter( ( p ) => p.id % 3 ) : parts ) );

	}
	const faults = [], { chart: { rock, low }, pieces, hollows } = grounds[ 0 ], lo = hollows.reduce( ( m, { line } ) => Math.min( m, line[ 1 ] ), low.reduce( ( m, y ) => Math.min( m, y ), Infinity ) ), hi = pieces.reduce( ( m, p ) => Math.max( m, p.at[ 1 ] + p.reach ), rock.reduce( ( m, y ) => Math.max( m, y ), - Infinity ) ) + 10;
	let places = 0, close = 0;
	for ( let z = b.z0 + 0.5; z < a.z1; z += 9.3 ) for ( let x = b.x0 + 0.5; x < a.x1; x += 9.3 ) for ( let y = lo; y < hi; y += 6.7 ) {

		const p = solidAt( grounds[ 0 ], x, y, z, 1.5 ), q = solidAt( grounds[ 1 ], x, y, z, 1.5 );
		places ++;
		if ( Math.abs( p ) < 5 ) close ++;
		if ( p !== q ) faults.push( `at ${ x.toFixed( 1 ) }, ${ y.toFixed( 1 ) }, ${ z.toFixed( 1 ) }: ${ p } and ${ q }` );

	}
	if ( hangs && ! prove ) for ( const g of grounds ) if ( ! g.pieces.some( ( p ) => p.id === hangs.id ) ) faults.push( `the piece ${ hangs.id } hangs in one area and not in the other` );
	expect( faults, `${ name }: two areas agree at ${ places } places, ${ close } of them within 5 m of the surface${ hangs ? `, where one ends in the middle of a piece that hangs, ${ Math.round( 2 * hangs.reach ) } m long` : '' }` );

}
{

	const world = growFirst( recipes.pillars ), ids = partsFor( world, toArea( [ 2250, 800, 2350, 900 ] ) ).slice( 0, 12 ), faults = [];
	const of = ( id, w ) => { const p = growPart( w, id ); return digest( p.chart.rock, p.chart.low, p.chart.blocks.top, p.chart.blocks.foot ); };
	// the fault: a process that remembers what it did for the part before
	let seen = 0;
	const { collapse } = makers.processes, forgetful = { ...makers, processes: { ...makers.processes, collapse: ( n ) => { const p = collapse( n ); return { ...p, step: ( c, s, years, era ) => p.step( c, s, years * ( 1 + 0.01 * seen ++ ), era ) }; } } };
	const w = { ...world, makers: prove ? forgetful : makers }, forth = ids.map( ( id ) => of( id, w ) ), back = ids.slice().reverse().map( ( id ) => of( id, w ) ).reverse();
	ids.forEach( ( id, k ) => { if ( forth[ k ] !== back[ k ] ) faults.push( `part ${ id }` ); } );
	expect( faults, `${ ids.length } parts are the same grown forwards and backwards` );

}

// 3. one recipe out of another
{

	const { pillars } = recipes, floating = prove ? { ...recipes.floating, rock: { ...recipes.floating.rock, stands: 321 } } : recipes.floating, faults = [];
	const events = floating.levels[ 1 ].eras.slice( pillars.levels[ 1 ].eras.length ), before = { ...floating, laws: { ...floating.laws, fall: pillars.laws.fall }, levels: floating.levels.map( ( l, k ) => k === 1 ? { ...l, eras: l.eras.slice( 0, pillars.levels[ 1 ].eras.length ) } : l ) };
	if ( JSON.stringify( before ) !== JSON.stringify( pillars ) ) faults.push( 'more differs than the events and the law' );
	if ( events.flatMap( ( e ) => e.acts ).map( ( a ) => a.do ).join() !== 'break,lift' || floating.laws.fall ) faults.push( 'the events or the law are not the two and the one' );
	expect( faults, 'floating is pillars, two events ( break, lift ) and one law ( what nothing holds does not fall )' );
	if ( ! prove ) {

		const a = growFirst( pillars ), b = growFirst( floating ), ids = partsFor( a, toArea( [ 2250, 800, 2350, 900 ] ) ).slice( 0, 12 );
		const same = ids.every( ( id ) => digest( growPart( a, id ).chart.blocks.top ) === digest( growPart( b, id ).chart.blocks.top ) );
		say( same, `${ ids.length } parts of both are the same before those events` );

	}

}

// 4. nothing hangs
for ( const [ name, corners, what ] of [ [ 'pillars', [ 2220, 520, 2380, 680 ], 'towers' ], [ 'caves', [ - 1180, - 2060, - 1020, - 1900 ], 'pits and the roof between them' ] ] ) {

	const a = toArea( corners ), { world, parts } = await growArea( recipes[ name ], a ), g = growGround( world, a, parts ), n = a.x1 - a.x0, spans = [];
	for ( let c = 0; c < n * n; c ++ ) {

		const s = new Float64Array( 2 );
		spanAt( g, a.x0 + c % n + 0.5, a.z0 + Math.floor( c / n ) + 0.5, 3, s );
		spans.push( s );

	}
	const lo = Math.min( ...spans.map( ( s ) => s[ 0 ] ) ), h = Math.ceil( Math.max( ...spans.map( ( s ) => s[ 1 ] ) ) - lo ) + 10, rock = new Uint8Array( n * n * h );
	for ( let c = 0; c < n * n; c ++ ) for ( let k = 0, y = lo + 0.5; k < h; k ++, y ++ ) if ( y < spans[ c ][ 0 ] || ( y < spans[ c ][ 1 ] && solidAt( g, a.x0 + c % n + 0.5, y, a.z0 + Math.floor( c / n ) + 0.5, 1 ) < 0 ) ) rock[ k * n * n + c ] = 1;
	// the fault: a stone in the air
	if ( prove ) rock.fill( 1, ( h - 3 ) * n * n + n * n / 2 + 40, ( h - 3 ) * n * n + n * n / 2 + 44 );
	// what hangs together with a sample, through sides, edges and corners, is taken away; the ground first
	const take = ( from ) => {

		const all = [];
		let cut = false;
		const seen = ( c ) => { if ( rock[ c ] ) { rock[ c ] = 0; all.push( c ); } };
		from.forEach( seen );
		for ( let q = 0; q < all.length; q ++ ) {

			const c = all[ q ], k = Math.floor( c / n / n ), j = Math.floor( c / n ) % n, i = c % n;
			if ( i === 0 || j === 0 || i === n - 1 || j === n - 1 ) cut = true;
			for ( let w = Math.max( 0, k - 1 ); w <= Math.min( h - 1, k + 1 ); w ++ ) for ( let v = Math.max( 0, j - 1 ); v <= Math.min( n - 1, j + 1 ); v ++ ) for ( let u = Math.max( 0, i - 1 ); u <= Math.min( n - 1, i + 1 ); u ++ ) seen( ( w * n + v ) * n + u );

		}
		return { size: all.length, cut, at: [ a.x0 + all[ 0 ] % n, Math.round( lo + all[ 0 ] / n / n ), a.z0 + Math.floor( all[ 0 ] / n ) % n ] };

	};
	const ground = take( spans.map( ( _, c ) => c ) ), faults = [];
	// one that the edge of the area cuts may be held outside
	for ( let c = 0; c < rock.length; c ++ ) if ( rock[ c ] ) { const p = take( [ c ] ); if ( p.size > 1 && ! p.cut ) faults.push( `${ p.size } m3 at ${ p.at.join( ', ' ) }` ); }
	expect( faults, `${ name }: nothing hangs in ${ n } m by ${ n } m of ${ what }, ${ ( ground.size / 1e6 ).toFixed( 1 ) } million m3 of rock` );

}

// 5. laid matter
{

	const act = { do: 'erupt', vents: [ { at: [ 0, 0 ], wide: 0, deep: 0, share: 1 } ], ash: { of: 'ash', volume: 1e7, half: 60 }, lava: { of: 'lava', volume: 2e8, flow: 5e6, stiff: 10 } };
	const on = ( eras ) => ( { ...recipes.volcano, size: 4096, start: 0, laws: { ...recipes.volcano.laws, sea: null }, levels: [ { cell: 16, eras } ] } ), recipe = on( [ { years: 1e4, steps: 5, acts: [ act ] } ] );
	// the fault: a tenth of it is lost
	const { erupt } = makers.processes, leaky = { ...makers, processes: { ...makers.processes, erupt: ( n ) => { const p = erupt( n ); return { ...p, step( c, ...rest ) { const old = c.rock.slice(); p.step( c, ...rest ); c.rock.forEach( ( y, k ) => { c.rock[ k ] = old[ k ] + 0.9 * ( y - old[ k ] ); } ); } }; } } };
	const { chart } = growWorld( recipe, prove ? leaky : makers ), before = growWorld( on( [] ), makers ).chart.rock;
	const laid = chart.rock.reduce( ( sum, y, k ) => sum + y - before[ k ], 0 ) * chart.cell ** 2, asked = act.ash.volume + act.lava.volume;
	// the last flow may be more than was left to come, and no flow is larger than 3.25 times the usual one
	expect( laid < 0.99 * asked || laid > asked + 3.25 * act.lava.flow ? [ `${ ( laid / 1e6 ).toFixed( 1 ) } of ${ ( asked / 1e6 ).toFixed( 1 ) } million m3` ] : [], `what comes up through a vent is all there: ${ ( laid / 1e6 ).toFixed( 1 ) } million m3 where ${ ( asked / 1e6 ).toFixed( 1 ) } were to come` );
	// ash fell last, and at the vent there is most of it. The fault: a rock that knows nothing of what was laid
	const { rock } = settingOf( prove ? { ...recipe, lays: undefined } : recipe, makers, chart ), top = chart.rock[ cellAt( chart, 40, 40 ) ], faults = [];
	for ( const [ y, kind ] of [ [ top - 1, recipe.lays.ash ], [ - 30, recipe.rock ] ] ) { const s = rock.stands( 40, y, 40, 1 ); if ( s < 0.5 * kind.stands || s > 1.5 * kind.stands ) faults.push( `at ${ y.toFixed( 0 ) } m it holds a wall of ${ s.toFixed( 1 ) } m where ${ kind.stands } was to be` ); }
	expect( faults, 'what was laid is rock of its own kind, and the rock from before is under it' );

}

for ( const { stdout } of await Promise.all( digests ) ) console.log( `      ${ stdout.trim() }` );

process.exit( failed ? 1 : 0 );
