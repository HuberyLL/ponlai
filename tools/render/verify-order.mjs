// Checks that what goes to the graphics card keeps its order while some of it waits for its shaders (packages/render/detail/Order.ts), with no GPU.
//
// It gives the kit (packages/render/detail/Gpu.ts) a device that only writes down what it is told, and lets the pipelines come when it
// wants and in the wrong order. It checks that
// - what is written, submitted, read back and thrown away reaches the card in the order it was asked for, told what it
//   was told at that moment;
// - a submit is encoded as it would have been at once, call for call, and nothing goes before all its pipelines are there;
// - all pipelines of a submit are begun together, and each is made once;
// - nothing waits once they are there, and what is drawn on the canvas never does;
// - submits go together, and what is written, read back, thrown away or shown between them finds them as if each had gone at once;
// - what is held back goes in its order when it is let go and not before, a write behind it too, while what is shown goes ahead of it;
// - a pipeline that cannot be made is asked for once more at once, so that the card tells what is wrong.
// It then takes the writes out of the order, and keeps from the kit what a group binds, and fails unless it finds both.
//
// Usage:
//   node tools/render/verify-order.mjs
//
// Options: none.
//
// Output: one line on stdout; a failed assertion's message on stderr.
//
// GPU lock and browser: neither; node strips the imported TypeScript itself.
//
// Cost: under a second, CPU only.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { BUFFER, Kit } from '../../packages/render/detail/Gpu.ts';

const shader = ( name ) => `@group( 0 ) @binding( 0 ) var<storage, read_write> into: array<u32>;\n@compute @workgroup_size( 1 ) fn ${ name }() { into[ 0 ] = 1u; }`;
/** Lets all that has been promised happen. */
const settle = () => new Promise( ( done ) => setTimeout( done ) );

/** A device that writes down what reaches it. */
function written() {

	const log = [], coming = [], made = [], card = { sends: 0 }, of = ( name, into ) => new Proxy( {}, { get: ( _, call ) => ( ...args ) => {

		if ( call === 'finish' ) return into;
		into.push( `${ name }.${ call }( ${ args.map( ( a ) => a?.label ?? JSON.stringify( a ) ).join( ', ' ) } )` );
		return call.startsWith( 'begin' ) ? of( 'pass', into ) : undefined;

	} } );
	const device = {
		features: { has: () => true }, limits: {},
		queue: {
			submit: ( all ) => { card.sends ++; for ( const calls of all ) log.push( ...calls ); }, writeTexture: ( to, data, layout ) => log.push( `texture ${ to.mipLevel } ${ to.origin.x } ${ layout.bytesPerRow }: ${ data }` ), onSubmittedWorkDone: async () => { log.push( 'done' ); },
			writeBuffer: ( buffer, at, data, from = 0, size = undefined ) => log.push( `write ${ new Uint32Array( data.buffer ? data.buffer : data ).slice( from, size && from + size ) }` ),
		},
		createBuffer: ( { label, size } ) => ( { label, size, destroy: () => log.push( `${ label } gone` ), mapAsync: async () => { log.push( `${ label } read` ); } } ),
		createQuerySet: ( { label } ) => ( { label, destroy: () => log.push( `${ label } gone` ) } ),
		createTexture: ( { label } ) => ( { label, destroy: () => log.push( `${ label } gone` ) } ),
		createShaderModule: () => ( {} ), createBindGroupLayout: () => ( {} ), createPipelineLayout: () => ( {} ), createBindGroup: ( { label } ) => ( { label: `what ${ label } asks` } ),
		createComputePipeline: ( { label } ) => { made.push( label ); return { label }; },
		createComputePipelineAsync: ( { label } ) => new Promise( ( comes, fails ) => coming.push( { label, comes: () => comes( { label } ), fails } ) ),
		createCommandEncoder: () => of( 'encoder', [] ),
	};
	return { device, log, coming, made, card };

}

/** Two submits with all else between them; `spoils`: what is done to the device before. */
async function story( spoils = () => {} ) {

	const { device, log, coming, made } = written(), { writeBuffer } = device.queue, kit = new Kit( device );
	spoils( device, writeBuffer );
	const into = kit.buffer( 'numbers', 16 ), old = kit.buffer( 'old', 16, BUFFER.MAP_READ ), numbers = Uint32Array.of( 1, 2 ), run = ( label ) => kit.computing( label, ( pass ) => kit.compute( label, shader( 'main' ) ).run( pass, { into }, 3 ) );
	device.queue.writeBuffer( into, 0, numbers );
	kit.computing( 'first', ( pass ) => { for ( const label of [ 'one', 'other' ] ) kit.compute( label, shader( 'main' ) ).run( pass, { into }, 3 ); } );
	assert.deepEqual( coming.map( ( c ) => c.label ), [ 'one', 'other' ], 'the pipelines of a submit are not begun together' );
	assert.ok( kit.waits, 'a submit does not wait for its pipelines' );
	numbers[ 0 ] = 9;
	device.queue.writeBuffer( into, 0, numbers, 0, 1 );
	numbers[ 0 ] = 7;
	run( 'second' );
	run( 'one' );
	const list = [ [ 'own' ] ], to = { mipLevel: 3, origin: { x: 5 } }, layout = { bytesPerRow: 4 }; // ( as three.js does: the same few objects for all its calls )
	device.queue.submit( list );
	list[ 0 ] = null;
	device.queue.writeTexture( to, Uint8Array.of( 1, 2, 3, 4 ), layout, [ 1, 1 ] );
	to.mipLevel = to.origin.x = layout.bytesPerRow = 0;
	const all = Promise.all( [ old.mapAsync( 1 ), device.queue.onSubmittedWorkDone() ] );
	old.destroy();
	coming[ 2 ].comes();
	coming[ 1 ].comes();
	await settle();
	const early = [ ...log ];
	coming[ 0 ].comes();
	await settle();
	await all;
	const pass = ( label, ...steps ) => [ `encoder.beginComputePass( ${ label } )`, ...steps.flatMap( ( s ) => [ `pass.setPipeline( ${ s } )`, `pass.setBindGroup( 0, what ${ s } asks )`, 'pass.dispatchWorkgroups( 3, 1, 1 )' ] ), 'pass.end(  )' ];
	assert.deepEqual( early, [ 'write 1,2' ], 'something went before what it had to wait for' );
	assert.deepEqual( log, [ 'write 1,2', ...pass( 'first', 'one', 'other' ), 'write 9', ...pass( 'second', 'second' ), ...pass( 'one', 'one' ), 'own', 'texture 3 5 4: 1,2,3,4', 'old read', 'done', 'old gone' ], 'the card is not told in the order it was asked' );
	assert.ok( ! kit.waits, 'something waits though all is there' );
	log.length = 0;
	run( 'second' );
	await null;
	assert.deepEqual( log, pass( 'second', 'second' ), 'a submit with all its pipelines does not go with its task' );
	assert.deepEqual( [ coming.length, made ], [ 3, [] ], 'a pipeline is made twice' );
	return { kit, into, log, coming, made, device };

}

const { kit, into, log, coming, made, device } = await story();
log.length = 0;
kit.show( 'canvas', ( encoder ) => kit.compute( 'shown', shader( 'main' ) ).run( encoder.beginComputePass( { label: 'canvas' } ), { into }, 1 ) );
assert.ok( made.join() === 'shown' && log.length > 0 && ! kit.waits, 'what is drawn on the canvas waits' );
log.length = 0;
// ( one part may go at once, the next two when they are let )
let left = 1;
const labels = [], may = ( label ) => { labels.push( label ); return left -- > 0; };
kit.holds( may );
for ( const label of [ 'one', 'other', 'second' ] ) kit.computing( label, ( pass ) => kit.compute( label, shader( 'main' ) ).run( pass, { into }, 1 ) );
kit.holds( null );
await null;
device.queue.writeBuffer( into, 0, Uint32Array.of( 5 ) );
const told = () => log.filter( ( l ) => /beginComputePass|write/.test( l ) ).map( ( l ) => l.replace( /.*\( (\w+) \)/, '$1' ) );
assert.deepEqual( [ told(), kit.waits ], [ [ 'one' ], false ], 'what is held goes before it is let, or counts as waiting for a shader' );
kit.show( 'canvas', ( encoder ) => encoder.beginComputePass( { label: 'canvas' } ).end() );
left = 1;
kit.lets( may );
assert.deepEqual( told(), [ 'one', 'canvas', 'other' ], 'what is shown does not go ahead, or more goes than is let' );
kit.lets();
assert.deepEqual( told(), [ 'one', 'canvas', 'other', 'second', 'write 5' ], 'what is held loses its order' );
assert.deepEqual( labels, [ 'one', 'other', 'other', 'second' ], 'who lets it go is not asked by its name' );
/** Many submits with all that may come between them; `spoils`: what is done to the device before. */
async function together( spoils = () => {} ) {

	const { device, log, coming, card } = written();
	spoils( device );
	const kit = new Kit( device ), [ into, other, old ] = [ 'into', 'other', 'old' ].map( ( label ) => kit.buffer( label, 16 ) ), run = ( of, label = 'one' ) => kit.computing( label, ( pass ) => kit.compute( 'one', shader( 'main' ) ).run( pass, { into: of }, 1 ) );
	const lines = () => log.splice( 0 ).filter( ( l ) => /begin|write|gone|read|done|own/.test( l ) ).map( ( l ) => l.replace( /.*\( (\w+) \)/, '$1' ) ), sends = () => { const n = card.sends; card.sends = 0; return n; };
	run( into );
	coming[ 0 ].comes();
	await settle();
	lines();
	sends();
	run( into, 'a' );
	device.queue.writeBuffer( other, 0, Uint32Array.of( 1 ) );
	run( old, 'b' );
	assert.deepEqual( [ lines(), sends() ], [ [ 'write 1' ], 0 ], 'a submit goes by itself, or for a write that it does not ask for' );
	old.destroy();
	device.queue.writeBuffer( into, 0, Uint32Array.of( 2 ) );
	run( into, 'c' );
	assert.deepEqual( [ lines(), sends() ], [ [ 'a', 'b', 'old gone', 'write 2' ], 1 ], 'what a submit asks for is written or thrown away before it goes' );
	const set = device.createQuerySet( { label: 'set' } );
	kit.submit( 'timed', ( encoder ) => encoder.beginComputePass( { label: 'timed', timestampWrites: { querySet: set } } ).end() );
	run( into, 'behind' );
	set.destroy();
	const early = lines();
	await null;
	assert.deepEqual( [ early, sends(), lines() ], [ [ 'c', 'timed', 'set gone' ], 3, [ 'behind' ] ], 'what is timed does not go by itself, or what it asks for is thrown away before it goes' );
	run( into, 'c' );
	const read = other.mapAsync( 1 );
	run( into, 'd' );
	const done = device.queue.onSubmittedWorkDone();
	assert.deepEqual( lines(), [ 'c', 'other read', 'd', 'done' ], 'what is read back or waited for does not find all that was asked for before' );
	await Promise.all( [ read, done ] );
	run( into, 'e' );
	device.queue.submit( [ [ 'own' ] ] );
	device.queue.writeBuffer( other, 0, Uint32Array.of( 3 ) );
	assert.deepEqual( lines(), [ 'e', 'own', 'write 3' ], 'a write goes before a submit that may ask for it' );
	run( into, 'f' );
	kit.show( 'canvas', ( encoder ) => encoder.beginComputePass( { label: 'canvas' } ).end() );
	assert.deepEqual( lines(), [ 'f', 'canvas' ], 'what is shown does not go at once, or before what it shows' );
	sends();
	const before = kit.sends;
	for ( let k = 0; k < 74; k ++ ) run( into, `n${ k }` );
	await null;
	assert.deepEqual( lines(), Array.from( { length: 74 }, ( _, k ) => `n${ k }` ), 'submits that go together lose their order' );
	const many = sends();
	assert.ok( many > 1 && many < 8 && many === kit.sends - before, `74 submits go to the card ${ many } times` );

}
await together();
kit.computing( 'wrong', ( pass ) => kit.compute( 'wrong', shader( 'main' ) ).run( pass, { into }, 1 ) );
coming.at( - 1 ).fails( new Error( 'wrong' ) );
await settle();
assert.ok( made.join() === 'shown,wrong' && ! kit.waits, 'what is wrong with a pipeline is never told' );
// ( and writes that keep no order are found out )
await assert.rejects( story( ( device, writeBuffer ) => { device.queue.writeBuffer = writeBuffer; } ), /something went before/ );
// ( and so is a kit that does not know what a group binds )
await assert.rejects( together( ( device ) => { const { createBindGroup } = device; device.createBindGroup = ( how ) => { how.entries = []; return createBindGroup( how ); }; } ), /written or thrown away before it goes/ );
console.log( `verify-order: ok ( ${ assertions() } assertions )` );
