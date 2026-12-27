// Which assets this machine holds, where each comes from, whether it may ship, and what can be cleared.
//
// The assets, their downloads and what is worked out on the way fill many folders, and a folder does
// not say what a file is, whose it is or who still needs it. Here each has a card, a small JSON file
// beside the others in the library (tools/project.mjs `library`, in the main checkout, git-ignored,
// one for every worktree), so the cards stay on this machine as the assets do.
//
// Usage:
//   node tools/repo/library.mjs [report]
//   node tools/repo/library.mjs scan
//   node tools/repo/library.mjs show <id>
//   node tools/repo/library.mjs set <id>... <field>=<value>...
//   node tools/repo/library.mjs serve [--port 6400]
//   node tools/repo/library.mjs pictures
//   node tools/repo/library.mjs trash <id>... [--anyway]
//   node tools/repo/library.mjs restore <id>
//   node tools/repo/library.mjs empty [--days 7]
//
// Options:
//   report        what each class holds, what has no card, what could be cleared (the default)
//   scan          gives a card to every file the rules cover that has none, then walks the disk for
//                 sizes, ages and users; report and the page show the last scan
//   show          one card, with what stands against clearing it
//   set           changes cards; `publish=ship` is refused while a licence in the thing or in what it
//                 was made from is unchecked or forbids it
//   serve         the page for looking, filtering and deciding, on this machine alone
//     --port n    its port
//   pictures      takes a picture of every model (.glb) that has none, for the page
//   trash         moves cards' files into the library's trash; refused while something needs them
//     --anyway    also then: only after the reasons `show` gives were looked into
//   restore       puts a trashed card's files back where they were
//   empty         deletes for good what has lain in the trash long enough
//     --days n    how long (default 7)
//
// A card, cards/<kind>/<name>.json, whose id is <kind>/<name>:
//   name, kind, note   for the reader
//   files       its files or folders, from the main checkout's top
//   class       source: taken from others; made: what the app loads; work: worked out on the way;
//               reference: only looked at
//   from        ids of the cards it was made from
//   author, source, licence    the licence an SPDX id, `own`, `public-domain`; several joined by AND
//   publish     ship; hold: not without the owner's word (what a new card says); never
//   remake, by  whether work can be made again (yes, no, unknown), and with what
//   keep        why it must not be cleared
//   picture     an image of it, from the main checkout's top
// rules.json: `roots`, the folders `scan` walks, and `rules`, each a place (`at`; a `*` in either stands
// for every folder there), what in it is one thing (`each`: file, folder or all; `match`, a pattern for
// its name), an `id` (for `all`; a `*` in it for the folder's name) or the start of one, and the fields
// its cards begin with. A model that carries its author and licence (Sketchfab's
// .glb) fills them in itself. words.json: the page's words in the owner's language.
//
// `users` in a scan are scripts and code outside a thing's own line of work that name its folder. A
// place put together from pieces in the code is not seen, so look before you clear.
//
// tools/repo/assets.mjs asks the cards before it uploads: what is not `ship` stays here.
//
// Output: report prints a table and lists; the others what they changed. scan writes index.json.
//
// GPU lock and browser: pictures opens a page of its own and takes a shared slot; the rest neither.
// Cost: scan walks every file of its roots, a minute or two for a million; pictures a few seconds a
// model; the rest are instant.
//
// Exit codes: 0 done; 1 refused or failed; 2 an unknown command or option.
import '../kit/help.mjs';
import { ROOT } from '../kit/root.mjs';
import { CLASSES, Library, mainCheckout } from './library/store.mjs';
import { serve } from './library/serve.mjs';

// a larger model's picture is taken when somebody opens it
const LARGEST = 3e8;

const GB = 1e9, size = ( bytes ) => bytes >= GB ? `${ ( bytes / GB ).toFixed( 1 ) } GB` : `${ Math.round( bytes / 1e6 ) } MB`;

function bad( text ) {

	console.error( `library: ${ text } (--help)` );
	process.exit( 2 );

}

function report( library ) {

	const cards = library.cards(), index = library.index();
	console.log( index.at ? `last scan ${ index.at }` : 'never scanned: run scan' );
	const sum = ( ids ) => ids.reduce( ( s, id ) => s + ( index.cards[ id ]?.bytes ?? 0 ), 0 ), ids = [ ...cards.keys() ];
	console.log( `\n${ 'class'.padEnd( 11 ) }${ 'cards'.padStart( 6 ) }${ 'size'.padStart( 11 ) }${ 'ship'.padStart( 6 ) }${ 'hold'.padStart( 6 ) }${ 'never'.padStart( 7 ) }` );
	for ( const name of CLASSES ) {

		const those = ids.filter( ( id ) => cards.get( id ).class === name ), count = ( state ) => String( those.filter( ( id ) => cards.get( id ).publish === state ).length );
		console.log( `${ name.padEnd( 11 ) }${ String( those.length ).padStart( 6 ) }${ size( sum( those ) ).padStart( 11 ) }${ count( 'ship' ).padStart( 6 ) }${ count( 'hold' ).padStart( 6 ) }${ count( 'never' ).padStart( 7 ) }` );

	}
	const gone = ids.filter( ( id ) => index.cards[ id ]?.missing.length );
	if ( gone.length ) console.log( `\nfiles gone: ${ gone.join( ', ' ) }` );
	const clear = ids.filter( ( id ) => cards.get( id ).class === 'work' ).map( ( id ) => ( { id, bytes: index.cards[ id ]?.bytes ?? 0, why: library.inTheWay( id, cards, index ) } ) ).sort( ( a, b ) => b.bytes - a.bytes );
	const free = clear.filter( ( c ) => c.why.length === 0 );
	console.log( `\ncan be cleared: ${ size( free.reduce( ( s, c ) => s + c.bytes, 0 ) ) }` );
	for ( const { id, bytes } of free ) console.log( `  ${ size( bytes ).padStart( 9 ) }  ${ id }` );
	const held = clear.filter( ( c ) => c.why.length && c.bytes > 1e8 );
	if ( held.length ) console.log( '\nwork that stays for now:' );
	for ( const { id, bytes, why } of held ) console.log( `  ${ size( bytes ).padStart( 9 ) }  ${ id }: ${ why.join( '; ' ) }` );
	const loose = index.loose.filter( ( l ) => l.bytes > 2e7 );
	if ( loose.length ) console.log( '\nno card:' );
	for ( const { place, bytes, files } of loose ) console.log( `  ${ size( bytes ).padStart( 9 ) }  ${ place } (${ files } files)` );
	const trash = library.trashed();
	if ( trash.length ) console.log( `\nin the trash: ${ trash.map( ( t ) => `${ t.id } (${ size( t.bytes ) })` ).join( ', ' ) }` );

}

async function pictures( library ) {

	const { chromium } = await import( '../kit/gentle-pages.mjs' ), { withGpuLock } = await import( '../kit/gpu-lock.mjs' );
	const server = serve( library, 0 );
	await new Promise( ( ready ) => server.once( 'listening', ready ) );
	try {

		const { taken, failed } = await withGpuLock( 'library pictures', async () => {

			const browser = await chromium.launch( { headless: true, channel: 'chromium', args: [ '--enable-gpu', '--ignore-gpu-blocklist' ] } );
			try {

				const page = await browser.newPage();
				page.setDefaultTimeout( 0 );
				await page.goto( `http://127.0.0.1:${ server.address().port }/` );
				await page.waitForFunction( () => window.takePictures );
				return await page.evaluate( ( most ) => window.takePictures( most ), LARGEST );

			} finally { await browser.close(); }

		}, { shared: true } );
		console.log( `${ taken } picture(s) taken` );
		for ( const why of failed ) console.log( `  none of ${ why }` );

	} finally { server.closeAllConnections(); server.close(); }

}

const args = process.argv.slice( 2 ), command = args[ 0 ] && ! args[ 0 ].startsWith( '--' ) ? args.shift() : 'report';
const words = [], options = {};
const known = { serve: { '--port': true }, trash: { '--anyway': false }, empty: { '--days': true } }[ command ] ?? {};
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( ! a.startsWith( '--' ) ) words.push( a );
	else if ( ! ( a in known ) ) bad( `unknown option for ${ command }: ${ a }` );
	else if ( ! known[ a ] ) options[ a ] = true;
	else {

		options[ a ] = Number( args[ ++ i ] );
		if ( ! ( options[ a ] >= 0 ) ) bad( `${ a } takes a number` );

	}

}

const library = new Library( mainCheckout( ROOT ) );
try {

	if ( command === 'report' && words.length === 0 ) report( library );
	else if ( command === 'scan' && words.length === 0 ) {

		const made = library.enrol();
		console.log( `${ made.length } new card(s)${ made.length && made.length < 40 ? `: ${ made.join( ', ' ) }` : '' }` );
		const { cards, loose } = library.survey( { say: ( at ) => console.log( `  walked ${ at }` ) } );
		console.log( `${ Object.keys( cards ).length } cards surveyed, ${ loose.length } place(s) without one` );

	} else if ( command === 'show' && words.length === 1 ) {

		const card = library.cards().get( words[ 0 ] );
		if ( ! card ) throw new Error( `no card ${ words[ 0 ] }` );
		console.log( JSON.stringify( { ...card, ...library.index().cards[ words[ 0 ] ] }, null, '\t' ) );
		for ( const why of library.inTheWay( words[ 0 ] ) ) console.log( `not to be cleared: ${ why }` );

	} else if ( command === 'set' ) {

		const changes = Object.fromEntries( words.filter( ( w ) => w.includes( '=' ) ).map( ( w ) => [ w.slice( 0, w.indexOf( '=' ) ), w.slice( w.indexOf( '=' ) + 1 ) ] ) ), ids = words.filter( ( w ) => ! w.includes( '=' ) );
		if ( ids.length === 0 || Object.keys( changes ).length === 0 ) bad( 'set takes ids and <field>=<value>' );
		for ( const id of ids ) { library.set( id, changes ); console.log( `${ id }: ${ Object.entries( changes ).map( ( [ k, v ] ) => `${ k } ${ v }` ).join( ', ' ) }` ); }

	} else if ( command === 'serve' && words.length === 0 ) serve( library, options[ '--port' ] ?? 6400 );
	else if ( command === 'pictures' && words.length === 0 ) await pictures( library );
	else if ( command === 'trash' && words.length ) for ( const id of words ) console.log( `${ id } is in the trash as ${ library.trash( id, { anyway: options[ '--anyway' ] } ) }` );
	else if ( command === 'restore' && words.length === 1 ) console.log( `${ library.restore( words[ 0 ] ) } is back` );
	else if ( command === 'empty' && words.length === 0 ) for ( const { id, bytes } of library.empty( options[ '--days' ] ?? 7 ) ) console.log( `deleted ${ id } (${ size( bytes ) })` );
	else bad( `unknown command or arguments: ${ [ command, ...words ].join( ' ' ) }` );

} catch ( error ) {

	console.error( `library: ${ error.message }` );
	process.exit( 1 );

}
