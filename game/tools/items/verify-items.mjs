// Checks the things people hold (game/content/items/) in numbers: each is grown and weighed.
//
// Usage:
//   node game/tools/items/verify-items.mjs [<item> …] [--plant <fault>]
//
// Options:
//   <item> …        those alone, instead of all
//   --plant fault   grows the first of them with a fault, which has to be found: heavy, adrift, thin, turned
//
// It needs no GPU and no browser. Run it after a change to an item, a material's density or packages/render/making/;
// it is part of `npm run check`.
//
// Guarantees, each a failure (exit 1) when broken:
// - weight: it weighs what such a thing weighs, by the table below. An item without a line there fails.
// - whole: each of its pieces touches another, and all of them hang together.
// - grips: the line in the middle of the hand runs inside of what is held, all along, and a fist closes round that, or it is said to be held between two hands.
// - faces: hardly any of its surface is turned inside out, which would be black.
// - rests: put down, its middle lies above the ground it stands on.
import '../../../tools/kit/help.mjs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ITEMS, STUFFS, grown } from '../../content/items/index.ts';
import { turnedIn } from '../../../packages/render/making/Thin.ts';

/** What such things weigh empty, grams: the least and the most of those in use. */
const WEIGHS = {
	axe: [ 600, 1600 ], jar: [ 1800, 4000 ], basket: [ 300, 900 ], bow: [ 400, 900 ], waterSkin: [ 180, 500 ], knife: [ 90, 260 ],
	box: [ 900, 2500 ], lantern: [ 90, 400 ], ball: [ 567, 650 ], backpack: [ 400, 1100 ], kettle: [ 1000, 2600 ],
	stoneOfWood: [ 10, 40 ], stoneOfFire: [ 10, 40 ], stoneOfEarth: [ 10, 40 ], stoneOfMetal: [ 10, 40 ], stoneOfWater: [ 10, 40 ], arrayPlate: [ 1200, 2800 ],
	swordOfBronze: [ 600, 1200 ], seal: [ 120, 300 ], bell: [ 1500, 4200 ], umbrella: [ 350, 1000 ], mirror: [ 300, 900 ], gourd: [ 60, 250 ],
	furnace: [ 4000, 11000 ], pillBottle: [ 60, 220 ], talismans: [ 5, 60 ], jadeSlip: [ 70, 160 ], slipBook: [ 60, 260 ], storagePouch: [ 20, 120 ],
};
/** metres: how far two pieces that touch may lie apart, and what a fist closes round */
const TOUCH = 0.003, FIST = 0.065;
/** a share: a wire of a millimetre has that much where it is bent */
const TURNED = 0.003;

const PLANTS = {
	heavy: ( item ) => ( { item, stuffs: { ...STUFFS, heavy: ( s ) => 3 * STUFFS.heavy( s ) } } ),
	adrift: ( item ) => { const [ [ name, piece ] ] = Object.entries( item.pieces ).slice( - 1 ); return { item: { ...item, pieces: { ...item.pieces, [ name ]: { ...piece, at: [ 0, 3, 0 ], times: undefined } } } }; },
	thin: ( item ) => { const [ [ name, grip ] ] = Object.entries( item.grips ), off = ( [ x, y, z ] ) => [ x + 0.4, y, z + 0.4 ]; return { item: { ...item, grips: { [ name ]: { ...grip, from: off( grip.from ), to: off( grip.to ) } } } }; },
	turned: ( item ) => ( { item, inside: true } ),
};

/** The pieces that hang together with the first, by the small cells their points lie in. */
function adrift( pieces ) {

	const cells = new Map(), key = ( x, y, z ) => ( ( x + 2048 ) * 4096 + y + 2048 ) * 4096 + z + 2048, of = pieces.map( ( _, k ) => k );
	const root = ( k ) => { while ( of[ k ] !== k ) k = of[ k ]; return k; };
	pieces.forEach( ( { mesh }, k ) => {

		for ( const s of mesh.surfaces.values() ) for ( let i = 0; i < s.position.length; i += 3 ) {

			const c = key( ...[ 0, 1, 2 ].map( ( a ) => Math.floor( s.position.get( i + a ) / TOUCH ) ) ), here = cells.get( c );
			if ( here === undefined ) cells.set( c, [ k ] ); else if ( here[ here.length - 1 ] !== k ) here.push( k );

		}

	} );
	for ( const [ c, here ] of cells ) for ( let x = - 1; x <= 1; x ++ ) for ( let y = - 1; y <= 1; y ++ ) for ( let z = - 1; z <= 1; z ++ ) for ( const b of cells.get( c + ( x * 4096 + y ) * 4096 + z ) ?? [] ) of[ root( b ) ] = root( here[ 0 ] );
	return pieces.filter( ( _, k ) => root( k ) !== root( 0 ) ).map( ( p ) => p.name );

}

/** What is wrong with one, a line each. */
function judge( name, plant ) {

	const { item, stuffs = STUFFS, inside = false } = plant ? PLANTS[ plant ]( ITEMS[ name ] ) : { item: ITEMS[ name ] }, wrong = [], { pieces, weight, grips, rests } = grown( item, 1, {}, stuffs ), grams = 1000 * weight.mass, range = WEIGHS[ name ];
	if ( ! range ) wrong.push( 'has no line in the table of weights' );
	else if ( grams < range[ 0 ] || grams > range[ 1 ] ) wrong.push( `weighs ${ grams.toFixed( 0 ) } g, and such things weigh ${ range.join( ' to ' ) } g` );
	for ( const piece of adrift( pieces ) ) wrong.push( `its ${ piece } touches nothing of the rest` );
	if ( ! Object.keys( grips ).length ) wrong.push( 'is held nowhere' );
	for ( const [ grip, { thick: [ least ], between } ] of Object.entries( grips ) ) {

		if ( least <= 0 ) wrong.push( `its grip '${ grip }' runs outside of it` );
		else if ( least > FIST && ! between ) wrong.push( `its grip '${ grip }' is ${ ( 1000 * least ).toFixed( 0 ) } mm thick, more than a fist closes round` );

	}
	for ( const { name: piece, mesh } of pieces ) for ( const [ surface, a ] of Object.entries( mesh.arrays() ) ) {

		if ( inside ) for ( let i = 0; i < a.normal.length; i ++ ) a.normal[ i ] *= - 1;
		const share = turnedIn( a );
		if ( ! ( share <= TURNED ) ) wrong.push( `its ${ piece } is turned inside out in ${ surface }: ${ ( 100 * share ).toFixed( 1 ) } % of that` );

	}
	if ( ! ( rests.high > 0 ) ) wrong.push( 'lies with its middle in the ground' );
	return { name, wrong, grams, seconds: 0 };

}

if ( ! isMainThread ) {

	const t0 = performance.now();
	parentPort.postMessage( { ...judge( workerData.name, workerData.plant ), seconds: ( performance.now() - t0 ) / 1000 } );

} else {

	const args = process.argv.slice( 2 ), at = args.indexOf( '--plant' ), plant = at < 0 ? null : args.splice( at, 2 )[ 1 ], unknown = args.filter( ( a ) => ! ( a in ITEMS ) );
	if ( unknown.length || at >= 0 && ! ( plant in PLANTS ) ) { console.error( `verify-items: no such ${ unknown.length ? `item '${ unknown[ 0 ] }' (${ Object.keys( ITEMS ).join( ', ' ) })` : `fault '${ plant }' (${ Object.keys( PLANTS ).join( ', ' ) })` }` ); process.exit( 1 ); }
	// (the longest first; a few at once, since each holds a million triangles)
	const names = ( args.length ? args : [ 'backpack', 'waterSkin', 'ball', ...Object.keys( ITEMS ) ] ).filter( ( n, i, all ) => all.indexOf( n ) === i ), found = [];
	let next = 0;
	await Promise.all( Array.from( { length: Math.min( 4, availableParallelism(), names.length ) }, async () => {

		while ( next < names.length ) { const name = names[ next ]; found.push( await new Promise( ( resolve, reject ) => { new Worker( new URL( import.meta.url ), { workerData: { name, plant: next ++ ? null : plant } } ).once( 'message', resolve ).once( 'error', reject ); } ) ); }

	} ) );
	for ( const { name, wrong, grams, seconds } of found ) { console.log( `${ wrong.length ? 'FAIL' : 'ok  ' }  ${ name.padEnd( 10 ) } ${ grams.toFixed( 0 ).padStart( 5 ) } g  ${ seconds.toFixed( 1 ) } s` ); for ( const w of wrong ) console.log( `      ${ name } ${ w }` ); }
	process.exit( found.some( ( f ) => f.wrong.length ) ? 1 : 0 );

}
