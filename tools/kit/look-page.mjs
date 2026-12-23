// The page the look bench keeps open, and the proof that the dev server serves the files on disk.
//
// tools/kit/look.mjs drives it; the readiness, the browser and the captures are
// tools/kit/capture-browser.mjs's.
//
// LookPage: one page, loaded with a view and then moved from view to view by the exact scene jump.
// - Its load and its readiness are the steps of tools/kit/capture.mjs, in the same order, so a
//   paused frame is the one that tool captures: keep the two in step (they share no more code than
//   capture-browser.mjs because an edit of capture.mjs makes every stored reference stale:
//   tools/kit/reference.mjs, TOOL_FILES). A load waits for its world without a GPU slot, its GPU
//   device held back until the caller has one (that tool's `loadToWorld`).
// - The dev server's web socket never reaches the page (a stand-in that says nothing answers it).
//   Otherwise the page would reload itself at every saved file: work on the GPU without the lock,
//   and a page whose code nobody checked.
// - Between captures the frame loop is stopped, so the page draws nothing. A page that failed is
//   sent to a blank one for the same reason and loaded afresh by the next look.
//
// ServedSources: whether what the page runs is what the disk holds. A dev server learns of an edit
// from the operating system's file events; when those hang it goes on serving the module it
// compiled before, and a capture shows the old code without an error. A module it serves carries an
// inline source map whose `sourcesContent` is the text it was compiled from, so each module is
// fetched again and that text compared with the file: every one after the page's first load, and
// after an edit the changed ones, before the page is loaded with them. A file is known by the URLs
// the page requested (a module a worker imports has a URL, and a compiled copy, of its own). Files
// of public/ are sent as they are on disk, so only their change is watched. The packages in
// node_modules are not followed.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import PROJECT from '../project.mjs';
import { launchCapture, waitForScene, waitForSettled, waitForStable, startLoop, stopLoop, pngCapturer, STABLE } from './capture-browser.mjs';
import { runInPage } from './page-eval.mjs';
import { reviewUrl } from './page-query.mjs';
import { playing } from './playing.mjs';

const PAGE = PROJECT.page;
// how long the server gets to notice an edit (ms): file events arrive within a fraction of it
const NOTICE = 4000;

// the frames drawn after new numbers before the page is asked whether it is settled
const RETUNE_FRAMES = 6;

export class StaleError extends Error {}

const INLINE_MAP = 'sourceMappingURL=data:application/json;base64,';

export class ServedSources {

	constructor( base, checkout ) {

		this.base = base;
		this.checkout = checkout;
		// file -> { urls, module, mark, proven }: `mark` its state when the page was loaded with it
		this.files = new Map();

	}

	/** `module`: the server answered it with a script. */
	see( address, module ) {

		const url = new URL( address );
		if ( url.origin !== new URL( this.base ).origin ) return;
		const name = decodeURIComponent( url.pathname );
		if ( /^\/@(?!fs\/)/.test( name ) || name.includes( '/node_modules/' ) ) return;
		const places = name.startsWith( '/@fs/' ) ? [ name.slice( 4 ) ]
			: [ path.join( this.checkout, name === '/' ? 'index.html' : name ), path.join( this.checkout, 'public', name ) ];
		const file = places.find( ( f ) => existsSync( f ) && statSync( f ).isFile() );
		if ( ! file ) return;
		if ( ! this.files.has( file ) ) this.files.set( file, { urls: new Set(), module, mark: this.markOf( file ), proven: false } );
		// the time stamp the server adds to a module it reloaded is not part of its name
		url.searchParams.delete( 't' );
		if ( module ) this.files.get( file ).urls.add( url.href.replace( /=(?=&|$)/g, '' ) );

	}

	markOf( file ) {

		try {

			if ( file.startsWith( path.join( this.checkout, 'public' ) + path.sep ) ) { const s = statSync( file ); return `${ s.size } ${ s.mtimeMs }`; }
			return createHash( 'sha1' ).update( readFileSync( file ) ).digest( 'hex' );

		} catch { return 'missing'; }

	}

	/** The files that differ from what the page was loaded with. */
	changed() {

		return [ ...this.files.keys() ].filter( ( file ) => this.files.get( file ).mark !== this.markOf( file ) );

	}

	unproven() { return [ ...this.files.keys() ].filter( ( file ) => ! this.files.get( file ).proven ); }

	/** Takes the files' present state as the page's, before a load; a deleted file is forgotten. */
	mark() {

		for ( const [ file, entry ] of this.files ) {

			entry.mark = this.markOf( file );
			if ( entry.mark === 'missing' ) this.files.delete( file );

		}

	}

	/** Those that are not the file on disk: [ { file, why } ]. Throws with the server's message when
	 * it cannot compile one. */
	async stale( files ) {

		const out = [], queue = files.filter( ( f ) => this.files.get( f )?.module && existsSync( f ) ).flatMap( ( f ) => [ ...this.files.get( f ).urls ].map( ( url ) => ( { file: f, url } ) ) );
		await Promise.all( Array.from( { length: 8 }, async () => {

			while ( queue.length ) {

				const { file, url } = queue.shift();
				let response, text;
				// as the browser asks for it: a plain request may be answered with another form of
				// the file; a server that is just starting refuses the first ones
				try { response = await fetch( url, { headers: { accept: '*/*', 'sec-fetch-dest': 'script' } } ); text = await response.text(); } catch { out.push( { file, why: 'the server does not answer' } ); continue; }
				if ( ! response.ok ) throw new Error( `${ this.name( file ) } does not compile:\n${ serverMessage( text ) }` );
				const why = await mismatch( file, text );
				if ( why ) out.push( { file, why } );

			}

		} ) );
		return out;

	}

	/** Throws StaleError past NOTICE ms. */
	async prove( files ) {

		const deadline = Date.now() + NOTICE;
		for ( let left = await this.stale( files ); left.length; left = await this.stale( left.map( ( s ) => s.file ) ) ) {

			if ( Date.now() > deadline ) throw new StaleError( `${ this.base } serves old code: ${ left.length } file${ left.length > 1 ? 's' : '' } on disk differ${ left.length > 1 ? '' : 's' } from what it serves\n${ left.slice( 0, 8 ).map( ( s ) => `  ${ this.name( s.file ) }: ${ s.why }` ).join( '\n' ) }` );
			await new Promise( ( r ) => setTimeout( r, 150 ) );

		}
		for ( const file of files ) { const entry = this.files.get( file ); if ( entry ) entry.proven = true; }

	}

	name( file ) { return path.relative( this.checkout, file ); }

}

/** Why a served module is not compiled from the file on disk, or null when it is. A style sheet and
 * a JSON file carry no source map of their text: the sheet's text is in the module, its url()s
 * rewritten; a JSON module is run, and its value compared. */
async function mismatch( file, text ) {

	const disk = readFileSync( file, 'utf8' ), other = 'the served module was compiled from another text';
	if ( file.endsWith( '.json' ) ) {

		const { default: value } = await import( `data:text/javascript,${ encodeURIComponent( text.replace( /\n\/\/# sourceMappingURL=.*/s, '' ) ) }` );
		return JSON.stringify( value ) === JSON.stringify( JSON.parse( disk ) ) ? null : other;

	}
	const css = /^const __vite__css = (".*")$/m.exec( text );
	if ( css ) {

		const plain = ( t ) => t.replace( /url\([^)]*\)/g, 'url()' );
		return plain( JSON.parse( css[ 1 ] ) ) === plain( disk ) ? null : other;

	}
	const at = text.lastIndexOf( INLINE_MAP );
	if ( at < 0 ) return 'no source map in the served module, so it cannot be compared';
	const map = JSON.parse( Buffer.from( text.slice( at + INLINE_MAP.length ).match( /^[A-Za-z0-9+/=]*/ )[ 0 ], 'base64' ).toString() );
	return ( map.sourcesContent ?? [] ).includes( disk ) ? null : other;

}

/** The message and the place in a dev server's error page. */
function serverMessage( text ) {

	const m = /const error = (\{.*\})/.exec( text );
	try { const e = JSON.parse( m[ 1 ] ); return [ e.message, e.frame ].filter( Boolean ).join( '\n' ); } catch { return text.replace( /<[^>]*>/g, ' ' ).replace( /\s+/g, ' ' ).trim().slice( 0, 600 ); }

}

export class LookPage {

	/** `slot( label )` takes the GPU slot, awaited before the page may use the GPU. */
	constructor( { base, checkout, width, height, scale, timeout, slot } ) {

		Object.assign( this, { base, width, height, scale, timeout, slot } );
		this.sources = new ServedSources( base, checkout );
		this.loaded = false;

	}

	async open() {

		this.browser = await launchCapture( { viewport: { width: this.width, height: this.height }, deviceScaleFactor: this.scale, url: this.base } );
		const page = this.page = this.browser.page;
		page.setDefaultTimeout( this.timeout );
		await page.routeWebSocket( /./, () => {} );
		this.begin();
		const fatal = ( text ) => { this.errors.push( text ); this.fail?.( new Error( text ) ); };
		page.on( 'console', ( m ) => { if ( m.type() === 'error' ) this.errors.push( m.text() ); } );
		page.on( 'pageerror', ( e ) => fatal( e.message ) );
		page.on( 'crash', () => fatal( 'the page crashed' ) );
		page.on( 'response', ( r ) => {

			const type = r.request().resourceType();
			if ( r.status() >= 400 ) {

				if ( type === 'script' ) r.text().catch( () => '' ).then( ( t ) => fatal( `${ new URL( r.url() ).pathname }: ${ r.status() } ${ serverMessage( t ) }` ) );
				else this.errors.push( `${ r.status() } ${ r.url() }` );

			} else this.sources.see( r.url(), /javascript/.test( r.headers()[ 'content-type' ] ?? '' ) || ( r.status() === 304 && type === 'script' ) );

		} );
		page.on( 'requestfailed', ( r ) => { if ( this.loaded ) this.errors.push( `${ r.failure()?.errorText } ${ r.url() }` ); } );
		await page.addInitScript( ( gpuGate ) => {

			if ( ! window.GPUAdapter || window !== window.top ) return;
			let open;
			const gate = new Promise( ( resolve ) => { open = resolve; } );
			const state = window[ gpuGate ] = { open: () => open(), asked: false };
			const proto = GPUAdapter.prototype, requestDevice = proto.requestDevice;
			proto.requestDevice = async function ( ...a ) {

				state.asked = true;
				await gate;
				return requestDevice.apply( this, a );

			};

		}, PAGE.gpuGate );

	}

	begin() { this.errors = []; }

	/** Closes the page and gives its place to who waits for one (capture-browser.mjs); `open` brings
	 * it back, and the next look loads it afresh. */
	async park() {

		if ( ! this.browser ) return;
		const { browser } = this;
		this.browser = null;
		this.loaded = false;
		await browser.close().catch( () => {} );

	}

	/** Returns { ms, worldMs, generated }: the time it took without the wait for a slot, the world's
	 * share, whether the world was generated. */
	async load( query, js ) {

		this.loaded = false;
		this.sources.mark();
		let started = Date.now();
		const failed = new Promise( ( _, reject ) => { this.fail = reject; } );
		failed.catch( () => {} );
		const page = this.page, orFail = ( promise ) => { promise.catch( () => {} ); return Promise.race( [ promise, failed ] ); };
		try {

			// (beside the user's game the world's generation waits for its turn too)
			if ( playing() ) started += await this.slot();
			await orFail( page.goto( reviewUrl( `${ this.base }?${ query }` ), { waitUntil: 'domcontentloaded' } ) );
			// a start that failed says so at once, not when the wait for its parts runs out
			if ( PAGE.failed ) page.waitForSelector( PAGE.failed, { state: 'attached', timeout: this.timeout * 5 } )
				.then( () => this.fail?.( new Error( `the page did not start:\n${ this.errors.join( '\n' ) }` ) ), () => {} );
			// the loading screen goes at once: its fade, a second, shows nothing the pictures use
			await orFail( page.addStyleTag( { content: `#${ PAGE.loading } { transition: none !important; }` } ) );
			await orFail( page.waitForFunction( ( n ) => window[ n.world ]?.ready || ( ! window[ n.world ] && window[ n.gpuGate ]?.asked ), PAGE, { timeout: this.timeout * 5, polling: 50 } ) );
			const worldMs = Date.now() - started;
			started += await this.slot();
			await page.evaluate( ( n ) => window[ n.gpuGate ]?.open(), PAGE );
			// (as long as the world: a cold build of the shaders beside other pages takes over a minute)
			await orFail( page.waitForFunction( ( n ) => window[ n.handle ] && window[ n.diagnostics ], PAGE, { timeout: this.timeout * 5 } ) );
			await orFail( runInPage( page, js, { timeout: this.timeout } ) );
			await orFail( waitForScene( page, { frames: STABLE.min, timeout: this.timeout } ) );
			const chunks = await page.evaluate( ( n ) => window[ n.load ]?.timeline?.()?.filter( ( e ) => e.kind === 'chunks' ).pop()?.what ?? null, PAGE );
			this.loaded = true;
			return { ms: Date.now() - started, worldMs, generated: chunks === null ? null : ! chunks.endsWith( 'cached' ) };

		} finally { this.fail = null; }

	}

	/** Has the loaded page take the edit of `files` (proven served) without a reload, by the
	 * configuration's rule; false when the rule does not cover them all. */
	async rebuild( files ) {

		const rule = PROJECT.rebuild, names = files.map( ( file ) => this.sources.name( file ) );
		if ( ! rule || ! names.every( ( name ) => rule.file.test( name ) ) ) return false;
		await this.slot();
		this.sources.mark();
		// one that fails leaves the page to a fresh load
		this.loaded = false;
		// the server names the edited files anew in what imports them; the module itself is asked
		// for anew here
		await this.page.evaluate( async ( { modules, handle, call, stamp } ) => {

			for ( const module of modules ) window[ handle ][ call ]( await import( `/${ module }?t=${ stamp }` ) );

		}, { modules: [ ...new Set( names.map( ( name ) => name.replace( rule.file, rule.module ) ) ) ], handle: PAGE.handle, call: rule.call, stamp: Date.now() } );
		this.loaded = true;
		return true;

	}

	/** Goes to `query` by the exact scene jump, then runs the view's `js`. */
	async jump( query, js ) {

		const from = await this.page.evaluate( async ( { q, handle } ) => {

			const s = window[ handle ];
			await s.establishScene( q );
			s.loop.start();
			return s.renderer.info.frame;

		}, { q: query, handle: PAGE.handle } );
		await this.page.waitForFunction( ( { f, handle } ) => window[ handle ].renderer.info.frame > f, { f: from, handle: PAGE.handle }, { polling: 'raf' } );
		await runInPage( this.page, js, { timeout: this.timeout } );

	}

	tunables() { return this.page.evaluate( ( n ) => window[ n ].tune?.list() ?? [], PAGE.handle ); }

	/** Every other number goes to its default; no reload. Returns the combinations the page says it
	 * cannot use. */
	async tune( values ) {

		const { invalid, from } = await this.page.evaluate( ( { values, handle } ) => {

			const { tune, renderer } = window[ handle ], all = {};
			for ( const t of tune.list() ) all[ t.name ] = values[ t.name ] ?? t.default;
			return { invalid: tune.set( all ).invalid, from: renderer.info.frame };

		}, { values, handle: PAGE.handle } );
		await startLoop( this.page );
		// The page's settled signal still holds the last numbers' answer until frames have run with the
		// new ones: read at once, a second variant's picture was the first one's again.
		await this.page.waitForFunction( ( { f, handle } ) => window[ handle ].renderer.info.frame > f, { f: from + RETUNE_FRAMES, handle: PAGE.handle }, { polling: 'raf' } );
		return invalid;

	}

	/** Its PNG once the frame is final, and the view's crop anchors; the frame loop is left stopped. */
	async shoot() {

		const { page, timeout } = this;
		await waitForScene( page, { frames: STABLE.min, timeout } );
		await page.evaluate( ( n ) => window[ n.handle ]?.taa?.epoch.bump( 'capture' ), PAGE );
		await page.waitForFunction( ( n ) => {

			const t = window[ n.diagnostics ]?.taa;
			return ! t || t.restTarget === 0 || ( t.converged && t.restEpoch === window[ n.handle ].taa.epoch.value );

		}, PAGE, { polling: 100 } );
		// a page that says when it is settled draws the same frame from then on
		// (docs/reference/test-mode.md); comparing its images as well takes a third of a view's
		// time and changes no pixel
		const { settled } = await waitForSettled( page, { timeout } );
		const ready = settled ? await stopLoop( page ) : await waitForStable( page, { ...STABLE, timeout } );
		const capturer = await pngCapturer( page, { timeout } );
		const png = await capturer.capture();
		await capturer.close();
		return {
			png, crops: await page.evaluate( ( n ) => window[ n.crops ] ?? {}, PAGE ),
			doubt: settled === false ? 'the page never said it was settled' : ready?.status === 'capped' ? 'the picture was still changing' : null,
		};

	}

	/** Its loop stopped, or the page blank when it cannot be. */
	async rest() {

		if ( ! this.browser ) return;
		if ( this.loaded ) try { await stopLoop( this.page ); return; } catch { /* blank, below */ }
		this.loaded = false;
		await this.page.goto( 'about:blank' ).catch( () => {} );

	}

}
