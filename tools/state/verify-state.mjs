// Checks that a world goes on from a save as if it had never stopped, whatever happens to it: stops, power cuts, new rules, journeys.
//
// Usage:
//   node tools/state/verify-state.mjs [--only part] [--faults [n]]
//   node tools/state/verify-state.mjs --books
//
// Options:
//   --only part   one part: goes-on, derived, change, power-cut, trouble, killed, asked, rules, unknown, book, journey, round, cut-journey,
//                 far, grows, fork, erase, tidy
//   --faults [n]  the planted faults too, or the one of that number alone: the kernel's lines changed one at a time, each to be caught
//                 by its part
//   --books       writes down the words of the sample worlds (packages/state/sample/books.json) and checks nothing. It is for words that
//                 were added: a difference that the part `book` tells of is mended in the vocabulary, not by writing the book anew
//
// It plays the two sample worlds of packages/state/sample/ on the kernel (packages/state/). Run it after a change to either; it is
// part of `npm run check`.
//
// Guarantees, each a failure (exit 1) when broken:
// - goes-on: stopped anywhere, any number of times, saved or not, with places let go and brought back, a village comes to the same
//   facts as one that was never stopped.
// - derived: what is worked out from the facts can be dropped at any time, and what is followed is what would be made anew.
// - change: a change is made wholly or not at all and has a reason; nothing gets in beside it, nothing that a save would lose gets in,
//   and a copy that hears the changes alone has the same facts.
// - power-cut: with the power cut within any write, what is found is the world after one of its changes, none that was said to be kept
//   is missing, and it goes on to the same end; also when it is cut again while it is being opened.
// - trouble: when the storage fails for a while, that is told, and nothing is lost once it works again.
// - killed: the same as power-cut for a program that is killed, with files on a disk.
// - asked: who waited for an answer when the world was stopped is asked for again, and an answer counts once.
// - rules: money exchanged, voided, taken away, split, put together, made into things: each piece goes through each conversion once
//   and in order, however late it is read; a new fact needs none; and rules older than the save refuse it.
// - unknown: facts that nobody here has declared go through a load and a save untouched.
// - book: a fact that is gone, changed its shape or took a retired name is found, and so is a conversion that was moved; and the
//   sample worlds' words are as they are written down.
// - journey: who goes to a world of other rules and comes back has the facts of home, what they remember of there, and what was not
//   taken from them; nobody is let in on another's word, twice, or with money they gave themselves; and who is refused is back.
// - round: through three worlds and back, each goes on with what a person had come to there, and may make something of what they came to
//   elsewhere.
// - cut-journey: with the power of both worlds cut at any moment of a journey, the traveller is in one of them, once.
// - far: a village a very long way out is the same as one at the middle, and a world open without end takes no more room.
// - grows: land that is opened later, of another version, changes nothing in the places that were there.
// - fork: two worlds that part share what they have in common and nothing else, and one can go back to a mark.
// - erase: of who is erased nothing is left in any file, and all else is as it was.
// - tidy: saves, logs and pieces that nobody needs are gone, a damaged save is made up for by the one before, a damaged piece is told.
//
// Output: a line a part with what it did. GPU lock and browser: neither. Cost: some seconds, with --faults about a minute.
//
// Exit codes: 0 everything passes; 1 a failure; 2 a bad option.
import '../kit/help.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assert } from '../kit/assert-count.mjs';
import { checkParts } from '../kit/planted-faults.mjs';
import { FolderStore } from './folder.mjs';
import { live, luck } from './story.mjs';

const PLAIN = [ { x0: - 1, z0: - 1, x1: 1, z1: 1, land: 'plain' } ], BOOKS = new URL( '../../packages/state/sample/books.json', import.meta.url );
const wordsOf = ( r, village = r.VILLAGE ) => [ r.PERSON, r.ITEM, r.GATE, village ];
const setting = ( r, store, { name = 'village', village } = {} ) => ( { store, name, vocabularies: wordsOf( r, village ) } );

async function found( r, { store = new r.MemoryStore(), name, people = 7, ...rest } = {} ) {

	const world = await r.World.create( setting( r, store, { name } ) );
	return { store, world, village: r.Village.found( world, { seed: 'one', people, areas: PLAIN, ...rest } ) };

}
const wake = async ( r, store, { money, ...rest } = {} ) => r.Village.wake( await r.World.open( setting( r, store, rest ) ), money );

/** All that is so in a world, whether or not it was here. */
async function all( world ) {

	await Promise.all( world.roots().map( ( root ) => world.bring( root ) ) );
	return world.told();

}
function same( is, was, what ) {

	if ( is.length === was.length && is.every( ( line, i ) => line === was[ i ] ) ) { assert.ok( true ); return; }
	const old = new Set( was ), now = new Set( is ), short = ( line ) => line && ( line.length > 160 ? `${ line.slice( 0, 160 ) }...` : line );
	assert.deepEqual( { more: short( is.find( ( l ) => ! old.has( l ) ) ), less: short( was.find( ( l ) => ! now.has( l ) ) ) }, { more: undefined, less: undefined }, what );
	assert.equal( is.length, was.length, what );

}
const copyOf = ( r, store ) => { const copy = new r.MemoryStore(); for ( const [ name, bytes ] of store.files ) copy.files.set( name, bytes ); return copy; };

/** Writes down what is done to a store, in the order in which it was done, so that it can be done again up to any moment. Each thing takes its time, as on a disk: what is said before it is done is found out. */
class Recorder {

	/** `slow`: how long a thing takes at most, milliseconds; 0: some turns of the program */
	constructor( store, log = [], of = '', slow = 0 ) { this.store = store; this.log = log; this.of = of; this.slow = slow; this.chance = luck( 7 ); }
	read( name ) { return this.store.read( name ); }
	list( begins ) { return this.store.list( begins ); }
	write( ...what ) { return this.done( 'write', what ); }
	append( ...what ) { return this.done( 'append', what ); }
	remove( ...what ) { return this.done( 'remove', what ); }
	async done( kind, what ) {

		if ( this.slow ) await new Promise( ( resolve ) => { setTimeout( resolve, this.slow * ( 0.5 + 0.5 * this.chance() ) ); } );
		else for ( let n = Math.floor( 5 * this.chance() ); n >= 0; n -- ) await new Promise( setImmediate );
		this.log.push( [ this.of, kind, ...what ] );
		return this.store[ kind ]( ...what );

	}

}
/** The store as a cut leaves it: what was done is done, and of the next a part. */
async function cutStore( store, op, part ) {

	const [ , kind, name, bytes ] = op, left = bytes?.slice( 0, part < 0 ? bytes.length + part : Math.floor( bytes.length * part ) );
	if ( kind !== 'remove' && ( left.length || part > 0 ) ) await store[ kind ]( name, left );
	return store;

}

/** Runs tasks a few at a time: most of each is waiting for what is unpacked. */
async function sideBySide( tasks, wide = 12 ) {

	let next = 0;
	await Promise.all( Array.from( { length: wide }, async () => {

		// ( once one has failed no more are begun )
		while ( next < tasks.length ) await tasks[ next ++ ]().catch( ( error ) => { next = Infinity; throw error; } );

	} ) );

}

const parts = {

	async 'goes-on'( r ) {

		const straight = await found( r );
		await live( straight.village, 24 * 20, r );
		const was = await all( straight.world );
		let stops = 0, let_go = 0;
		for ( let seed = 1; seed <= 3; seed ++ ) {

			const chance = luck( seed );
			let { store, world, village } = await found( r );
			village = await live( village, 24 * 20, r, async () => {

				if ( chance() < 0.02 ) void world.save();
				if ( chance() < 0.05 ) for ( const root of world.roots() ) if ( root.startsWith( 'place/' ) && world.has( root ) && world.letGo( root ) ) let_go ++;
				if ( chance() > 0.03 ) return;
				if ( chance() < 0.5 ) await world.save();
				await world.close();
				stops ++;
				const next = await wake( r, store );
				world = next.world;
				return next;

			} );
			same( await all( world ), was, `stopped by luck ${ seed }` );
			assert.equal( world.n, straight.world.n, 'and by as many changes' );

		}
		assert.ok( stops > 40 && let_go > 20, `it was stopped and places were let go often enough: ${ stops }, ${ let_go }` );
		return `${ was.length } facts after 20 days, the same after ${ stops } stops and with places let go ${ let_go } times`;

	},

	async derived( r ) {

		const straight = await found( r ), other = await found( r );
		await live( straight.village, 24 * 12, r );
		let dropped = 0;
		await live( other.village, 24 * 12, r, () => { if ( dropped ++ % 3 ) other.world.forget(); } );
		same( other.world.told(), straight.world.told(), 'dropped again and again' );
		const { world } = other, { gold } = r.VILLAGE.facts, sum = () => world.having( gold ).reduce( ( s, id ) => s + world.get( id, gold ), 0 );
		const made = world.derive( [ gold ], sum );
		assert.equal( made(), sum() );
		world.change( 'found some', '', ( edit ) => { edit.set( r.STORE, gold, world.get( r.STORE, gold ) + 7 ); assert.equal( made(), sum(), 'within a change too' ); } );
		assert.equal( made(), sum(), 'after a change' );
		assert.throws( () => world.change( 'no', '', ( edit ) => { edit.set( r.STORE, gold, 0 ); made(); throw new Error( 'stop' ); } ), /stop/ );
		assert.equal( made(), sum(), 'after a change that was not made' );
		return `dropped ${ dropped } times`;

	},

	async change( r ) {

		const { store, world, village } = await found( r ), F = r.VILLAGE.facts, start = copyOf( r, store ), heard = [], reasons = new Set();
		world.listen( ( change, text ) => { heard.push( text ); reasons.add( change.why ); } );
		await world.save();
		const first = r.readPiece, copy = new r.Table();
		for ( const root of world.roots() ) copy.load( first( world.copy( root ) ) );
		await live( village, 24 * 12, r );
		for ( const line of heard ) for ( const op of r.readChange( line ).ops ) copy.apply( op, () => {} );
		same( copy.told(), world.told(), 'a copy that heard the changes alone' );
		assert.ok( start && reasons.size > 5, 'each with its reason' );

		const was = world.told(), n = world.n, [ who ] = village.people(), [ apple ] = [ ...village.people() ].flatMap( ( id ) => world.holds( id ) );
		const no = ( why, act, message ) => { assert.throws( () => world.change( why, '', act ), message ); same( world.told(), was, `'${ message }' left nothing` ); assert.equal( world.n, n ); };
		no( 'half of it', ( e ) => { e.set( who, F.gold, 1 ); e.move( apple, r.STORE ); e.remove( who ); e.make( '' ); e.cells( 'place/0,0', F.grass, 3, [ 9 ] ); throw new Error( 'half way' ); }, /half way/ );
		no( '', ( e ) => e.set( who, F.gold, 1 ), /reason/ );
		no( 'waits', async ( e ) => { e.set( who, F.gold, 1 ); await null; }, /made at once/ );
		no( 'nested', () => world.change( 'within', '', () => {} ), /within a change/ );
		no( 'no number', ( e ) => e.set( who, F.gold, NaN ), /finite number/ );
		no( 'no number', ( e ) => e.cells( 'place/0,0', F.grass, 0, [ Infinity ] ), /finite number/ );
		no( 'a text', ( e ) => e.set( who, F.gold, '3' ), /finite number/ );
		no( 'nobody', ( e ) => e.set( 'nobody', F.gold, 3 ), /not here/ );
		no( 'a ring', ( e ) => { const bag = e.make( who ); e.move( who, bag ); }, /inside itself/ );
		no( 'twice', ( e ) => e.make( '', who ), /already/ );
		no( 'not ours', ( e ) => e.set( who, r.ISLES.facts.won, 3 ), /not among the words/ );
		const full = village.people().find( ( id ) => world.holds( id ).length > 2 );
		no( 'all moved', ( e ) => { for ( const thing of world.holds( full ) ) e.move( thing, r.STORE ); assert.equal( world.holds( full ).length, 0, 'none is passed over' ); throw new Error( 'all moved' ); }, /all moved/ );
		await world.save();
		const [ far ] = world.roots().filter( ( root ) => root.startsWith( 'place/' ) && world.has( root ) ), tree = `${ far }/tree/0`, felled = world.peek( tree, F.felled, far );
		assert.ok( world.letGo( far ) );
		assert.throws( () => world.peek( tree, F.felled, far ), /to be brought/, 'what is not here is not taken for nothing' );
		assert.equal( world.peek( 'place/99,99/tree/0', F.felled, 'place/99,99' ), false, 'and what nobody wrote of is nothing' );
		await world.bring( far );
		assert.equal( world.peek( tree, F.felled, far ), felled );
		let late;
		world.change( 'kept for later', '', ( e ) => { late = e; } );
		assert.throws( () => late.set( who, F.gold, 1 ), /is made/ );
		assert.throws( () => { world.get( who, F.at ).x = 3; }, TypeError, 'a value is not changed in place' );
		assert.throws( () => world.get( 'nobody', F.gold ), /not here/ );

		const mine = new Float32Array( 256 ).fill( 1 ), minus = world.change( 'my own field', '', ( e ) => { const id = e.make( '' ); e.set( id, F.grass, mine ); e.set( id, F.gold, - 0 ); return id; } );
		mine[ 0 ] = 5;
		assert.equal( world.get( minus, F.grass )[ 0 ], 1, 'what was given is copied' );
		assert.ok( Object.is( world.get( minus, F.gold ), 0 ), 'no zero that a text would lose' );
		return `${ heard.length } changes for ${ reasons.size } reasons, heard by a copy`;

	},

	async 'power-cut'( r ) {

		// the story once, with all that it asks of the store, what the world was after each change, and what was said to be kept
		const log = [], said = [ [ 0, 0 ] ], after = new Map(), store = new Recorder( new r.MemoryStore(), log ), chance = luck( 5 );
		const { world, village } = await found( r, { store, people: 4 } ), UNTIL = 24 * 4;
		after.set( world.n, world.told() );
		world.listen( ( { n } ) => after.set( n, world.told() ) );
		await world.kept();
		said.push( [ log.length, world.n ] );
		await live( village, UNTIL, r, async () => {

			if ( chance() < 0.05 ) void world.save();
			if ( chance() < 0.06 ) await world.save( chance() < 0.3 ? 'then' : undefined ); else if ( chance() < 0.4 ) await world.kept(); else return;
			said.push( [ log.length, world.n ] );

		} );
		await world.close();
		const end = world.told();
		let cuts = 0, again = 0, on = 0;
		const sofar = new r.MemoryStore(), tries = [];
		for ( const [ i, op ] of log.entries() ) {

			// ( before the first save is whole there is no world to be found )
			for ( const part of said[ 1 ][ 0 ] < i ? [ 0, 0.5, - 1 ] : [] ) {

				const left = await cutStore( copyOf( r, sofar ), op, part ), c = cuts ++;
				tries.push( async () => {

					const relog = [], before = copyOf( r, left ), found = await r.World.open( setting( r, new Recorder( left, relog ) ) );
					const where = `cut at ${ i } (${ op[ 1 ] } ${ op[ 2 ] }, ${ part })`, least = said.findLast( ( [ at ] ) => at <= i )[ 1 ];
					assert.ok( found.n >= least, `${ where }: ${ least } changes were said to be kept, ${ found.n } were found` );
					assert.ok( ! found.lost, `${ where }: nothing is left out` );
					if ( c % 5 === 0 || op[ 1 ] !== 'append' ) same( await all( found ), after.get( found.n ), `${ where }: the world after change ${ found.n }` );
					if ( c % 41 ) return;
					await live( await r.Village.wake( found ), UNTIL, r );
					same( await all( found ), end, `${ where }: and on to the same end` );
					await found.kept();
					same( await all( await r.World.open( setting( r, copyOf( r, left ) ) ) ), end, `${ where }: and what came after is found as well` );
					await found.save();
					on ++;
					// and cut again while that went on
					for ( const [ k, op ] of relog.entries() ) if ( k % 4 === 0 ) {

						const twice = copyOf( r, before );
						for ( const [ , kind, ...what ] of relog.slice( 0, k ) ) await twice[ kind ]( ...what );
						const third = await r.World.open( setting( r, await cutStore( twice, op, 0.5 ) ) );
						assert.ok( third.n >= least && ! third.lost, `${ where }, and again at ${ k }` );
						again ++;

					}

				} );

			}
			await sofar[ op[ 1 ] ]( ...op.slice( 2 ) );

		}
		await sideBySide( tries );
		assert.ok( cuts > 300 && on > 5 && again > 50, `cut often enough: ${ cuts }, ${ on }, ${ again }` );
		return `cut ${ cuts } times within ${ log.length } writes, ${ on } times gone on to the end, ${ again } times cut again`;

	},

	async trouble( r ) {

		const straight = await found( r, { people: 4 } ), inner = new r.MemoryStore(), chance = luck( 9 );
		await live( straight.village, 24 * 8, r );
		let bad = false, part = 0, failed = 0, told = 0;
		const fails = ( kind ) => async ( name, bytes ) => {

			if ( ! part && ( ! bad || chance() < 0.5 ) ) return inner[ kind ]( name, bytes );
			failed ++;
			if ( part ) await inner[ kind ]( name, bytes?.slice( 0, bytes.length * part ) ); else if ( bytes && chance() < 0.7 ) await inner[ kind ]( name, chance() < 0.3 ? bytes : bytes.slice( 0, bytes.length >> 1 ) );
			throw new Error( 'the disk is full' );

		};
		const store = { read: ( n ) => inner.read( n ), list: ( b ) => inner.list( b ), write: fails( 'write' ), append: fails( 'append' ), remove: fails( 'remove' ) };
		const { world, village } = await found( r, { store, people: 4 } );
		await live( village, 24 * 8, r, async () => {

			bad = chance() < 0.5;
			if ( chance() < 0.3 ) await ( chance() < 0.3 ? world.save() : world.kept() ).catch( ( error ) => { assert.match( error.message, /disk is full/ ); told ++; } );

		} );
		assert.ok( failed > 20 && told > 5, `it failed often enough: ${ failed }, ${ told }` );
		bad = false;
		await world.kept();
		assert.equal( world.trouble, null );
		same( await all( await r.World.open( setting( r, copyOf( r, inner ) ) ) ), straight.world.told(), 'once the disk works again' );
		await world.save();
		same( await all( await r.World.open( setting( r, inner ) ) ), straight.world.told(), 'and saved' );
		// all of it or half of it was written, and the storage says it failed: it is written again, and counts once
		for ( part of [ 1, 0.5 ] ) {

			world.change( 'a present', '', ( edit ) => edit.set( r.STORE, r.VILLAGE.facts.gold, 1 ) );
			await assert.rejects( world.kept(), /disk is full/ );
			part = 0;
			world.change( 'another', '', ( edit ) => edit.set( r.STORE, r.VILLAGE.facts.gold, 2 ) );
			await world.kept();
			const twice = await r.World.open( setting( r, copyOf( r, inner ) ) );
			assert.ok( ! twice.lost, 'written twice and nothing is lost' );
			same( await all( twice ), world.told(), 'written twice' );

		}
		return `the storage failed ${ failed } times, told ${ told } times`;

	},

	async killed( r ) {

		const straight = await found( r, { people: 5 } ), after = new Map(), UNTIL = 24 * 9;
		straight.world.listen( ( { n } ) => after.set( n, straight.world.told() ) );
		after.set( straight.world.n, straight.world.told() );
		await live( straight.village, UNTIL, r );
		let kills = 0, far = 0;
		await Promise.all( [ 3, 4, 5 ].map( async ( seed ) => {

			const folder = await mkdtemp( path.join( tmpdir(), 'ponlai-state-' ) ), chance = luck( seed );
			let said = 0;
			try {

				for ( let time = 0; time < 2; time ++ ) {

					const child = spawn( process.execPath, [ fileURLToPath( new URL( './live-on.mjs', import.meta.url ) ), folder, String( UNTIL ) ], { stdio: [ 'ignore', 'pipe', 'inherit' ] } );
					const wait = 5 + Math.floor( 30 * chance() );
					let lines = 0, rest = '';
					await new Promise( ( resolve, reject ) => {

						child.on( 'error', reject );
						child.on( 'close', ( code ) => code === null ? resolve() : reject( new Error( `live-on ended with ${ code } and was not killed` ) ) );
						child.stdout.on( 'data', ( data ) => {

							const all = ( rest + data ).split( '\n' );
							rest = all.pop();
							for ( const line of all ) { said = Math.max( said, Number( line ) ); if ( ++ lines === wait ) child.kill( 'SIGKILL' ); }

						} );

					} );
					kills ++;
					const world = await r.World.open( setting( r, new FolderStore( folder ) ) );
					assert.ok( world.n >= said && ! world.lost, `${ said } changes were said to be kept, ${ world.n } were found` );
					same( await all( world ), after.get( world.n ), `killed ${ time + 1 } times, after change ${ world.n }` );
					await world.close();

				}

			} finally { await rm( folder, { recursive: true, force: true } ); }
			far = Math.max( far, said );

		} ) );
		return `killed ${ kills } times in three folders, on the way to change ${ far }`;

	},

	async asked( r ) {

		const { store, world, village } = await found( r );
		let hour = 0;
		while ( village.questions().length < 2 ) await live( village, hour += 1, r );
		const asks = village.questions();
		await ( hour % 2 ? world.save() : world.close() );
		const next = await wake( r, store ), { memory } = r.PERSON.facts, [ { who, since } ] = asks, before = next.world.get( who, memory ).length;
		assert.deepEqual( next.questions(), asks, 'the same is asked again' );
		assert.ok( await next.answer( who, since, 'it will rain', hour + 1 ), 'its answer is heard' );
		assert.ok( ! await next.answer( who, since, 'it will snow', hour + 1 ), 'and a second one is not' );
		await next.world.close();
		const last = await wake( r, store );
		assert.ok( ! last.questions().some( ( q ) => q.who === who && q.since === since ) && ! await last.answer( who, since, 'it will snow', hour + 2 ), 'nor after another opening' );
		assert.deepEqual( last.world.get( who, memory ).slice( before ), [ 'it will rain' ] );
		return `${ asks.length } waited`;

	},

	async rules( r ) {

		const { store, world, village } = await found( r );
		await live( village, 24 * 14, r );
		await world.save();
		const { gold, ...rest } = r.FACTS, owned = new Map( world.having( r.VILLAGE.facts.gold ).map( ( id ) => [ id, world.get( id, r.VILLAGE.facts.gold ) ] ) ), before = await all( world );
		const ran = new Map(), step = ( name, run ) => ( { name, run: ( draft ) => { const of = `${ name } on ${ draft.root }`; ran.set( of, ( ran.get( of ) ?? 0 ) + 1 ); run( draft ); } } );
		const words = ( facts, conversions, retired = [ 'gold' ] ) => r.vocabulary( 'village', { ...rest, ...facts }, { conversions, retired } );
		const unmoved = ( lines ) => lines.filter( ( l ) => ! /village\.(gold|jade|grain|fame|wealth) |state\.|world gate/.test( l ) );
		const each = ( draft, name, act ) => { for ( const id of draft.having( name ) ) act( id, draft.read( id, name ) ); };
		const n = () => r.fact( r.number, 0 );
		assert.ok( owned.size > 4 && [ ...owned.values() ].filter( ( g ) => g > 0 && g < 5000 ).length > 3, 'some have earned something' );

		// exchanged: for each three gold one jade
		const toJade = step( 'goldToJade', ( d ) => each( d, 'village.gold', ( id, g ) => { d.write( id, 'village.jade', Math.floor( g / 3 ) ); d.clear( id, 'village.gold' ); } ) );
		const jade = words( { jade: n() }, [ toJade ] );
		let next = await wake( r, copyOf( r, store ), { village: jade, money: jade.facts.jade } );
		for ( const [ id, g ] of owned ) assert.equal( next.world.get( id, jade.facts.jade ), Math.floor( g / 3 ), 'exchanged' );
		same( unmoved( await all( next.world ) ), unmoved( before ), 'and nothing else is touched' );
		assert.ok( ! next.world.told().some( ( l ) => l.includes( 'village.gold' ) ) );
		await live( next, 24 * 30, r );
		assert.ok( next.now > 24 * 29, 'and the village lives on' );

		// void: nobody reads it; and taken away
		const lies = words( {}, [] ), isVoid = await wake( r, copyOf( r, store ), { village: lies, money: null } );
		await live( isVoid, 24 * 20, r );
		assert.equal( isVoid.world.told().filter( ( l ) => l.includes( 'village.gold' ) ).length, owned.size, 'what is void lies where it was' );
		const gone = await wake( r, copyOf( r, store ), { village: words( {}, [ step( 'noGold', ( d ) => each( d, 'village.gold', ( id ) => d.clear( id, 'village.gold' ) ) ) ] ), money: null } );
		assert.ok( ! ( await all( gone.world ) ).some( ( l ) => l.includes( 'village.gold' ) ), 'taken away' );

		// split, and put together again by a second one that finds some pieces split and others as they were
		const split = step( 'split', ( d ) => each( d, 'village.gold', ( id, g ) => { d.write( id, 'village.grain', g * 2 ); d.write( id, 'village.fame', g + 1 ); d.clear( id, 'village.gold' ); } ) );
		const join = step( 'join', ( d ) => each( d, 'village.grain', ( id, g ) => { d.write( id, 'village.wealth', g + d.read( id, 'village.fame' ) ); d.clear( id, 'village.grain' ); d.clear( id, 'village.fame' ); } ) );
		const two = copyOf( r, store ), some = [ ...owned.keys() ].slice( 0, 3 ), first = await r.World.open( setting( r, two, { village: words( { grain: n(), fame: n() }, [ split ] ) } ) );
		ran.clear();
		for ( const id of some ) { await first.bring( id ); assert.equal( first.get( id, r.vocabulary( 'village', { fame: n() } ).facts.fame ), owned.get( id ) + 1, 'split' ); }
		await first.close();
		const both = words( { wealth: n() }, [ split, join ], [ 'gold', 'grain', 'fame' ] ), last = await wake( r, two, { village: both, money: both.facts.wealth } );
		await all( last.world );
		for ( const [ id, g ] of owned ) assert.equal( last.world.get( id, both.facts.wealth ), 3 * g + 1, `both, in order: ${ id }` );
		await last.world.close();
		await all( ( await wake( r, two, { village: both, money: both.facts.wealth } ) ).world );
		assert.deepEqual( [ ...ran ].filter( ( [ , times ] ) => times !== 1 ), [], 'each piece goes through each conversion once' );
		assert.ok( ran.size >= 2 * owned.size );

		// made into things, a new fact, and rules that are older than the save
		const coins = words( { mood: r.fact( r.number, 5 ) }, [ step( 'coins', ( d ) => each( d, 'village.gold', ( id, g ) => { for ( let k = 0; k < Math.min( g, 4 ); k ++ ) d.write( d.make( id ), 'item.what', 'a coin' ); d.clear( id, 'village.gold' ); } ) ) ] );
		const store3 = copyOf( r, store ), third = await wake( r, store3, { village: coins, money: null } ), { what } = r.ITEM.facts;
		for ( const [ id, g ] of owned ) assert.equal( third.world.holds( id ).filter( ( t ) => third.world.get( t, what ) === 'a coin' ).length, Math.min( g, 4 ), 'coins' );
		assert.equal( third.world.get( village.people()[ 0 ], coins.facts.mood ), 5, 'a new fact has its value for nothing written' );
		await third.world.save();
		await assert.rejects( wake( r, store3 ), /later version/ );
		await assert.rejects( wake( r, copyOf( r, store ), { village: r.vocabulary( 'village', { ...rest, gold: r.fact( r.text, '' ) } ) } ), /not what it is declared to be/, 'another shape without a conversion' );
		return `${ owned.size } purses exchanged, voided, taken, split and joined, made into coins`;

	},

	async unknown( r ) {

		const { store, world, village } = await found( r );
		await live( village, 24 * 8, r );
		const { looks } = r.PERSON.facts, was = await all( world );
		await world.close();
		const few = await r.World.open( { store, name: 'village', vocabularies: [ r.PERSON ] } );
		await all( few );
		few.change( 'all touched', '', ( edit ) => { for ( const root of few.roots() ) edit.set( root, looks, few.get( root, looks ) + '!' ); } );
		await few.save();
		await few.close();
		const back = await r.World.open( setting( r, store ) );
		same( ( await all( back ) ).filter( ( l ) => ! l.includes( 'person.looks' ) ), was.filter( ( l ) => ! l.includes( 'person.looks' ) ), 'by one who knows them' );
		return `${ was.filter( ( l ) => l.includes( 'village.' ) ).length } facts unknown there`;

	},

	async book( r ) {

		const facts = { a: r.fact( r.number, 0 ), b: r.fact( r.one( 'x', 'y' ), 'x' ), c: r.fact( r.record( { p: r.number } ), { p: 0 } ) }, run = () => {};
		const book = r.bookOf( r.vocabulary( 'v', facts, { conversions: [ { name: 'one', run }, { name: 'two', run } ], retired: [ 'old' ] } ) );
		const told = ( facts, { conversions = [ 'one', 'two' ], retired = [ 'old' ] } = {} ) => r.compare( JSON.parse( JSON.stringify( book ) ), r.vocabulary( 'v', facts, { conversions: conversions.map( ( name ) => ( { name, run } ) ), retired } ) );
		const { a, ...others } = facts;
		assert.deepEqual( told( facts ), [] );
		assert.deepEqual( told( { ...facts, d: a, b: r.fact( r.one( 'x', 'y', 'z' ), 'x' ) }, { conversions: [ 'one', 'two', 'three' ] } ), [], 'what is added is no fault' );
		assert.deepEqual( told( others, { retired: [ 'old', 'a' ] } ), [] );
		assert.match( told( others ).join(), /v\.a is gone/ );
		assert.match( told( { ...facts, a: r.fact( r.text, '' ) } ).join(), /v\.a had another shape/ );
		assert.match( told( { ...facts, b: r.fact( r.one( 'x' ), 'x' ) } ).join(), /v\.b had another shape/ );
		assert.match( told( { ...facts, c: r.fact( r.record( { p: r.number, q: r.number } ), { p: 0, q: 0 } ) } ).join(), /v\.c had another shape/ );
		assert.match( told( facts, { retired: [] } ).join(), /v\.old was retired/ );
		assert.match( told( facts, { conversions: [ 'two', 'one' ] } ).join(), /is not where it was/ );
		assert.throws( () => r.vocabulary( 'v', { old: a }, { retired: [ 'old' ] } ), /used before/ );
		const books = JSON.parse( readFileSync( BOOKS, 'utf8' ) ), ours = [ r.PERSON, r.ITEM, r.GATE, r.VILLAGE, r.ISLES ];
		for ( const v of ours ) {

			assert.deepEqual( r.compare( books[ v.name ], v ), [], `the words of ${ v.name }` );
			assert.deepEqual( books[ v.name ], JSON.parse( JSON.stringify( r.bookOf( v ) ) ), `${ v.name } has words that are not written down: --books` );

		}
		return `${ ours.length } vocabularies as they are written down`;

	},

	async journey( r ) {

		const { home, isles, bring, keys, customs } = await twoWorlds( r ), { memory } = r.PERSON.facts, F = r.VILLAGE.facts, I = r.ISLES.facts;
		const { village, world } = home, who = richest( r, world, village ), mark = who, was = world.told(), mine = ( lines ) => { const things = new Set( [ who, ...world.has( who ) ? world.holds( who ) : [] ] ); return lines.filter( ( l ) => things.has( l.split( ' ' )[ 0 ] ) ); };
		const had = mine( was ), carried = world.holds( who ).length, goldHad = world.get( who, F.gold );
		assert.ok( carried > 1 && goldHad > 0, 'who goes has something' );

		// refused: back as they were
		r.leave( world, who, 'isles' );
		assert.ok( ! world.exists( who ) );
		const no = await r.arrive( isles.world, await r.parcelOf( world, who, home.sign ), { ...customs.isles, admit: () => { throw new Error( 'we are full' ); } } );
		assert.equal( isles.world.exists( who ), false, 'nobody came in' );
		assert.match( await r.settle( world, no, keys ), /we are full/ );
		same( world.told().filter( ( l ) => ! / gate\./.test( l ) ), was, 'who is refused is as they were' );
		assert.equal( await r.settle( world, no, keys ), 'refused: we are full', 'an answer that comes twice' );
		same( world.told().filter( ( l ) => ! / gate\./.test( l ) ), was, 'changes nothing' );

		// there, once, however often the parcel comes
		r.leave( world, who, 'isles' );
		const parcel = await r.parcelOf( world, who, home.sign ), one = await r.arrive( isles.world, parcel, customs.isles ), strength = isles.world.get( who, I.strength );
		assert.equal( await r.arrive( isles.world, parcel, customs.isles ), one, 'the same answer' );
		assert.ok( strength > 0 && isles.world.holds( who ).every( ( t ) => isles.world.get( t, I.strange ) === `${ isles.world.get( t, r.ITEM.facts.what ) } from village` ), 'what they need there' );
		assert.equal( await r.settle( world, one, keys ), null );
		const forged = JSON.parse( parcel ), other = JSON.stringify( { ...JSON.parse( forged[ 0 ] ), ticket: 9 } );
		await assert.rejects( r.arrive( isles.world, JSON.stringify( [ other, forged[ 1 ] ] ), customs.isles ), /not from the world/ );
		await assert.rejects( r.arrive( isles.world, JSON.stringify( [ other, await isles.sign( other ) ] ), customs.isles ), /not from the world/ );
		await assert.rejects( r.arrive( world, parcel, customs.home ), /is for the world 'isles'/ );

		// they live there, that world stops and goes on, and they give themselves money of home
		r.wrestle( isles.world, 4 );
		await isles.world.close();
		isles.world = await r.World.open( isles.setting );
		await all( isles.world );
		isles.world.change( 'forged', who, ( edit ) => edit.write( who, F.gold.name, 1e6 ) );
		const left = isles.world.holds( who ), thereof = isles.world.get( who, memory );
		assert.ok( left.some( ( t ) => t.startsWith( 'village:' ) ) && world.has( `away/${ who }` ) && ! left.includes( had.find( ( l ) => / in village:/.test( l ) && ! left.includes( l.split( ' ' )[ 0 ] ) )?.split( ' ' )[ 0 ] ) && left.length < carried + 1, `some of it is still theirs: ${ left.length } of ${ carried }` );
		assert.ok( thereof.length > 1 && thereof.some( ( l ) => /isles|threw me/.test( l ) ), 'they have something to tell' );
		await live( village, village.now + 48, r );
		const people = village.people().length;
		r.leave( isles.world, who, 'village' );
		assert.equal( await bring( await r.parcelOf( isles.world, who, isles.sign ) ), null );
		assert.ok( ! isles.world.exists( who ) && village.people().length === people + 1, 'home, and nowhere else' );
		const ownNow = mine( world.told() ), homeFacts = ( lines ) => lines.filter( ( l ) => / village\.| item\./.test( l ) && ! / village\.(at|doing|due|asked) /.test( l ) );
		assert.equal( world.get( who, F.gold ), goldHad, 'no money but what they left with' );
		assert.deepEqual( world.get( who, memory ), thereof, 'they remember' );
		assert.equal( world.get( who, F.thinks ), had.includes( `${ who } village.thinks true` ) );
		const kept = new Set( [ who, ...left ] );
		same( homeFacts( ownNow ), [ ...homeFacts( had ).filter( ( l ) => kept.has( l.split( ' ' )[ 0 ] ) ), ...world.holds( who ).filter( ( t ) => ! t.startsWith( 'village:' ) ).map( ( t ) => `${ t } item.what ${ JSON.stringify( world.get( t, r.ITEM.facts.what ) ) }` ) ], 'with the facts of home, of what is still theirs' );
		assert.ok( ownNow.some( ( l ) => l.startsWith( `${ who } isles.strength` ) ), 'and what they were there goes with them' );
		assert.equal( await r.arrive( isles.world, parcel, customs.isles ), one, 'an old parcel lets nobody in' );
		assert.ok( ! isles.world.exists( who ) );

		// the rules of home change while somebody is away
		const next = village.people().find( ( id ) => id !== mark && world.get( id, F.gold ) > 0 ), gold = world.get( next, F.gold );
		r.leave( world, next, 'isles' );
		const sent = await r.parcelOf( world, next, home.sign );
		await r.settle( world, await r.arrive( isles.world, sent, customs.isles ), keys );
		await world.close();
		const { gold: _, ...rest } = r.FACTS, jade = r.vocabulary( 'village', { ...rest, jade: r.fact( r.number, 0 ) }, { retired: [ 'gold' ], conversions: [ { name: 'goldToJade', run: ( d ) => { for ( const id of d.having( 'village.gold' ) ) { d.write( id, 'village.jade', 10 * d.read( id, 'village.gold' ) ); d.clear( id, 'village.gold' ); } } }, { name: 'jadeDoubled', run: ( d ) => { for ( const id of d.having( 'village.jade' ) ) d.write( id, 'village.jade', 2 * d.read( id, 'village.jade' ) ); } } ] } );
		home.world = ( await wake( r, home.store, { village: jade, money: jade.facts.jade } ) ).world;
		r.leave( isles.world, next, 'village' );
		await r.settle( isles.world, await r.arrive( home.world, await r.parcelOf( isles.world, next, isles.sign ), customs.away( home.world ) ), keys );
		assert.equal( home.world.get( next, jade.facts.jade ), 20 * gold, 'who comes home finds the new money' );
		r.leave( home.world, next, 'isles' );
		await r.settle( home.world, await r.arrive( isles.world, await r.parcelOf( home.world, next, home.sign ), customs.isles ), keys );
		r.leave( isles.world, next, 'village' );
		await r.settle( isles.world, await r.arrive( home.world, await r.parcelOf( isles.world, next, isles.sign ), customs.away( home.world ) ), keys );
		assert.equal( home.world.get( next, jade.facts.jade ), 20 * gold, 'and the second time it is not exchanged again' );
		await assert.rejects( r.arrive( isles.world, sent, customs.isles ), /long over/, 'a parcel from before their last journey' );
		r.leave( home.world, next, 'isles' );
		await r.settle( home.world, await r.arrive( isles.world, await r.parcelOf( home.world, next, home.sign ), customs.isles ), keys );
		await home.world.erase( `away/${ next }` );
		r.leave( isles.world, next, 'village' );
		const told = await r.settle( isles.world, await r.arrive( home.world, await r.parcelOf( isles.world, next, isles.sign ), customs.away( home.world ) ), keys );
		assert.ok( told?.includes( 'did not leave from here' ), 'nobody comes home who did not leave' );
		assert.ok( isles.world.has( next ) && ! home.world.exists( next ), 'they stay where they are' );
		return `${ carried } things taken, ${ left.length } brought back, ${ thereof.length } things to tell`;

	},

	async round( r ) {

		const { home, isles, customs } = await twoWorlds( r ), F = r.VILLAGE.facts, I = r.ISLES.facts, who = richest( r, home.world, home.village );
		// a third world, where a person has a rank, and gold of the village counts for some
		const COURT = r.vocabulary( 'court', { rank: r.fact( r.number, 0 ) } ), { rank } = COURT.facts, key = [ await r.newKeys(), await r.newKeys(), await r.newKeys() ];
		const check = r.checksWith( { village: key[ 0 ].open, isles: key[ 1 ].open, court: key[ 2 ].open } ), court = await r.World.create( { store: new r.MemoryStore(), name: 'court', vocabularies: [ r.PERSON, r.ITEM, r.GATE, COURT ] } );
		const worlds = { village: home.world, isles: isles.world, court }, sign = { village: r.signsWith( key[ 0 ].secret ), isles: r.signsWith( key[ 1 ].secret ), court: r.signsWith( key[ 2 ].secret ) };
		const admit = {
			village: customs.home.admit,
			isles: ( edit, id, from ) => r.comeAshore( isles.world, edit, id, from, isles.world.get( id, F.gold ) ),
			court: ( edit, id ) => { if ( ! court.get( id, rank ) ) edit.set( id, rank, 1 + court.get( id, I.won ) ); },
		};
		const go = async ( from, to ) => {

			r.leave( worlds[ from ], who, to );
			const answer = await r.arrive( worlds[ to ], await r.parcelOf( worlds[ from ], who, sign[ from ] ), { sign: sign[ to ], check, shared: [ 'person', 'item' ], admit: admit[ to ] } );
			assert.equal( await r.settle( worlds[ from ], answer, check ), null );
			assert.deepEqual( Object.keys( worlds ).filter( ( name ) => worlds[ name ].exists( who ) ), [ to ], 'in one world alone' );

		};
		const gold = home.world.get( who, F.gold ), name = home.world.get( who, r.PERSON.facts.name );
		await go( 'village', 'isles' );
		const first = isles.world.get( who, I.strength );
		assert.equal( first, 1 + Math.floor( 9 * r.lot( who, 'strength' ) ) + gold, 'the gold of home is strength here' );
		r.wrestle( isles.world, 6 );
		isles.world.change( 'trained', who, ( edit ) => edit.set( who, I.strength, first + 5 ) );
		const won = isles.world.get( who, I.won );
		await go( 'isles', 'court' );
		assert.equal( court.get( who, rank ), 1 + won, 'what was won on the isles is rank here' );
		court.change( 'raised', who, ( edit ) => edit.set( who, rank, 40 ) );
		await go( 'court', 'isles' );
		assert.deepEqual( [ isles.world.get( who, I.strength ), isles.world.get( who, I.won ) ], [ first + 5, won ], 'the isles go on where they were left' );
		await go( 'isles', 'village' );
		assert.equal( home.world.get( who, F.gold ), gold, 'and so does home' );
		await go( 'village', 'court' );
		assert.equal( court.get( who, rank ), 40, 'and the court' );
		await go( 'court', 'village' );
		assert.equal( home.world.get( who, r.PERSON.facts.name ), name );
		assert.deepEqual( [ home.world.get( who, I.won ), home.world.get( who, rank ), home.world.get( who, I.strength ) ], [ won, 40, first + 5 ], 'one person carries what they came to everywhere' );
		return 'six journeys through three worlds, each gone on with where it was left';

	},

	async 'cut-journey'( r ) {

		const ended = { village: 0, isles: 0 };
		let cuts = 0;
		// each world once with a slow disk: what it told the other before it was kept would be found out
		await Promise.all( [ 'village', 'isles' ].map( async ( slow ) => {

			const log = [], trip = await twoWorlds( r, log ), { home, isles, keys, customs } = trip, who = richest( r, home.world, home.village ), things = [ who, ...home.world.holds( who ) ];
			await home.world.save(); await isles.world.save();
			const start = { village: copyOf( r, home.store.store ), isles: copyOf( r, isles.store.store ) };
			log.length = 0;
			( slow === 'village' ? home : isles ).store.slow = 6;
			await trip.send( who );
			r.wrestle( isles.world, 0 );
			await isles.world.kept();
			r.leave( isles.world, who, 'village' );
			await trip.bring( await r.parcelOf( isles.world, who, isles.sign ) );
			await isles.world.save(); await home.world.save();
			const sofar = start;
			for ( const op of log ) {

				for ( const part of [ 0, 0.5, - 1 ] ) {

					// both stop; both are opened, and what is on its way is sent again
					const stores = { village: copyOf( r, sofar.village ), isles: copyOf( r, sofar.isles ) };
					await cutStore( stores[ op[ 0 ] ], op, part );
					const a = await r.World.open( { ...home.setting, store: stores.village } ), b = await r.World.open( { ...isles.setting, store: stores.isles } );
					for ( const [ from, to, sign, there ] of [ [ a, b, home.sign, customs.isles ], [ b, a, isles.sign, customs.home ], [ a, b, home.sign, customs.isles ] ] ) {

						await all( from );
						if ( from.has( `away/${ who }` ) && ! from.get( `away/${ who }`, r.GATE.facts.there ) ) await r.settle( from, await r.arrive( to, await r.parcelOf( from, who, sign ), there ), keys );

					}
					const here = [ a, b ].filter( ( w ) => w.exists( who ) );
					await all( a ); await all( b );
					assert.equal( here.length, 1, `cut at ${ cuts } (${ slow } slow, ${ op[ 0 ] }: ${ op[ 1 ] } ${ op[ 2 ] }, ${ part }): in one world, once` );
					assert.ok( things.every( ( t ) => here[ 0 ].has( t ) ), 'with all that is theirs' );
					ended[ here[ 0 ].name ] ++;
					cuts ++;

				}
				await sofar[ op[ 0 ] ][ op[ 1 ] ]( ...op.slice( 2 ) );

			}

		} ) );
		assert.ok( cuts > 80 && ended.isles && ended.village, `cut often enough: ${ JSON.stringify( ended ) }` );
		return `cut ${ cuts } times: ${ ended.village } ended at home, ${ ended.isles } on the isles`;

	},

	async far( r ) {

		const at = 1e10, near = await found( r ), away = await found( r, { home: { x: at, z: - at }, areas: [ { x0: at - 1, z0: - at - 1, x1: at + 1, z1: - at + 1, land: 'plain' } ] } );
		await live( near.village, 24 * 12, r );
		await live( away.village, 24 * 12, r );
		const nearer = away.world.told().map( ( l ) => l.replace( /place\/(-?\d+),(-?\d+)/g, ( _, x, z ) => `place/${ x - at },${ Number( z ) + at }` ) );
		same( nearer.filter( ( l ) => ! /world village\.(home|areas)/.test( l ) ), near.world.told().filter( ( l ) => ! /world village\.(home|areas)/.test( l ) ), 'a village far out' );
		const size = async ( { store, world } ) => { await world.save(); return [ ...store.files ].filter( ( [ name ] ) => name.startsWith( 'pieces/' ) ).reduce( ( s, [ , bytes ] ) => s + bytes.length, 0 ); };
		const one = async ( area ) => { const w = await found( r, { areas: [ { ...PLAIN[ 0 ], ...area } ] } ); w.world.change( 'nobody walks', '', ( e ) => { for ( const who of w.village.people() ) e.set( who, r.VILLAGE.facts.due, null ); } ); await live( w.village, 24 * 5, r ); return size( w ); };
		const small = await one( {} ), wide = await one( { x0: - 1e12, x1: 1e12, z0: - 1e12, z1: 1e12 } );
		assert.ok( Math.abs( wide - small ) < 64, `the same room: ${ small } and ${ wide } bytes` );
		return 'the same facts, and the same room for a world without end';

	},

	async grows( r ) {

		const { world, village } = await found( r ), F = r.VILLAGE.facts, places = () => world.roots().filter( ( root ) => root.startsWith( 'place/' ) );
		await live( village, 24 * 10, r );
		const old = places(), was = await all( world ), trees = ( list ) => list.map( ( place ) => village.trees( place ).join() ), stood = trees( old ), near = [ r.placeId( 0, 0 ), r.placeId( 1, 1 ) ], grew = trees( near );
		assert.equal( village.landOf( r.placeId( 2, 0 ) ), '' );
		village.open( { x0: 2, z0: - 3, x1: 5, z1: 3, land: 'rich' } );
		same( world.told().filter( ( l ) => ! l.startsWith( 'world village.areas' ) ), was.filter( ( l ) => ! l.startsWith( 'world village.areas' ) ), 'nothing else changed' );
		assert.deepEqual( [ trees( old ), trees( near ) ], [ stood, grew ], 'the same trees stand' );
		await live( village, 24 * 60, r );
		await all( world );
		const fresh = places().filter( ( place ) => world.get( place, F.land ) === 'rich' );
		assert.ok( fresh.length > 2 && fresh.every( ( place ) => Number( place.slice( 6 ).split( ',' )[ 0 ] ) >= 2 ), 'people went to the new land' );
		world.change( 'another version of the old land', '', ( edit ) => edit.set( r.WORLD, F.areas, [ { ...PLAIN[ 0 ], land: 'rich' } ] ) );
		assert.ok( old.every( ( place ) => village.landOf( place ) === 'plain' ), 'where somebody has been the land stays' );
		return `${ old.length } places before, ${ fresh.length } new`;

	},

	async fork( r ) {

		const plain = await found( r ), { store, world, village } = await found( r );
		await live( village, 24 * 6, r );
		await live( plain.village, 24 * 6, r );
		// while it is written the grass is trodden down: the mark is of the moment it was asked for
		const monday = await all( world ), tread = ( w ) => w.change( 'trodden', '', ( edit ) => { for ( const place of w.having( r.VILLAGE.facts.grass ) ) edit.cells( place, r.VILLAGE.facts.grass, 0, [ 0.125, 0.25 ] ); } ), { write } = store;
		store.write = ( ...what ) => { store.write = write; tread( world ); return write.apply( store, what ); };
		await world.save( 'monday' );
		tread( plain.world );
		const pieces = () => [ ...store.files.keys() ].filter( ( f ) => f.startsWith( 'pieces/' ) ).length;
		await live( village, 24 * 9, r );
		await world.save();
		const now = await all( world ), many = pieces();
		await world.fork( 'other' );
		await world.fork( 'again', 'monday' );
		assert.equal( pieces(), many, 'a fork copies nothing' );
		assert.notDeepEqual( now, monday );
		assert.deepEqual( await world.marks(), [ 'monday' ] );
		same( await all( await r.World.open( setting( r, store, { name: 'again' } ) ) ), monday, 'back on monday' );
		const other = await wake( r, store, { name: 'other' } );
		same( await all( other.world ), now, 'the same to begin with' );
		await Promise.all( [ live( village, 24 * 14, r, () => { void world.save(); } ), live( other, 24 * 14, r, () => { void other.world.save(); } ) ] );
		await live( plain.village, 24 * 14, r );
		await world.unmark( 'monday' );
		await other.world.close();
		await world.close();
		const [ one, two ] = [ await r.World.open( setting( r, store ) ), await r.World.open( setting( r, store, { name: 'other' } ) ) ], [ a, b ] = [ await all( one ), await all( two ) ];
		same( a, plain.world.told(), 'the first goes on as if there were no other' );
		const born = ( lines ) => new Set( lines.map( ( l ) => l.split( ' ' )[ 0 ] ).filter( ( id ) => ! now.some( ( l ) => l.startsWith( `${ id } ` ) ) && ! id.startsWith( 'place/' ) ) );
		assert.ok( born( a ).size > 2 && born( b ).size > 2 && [ ...born( a ) ].every( ( id ) => ! born( b ).has( id ) ), 'and what is new in the one has no name of the other\'s' );
		same( await all( await r.World.open( setting( r, store, { name: 'again' } ) ) ), monday, 'and monday is monday' );
		return `${ many } pieces shared, ${ born( a ).size } and ${ born( b ).size } things since`;

	},

	async erase( r ) {

		const { store, world, village } = await found( r ), { name, memory } = r.PERSON.facts, secret = 'Xanthippe';
		await live( village, 24 * 4, r );
		const who = village.people()[ 2 ];
		world.change( 'named', who, ( edit ) => { edit.set( who, name, secret ); edit.set( who, memory, [ `I am ${ secret }` ] ); } );
		await world.save( 'monday' );
		await live( village, 24 * 7, r );
		await world.save();
		await live( village, 24 * 8, r );
		const holds = async () => { let found = 0; for ( const [ file, bytes ] of store.files ) if ( ( file.startsWith( 'pieces/' ) ? await r.unpack( bytes ) : r.textOf( bytes ) ).includes( secret ) ) found ++; return found; };
		assert.ok( await holds() > 1, 'they are in several files' );
		const theirs = new Set( [ who, ...world.holds( who ) ] ), was = ( await all( world ) ).filter( ( l ) => ! theirs.has( l.split( ' ' )[ 0 ] ) );
		await world.erase( who );
		assert.equal( await holds(), 0, 'and now in none' );
		same( await all( await r.World.open( setting( r, copyOf( r, store ) ) ) ), was, 'all else is as it was' );
		await world.fork( 'again', 'monday' );
		const again = await r.World.open( setting( r, store, { name: 'again' } ) );
		assert.ok( ( await all( again ) ).length > 50 && ! again.exists( who ), 'and monday is there without them' );
		return `${ theirs.size } things gone with them`;

	},

	async tidy( r ) {

		const { store, world, village } = await found( r ), count = ( begins ) => [ ...store.files.keys() ].filter( ( f ) => f.startsWith( begins ) ).length;
		let saves = 0;
		await live( village, 24 * 20, r, async () => { if ( ++ saves % 5 === 0 ) await world.save(); } );
		const was = await all( world );
		await world.save();
		assert.ok( count( 'worlds/village/save-' ) === 2 && count( 'worlds/village/log-' ) <= 2, 'two saves and the logs since' );
		assert.ok( count( 'pieces/' ) <= 2 * world.roots().length, `pieces that nobody needs are gone: ${ count( 'pieces/' ) } for ${ world.roots().length }` );
		await world.close();
		same( await all( await r.World.open( setting( r, copyOf( r, store ) ) ) ), was, 'and the world is the same' );
		const newest = [ ...store.files.keys() ].filter( ( f ) => f.includes( '/save-' ) ).sort( ( a, b ) => Number( a.split( 'save-' )[ 1 ] ) - Number( b.split( 'save-' )[ 1 ] ) ).at( - 1 );
		const hurt = copyOf( r, store ), bytes = hurt.files.get( newest ).slice();
		bytes[ 40 ] ^= 1;
		hurt.files.set( newest, bytes );
		same( await all( await r.World.open( setting( r, hurt ) ) ), was, 'made up for by the save before' );
		const bad = copyOf( r, store );
		for ( const [ name, piece ] of bad.files ) if ( name.startsWith( 'pieces/' ) ) { const b = piece.slice(); b[ b.length >> 1 ] ^= 4; bad.files.set( name, b ); }
		await assert.rejects( r.World.open( setting( r, bad ) ), /damaged/ );
		return `${ Math.floor( saves / 5 ) } saves, ${ count( '' ) } files left`;

	},

};

const richest = ( r, world, village ) => [ ...village.people() ].filter( ( id ) => world.get( id, r.VILLAGE.facts.gold ) > 0 ).sort( ( a, b ) => world.holds( b ).length - world.holds( a ).length )[ 0 ];

/** A village and some isles that know each other's keys. */
async function twoWorlds( r, log ) {

	const store = ( of ) => log ? new Recorder( new r.MemoryStore(), log, of ) : new r.MemoryStore(), [ k1, k2 ] = [ await r.newKeys(), await r.newKeys() ], keys = r.checksWith( { village: k1.open, isles: k2.open } );
	const home = { ...await found( r, { store: store( 'village' ), people: 5 } ), sign: r.signsWith( k1.secret ) };
	home.setting = setting( r, home.store );
	await live( home.village, 24 * 12, r );
	const isles = { sign: r.signsWith( k2.secret ), store: store( 'isles' ) };
	isles.setting = { store: isles.store, name: 'isles', vocabularies: [ r.PERSON, r.ITEM, r.GATE, r.ISLES ] };
	isles.world = await r.World.create( isles.setting );
	isles.world.change( 'settled', '', ( edit ) => { for ( let n = 0; n < 3; n ++ ) { const who = edit.make( '' ); edit.set( who, r.PERSON.facts.name, `I${ n }` ); r.comeAshore( isles.world, edit, who, 'the sea' ); edit.set( edit.make( who ), r.ITEM.facts.what, 'a shell' ); } } );
	const away = ( world ) => ( { sign: home.sign, check: keys, shared: [ 'person', 'item' ], admit: ( edit, who ) => r.settleIn( edit, who, 'place/0,0', world.get( r.WORLD, r.VILLAGE.facts.now ) + 1 ) } );
	const customs = {
		away,
		isles: { sign: isles.sign, check: keys, shared: [ 'person', 'item' ], admit: ( edit, who, from ) => r.comeAshore( isles.world, edit, who, from ) },
		home: away( home.world ),
	};
	return {
		home, isles, keys, customs,
		send: async ( who ) => { r.leave( home.world, who, 'isles' ); return r.settle( home.world, await r.arrive( isles.world, await r.parcelOf( home.world, who, home.sign ), customs.isles ), keys ); },
		bring: async ( parcel ) => r.settle( isles.world, await r.arrive( home.world, parcel, customs.home ), keys ),
	};

}

/** [ part, file, text, what stands in its place, message ] (tools/kit/planted-faults.mjs) */
const FAULTS = [
	// stops and saves
	[ 'goes-on', 'Table.ts', "new Ids( [ ...column.values.keys() ].sort() )", "new Ids( [ ...column.values.keys() ] )", /stopped by luck/ ],
	[ 'goes-on', 'World.ts', "if ( root === WORLD || ! this.isRoot( root ) || this.unsaved.has( root ) || this.saving.has( root ) ) return false;", "if ( root === WORLD ) return false;", /stopped by luck|not here|already/ ],
	[ 'fork', 'Table.ts', "if ( this.taken.has( field ) ) this.write( id, name, field = field.slice() );", "", /back on monday/ ],
	[ 'goes-on', 'World.ts', "for ( const root of change.pieces ) world.unsaved.add( root );\n\t\t\tworld.n", "world.n", /stopped by luck|not here|already/ ],
	[ 'derived', 'World.ts', "else { d.made = false; d.value = undefined; } }", "}", /within a change/ ],
	[ 'derived', 'World.ts', "this.table.apply( this.back.pop()!, this.tell )", "this.table.apply( this.back.pop()!, () => {} )", /not made/ ],
	// changes
	[ 'change', 'World.ts', "while ( this.back.length ) this.table", "while ( this.back.length > 1 ) this.table", /left nothing/ ],
	[ 'change', 'Table.ts', "if ( this.lent ) {", "if ( 0 ) {", /passed over|all moved/ ],
	[ 'change', 'World.ts', "if ( ! why ) throw", "if ( 0 ) throw", /exception/ ],
	[ 'change', 'World.ts', "if ( this.making ) throw", "if ( 0 ) throw", /exception|left nothing/ ],
	[ 'change', 'World.ts', "if ( this.over ) throw", "if ( 0 ) throw", /exception/ ],
	[ 'change', 'World.ts', "if ( this.table.has( id ) || this.world.exists( id ) ) throw", "if ( 0 ) throw", /exception|validate/ ],
	[ 'change', 'World.ts', "if ( ! now.every( Number.isFinite ) ) throw", "if ( 0 ) throw", /exception/ ],
	[ 'change', 'World.ts', "if ( ! this.facts.has( fact.name ) ) throw", "if ( 0 ) throw", /exception/ ],
	[ 'change', 'shape.ts', "Number.isFinite( v ) ? v + 0", "Number.isFinite( v ) ? v", /no zero/ ],
	[ 'change', 'shape.ts', "v instanceof CELLS[ kind ] ? v.slice()", "v instanceof CELLS[ kind ] ? v", /copied/ ],
	[ 'change', 'World.ts', "this.do( [ 'cells', id, fact.name, from, now ] );", "this.do( [ 'cells', id, fact.name, from, now ] ); if ( from ) field[ 0 ] = 0;", /changes alone|left nothing/ ],
	// power
	[ 'power-cut', 'Saves.ts', "if ( ! save ) continue;", "if ( ! save ) return null;", /no world/ ],
	[ 'tidy', 'piece.ts', "sumOf( line.slice( 9 ) ) !== line.slice( 0, 8 )", "line.length < 9", /JSON|position|missing|damaged|made up for/i ],
	[ 'power-cut', 'Saves.ts', "if ( ! this.known.has( name ) ) await this.store.write( pieceFile( name ), await pack( text ) );", "const later = this.known.has( name ) ? null : await pack( text ); if ( later ) setTimeout( () => this.store.write( pieceFile( name ), later ), 3 );", /missing|damaged/ ],
	[ 'power-cut', 'World.ts', "async kept( n = this.n ): Promise<void> { while ( this.logged < n ) await this.write(); }", "async kept( n = this.n ): Promise<void> { void n; }", /were said to be kept/ ],
	[ 'power-cut', 'Saves.ts', "next = Math.max( next, numberOf( file ) + 1 );", "next = Math.max( next, numberOf( file ) );", /found as well|again at|said to be kept|left out/ ],
	[ 'trouble', 'World.ts', "for ( const line of this.lines ) line.k = this.k;", "", /disk works|left out|and saved|written twice/ ],
	[ 'trouble', 'Saves.ts', "if ( change.n <= n ) continue;", "", /written twice|disk works/ ],
	[ 'trouble', 'World.ts', "for ( const root of this.saving ) this.unsaved.add( root );", "", /disk works|and saved|not here|missing/ ],
	[ 'killed', 'World.ts', "world.n = change.n;", "world.n = change.n + 0; if ( change.n % 2 ) world.n --;", /said to be kept|killed|after change/ ],
	// answers and rules
	[ 'asked', 'sample/village.ts', "world.has( who ) && world.get( who, F.asked ) === since", "world.has( who )", /second one|another opening/ ],
	[ 'goes-on', 'sample/village.ts', "await world.bring( world.get( who, F.at )!.place );\n", "", /is not here/ ],
	[ 'change', 'World.ts', "if ( value === undefined && ! this.table.has( root ) && this.exists( root ) ) throw", "if ( 0 ) throw", /not taken for nothing/ ],
	[ 'rules', 'World.ts', "return conversions.slice( at + 1 );", "return conversions.slice( at );", /in order|once|exchanged|both|not here/ ],
	[ 'rules', 'World.ts', "if ( last === undefined ) return conversions;", "if ( last === undefined ) return [];", /exchanged|not what it is declared/ ],
	[ 'rules', 'World.ts', "if ( at < 0 ) throw", "if ( 0 ) throw", /rejection/ ],
	[ 'rules', 'World.ts', "try { this.facts.get( name )?.shape.keep(", "try { null as any as Fact<any> ?? this.facts.get( '' )?.shape.keep(", /rejection/ ],
	[ 'unknown', 'piece.ts', "facts: facts.map( ( [ name, at, values ] ) =>", "facts: facts.filter( ( [ name ] ) => name !== 'village.gold' ).map( ( [ name, at, values ] ) =>", /one who knows them/ ],
	[ 'round', 'World.ts', "kept = fact ? fact.shape.keep( value ) : keepPlain( value );", "kept = fact ? fact.shape.keep( value ) : null;", /strength here|is rank here/ ],
	[ 'book', 'vocabulary.ts', "if ( ! Object.hasOwn( today.facts, fact ) )", "if ( ! Object.hasOwn( today.facts, fact ) ) continue; else if ( 0 )", /is gone/ ],
	[ 'book', 'shape.ts', "return from.every( ( word ) => to.includes( word ) );", "return true;", /another shape/ ],
	[ 'book', 'vocabulary.ts', "if ( today.conversions[ i ] !== name )", "if ( ! today.conversions.includes( name ) )", /not where it was/ ],
	// journeys
	[ 'journey', 'gate.ts', "if ( ! await check( what.from, body, signature ) ) throw", "if ( 0 ) throw", /rejection|not from/ ],
	[ 'journey', 'gate.ts', "if ( what.to !== world.name ) throw", "if ( 0 ) throw", /rejection|is for the world/ ],
	[ 'journey', 'gate.ts', "( v ) => ! ours.has( v ) || trusted.includes( from ) );", "() => true );", /no money but/ ],
	[ 'journey', 'gate.ts', "edit.set( visit, last, n );", "", /same answer|lets nobody in/ ],
	[ 'journey', 'gate.ts', "if ( n < before ) throw", "if ( 0 ) throw", /exception|rejection|long over/ ],
	[ 'journey', 'gate.ts', "if ( name === done.name ) { for", "if ( name === done.name ) { if ( 1 ) continue; for", /not exchanged again/ ],
	[ 'round', 'gate.ts', "[ before, ( v: string ) => ! believed( v ) ]", "[ null, ( v: string ) => ! believed( v ) ]", /go on where they were left/ ],
	[ 'round', 'sample/isles.ts', "if ( ! world.get( who, F.strength ) ) edit.set", "edit.set", /go on where they were left/ ],
	[ 'round', 'gate.ts', "if ( left ) edit.remove( away );", "", /already/ ],
	[ 'journey', 'gate.ts', "&& ! left ) throw", "&& 0 ) throw", /who did not leave/ ],
	[ 'cut-journey', 'gate.ts', "// ( what is told outside has to last )\n\tawait world.kept();", "", /in one world, once/ ],
	[ 'cut-journey', 'gate.ts', "await world.kept();\n\treturn seal( what, sign );", "return seal( what, sign );", /in one world, once/ ],
	// land, forks and files
	[ 'far', 'sample/village.ts', "edit.set( who, F.at, { place: to, x, z } );", "edit.set( who, F.at, { place: to, x: placeOf( to )[ 0 ] * 100 + x - placeOf( to )[ 0 ] * 100, z } );", /far out/ ],
	[ 'grows', 'sample/village.ts', "return this.world.peek( place, F.land, place ) || this", "return this", /the land stays/ ],
	[ 'fork', 'World.ts', "`${ this.world.name }:${", "`v:${", /has no name of the other/ ],
	[ 'fork', 'Saves.ts', "if ( ! /\\/(save-|mark-)[^/]*$/.test( file ) ) continue;", "if ( ! file.startsWith( this.at ) || ! /\\/(save-|mark-)[^/]*$/.test( file ) ) continue;", /missing/ ],
	[ 'erase', 'World.ts', "await this.saves.strike( [ root ] );", "", /in none/ ],
	[ 'erase', 'World.ts', "await this.saves.tidy( 1 );", "", /in none/ ],
	[ 'tidy', 'Saves.ts', "if ( ! named.has( file ) ) await this.store.remove( file );", "", /nobody needs/ ],
	[ 'tidy', 'Saves.ts', "if ( await nameOf( text ) !== name ) throw", "if ( 0 ) throw", /rejection|JSON|validate|damaged/ ],
];


if ( process.argv[ 2 ] === '--books' ) {

	const r = { ...await import( '../../packages/state/index.ts' ), ...await import( '../../packages/state/sample/shared.ts' ), ...await import( '../../packages/state/sample/village.ts' ), ...await import( '../../packages/state/sample/isles.ts' ) };
	writeFileSync( BOOKS, `${ JSON.stringify( Object.fromEntries( [ r.PERSON, r.ITEM, r.GATE, r.VILLAGE, r.ISLES ].map( ( v ) => [ v.name, r.bookOf( v ) ] ) ), null, '\t' ) }\n` );
	process.exit( 0 );

}
await checkParts( {
	tool: 'tools/state/verify-state.mjs', source: new URL( '../../packages/state/', import.meta.url ), faults: FAULTS, parts,
	files: [ 'change.ts', 'shape.ts', 'vocabulary.ts', 'lot.ts', 'store.ts', 'piece.ts', 'Table.ts', 'Saves.ts', 'World.ts', 'gate.ts', 'keys.ts', 'sample/shared.ts', 'sample/village.ts', 'sample/isles.ts' ],
} );
