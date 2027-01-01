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
// 6. Standing water is held in: beside it the ground is as high as it is or lies under it too, on the first
//    level and as the second sees its shore.
// 7. The wind carries sand and loses none, nowhere does it lie steeper than it can rest, and where two
//    parts of it meet they have come to the same.
// 8. Ice wears no pit under itself deeper than it was thick, where it lies nothing can cut the ground, and
//    beside it that is common rock.
// 9. The blocks that a slope is cut into make that slope again, and no stairs.
// 10. Water in bowls is held in by their rims all round, but where it runs over; two areas agree on them; and
//    where a blade of rock is pierced there is a way through it and a roof over that.
// 11. A land of a wide world ( packages/terrain/kernel/lands.ts ) comes out the same, to the last bit, of so much of the recipe
//    as is said to have to do with it as out of all of it, what is changed in one leaves what the others are grown from as it
//    was, and a border that runs over dry ground is refused. With a crew that helps ( tools/terrain/crew.mjs ) it is the same.
// 12. There is room to live: a mountain gets a level shelf in its side and no ground but there is touched, and a river makes a floor
//    beside it, leaves its own bed as it was and what stands high beside it too.
// 13. Where a mountain is full of halls, those that are near by are told from the others so that no place comes to lie deeper in the
//    rock or nearer to a wall, and a splinter left between them in the air is told from the ground and from what goes on past the square.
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
import { growGround, growLand, growPart, growWorld, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { bowlAt, shapedAt } from '../../packages/terrain/kernel/bowls.ts';
import { solidAt, spanAt } from '../../packages/terrain/kernel/ground.ts';
import { cellAt, cellX, cellZ, newChart, smoothAt } from '../../packages/terrain/kernel/chart.ts';
import { airAt, hollowsBy, POINT, wall } from '../../packages/terrain/kernel/hollow.ts';
import { newQueue } from '../../packages/terrain/kernel/queue.ts';
import { recipeOf } from '../../packages/terrain/kernel/lands.ts';
import { makers } from '../../packages/terrain/makers.ts';
import * as all from '../../packages/terrain/recipes/index.ts';
import { hash } from '../../packages/terrain/kernel/maths.ts';
import { newCrew } from './crew.mjs';
import { growArea, growFirst } from './grow.mjs';
import { bodiesOf, meshTile } from './mesh.mjs';

const KERNEL = new URL( '../../packages/terrain/kernel/', import.meta.url ), [ option, asked ] = process.argv.slice( 2 ), prove = option === '--prove';
/** Every recipe; of one as wide as a country the middle, without its lands, for all that is checked here is the same in any part of it. */
const recipes = Object.fromEntries( Object.entries( all ).map( ( [ name, r ] ) => [ name, r.size > 16384 ? { ...r, size: 8192, lands: undefined } : r ] ) );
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
const AREAS = { mountains: [ - 400, - 300, 0, 100 ], pillars: [ 1900, 700, 2300, 1100 ], floating: [ 1900, 500, 2900, 1300 ], caves: [ - 1250, - 2010, - 950, - 1710 ], volcano: [ - 100, - 100, 300, 300 ], caldera: [ 0, 0, 400, 400 ], dunes: [ 250, 150, 650, 550 ], glaciers: [ 100, 200, 500, 600 ] };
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

	const world = await growFirst( recipes.pillars ), ids = partsFor( world, toArea( [ 2250, 800, 2350, 900 ] ) ).slice( 0, 12 ), faults = [];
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

		const a = await growFirst( pillars ), b = await growFirst( floating ), ids = partsFor( a, toArea( [ 2250, 800, 2350, 900 ] ) ).slice( 0, 12 );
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

// 6. standing water
{

	/** Where it has air beside it: a place that is neither as high nor under the same water. */
	const open = ( { cell, w, h, rock, pool, ...c }, part ) => {

		const faults = [];
		let wet = 0, deep = 0;
		for ( let j = 1; j < h - 1; j ++ ) for ( let i = 1; i < w - 1; i ++ ) {

			const k = j * w + i, y = pool[ k ];
			if ( ! ( rock[ k ] < y ) || part[ k ] < 0 ) continue;
			wet ++;
			deep = Math.max( deep, y - rock[ k ] );
			for ( const o of [ k - 1, k + 1, k - w, k + w ] ) if ( part[ o ] >= 0 && rock[ o ] < y - 0.05 && pool[ o ] !== y ) faults.push( `at ${ cellX( { cell, w, ...c }, o ) }, ${ cellZ( { cell, w, ...c }, o ) } it stands ${ ( y - rock[ o ] ).toFixed( 1 ) } m over the ground` );

		}
		return { faults, says: `${ ( wet * cell ** 2 / 1e6 ).toFixed( 2 ) } km2 of it, up to ${ deep.toFixed( 0 ) } m deep` };

	};
	// the fault: its brim has a gap
	const gap = ( { rock, pool, ...c } ) => { const k = rock.findIndex( ( y, q ) => q > 9 * c.w && y < pool[ q ] && rock[ q - 1 ] >= pool[ q ] ); return { ...c, rock: rock.with( k - 1, pool[ k ] - 3 ), pool: pool.with( k - 1, - Infinity ) }; };
	for ( const name of [ 'caldera', 'glaciers' ] ) {

		const { chart, parts } = await growFirst( recipes[ name ] ), { faults, says } = open( prove ? gap( chart ) : chart, parts );
		expect( faults, `${ name }: standing water is held in, ${ says }` );

	}
	// all that the finer level sees of a lake
	const { caldera } = recipes, { chart: first } = await growFirst( caldera ), box = [ Infinity, Infinity, - Infinity, - Infinity ];
	first.rock.forEach( ( y, k ) => { if ( y < first.pool[ k ] ) [ cellX( first, k ), cellZ( first, k ) ].forEach( ( v, a ) => { box[ a ] = Math.min( box[ a ], v - 60 ); box[ a + 2 ] = Math.max( box[ a + 2 ], v + 60 ); } ); } );
	const a = toArea( box ), { world, parts } = await growArea( caldera, a ), { chart } = growGround( world, a, parts ), { faults, says } = open( prove ? gap( chart ) : chart, chart.part );
	expect( faults, `caldera: and so it is where the finer level sees its shores, ${ says }` );

}

// 7. sand
{

	const { dunes } = recipes, wind = dunes.levels[ 0 ].eras.at( - 1 ), on = ( steps ) => ( { ...dunes, size: 3072, levels: [ { cell: 16, eras: [ ...dunes.levels[ 0 ].eras.slice( 0, 1 ), { ...wind, years: 100 * steps, steps } ] } ] } ), sum = ( c ) => c.loose.reduce( ( m, y ) => m + y, 0 ) * c.cell ** 2;
	// the fault: a grain in a hundred is lost on the way
	const { blow } = makers.processes, leaky = { ...makers, processes: { ...makers.processes, blow: ( n ) => { const p = blow( n ); return { ...p, step( c, ...rest ) { p.step( c, ...rest ); c.rock.forEach( ( y, k ) => { c.rock[ k ] = y - 0.01 * c.loose[ k ]; c.loose[ k ] *= 0.99; } ); } }; } } };
	const { chart } = growWorld( on( 3 ), prove ? leaky : makers ), lay = growWorld( { ...on( 1 ), levels: [ { cell: 16, eras: [ ...on( 1 ).levels[ 0 ].eras.slice( 0, 1 ), { ...wind, years: 0, steps: 1 } ] } ] }, makers ).chart, before = sum( lay ), after = sum( chart );
	expect( Math.abs( after / before - 1 ) > 1e-4 ? [ `${ ( before / 1e6 ).toFixed( 3 ) } million m3 have become ${ ( after / 1e6 ).toFixed( 3 ) }` ] : [], `the wind loses none of ${ ( before / 1e6 ).toFixed( 1 ) } million m3 of sand in ${ 300 } years` );
	// the fault: a heap that somebody has tipped there
	if ( prove ) { const k = chart.loose.findIndex( ( y, q ) => q > chart.w * chart.h / 2 && q % chart.w > 9 && y > 5 ); chart.rock[ k ] += 20; chart.loose[ k ] += 20; }
	const { rests } = dunes.lays.sand, faults = [];
	let most = 0;
	for ( let j = 1; j < chart.h - 1; j ++ ) for ( let i = 1; i < chart.w - 1; i ++ ) {

		const k = j * chart.w + i;
		for ( const o of [ k + 1, k - 1, k + chart.w, k - chart.w ] ) {

			// what can slide is what lies loose over the lower of the two
			const steep = Math.min( chart.loose[ k ], chart.rock[ k ] - chart.rock[ o ] ) / chart.cell;
			most = Math.max( most, steep );
			if ( steep > 1.4 * rests ) faults.push( `at ${ cellX( chart, k ) }, ${ cellZ( chart, k ) } it lies ${ steep.toFixed( 2 ) } steep` );

		}

	}
	expect( faults, `and leaves it nowhere steeper than it can lie: ${ most.toFixed( 2 ) } where ${ rests } is its rest` );
	// the fault: parts that do not look round themselves
	const world = await growFirst( dunes ), blind = { ...makers, processes: { ...makers.processes, blow: ( n ) => ( { ...blow( n ), halo: undefined } ) } }, { parts } = prove ? { parts: partsFor( world, toArea( [ 0, 0, 700, 700 ] ) ).map( ( id ) => growPart( { ...world, makers: blind }, id ) ) } : await growArea( dunes, toArea( [ 0, 0, 700, 700 ] ) ), gaps = [];
	for ( const { id, chart: a } of parts ) for ( const { id: other, chart: b } of parts ) if ( id < other ) for ( let k = 0; k < a.rock.length; k ++ ) if ( a.part[ k ] === id ) for ( const [ u, v ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) {

		const i = k % a.w + u, j = Math.floor( k / a.w ) + v, p = i + a.i0 - b.i0, q = j + a.j0 - b.j0;
		if ( i >= 0 && j >= 0 && i < a.w && j < a.h && p >= 0 && q >= 0 && p < b.w && q < b.h && b.part[ q * b.w + p ] === other ) gaps.push( Math.abs( a.rock[ j * a.w + i ] - b.rock[ q * b.w + p ] ) );

	}
	gaps.sort( ( p, q ) => p - q );
	const at = ( f ) => gaps[ Math.floor( f * ( gaps.length - 1 ) ) ];
	expect( at( 0.5 ) > 0.02 || at( 0.9 ) > 0.4 ? [ `half of the places differ by more than ${ at( 0.5 ).toFixed( 3 ) } m and one in ten by more than ${ at( 0.9 ).toFixed( 2 ) }` ] : [], `${ parts.length } parts of it come to the same where they meet: at nine places in ten of ${ gaps.length } within ${ at( 0.9 ).toFixed( 2 ) } m` );

}

// 8. ice
{

	const { glaciers } = recipes, world = await growFirst( glaciers ), { chart } = world, { w, h, rock, loose, cell } = chart, bed = rock.map( ( y, k ) => y - loose[ k ] );
	// the fault: a pit that has worn itself deeper and deeper
	if ( prove ) { const k = loose.reduce( ( m, t, q ) => t > loose[ m ] ? q : m, 0 ); for ( const o of [ 0, 1, w, w + 1 ] ) bed[ k + o ] -= 600; }
	// how high each hollow of the bed is filled before it runs over: from the edges inwards, and under the sea no further
	const brim = new Float64Array( w * h ).fill( Infinity ), queue = newQueue( brim ), faults = [];
	for ( let k = 0; k < w * h; k ++ ) { const i = k % w, j = ( k - i ) / w; if ( i === 0 || j === 0 || i === w - 1 || j === h - 1 ) { brim[ k ] = bed[ k ]; queue.push( k ); } }
	while ( queue.size() ) { const k = queue.pop(), i = k % w; for ( const o of [ i ? k - 1 : - 1, i < w - 1 ? k + 1 : - 1, k - w, k + w ] ) if ( o >= 0 && o < w * h && brim[ o ] === Infinity ) { brim[ o ] = Math.max( bed[ o ], brim[ k ] ); queue.push( o ); } }
	const thick = 300, deep = brim.reduce( ( m, y, k ) => Math.max( m, y - bed[ k ] ), 0 );
	if ( deep > 0.5 * thick ) faults.push( `there is one of ${ deep.toFixed( 0 ) } m` );
	expect( faults, `no pit that the ice has worn is deeper than ${ 0.5 * thick } m: ${ deep.toFixed( 0 ) } m, under ice that lies up to ${ loose.reduce( ( m, t ) => Math.max( m, t ), 0 ).toFixed( 0 ) } m thick on ${ ( loose.reduce( ( n, t ) => n + ( t > 1 ? 1 : 0 ), 0 ) * cell * cell / 1e6 ).toFixed( 1 ) } km2` );
	// The fault: a rock that knows nothing of what lies on it
	const { rock: asked } = settingOf( prove ? { ...glaciers, lays: undefined } : glaciers, makers, chart ), wrong = [];
	let on = 0, off = 0;
	for ( let k = 0; k < w * h; k += 37 ) {

		const x = cellX( chart, k ), z = cellZ( chart, k ), wears = ( y ) => asked.wear( x, y, z, cell );
		if ( loose[ k ] > 5 ) { on ++; if ( wears( rock[ k ] - 0.5 ) !== 0 || wears( bed[ k ] - 60 ) === 0 ) wrong.push( `on ice at ${ x }, ${ z }` ); }
		else if ( loose[ k ] === 0 && [ 1, - 1, w, - w, w + 1, w - 1, 1 - w, - 1 - w ].every( ( o ) => ! ( loose[ k + o ] > 0 ) ) ) { off ++; if ( wears( rock[ k ] ) === 0 ) wrong.push( `on bare ground at ${ x }, ${ z }` ); }

	}
	expect( wrong, `nothing cuts into it at ${ on } places where it lies, and at ${ off } where it does not the ground can be cut` );

}

// 9. slopes: the side of a hollow that lies so close to a deep pit that all its blocks stand free of the low ground
{

	const [ x0, z0, side ] = [ - 1700, - 1745, 100 ], a = toArea( [ x0, z0, x0 + side, z0 + side ] ), { world, parts } = await growArea( recipes.caves, a ), g = growGround( world, a, parts ), off = [], { chart } = g;
	// the fault: every block has a level top
	if ( prove ) chart.blocks.lean.fill( 0 );
	for ( let z = z0; z < z0 + side; z += 2.5 ) for ( let x = x0; x < x0 + side; x += 2.5 ) {

		// (as the levels before the last have it: what drops off the blocks after that is no fault)
		const was = smoothAt( chart, chart.rock, x, z );
		let y = was + 12;
		for ( let n = 0, d = 1; n < 200 && d > 0.02; n ++ ) { d = solidAt( g, x, y, z, 6 ); y -= 0.8 * d; }
		off.push( Math.abs( y - was ) );

	}
	const most = off.sort( ( p, q ) => p - q )[ Math.floor( 0.9 * off.length ) ];
	expect( most > 0.5 ? [ `one place in ten is more than ${ most.toFixed( 1 ) } m off it` ] : [], `caves: the blocks of a slope make that slope again: nine places in ten of ${ off.length } within ${ most.toFixed( 2 ) } m` );

}

// 10. bowls on a slope, and beside it blades of rock with a hole through them ( `realm` has both far from its middle )
{

	const { realm } = recipes, on = ( x0, x1 ) => ( { area: [ [ x0, - 900 ], [ x1, - 900 ], [ x1, 900 ], [ x0, 900 ] ], edge: 200 } ), blades = realm.rock.bodies.find( ( b ) => b.long[ 0 ] === 2.4 );
	const small = {
		...realm, size: 3072, start: 60, rock: { ...realm.rock, regions: [], bodies: [ { ...blades, foot: 0, apart: 600, share: 1, where: on( - 1200, - 300 ) } ] }, laws: { down: realm.laws.down, fall: true, sea: 0 },
		levels: [ { cell: 16, eras: [
			{ years: 1, steps: 1, acts: [ { do: 'uplift', metres: 260, uneven: 0, where: { area: [ [ 1100, - 1500 ], [ 1500, - 1500 ], [ 1500, 1500 ], [ 1100, 1500 ] ], edge: 1300 } }, { do: 'uncover' } ] },
			{ years: 1, steps: 1, acts: [ { do: 'terrace', where: on( 400, 1000 ), apart: 26, step: 4, wide: [ 10, 46 ], long: [ 0.3, 1.8 ] }, { do: 'pierce', where: on( - 1200, - 300 ), apart: 900, share: 1, thick: 330, least: 110 } ] },
		] }, realm.levels[ 1 ], { cell: 0, eras: [ { years: 0, steps: 0, acts: realm.levels[ 2 ].eras[ 0 ].acts.filter( ( a ) => a.do !== 'hover' ) } ] } ],
	}, { chart: { bowls, hollows } } = await growFirst( small ), faults = [];
	let shore = 0;
	// ( the water ends a little way outside the line that it is told by: packages/world/land/rivers.ts. The fault: it stands a metre higher than its bowl was made for )
	const wets = 1.4, over = prove ? 1 : 0, wet = ( x, z ) => { const o = bowlAt( bowls, x, z ); return o && o.past < wets && shapedAt( bowls, x, z, small.seed ) < o.bowl.level + over ? o.bowl : null; };
	for ( let z = - 700; z < 700; z ++ ) for ( let x = 400; x < 1000; x ++ ) {

		const own = wet( x, z );
		if ( ! own ) continue;
		for ( const [ u, v ] of [ [ x + 1, z ], [ x - 1, z ], [ x, z + 1 ], [ x, z - 1 ] ] ) {

			if ( wet( u, v ) === own ) continue;
			shore ++;
			if ( shapedAt( bowls, u, v, small.seed ) < own.level + over - 0.1 && ! ( own.wide && Math.hypot( u - own.out[ 0 ], v - own.out[ 1 ] ) < 2 * own.wide ) ) faults.push( `water at ${ x }, ${ z } stands at ${ own.level.toFixed( 1 ) } and has air beside it` );

		}

	}
	if ( ! shore ) say( false, 'the slope has no bowl on it, so the check would say nothing' );
	expect( faults, `${ bowls.length } bowls on a slope hold their water, asked at ${ shore } places of their shores` );
	const middle = bowls[ 0 ].a, areas = [ [ - 60, - 60, 60, 60 ], [ 0, - 20, 120, 100 ] ].map( ( [ a, b, c, d ] ) => toArea( [ middle[ 0 ] + a, middle[ 1 ] + b, middle[ 0 ] + c, middle[ 1 ] + d ] ) ), split = [], grounds = [];
	for ( const area of areas ) { const { world, parts } = await growArea( small, area ); grounds.push( growGround( world, area, parts ) ); }
	// the fault: the second area does not know of the bowl that is nearest
	if ( prove ) grounds[ 1 ].bowls = grounds[ 1 ].bowls.filter( ( o ) => o.level !== bowls[ 0 ].level );
	for ( let z = areas[ 1 ].z0 + 0.5; z < areas[ 0 ].z1; z += 1.7 ) for ( let x = areas[ 1 ].x0 + 0.5; x < areas[ 0 ].x1; x += 1.7 ) for ( let y = bowls[ 0 ].level - 12; y < bowls[ 0 ].level + 12; y += 1.9 ) if ( solidAt( grounds[ 0 ], x, y, z, 0.5 ) !== solidAt( grounds[ 1 ], x, y, z, 0.5 ) ) split.push( `at ${ x.toFixed( 1 ) }, ${ y.toFixed( 1 ) }, ${ z.toFixed( 1 ) }` );
	expect( split, 'two areas agree on the bowls in both' );
	const shut = [], holes = hollows.filter( ( { line } ) => line.length === 42 );
	for ( const { line } of holes.slice( 0, 3 ) ) {

		const at = ( k ) => Array.from( line.subarray( k * 6, k * 6 + 5 ) ), area = toArea( [ 0, 2, 0, 2 ].map( ( e, k ) => ( k < 2 ? Math.min : Math.max )( at( 0 )[ e ], at( 6 )[ e ] ) + ( k < 2 ? - 20 : 20 ) ) ), { world, parts } = await growArea( small, area ), g = growGround( world, area, parts );
		// the fault: nothing has gone through
		if ( prove ) g.hollows = [];
		for ( let k = 1; k < 6; k ++ ) { const [ x, foot, z, , tall ] = at( k ); if ( solidAt( g, x, foot + 0.6 * tall, z, 1 ) <= 0 ) shut.push( `rock in the way at ${ x.toFixed( 0 ) }, ${ z.toFixed( 0 ) }` ); }
		const [ x, foot, z, , tall ] = at( 3 );
		if ( solidAt( g, x, foot + 1.35 * tall, z, 1 ) > 0 ) shut.push( `no roof at ${ x.toFixed( 0 ) }, ${ z.toFixed( 0 ) }` );

	}
	if ( ! holes.length ) say( false, 'no blade is pierced, so the check would say nothing' );
	expect( shut, `${ holes.length } blades are pierced: air all the way through, asked in ${ Math.min( 3, holes.length ) }, and rock over it` );

}

// 11. the lands of a wide world, in wide cells
{

	const { realm } = all, [ first, ...finer ] = realm.levels, wide = 192, names = [ 'mountain', 'inner west', 'inner south', 'winged' ];
	const coarse = { ...realm, levels: [ { ...first, cell: wide, eras: first.eras.map( ( e ) => ( { ...e, cell: Math.max( e.cell ?? 0, wide ) } ) ) }, ...finer ] };
	// the fault: what is cleft is taken to have nothing to do with any land
	const told = prove ? { ...makers, processes: { ...makers.processes, cleave: ( a ) => ( { ...makers.processes.cleave( a ), within: () => null } ) } } : makers, off = [];
	for ( const name of names ) {

		const k = realm.lands.findIndex( ( l ) => l.name === name ), alone = growLand( coarse, recipeOf( coarse, told, k ), makers, k ), whole = growLand( coarse, { ...coarse, lands: undefined }, makers, k );
		const other = alone.owns.reduce( ( n, o, q ) => n + ( o && [ 'rock', 'flow' ].some( ( v ) => alone.chart[ v ][ q ] !== whole.chart[ v ][ q ] ) ), 0 );
		if ( other ) off.push( `${ name } in ${ other } cells` );

	}
	expect( off, `realm: ${ names.join( ', ' ) } come out of their own part of the recipe as out of all of it` );
	// ( one that is wide enough in these cells for work to be handed out, and has sand in it. The fault: the crew has another seed in mind )
	const k = realm.lands.findIndex( ( l ) => l.name === 'inner south' ), near = recipeOf( coarse, makers, k ), crew = newCrew( 2 );
	let handed = 0;
	crew.knows( prove ? { ...near, seed: near.seed + 1 } : near );
	const alone = growLand( coarse, near, makers, k ), helped = growLand( coarse, near, makers, k, { share( ...work ) { handed ++; crew.share( ...work ); } } );
	await crew.end();
	const other = [ 'rock', 'flow', 'pool', 'loose', 'to' ].filter( ( v ) => alone.chart[ v ].some( ( y, q ) => y !== helped.chart[ v ][ q ] ) );
	expect( handed ? other : [ 'nothing was handed out' ], `realm: inner south is the same with two who help, ${ handed } times` );
	// ( the crown of the mountain: the fault is that it stands on the border )
	const { bodies } = realm.rock, crown = bodies.reduce( ( m, b, k ) => b.at && b.tall[ 1 ] > ( bodies[ m ]?.tall[ 1 ] ?? 0 ) ? k : m, - 1 ), higher = { ...realm, rock: { ...realm.rock, bodies: bodies.map( ( b, k ) => k === crown ? { ...b, tall: [ b.tall[ 0 ], b.tall[ 1 ] + 100 ] } : b ) } };
	if ( prove ) higher.rock = { ...higher.rock, regions: [] };
	const kinds = ( r ) => r.lands.map( ( _, k ) => JSON.stringify( recipeOf( r, makers, k ) ) ), [ was, now ] = [ realm, higher ].map( kinds ), changed = realm.lands.map( ( l ) => l.name ).filter( ( _, k ) => was[ k ] !== now[ k ] );
	expect( changed.join() === 'mountain' ? [] : [ changed.join( ', ' ) || 'none' ], 'realm: a higher crown of its mountain changes that land alone' );
	// one that is cut through the middle of the mountain: refused, or the check of the border says nothing
	const [ x, z ] = bodies[ crown ].at, cut = { ...coarse, lands: [ { name: 'half', within: [ [ x - 4000, z - 4000 ], [ x, z - 4000 ], [ x, z + 4000 ], [ x - 4000, z + 4000 ] ] }, { name: 'rest' } ] };
	let refused = false;
	try { growLand( cut, recipeOf( cut, makers, 0 ), makers, 0 ); } catch ( e ) { refused = /over dry ground/.test( e.message ); }
	say( refused, 'realm: a land whose border runs over dry ground is refused' );

}

// 12. room to live, on a cone and in a valley
{

	const set = { seed: 3, size: 4096, laws: { sea: null } }, lay = ( high ) => { const c = newChart( 16, - 128, - 128, 256, 256 ); for ( let k = 0; k < c.rock.length; k ++ ) c.rock[ k ] = high( cellX( c, k ), cellZ( c, k ) ); return c; };
	/** how much ground lies all but level among the cells that are asked for, km² */
	const level = ( { rock, w, cell }, asked ) => rock.reduce( ( n, _, k ) => n + ( k > w && k < rock.length - w && asked( k ) && Math.hypot( rock[ k + 1 ] - rock[ k - 1 ], rock[ k + w ] - rock[ k - w ] ) < 0.14 * 2 * cell ), 0 ) * cell * cell / 1e6;
	const cone = ( x, z ) => 40 + Math.max( 0, 1300 - 0.8 * Math.hypot( x, z ) ), hill = lay( cone ), was = hill.rock.slice(), wide = [ 260, 320 ];
	// the fault: none is found
	makers.processes.shelve( { apart: 1500, share: prove ? 0 : 1, wide, least: 170 } ).begin( hill, set, null );
	const moved = hill.rock.map( ( y, k ) => y - was[ k ] ), room = level( hill, ( k ) => moved[ k ] !== 0 );
	expect( room > 0.12 && moved.every( ( d ) => d < 46 ) ? [] : [ `${ room.toFixed( 2 ) } km², raised by up to ${ Math.max( ...moved ).toFixed( 0 ) } m` ], `a steep mountain has shelves to live on, ${ room.toFixed( 2 ) } km² of them, and is filled up nowhere` );
	const valley = lay( ( x, z ) => 0.03 * ( z + 2100 ) + 0.35 * Math.abs( x - 8 ) + ( x > 420 ? 300 : 0 ) ), bed = ( k ) => Math.abs( cellX( valley, k ) - 8 ) < 1, before = valley.rock.slice();
	for ( let k = 0; k < before.length; k ++ ) { valley.to[ k ] = k - valley.w; valley.flow[ k ] = bed( k ) ? 4e7 : 256; }
	// the fault: nothing holds
	makers.processes.meander( { gathers: 1.5e6, reach: 130, most: 900, side: 0.02, holds: prove ? 1e9 : 80 } ).begin( valley, set, null );
	const off = []; let beside = 0;
	valley.rock.forEach( ( y, k ) => { const x = cellX( valley, k ); if ( y > before[ k ] || ( y !== before[ k ] && ( bed( k ) || x > 420 ) ) ) off.push( `${ ( y - before[ k ] ).toFixed( 1 ) } m at ${ x }, ${ cellZ( valley, k ) }` ); } );
	beside = level( valley, ( k ) => ! bed( k ) ) / 4.096;
	if ( beside < 0.3 ) off.push( `a floor only ${ ( beside * 1000 ).toFixed( 0 ) } m wide` );
	expect( off, `a river has made itself a floor ${ ( beside * 1000 ).toFixed( 0 ) } m wide, and its bed and the wall beside it are as they were` );

}

// 13. halls beside halls
{

	const FAR = 52, lot = ( k, a, b ) => a + ( b - a ) * hash( k, 0, 13, 7 ), other = [], all = Array.from( { length: 400 }, ( _, id ) => {

		const at = [ 0, 1, 2 ].map( ( d ) => lot( 8 * id + d, d === 1 ? 0 : - 700, 700 ) ), half = lot( 8 * id + 3, 20, 300 ), tall = lot( 8 * id + 4, 40, 300 ), way = lot( 8 * id + 5, 0, 6.3 );
		return { id, line: Float64Array.from( [ 0, 150, 300 ].flatMap( ( u ) => [ at[ 0 ] + u * Math.cos( way ), at[ 1 ] + 0.1 * u, at[ 2 ] + u * Math.sin( way ), half, tall, - 1 ] ) ) };

	} );
	// the fault: too few are taken for near
	const near = hollowsBy( all, prove ? 1 : FAR ); let few = 0, asked = 0;
	for ( let k = 0; k < 4000; k ++ ) {

		const [ x, y, z ] = [ - 900, - 100, - 900 ].map( ( low, d ) => lot( 9000 + 3 * k + d, low, 900 ) ), some = near( x, y, z ), a = airAt( all, x, y, z ), told = JSON.stringify( [ a, Math.min( 6, wall.next ), wall.under ] );
		if ( Math.max( a, wall.under ) > FAR ) continue;
		asked ++; few += some.reduce( ( n, { line } ) => n + line.length / POINT - 1, 0 );
		const b = airAt( some, x, y, z );
		if ( JSON.stringify( [ b, Math.min( 6, wall.next ), wall.under ] ) !== told ) other.push( `${ a } m from a wall and not ${ b } at ${ x.toFixed( 0 ) }, ${ y.toFixed( 0 ) }, ${ z.toFixed( 0 ) }` );

	}
	expect( other, `of 800 stretches of halls the ${ ( few / asked ).toFixed( 0 ) } near a place say the same of it as all, asked at ${ asked }` );
	// ( level ground, one ball in the air over it and another through which the square's edge goes )
	const ball = ( x, y, z, at, from ) => Math.hypot( x - at, y - from, z - 100 ) - 30, air = prove ? 20 : 200, { bodies } = bodiesOf( meshTile( ( x, y, z ) => Math.min( y, ball( x, y, z, 100, air ), ball( x, y, z, 250, 200 ) ), ( x, z, reach, out ) => { out[ 0 ] = - 10; out[ 1 ] = 260; }, 0, 0, 32, 8 ) );
	// the fault: the first lies on the ground
	const whole = [ ...bodies.values() ].filter( ( b ) => b.whole ), full = 4 / 3 * Math.PI * 30 ** 3, good = whole.length === 1 && Math.abs( whole[ 0 ].volume / full - 1 ) < 0.1 && bodies.size === 3;
	expect( good ? [] : [ `${ whole.length } of ${ bodies.size } bodies are told to hang on nothing` ], 'of a ball in the air it is told that it hangs on nothing and how large it is, of the ground and of one over the edge of the square not' );

}

for ( const { stdout } of await Promise.all( digests ) ) console.log( `      ${ stdout.trim() }` );

process.exit( failed ? 1 : 0 );
