// The library's cards and what is on disk behind them, and what may leave this machine.
//
// One library serves every worktree: it lies in the main checkout, in the git-ignored folder
// tools/project.mjs names (`library`), so nothing here is ever committed. tools/repo/library.mjs is the
// tool and says what a card holds; tools/repo/assets.mjs asks `heldBack` before it uploads.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, openSync, closeSync, readFileSync, readSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import PROJECT from '../../project.mjs';

export const CLASSES = [ 'source', 'made', 'work', 'reference' ];
export const STATES = [ 'ship', 'hold', 'never' ];
export const REMAKES = [ 'yes', 'no', 'unknown' ];
// what `set` may write, and the page
export const FIELDS = [ 'name', 'kind', 'class', 'author', 'source', 'licence', 'publish', 'remake', 'by', 'keep', 'note', 'picture' ];

// licences whose terms let a file be passed on to anybody; an expression of several needs them all
const FREE = /^(own|public-domain|CC0-1\.0|CC-BY-[1-4]\.\d|CC-BY-SA-[1-4]\.\d|MIT|Apache-2\.0|BSD-[23]-Clause|OFL-1\.1|LicenseRef-CMU-Mocap)$/;
const SCRIPT = /\.(?:py|sh|mjs|js|ts)$/;
const TEXT = /\.(py|sh|mjs|mts|ts|js|html)$/, TEXT_MAX = 300e3;
const ASSET = /\.(glb|gltf|fbx|obj|blend|bvh|motion|bin|npy|npz|exr|hdr|ktx2|png|jpe?g|webp|mp4|mkv|mov|wav|mp3|ogg|flac|zip|7z)$/i;
const DAY = 86400e3;

export const freeToShare = ( licence ) => typeof licence === 'string' && licence.trim() !== '' && licence.split( ' AND ' ).every( ( one ) => FREE.test( one.trim() ) );

/** The checkout every worktree shares, or `root` itself outside git. */
export function mainCheckout( root ) {

	try {

		const common = execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: root, encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
		if ( path.basename( common ) === '.git' ) return path.dirname( common );

	} catch { /* not a git checkout */ }
	return root;

}

const list = ( dir ) => {

	try { return readdirSync( dir, { withFileTypes: true } ); } catch { return []; }

};
/** A place with one `*` for a folder's whole name, as what is there: each path and what the star stood for. */
function places( main, at ) {

	const parts = at.split( '/' ), star = parts.indexOf( '*' );
	if ( star < 0 ) return existsSync( path.join( main, at ) ) ? [ { at, star: '' } ] : [];
	return list( path.join( main, ...parts.slice( 0, star ) ) ).filter( ( e ) => e.isDirectory() ).map( ( e ) => ( { at: [ ...parts.slice( 0, star ), e.name, ...parts.slice( star + 1 ) ].join( '/' ), star: e.name } ) ).filter( ( p ) => existsSync( path.join( main, p.at ) ) );

}
const read = ( file, otherwise ) => existsSync( file ) ? JSON.parse( readFileSync( file, 'utf8' ) ) : otherwise;

export class Library {

	constructor( main ) {

		this.main = main;
		this.dir = path.join( main, PROJECT.library );
		this.cardsDir = path.join( this.dir, 'cards' );
		this.trashDir = path.join( this.dir, 'trash' );
		this.thumbsDir = path.join( this.dir, 'thumbs' );
		this.indexFile = path.join( this.dir, 'index.json' );

	}

	get exists() { return existsSync( this.cardsDir ); }

	/** id (`kind/name`) to card */
	cards() {

		const out = new Map();
		for ( const kind of list( this.cardsDir ) ) if ( kind.isDirectory() ) for ( const e of list( path.join( this.cardsDir, kind.name ) ) ) if ( e.name.endsWith( '.json' ) ) {

			const file = path.join( this.cardsDir, kind.name, e.name );
			try { out.set( `${ kind.name }/${ e.name.slice( 0, - 5 ) }`, JSON.parse( readFileSync( file, 'utf8' ) ) ); } catch ( error ) { throw new Error( `${ file }: ${ error.message }` ); }

		}
		return new Map( [ ...out ].sort( ( [ a ], [ b ] ) => a < b ? - 1 : 1 ) );

	}

	/** One card, without reading the others; null when there is none. */
	card( id ) { return read( this.cardFile( id ), null ); }

	cardFile( id ) {

		if ( ! /^[\w-]+\/[\w@.+-]+$/.test( id ) || id.includes( '..' ) ) throw new Error( `not a card's id: ${ id }` );
		return path.join( this.cardsDir, `${ id }.json` );

	}

	write( id, card ) {

		const file = this.cardFile( id );
		mkdirSync( path.dirname( file ), { recursive: true } );
		writeFileSync( `${ file }.new`, JSON.stringify( card, null, '\t' ) + '\n' );
		renameSync( `${ file }.new`, file );

	}

	index() { return read( this.indexFile, { at: null, cards: {}, loose: [] } ); }

	/** Why a card's files may not leave the machine, or null. A thing made of others needs theirs too. */
	barred( id, cards = this.cards(), seen = new Set() ) {

		if ( seen.has( id ) ) return null;
		seen.add( id );
		const card = cards.get( id );
		if ( ! card ) return `${ id } has no card`;
		if ( ! freeToShare( card.licence ) ) return `${ id }: the licence '${ card.licence ?? '' }' does not allow it, or nobody has checked it`;
		for ( const from of card.from ?? [] ) {

			const why = this.barred( from, cards, seen );
			if ( why ) return why;

		}
		return null;

	}

	/** Changes a card's fields; throws on a value that cannot stand. */
	set( id, changes ) {

		const cards = this.cards(), card = cards.get( id );
		if ( ! card ) throw new Error( `no card ${ id }` );
		for ( const [ key, value ] of Object.entries( changes ) ) {

			if ( ! FIELDS.includes( key ) || typeof value !== 'string' ) throw new Error( `a card's field is one of ${ FIELDS.join( ', ' ) }: ${ key }` );
			const allowed = { class: CLASSES, publish: STATES, remake: REMAKES }[ key ];
			if ( allowed && ! allowed.includes( value ) ) throw new Error( `${ key } is one of ${ allowed.join( ', ' ) }` );
			if ( value === '' ) delete card[ key ]; else card[ key ] = value;

		}
		if ( card.publish === 'ship' ) {

			if ( card.class !== 'made' && card.class !== 'source' ) throw new Error( `${ id } is ${ card.class }: only what is made or a source ships` );
			const why = this.barred( id, cards );
			if ( why ) throw new Error( `it cannot ship: ${ why }` );

		}
		this.write( id, card );
		return card;

	}

	/** The cards of files that have none yet, by the rules (rules.json; library.mjs's header). */
	enrol() {

		const rules = read( path.join( this.dir, 'rules.json' ), { rules: [] } ).rules;
		const cards = this.cards(), owned = new Set( [ ...cards.values() ].flatMap( ( c ) => c.files ) ), made = [];
		for ( const rule of rules ) {

			const { at: where, each = 'all', match, id, ...card } = rule, is = match ? new RegExp( match ) : /^[^.]/;
			const found = places( this.main, where ).flatMap( ( { at, star } ) => {

				const names = each === 'all' ? [ at ] : list( path.join( this.main, at ) ).filter( ( e ) => is.test( e.name ) && ( each === 'folder' ? e.isDirectory() : e.isFile() ) ).map( ( e ) => `${ at }/${ e.name }` );
				return names.map( ( file ) => ( { file, own: id?.replace( '*', star ) } ) );

			} );
			for ( const { file, own } of found ) {

				if ( owned.has( file ) ) continue;
				const base = path.basename( file ).replace( each === 'file' ? /\.[^.]+$/ : /^$/, '' ).replace( /[^\w@.+-]+/g, '-' );
				let key = `${ card.kind }/${ each === 'all' && own ? own : ( own ?? '' ) + base }`;
				for ( let n = 2; cards.has( key ); n ++ ) key = `${ key.replace( /~\d+$/, '' ) }+${ n }`;
				const told = file.endsWith( '.glb' ) ? toldByGlb( path.join( this.main, file ) ) : {};
				const whole = { name: each === 'all' && own ? own : base, ...card, ...told, files: [ file ] };
				whole.publish ??= whole.class === 'work' || whole.class === 'reference' ? 'never' : 'hold';
				this.write( key, whole );
				cards.set( key, whole );
				owned.add( file );
				made.push( key );

			}

		}
		return made;

	}

	/** Walks the disk once and writes what is behind each card: size, age, who uses it; and what has no card. */
	survey( { say = () => {} } = {} ) {

		const cards = this.cards(), owner = new Map(), out = {}, texts = [], loose = new Map();
		const roots = read( path.join( this.dir, 'rules.json' ), {} ).roots ?? [ PROJECT.output.root, 'public' ];
		for ( const [ id, card ] of cards ) {

			out[ id ] = { bytes: 0, files: 0, newest: 0, missing: card.files.filter( ( f ) => ! existsSync( path.join( this.main, f ) ) ), users: [], branches: [] };
			for ( const f of card.files ) owner.set( f, id );

		}
		const walk = ( at, id, depth ) => {

			for ( const e of list( path.join( this.main, at ) ) ) {

				const file = `${ at }/${ e.name }`, whose = owner.get( file ) ?? id;
				if ( e.isDirectory() ) { walk( file, whose, depth + 1 ); if ( depth === 0 ) say( file ); continue; }
				if ( ! e.isFile() ) continue;
				let st;
				try { st = lstatSync( path.join( this.main, file ) ); } catch { continue; }
				// (the bytes it holds on the disk: what a clean gives back)
				const bytes = st.blocks * 512;
				if ( whose ) {

					const one = out[ whose ];
					one.bytes += bytes;
					one.files ++;
					one.newest = Math.max( one.newest, st.mtimeMs );
					// (a script needs what it reads wherever it lies, in another thing's folder too)
					if ( SCRIPT.test( e.name ) && st.size < TEXT_MAX ) texts.push( file );

				} else if ( TEXT.test( e.name ) && st.size < TEXT_MAX ) texts.push( file );
				else if ( ASSET.test( e.name ) ) {

					const place = file.split( '/' ).slice( 0, Math.min( 5, file.split( '/' ).length - 1 ) ).join( '/' ), one = loose.get( place ) ?? { place, bytes: 0, files: 0, newest: 0 };
					one.bytes += bytes;
					one.files ++;
					one.newest = Math.max( one.newest, st.mtimeMs );
					loose.set( place, one );

				}

			}

		};
		for ( const { at } of roots.flatMap( ( root ) => places( this.main, root ) ) ) walk( at, owner.get( at ) ?? null, 0 );

		const trees = worktrees( this.main );
		for ( const { branch, dir } of trees ) {

			const lock = read( path.join( dir, 'assets.lock.json' ), { files: {} } ).files;
			for ( const name of Object.keys( lock ) ) for ( let at = `public/${ name }`; at.includes( '/' ); at = path.dirname( at ) ) if ( owner.has( at ) ) {

				const { branches } = out[ owner.get( at ) ];
				if ( ! branches.includes( branch ) ) branches.push( branch );
				break;

			}

		}
		this.#users( cards, out, texts, trees );
		const index = { at: new Date().toISOString(), cards: out, loose: [ ...loose.values() ].sort( ( a, b ) => b.bytes - a.bytes ) };
		writeFileSync( this.indexFile, JSON.stringify( index ) + '\n' );
		return index;

	}

	/** Code that names a card's place from another line of work: a clean there would break it. */
	#users( cards, out, texts, trees ) {

		const names = new Map();
		for ( const [ id, card ] of cards ) if ( card.class !== 'made' ) for ( const file of card.files ) {

			// scripts name a place from their line's folder on (`../ground/lab/geo`)
			const parts = file.split( '/' );
			if ( parts.length > 2 ) names.set( parts.slice( - Math.min( 3, parts.length - 1 ) ).join( '/' ), { id, line: parts.slice( 0, 4 ).join( '/' ) } );

		}
		if ( names.size === 0 ) return;
		const any = new RegExp( `(?:${ [ ...names.keys() ].sort( ( a, b ) => b.length - a.length ).map( ( n ) => n.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) ).join( '|' ) })(?![\\w-])`, 'g' );
		const look = ( file, label, line ) => {

			let text;
			try { text = readFileSync( file, 'utf8' ); } catch { return; }
			for ( const [ name ] of text.matchAll( any ) ) {

				const at = names.get( name ), { users } = out[ at.id ];
				if ( ! ( line ?? '' ).startsWith( `${ at.line }/` ) && ! users.includes( label ) ) users.push( label );

			}

		};
		for ( const file of texts ) look( path.join( this.main, file ), file, file );
		for ( const { branch, dir } of trees ) {

			let files = [];
			try { files = execFileSync( 'git', [ 'ls-files', '-z', 'app', 'demos', 'game', 'packages', 'tools' ], { cwd: dir, encoding: 'utf8', maxBuffer: 1e8 } ).split( '\0' ); } catch { /* a worktree on its way out */ }
			for ( const file of files ) if ( TEXT.test( file ) ) look( path.join( dir, file ), `${ branch }: ${ file }` );

		}

	}

	/** What stands against moving a card's files to the trash, one line each. */
	inTheWay( id, cards = this.cards(), index = this.index() ) {

		const card = cards.get( id ), now = index.cards[ id ];
		if ( ! card ) return [ `no card ${ id }` ];
		if ( ! now ) return [ 'not surveyed yet: run scan' ];
		const out = [];
		if ( card.keep ) out.push( `kept: ${ card.keep }` );
		if ( now.branches.length ) out.push( `branches load it: ${ now.branches.join( ', ' ) }` );
		if ( card.class !== 'work' ) out.push( `it is ${ card.class }, not work that can be made again` );
		else if ( card.remake !== 'yes' ) out.push( `whether it can be made again: ${ card.remake ?? 'unknown' }` );
		if ( now.users.length ) out.push( `scripts elsewhere name it: ${ now.users.slice( 0, 3 ).join( ', ' ) }${ now.users.length > 3 ? ` and ${ now.users.length - 3 } more` : '' }` );
		if ( Date.now() - now.newest < DAY ) out.push( 'changed within the last day' );
		const inside = [ ...cards ].filter( ( [ other, { files } ] ) => other !== id && files.some( ( f ) => card.files.some( ( mine ) => f.startsWith( `${ mine }/` ) ) ) ).map( ( [ other ] ) => other );
		if ( inside.length ) out.push( `other things lie inside it: ${ inside.slice( 0, 3 ).join( ', ' ) }${ inside.length > 3 ? ` and ${ inside.length - 3 } more` : '' }` );
		return out;

	}

	/** Moves a card and its files aside; `restore` puts them back where they were. */
	trash( id, { anyway = false } = {} ) {

		const why = this.inTheWay( id );
		if ( why.length && ! ( anyway && this.cards().has( id ) ) ) throw new Error( `${ id } stays:\n  ${ why.join( '\n  ' ) }` );
		const card = this.cards().get( id ), name = `${ new Date().toISOString().replace( /[:.]/g, '-' ) }_${ id.replace( '/', '_' ) }`, dir = path.join( this.trashDir, name );
		mkdirSync( dir, { recursive: true } );
		writeFileSync( path.join( dir, 'card.json' ), JSON.stringify( { id, at: Date.now(), bytes: this.index().cards[ id ]?.bytes ?? 0, card }, null, '\t' ) + '\n' );
		for ( const [ n, file ] of card.files.entries() ) if ( existsSync( path.join( this.main, file ) ) ) renameSync( path.join( this.main, file ), path.join( dir, String( n ) ) );
		rmSync( this.cardFile( id ) );
		return name;

	}

	trashed() {

		return list( this.trashDir ).filter( ( e ) => e.isDirectory() ).map( ( e ) => ( { name: e.name, ...read( path.join( this.trashDir, e.name, 'card.json' ), {} ) } ) ).filter( ( t ) => t.id );

	}

	restore( name ) {

		const one = this.trashed().find( ( t ) => t.name === name || t.id === name );
		if ( ! one ) throw new Error( `nothing in the trash is called ${ name }` );
		const taken = [ this.cardFile( one.id ), ...one.card.files.map( ( f ) => path.join( this.main, f ) ) ].filter( existsSync );
		if ( taken.length ) throw new Error( `its place is taken: ${ taken.join( ', ' ) }` );
		const dir = path.join( this.trashDir, one.name );
		for ( const [ n, file ] of one.card.files.entries() ) if ( existsSync( path.join( dir, String( n ) ) ) ) {

			mkdirSync( path.dirname( path.join( this.main, file ) ), { recursive: true } );
			renameSync( path.join( dir, String( n ) ), path.join( this.main, file ) );

		}
		this.write( one.id, one.card );
		rmSync( dir, { recursive: true } );
		return one.id;

	}

	/** Deletes for good what has lain in the trash for `days`. */
	empty( days ) {

		const gone = this.trashed().filter( ( t ) => Date.now() - t.at > days * DAY );
		for ( const { name } of gone ) rmSync( path.join( this.trashDir, name ), { recursive: true } );
		return gone;

	}

}

/** What a model from Sketchfab says of itself: its title, author, page and licence. */
function toldByGlb( file ) {

	const fd = openSync( file );
	try {

		const head = Buffer.alloc( 20 );
		readSync( fd, head, 0, 20, 0 );
		if ( head.toString( 'latin1', 0, 4 ) !== 'glTF' ) return {};
		const json = Buffer.alloc( head.readUInt32LE( 12 ) );
		readSync( fd, json, 0, json.length, 20 );
		const { title, author, source, license } = JSON.parse( json.toString( 'utf8' ) ).asset?.extras ?? {};
		const spdx = typeof license === 'string' ? license.split( ' (' )[ 0 ].replace( /^CC-?0.*$/i, 'CC0-1.0' ) : undefined;
		return Object.fromEntries( Object.entries( { name: title, author: author?.replace( / \(https?:.*\)$/, '' ), source, licence: spdx } ).filter( ( [ , v ] ) => v ) );

	} catch { return {}; } finally { closeSync( fd ); }

}

function worktrees( main ) {

	try {

		return execFileSync( 'git', [ 'worktree', 'list', '--porcelain' ], { cwd: main, encoding: 'utf8' } ).trim().split( '\n\n' ).map( ( block ) => {

			const dir = /^worktree (.*)$/m.exec( block )[ 1 ], branch = /^branch refs\/heads\/(.*)$/m.exec( block );
			return { dir, branch: branch ? branch[ 1 ] : path.basename( dir ) };

		} ).filter( ( { dir } ) => existsSync( dir ) );

	} catch { return []; }

}

/** Of these files of public/, those that must not leave the machine, each with why. Without a
 * library (another machine) nothing is held: the lock alone decides there. */
export function heldBack( root, names ) {

	const library = new Library( mainCheckout( root ) );
	if ( ! library.exists ) return [];
	const cards = library.cards(), owner = new Map( [ ...cards ].flatMap( ( [ id, card ] ) => card.files.map( ( f ) => [ f, id ] ) ) );
	return names.flatMap( ( name ) => {

		for ( let at = `public/${ name }`; at.includes( '/' ); at = path.dirname( at ) ) if ( owner.has( at ) ) {

			const id = owner.get( at ), { publish } = cards.get( id );
			const why = publish === 'ship' ? library.barred( id, cards ) : `${ id } is '${ publish }'`;
			return why ? [ { name, why } ] : [];

		}
		return [ { name, why: 'no card (node tools/repo/library.mjs scan)' } ];

	} );

}
