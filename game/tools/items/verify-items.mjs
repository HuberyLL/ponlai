// Checks the things people hold (game/content/items/) in numbers: each is grown and weighed.
//
// Usage:
//   node game/tools/items/verify-items.mjs [<item> …] [--all] [--plant <fault>]
//
// Options:
//   <item> …        those alone
//   --all           every one, minutes; without it those of daily use, and of the others one of each making
//   --plant fault   grows the first of them with a fault, which has to be found: heavy, adrift, thin, turned
//
// It needs no GPU and no browser. Run it after a change to an item, a material's density or packages/render/making/;
// it is part of `npm run check`. With --all after a change to a making or a
// stuff that many are made with.
//
// Guarantees, each a failure (exit 1) when broken:
// - weight: it weighs what such a thing weighs, by the table below. An item without a line there fails.
// - whole: each of its pieces touches another, and all of them hang together.
// - grips: the line in the middle of the hand runs inside of what is held, all along, and a fist closes round that, or it is said to be held between two hands, or to be a sheet.
// - faces: hardly any of its surface is turned inside out, which would be black.
// - rests: put down, its middle lies above the ground it stands on.
import '../../../tools/kit/help.mjs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ITEMS, STUFFS, grown } from '../../content/items/index.ts';
import { CULTIVATION } from '../../content/items/cultivation/index.ts';
import { MACHINES } from '../../content/items/machines/index.ts';
import { turnedIn } from '../../../packages/render/making/Thin.ts';

/** What such things weigh empty, grams: the least and the most of those in use. */
const WEIGHS = {
	axe: [ 600, 1600 ], jar: [ 1800, 4000 ], basket: [ 300, 900 ], bow: [ 400, 900 ], waterSkin: [ 180, 500 ], knife: [ 90, 260 ],
	box: [ 900, 2500 ], lantern: [ 90, 400 ], ball: [ 567, 650 ], backpack: [ 400, 1100 ], kettle: [ 1000, 2600 ],
	stoneOfWood: [ 10, 40 ], stoneOfFire: [ 10, 40 ], stoneOfEarth: [ 10, 40 ], stoneOfMetal: [ 10, 40 ], stoneOfWater: [ 10, 40 ], arrayPlate: [ 1200, 2800 ],
	swordOfBronze: [ 600, 1200 ], seal: [ 120, 300 ], bell: [ 1500, 4200 ], umbrella: [ 350, 1000 ], mirror: [ 300, 900 ], gourd: [ 60, 250 ],
	furnace: [ 4000, 11000 ], pillBottle: [ 60, 220 ], talismans: [ 5, 60 ], jadeSlip: [ 70, 160 ], slipBook: [ 60, 260 ], storagePouch: [ 20, 120 ],
	// (what no one has in use weighs what a thing of its size and stuff would)
	token: [ 200, 700 ], jadeToken: [ 120, 400 ], jadeRule: [ 150, 500 ], pendant: [ 20, 120 ], lifePlate: [ 15, 120 ], goldBrick: [ 2000, 13000 ],
	squareCenser: [ 2000, 8000 ], handBell: [ 150, 700 ], jadeBottle: [ 60, 300 ], pagoda: [ 2500, 9000 ], lampOfClouds: [ 1000, 4000 ], celadonVase: [ 400, 1500 ], swordGourd: [ 80, 400 ], pillDish: [ 80, 400 ],
	petalMirror: [ 300, 1200 ], compass: [ 150, 1500 ], shield: [ 2500, 7000 ], keenWheel: [ 500, 1600 ], toothedWheel: [ 400, 1500 ],
	swordOfJade: [ 500, 1500 ], broadsword: [ 5000, 15000 ], ringSabre: [ 700, 1800 ], boneBlade: [ 50, 250 ], peachSword: [ 100, 500 ], sheathedSword: [ 1000, 2400 ], flyingKnife: [ 30, 200 ],
	spear: [ 1200, 2800 ], trident: [ 1500, 4000 ], hammer: [ 3000, 9000 ], stoneStaff: [ 1200, 3500 ], sceptre: [ 400, 1500 ], whisk: [ 150, 600 ], talismanBrush: [ 10, 80 ], flagOfFire: [ 50, 300 ], banner: [ 150, 800 ], needle: [ 1, 20 ],
	beastSeal: [ 2000, 6000 ], throwingRing: [ 500, 2000 ], keenRing: [ 150, 600 ], bracelet: [ 20, 160 ], storageRing: [ 3, 25 ],
	jadeBox: [ 500, 3000 ], swordCase: [ 2000, 7000 ], talismanBox: [ 200, 1000 ], goldTalisman: [ 1, 10 ], arrayChart: [ 80, 600 ], shutScroll: [ 80, 500 ], jadeBook: [ 300, 2500 ], manual: [ 100, 500 ],
	woodenServant: [ 40000, 120000 ], ironGuard: [ 120000, 320000 ], stoneGuard: [ 1500000, 4000000 ], wolf: [ 80000, 260000 ], tiger: [ 150000, 420000 ], bronzeBird: [ 8000, 60000 ], spider: [ 50000, 250000 ], ironDragon: [ 20000, 80000 ], doll: [ 60, 250 ], robot: [ 40000, 110000 ], robotDog: [ 30000, 90000 ],
	zither: [ 1800, 4500 ], lute: [ 1800, 5000 ], warDrum: [ 15000, 60000 ], handDrum: [ 80, 400 ], foldingFan: [ 80, 350 ], featherFan: [ 150, 900 ], leafFan: [ 500, 2000 ],
	jadeFlute: [ 150, 800 ], endPipe: [ 100, 600 ], countingBeads: [ 60, 400 ], thrownBeads: [ 800, 3500 ],
	shears: [ 300, 1200 ], dartChain: [ 500, 2000 ], shackles: [ 1000, 4000 ], bindingRope: [ 200, 1200 ], castingNet: [ 500, 3000 ], cushion: [ 700, 3000 ], turtleShield: [ 3000, 8000 ], herbHoe: [ 400, 1500 ], inkstone: [ 500, 2500 ],
	armour: [ 15000, 50000 ], helmet: [ 1500, 9000 ], bracer: [ 300, 1500 ], halfMask: [ 200, 1100 ], demonMask: [ 250, 1200 ],
	leafBoat: [ 80000, 400000 ], smallBoat: [ 150000, 500000 ], flyingShip: [ 10000000, 50000000 ], carriage: [ 300000, 1000000 ],
	beastPouch: [ 20, 120 ], stoneCluster: [ 500, 4000 ], spiritOre: [ 500, 5000 ], pills: [ 5, 60 ], goldPill: [ 5, 80 ], pearl: [ 5, 150 ],
};
/** One of each making of game/content/items/makings/, the quickest of its kind: what the commit's check grows of the long list. */
const SAMPLE = [ 'token', 'pillDish', 'compass', 'flyingKnife', 'whisk', 'flagOfFire', 'bracelet', 'talismanBox', 'talismans', 'shutScroll', 'slipBook', 'manual', 'stoneOfWood', 'seal', 'storagePouch', 'doll', 'lute', 'handDrum', 'jadeFlute', 'countingBeads', 'leafFan', 'shears', 'shackles', 'inkstone', 'leafBoat' ];

/** metres: how far two pieces that touch may lie apart, and what a fist closes round */
const TOUCH = 0.003, FIST = 0.065;
/** a share: a wire of a millimetre has that much where it is bent */
const TURNED = 0.003;
/** square metres: less than that of it is a sliver at a rim, which nobody sees */
const SEEN = 4e-6;

/** metres: what is broader than that in two ways is not held */
const LARGE = 0.7;
/** How far something reaches in the second of its three ways. */
const broadth = ( pieces ) => { const low = [ Infinity, Infinity, Infinity ], high = low.map( ( v ) => - v ); for ( const { mesh } of pieces ) for ( const { position } of Object.values( mesh.arrays() ) ) for ( let i = 0; i < position.length; i ++ ) { const a = i % 3; low[ a ] = Math.min( low[ a ], position[ i ] ); high[ a ] = Math.max( high[ a ], position[ i ] ); } return high.map( ( v, a ) => v - low[ a ] ).sort( ( a, b ) => a - b )[ 1 ]; };

const PLANTS = {
	heavy: ( item ) => ( { item, stuffs: { ...STUFFS, heavy: ( s ) => 3 * STUFFS.heavy( s ) } } ),
	adrift: ( item ) => { const [ [ name, piece ] ] = Object.entries( item.pieces ).slice( - 1 ); return { item: { ...item, pieces: { ...item.pieces, [ name ]: { ...piece, at: [ 0, 3, 0 ], times: undefined } } } }; },
	thin: ( item ) => { const [ [ name, grip ] ] = Object.entries( item.grips ), off = ( [ x, y, z ] ) => [ x + 0.4, y, z + 0.4 ]; return { item: { ...item, grips: { [ name ]: { ...grip, from: off( grip.from ), to: off( grip.to ) } } } }; },
	turned: ( item ) => ( { item, inside: true } ),
};

const areaOf = ( { position: p, index } ) => { let sum = 0; for ( let t = 0; t < index.length; t += 3 ) { const [ a, b, c ] = [ 0, 1, 2 ].map( ( k ) => 3 * index[ t + k ] ), u = [ 0, 1, 2 ].map( ( k ) => p[ b + k ] - p[ a + k ] ), v = [ 0, 1, 2 ].map( ( k ) => p[ c + k ] - p[ a + k ] ); sum += Math.hypot( u[ 1 ] * v[ 2 ] - u[ 2 ] * v[ 1 ], u[ 2 ] * v[ 0 ] - u[ 0 ] * v[ 2 ], u[ 0 ] * v[ 1 ] - u[ 1 ] * v[ 0 ] ) / 2; } return sum; };

/** The pieces that hang together with the first, by the small cells their points lie in. */
function adrift( pieces ) {

	const cells = new Map(), key = ( x, y, z ) => ( ( x + 8192 ) * 16384 + y + 8192 ) * 16384 + z + 8192, of = pieces.map( ( _, k ) => k );
	const root = ( k ) => { while ( of[ k ] !== k ) k = of[ k ]; return k; };
	pieces.forEach( ( { mesh }, k ) => {

		for ( const s of mesh.surfaces.values() ) for ( let i = 0; i < s.position.length; i += 3 ) {

			const c = key( ...[ 0, 1, 2 ].map( ( a ) => Math.floor( s.position.get( i + a ) / TOUCH ) ) ), here = cells.get( c );
			if ( here === undefined ) cells.set( c, [ k ] ); else if ( here[ here.length - 1 ] !== k ) here.push( k );

		}

	} );
	for ( const [ c, here ] of cells ) for ( let x = - 1; x <= 1; x ++ ) for ( let y = - 1; y <= 1; y ++ ) for ( let z = - 1; z <= 1; z ++ ) for ( const b of cells.get( c + ( x * 16384 + y ) * 16384 + z ) ?? [] ) of[ root( b ) ] = root( here[ 0 ] );
	return pieces.filter( ( _, k ) => root( k ) !== root( 0 ) ).map( ( p ) => p.name );

}

/** What is wrong with one, a line each. */
function judge( name, plant ) {

	const { item, stuffs = STUFFS, inside = false } = plant ? PLANTS[ plant ]( ITEMS[ name ] ) : { item: ITEMS[ name ] }, wrong = [], { pieces, weight, grips, rests } = grown( item, 1, {}, stuffs ), grams = 1000 * weight.mass, range = WEIGHS[ name ];
	if ( ! range ) wrong.push( 'has no line in the table of weights' );
	else if ( grams < range[ 0 ] || grams > range[ 1 ] ) wrong.push( `weighs ${ grams.toFixed( 0 ) } g, and such things weigh ${ range.join( ' to ' ) } g` );
	for ( const piece of adrift( pieces ) ) wrong.push( `its ${ piece } touches nothing of the rest` );
	// (what goes by itself, is worn, or is large enough to sit in is held by nobody)
	if ( ! item.bones && ! Object.keys( grips ).length && ! ( broadth( pieces ) > LARGE ) ) wrong.push( 'is held nowhere' );
	for ( const [ grip, { thick: [ least ], between, pinched } ] of Object.entries( grips ) ) {

		if ( pinched ) continue;
		if ( least <= 0 ) wrong.push( `its grip '${ grip }' runs outside of it` );
		else if ( least > FIST && ! between ) wrong.push( `its grip '${ grip }' is ${ ( 1000 * least ).toFixed( 0 ) } mm thick, more than a fist closes round` );

	}
	for ( const { name: piece, mesh } of pieces ) for ( const [ surface, a ] of Object.entries( mesh.arrays() ) ) {

		if ( inside ) for ( let i = 0; i < a.normal.length; i ++ ) a.normal[ i ] *= - 1;
		const share = turnedIn( a );
		if ( ! ( share <= TURNED || share * areaOf( a ) <= SEEN ) ) wrong.push( `its ${ piece } is turned inside out in ${ surface }: ${ ( 100 * share ).toFixed( 1 ) } % of that` );

	}
	if ( ! ( rests.high > 0 ) ) wrong.push( 'lies with its middle in the ground' );
	return { name, wrong, grams, seconds: 0 };

}

if ( ! isMainThread ) {

	const t0 = performance.now();
	parentPort.postMessage( { ...judge( workerData.name, workerData.plant ), seconds: ( performance.now() - t0 ) / 1000 } );

} else {

	const args = process.argv.slice( 2 ).filter( ( a ) => a !== '--all' ), every = process.argv.includes( '--all' ), at = args.indexOf( '--plant' ), plant = at < 0 ? null : args.splice( at, 2 )[ 1 ], unknown = args.filter( ( a ) => ! ( a in ITEMS ) );
	if ( unknown.length || at >= 0 && ! ( plant in PLANTS ) ) { console.error( `verify-items: no such ${ unknown.length ? `item '${ unknown[ 0 ] }' (${ Object.keys( ITEMS ).join( ', ' ) })` : `fault '${ plant }' (${ Object.keys( PLANTS ).join( ', ' ) })` }` ); process.exit( 1 ); }
	// (the longest first; a few at once, since each holds a million triangles)
	const names = ( args.length ? args : [ 'backpack', 'waterSkin', 'ball', ...Object.keys( ITEMS ).filter( ( n ) => every || ! ( n in CULTIVATION || n in MACHINES ) || SAMPLE.includes( n ) ) ] ).filter( ( n, i, all ) => all.indexOf( n ) === i ), found = [];
	let next = 0;
	await Promise.all( Array.from( { length: Math.min( 4, availableParallelism(), names.length ) }, async () => {

		while ( next < names.length ) { const name = names[ next ]; found.push( await new Promise( ( resolve, reject ) => { new Worker( new URL( import.meta.url ), { workerData: { name, plant: next ++ ? null : plant } } ).once( 'message', resolve ).once( 'error', reject ); } ) ); }

	} ) );
	for ( const { name, wrong, grams, seconds } of found ) { console.log( `${ wrong.length ? 'FAIL' : 'ok  ' }  ${ name.padEnd( 10 ) } ${ grams.toFixed( 0 ).padStart( 5 ) } g  ${ seconds.toFixed( 1 ) } s` ); for ( const w of wrong ) console.log( `      ${ name } ${ w }` ); }
	process.exit( found.some( ( f ) => f.wrong.length ) ? 1 : 0 );

}
