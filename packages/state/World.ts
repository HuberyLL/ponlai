// A world: all that is so in it, the one way to change that, and its keeping.
//
// Everything that cannot be worked out again is a fact in one table (Table.ts), and facts change only through `change`: wholly or not
// at all, with the reason written beside it. A save is that table written down, so no system has a save of its own and none can forget
// something. What a rule keeps anywhere else (a list, a timer, a promise, a reference to another's object) is lost at the next
// opening; what it wants at hand and can work out again it asks of `derive`.
//
// A change is made at once and in memory. `kept` tells when it is in the log and outlasts a power cut: before that nobody outside
// is to be told of it. `save` writes the pieces that changed and begins a new log.
//
// Not all of a world is at hand: `bring` fetches the piece of a thing that is in no other, and `letGo` drops one that is saved. A rule that
// asks for what is not here is stopped, not told that there is nothing.
//
// One program at a time has a store open: a second would remove what the first just wrote.
import { type Change, changeText, type Id, type Op } from './change.ts';
import { pieceText } from './piece.ts';
import { Saves, type Save } from './Saves.ts';
import { type Cells, type Field, keepPlain } from './shape.ts';
import type { Store } from './store.ts';
import { Table } from './Table.ts';
import { type Draft, type Fact, STATE, type Vocabulary } from './vocabulary.ts';

/** The world's own thing, for what is about all of it. */
export const WORLD: Id = 'world';
/** How many saves are kept, each with the logs since: were the newest found damaged, the one before gives the same world. */
const KEEP = 2;

const ID = /^[^\p{Cc}\p{Cs}]{1,200}$/u;
const { done, count } = STATE.facts;

export interface Setting { store: Store; name: string; vocabularies: readonly Vocabulary[] }
type Derived = { made: boolean; value: unknown; follow?: ( value: any, id: Id, name: string ) => void };
type Line = { /** the log it goes to */ k: number; n: number; text: string };

// saves in one store go one after another: each removes what no save names
const turns = new WeakMap<Store, Promise<unknown>>();
function inTurn<T>( store: Store, task: () => Promise<T> ): Promise<T> {

	const mine = ( turns.get( store ) ?? Promise.resolve() ).then( task );
	turns.set( store, mine.catch( () => {} ) );
	return mine;

}

export class World {

	readonly name: string;
	/** the last change that was made */
	n = 0;
	/** what an opening came upon: changes were found in the log that do not follow on those before them, and left out */
	lost = false;
	/** why the last writing of the log failed; null: it did not. It is tried again with the next change and by `kept`. */
	trouble: unknown = null;
	readonly vocabularies: readonly Vocabulary[];

	private readonly table = new Table();
	private readonly store: Store;
	private readonly saves: Saves;
	private readonly facts: Map<string, Fact<any>>;
	private newest: Save | null = null;
	/** the roots of the pieces that changed since the last save, and of those that are being written */
	private unsaved = new Set<Id>();
	private saving = new Set<Id>();
	private readonly bringing = new Map<Id, Promise<boolean>>();
	private making = false;
	private closed = false;

	private k = 0;
	private lines: Line[] = [];
	private logged = 0;
	private logging: Promise<void> | null = null;

	private readonly derived = new Map<string, Derived[]>();
	private readonly listeners = new Set<( change: Change, text: string ) => void>();

	private constructor( { store, name, vocabularies }: Setting ) {

		this.name = name;
		this.store = store;
		this.saves = new Saves( store, name );
		this.vocabularies = [ STATE, ...vocabularies ];
		const names = this.vocabularies.map( ( v ) => v.name );
		if ( new Set( names ).size !== names.length ) throw new Error( `two vocabularies have one name: ${ names.join( ', ' ) }` );
		this.facts = new Map( this.vocabularies.flatMap( ( v ) => Object.values( v.facts ).map( ( f ) => [ f.name, f ] ) ) );

	}

	/** A new world with nothing in it but its own thing. */
	static async create( setting: Setting ): Promise<World> {

		const world = new World( setting );
		if ( await world.saves.exist() ) throw new Error( `there is a world '${ setting.name }' already` );
		world.k = 1;
		world.change( 'the beginning', '', ( edit ) => edit.make( '', WORLD ) );
		await world.save();
		return world;

	}

	/** The world as it was after the last change that was logged. */
	static async open( setting: Setting ): Promise<World> {

		const world = new World( setting ), { saves, table } = world, save = await saves.newest();
		if ( ! save ) throw new Error( `there is no world '${ setting.name }'` );
		world.newest = save;
		world.n = save.n;
		const load = async ( root: Id ): Promise<void> => { const piece = save.pieces.get( root ); if ( piece && ! table.has( root ) && ! world.unsaved.has( root ) ) table.load( await saves.piece( piece ) ); };
		await load( WORLD );
		// what the log says is done as it was done then: names it knows and we do not, the conversions of the time
		const { next, lost } = await saves.since( save, async ( change ) => {

			for ( const root of change.pieces ) await load( root );
			for ( const op of change.ops ) table.apply( op, () => {} );
			for ( const root of change.pieces ) world.unsaved.add( root );
			world.n = change.n;

		} );
		world.k = next;
		world.logged = world.n;
		world.lost = lost;
		for ( const root of table.roots() ) world.renew( root );
		// ( changes that were left out have the numbers of those to come )
		if ( lost ) await world.save();
		return world;

	}

	// What is so.

	/** The value of a fact of a thing that is here. */
	get<T>( id: Id, fact: Fact<T> ): T {

		const value = this.table.read( id, fact.name );
		if ( value !== undefined ) return value as T;
		if ( ! this.table.has( id ) ) throw new Error( `'${ id }' is not here: there is none, or its piece is to be brought first` );
		return fact.without;

	}

	/** The same, of a thing that may not have been written of: a tree that grew from the seed, and that nobody touched. `root` is the piece it
	 * is in or would be in. There may be none, but one that is only not here is told: what is not known is not the same as nothing. */
	peek<T>( id: Id, fact: Fact<T>, root: Id ): T {

		const value = this.table.read( id, fact.name );
		if ( value === undefined && ! this.table.has( root ) && this.exists( root ) ) throw new Error( `'${ root }' is not here: it is to be brought before '${ id }' is asked for` );
		return ( value ?? fact.without ) as T;

	}

	/** Whether a thing is here. */
	has( id: Id ): boolean { return this.table.has( id ); }
	/** Whether there is a piece of this root, here or not. */
	exists( root: Id ): boolean { return this.table.has( root ) || ( this.newest?.pieces.has( root ) ?? false ) && ! this.unsaved.has( root ) && ! this.saving.has( root ); }
	/** The roots of all pieces, here or not, in order. */
	roots(): Id[] { return [ ...new Set( [ ...this.table.roots(), ...this.newest?.pieces.keys() ?? [] ] ) ].filter( ( root ) => this.exists( root ) && ( ! this.table.has( root ) || ! this.table.insideOf( root ) ) ).sort(); }
	/** Those here that have a fact written, in the order of their ids. */
	having( fact: Fact<any> ): readonly Id[] { return this.table.having( fact.name ); }
	/** What is in a thing, in the order of the ids. */
	holds( id: Id ): readonly Id[] { return this.table.holds( id ); }
	insideOf( id: Id ): Id { return this.table.insideOf( id ); }
	rootOf( id: Id ): Id { return this.table.rootOf( id ); }

	/** Every fact that is here, a line each, in order: two worlds that give the same lines are the same. */
	told(): string[] { return this.table.told(); }

	/** The piece of a root as it is written: what goes with it where it goes (gate.ts). */
	copy( root: Id ): string { return pieceText( this.table.take( root ) ); }

	// What changes.

	/** Makes a change: all that `act` does, or, when it throws, nothing. */
	change<T>( why: string, by: Id, act: ( edit: Edit ) => T ): T {

		if ( this.closed ) throw new Error( `the world is closed: '${ why }'` );
		if ( this.making ) throw new Error( `a change within a change: '${ why }'` );
		if ( ! why ) throw new Error( 'a change without a reason' );
		this.making = true;
		const edit = new Edit( this, this.table, this.facts, ( id, name ) => this.tell( id, name ) );
		try {

			const result = act( edit );
			if ( result instanceof Promise ) result.catch( () => {} );
			if ( result instanceof Promise ) throw new Error( `'${ why }' waits for something: a change is made at once` );
			edit.end();
			if ( edit.ops.length ) this.enter( { n: this.n + 1, why, by, pieces: [ ...edit.pieces ].sort(), ops: edit.ops } );
			return result;

		} catch ( error ) {

			edit.undo();
			throw error;

		} finally {

			this.making = false;

		}

	}

	/** Hears of every change once it is made, before it is kept. */
	listen( hear: ( change: Change, text: string ) => void ): () => void {

		this.listeners.add( hear );
		return () => { this.listeners.delete( hear ); };

	}

	/** Something worked out from facts, kept until one of them changes: made when it is asked for, and made anew after a change of any of `of`,
	 * or, given `follow`, brought up to date for the one thing whose fact it was. It is the only thing a rule may keep. */
	derive<T>( of: readonly Fact<any>[], make: () => T, follow?: ( value: T, id: Id, name: string ) => void ): () => T {

		const derived: Derived = { made: false, value: undefined, follow };
		for ( const { name } of of ) { const those = this.derived.get( name ); if ( those ) those.push( derived ); else this.derived.set( name, [ derived ] ); }
		return () => {

			if ( ! derived.made ) { derived.value = make(); derived.made = true; }
			return derived.value as T;

		};

	}

	/** Drops all that was derived: it is made again, and nothing else changes. */
	forget(): void { for ( const those of this.derived.values() ) for ( const d of those ) { d.made = false; d.value = undefined; } }

	// What is kept.

	/** Comes back once a change, the last if none is named, is in the log or a save. */
	async kept( n = this.n ): Promise<void> { while ( this.logged < n ) await this.write(); }

	/** Writes what changed since the last save. With a label, that moment is kept until `unmark`. */
	save( label?: string ): Promise<void> {

		return inTurn( this.store, async () => {

			const { n, newest: before } = this;
			if ( before?.n !== n ) {

				// The cut: nothing happens between these lines.
				const changed = [ ...this.unsaved ].sort().map( ( root ) => [ root, this.isRoot( root ) ? this.table.take( root ) : null ] as const );
				this.saving = this.unsaved;
				this.unsaved = new Set();
				this.k ++;
				try {

					this.newest = await this.saves.write( { n, log: this.k, before, changed, label } );

				} catch ( error ) {

					for ( const root of this.saving ) this.unsaved.add( root );
					throw error;

				} finally {

					this.saving = new Set();

				}
				this.lines = this.lines.filter( ( line ) => line.n > n );
				this.logged = Math.max( this.logged, n );
				await this.saves.tidy( KEEP );

			} else if ( label !== undefined ) await this.saves.mark( label, before );

		} );

	}

	/** Ends its use here: all that was changed is in the log, and no more is. */
	async close(): Promise<void> { this.closed = true; await this.kept(); await inTurn( this.store, async () => {} ); }

	marks(): Promise<string[]> { return this.saves.marks(); }
	unmark( label: string ): Promise<void> { return inTurn( this.store, async () => { await this.saves.unmark( label ); await this.saves.tidy( KEEP ); } ); }

	/** Begins another world from this one as it is now, or as it was at a mark. They share the pieces they have in common, and from then on nothing else. */
	async fork( name: string, label?: string ): Promise<void> {

		await this.save();
		await inTurn( this.store, async () => {

			const from = label === undefined ? this.newest : await this.saves.marked( label ), other = new Saves( this.store, name );
			if ( ! from ) throw new Error( `there is no mark '${ label }'` );
			if ( await other.exist() ) throw new Error( `there is a world '${ name }' already` );
			await other.write( { n: from.n, log: 1, before: from, changed: [] } );

		} );

	}

	/** Takes a piece out of the world and out of all that was ever saved of it: the saves before, the marks and the logs. What others'
	 * facts say of it is theirs, and worlds that were forked are worlds of their own. */
	async erase( root: Id ): Promise<void> {

		if ( root === WORLD ) throw new Error( 'a world without its own thing is none' );
		if ( await this.bring( root ) ) this.change( 'erased', '', ( edit ) => edit.remove( root ) );
		await this.kept();
		await this.save();
		await inTurn( this.store, async () => { await this.saves.strike( [ root ] ); await this.saves.tidy( 1 ); } );

	}

	// What is here.

	/** Fetches a piece; false: there is none. It goes through the conversions that came since it was written. */
	bring( root: Id ): Promise<boolean> {

		if ( this.table.has( root ) ) return Promise.resolve( true );
		if ( ! this.exists( root ) ) return Promise.resolve( false );
		let coming = this.bringing.get( root );
		if ( ! coming ) this.bringing.set( root, coming = this.saves.piece( this.newest!.pieces.get( root )! ).then( ( piece ) => {

			this.table.load( piece );
			for ( const [ name, those ] of piece.facts ) for ( const [ id ] of those ) this.tell( id, name );
			this.renew( root );
			return true;

		} ).finally( () => this.bringing.delete( root ) ) );
		return coming;

	}

	/** Drops a piece from memory; false: it has to be saved first. */
	letGo( root: Id ): boolean {

		if ( root === WORLD || ! this.isRoot( root ) || this.unsaved.has( root ) || this.saving.has( root ) ) return false;
		this.drop( root );
		return true;

	}

	private isRoot( id: Id ): boolean { return this.table.has( id ) && ! this.table.insideOf( id ); }

	private drop( root: Id ): void {

		const had = this.table.within( root ).flatMap( ( id ) => this.table.namesOf( id ).map( ( name ) => [ id, name ] as const ) );
		this.table.drop( root );
		for ( const [ id, name ] of had ) this.tell( id, name );

	}

	private tell( id: Id, name: string ): void {

		for ( const d of this.derived.get( name ) ?? [] ) if ( d.made ) { if ( d.follow ) d.follow( d.value, id, name ); else { d.made = false; d.value = undefined; } }

	}

	/** Has a piece that was read go through the conversions it has not seen, and sees that it holds what is declared. */
	private renew( root: Id ): void {

		const names = this.vocabularies.flatMap( ( v ) => this.toCome( root, v ).map( ( c ) => `${ v.name }.${ c.name }` ) );
		try {

			if ( names.length ) this.change( `converted: ${ names.join( ', ' ) }`, '', ( edit ) => { edit.convert( root ); this.look( root ); } );
			else this.look( root );

		} catch ( error ) {

			this.drop( root );
			throw error;

		}

	}

	/** The conversions a piece has not gone through yet. */
	toCome( root: Id, { name, conversions }: Vocabulary ): Vocabulary[ 'conversions' ] {

		const last = this.peek( root, done, root )[ name ];
		if ( last === undefined ) return conversions;
		const at = conversions.findIndex( ( c ) => c.name === last );
		if ( at < 0 ) throw new Error( `'${ root }' went through the conversion '${ name }.${ last }', which is not known here: a later version wrote it` );
		return conversions.slice( at + 1 );

	}

	private look( root: Id ): void {

		for ( const id of this.table.within( root ) ) for ( const name of this.table.namesOf( id ) ) {

			try { this.facts.get( name )?.shape.keep( this.table.read( id, name ) ); } catch ( error ) {

				throw new Error( `${ name } of '${ id }' is not what it is declared to be, and no conversion made it so: ${ ( error as Error ).message }` );

			}

		}

	}

	private enter( change: Change ): void {

		const text = changeText( change );
		this.n = change.n;
		for ( const root of change.pieces ) this.unsaved.add( root );
		this.lines.push( { k: this.k, n: change.n, text } );
		// ( what goes wrong is told by `kept`, and stands in `trouble` )
		this.write().catch( () => {} );
		for ( const hear of this.listeners ) hear( change, text );

	}

	/** Writes the lines that wait to the log, those that come meanwhile too. */
	private write(): Promise<void> { return this.logging ??= this.writeAll().finally( () => { this.logging = null; } ); }

	private async writeAll(): Promise<void> {

		// ( so that what is made in one go is written in one )
		await null;
		while ( this.lines.length ) {

			const { k } = this.lines[ 0 ], some = this.lines.filter( ( line ) => line.k === k ), { n } = some[ some.length - 1 ];
			try {

				await this.saves.log( k, some.map( ( line ) => line.text ) );
				this.trouble = null;

			} catch ( error ) {

				// how far it came is not known, and nothing can be read behind a line that is not whole: they go to another file
				this.k ++;
				for ( const line of this.lines ) line.k = this.k;
				this.trouble = error;
				throw error;

			}
			this.lines = this.lines.filter( ( line ) => line.n > n );
			this.logged = Math.max( this.logged, n );

		}

	}

}

/** What a change may do. It is of use only while its change is made. */
export class Edit {

	readonly ops: Op[] = [];
	readonly pieces = new Set<Id>();
	private readonly back: Op[] = [];
	private readonly world: World;
	private readonly table: Table;
	private readonly facts: ReadonlyMap<string, Fact<any>>;
	private readonly tell: ( id: Id, name: string ) => void;
	private given = 0;
	private over = false;

	constructor( world: World, table: Table, facts: ReadonlyMap<string, Fact<any>>, tell: ( id: Id, name: string ) => void ) {

		this.world = world; this.table = table; this.facts = facts; this.tell = tell;

	}

	/** A new thing inside another, or, given '', in none: the root of a piece of its own. Without an id it gets one that no thing of any world has. */
	make( inside: Id, id?: Id ): Id {

		id ??= `${ this.world.name }:${ ( this.world.get( WORLD, count ) + this.given ++ ).toString( 36 ) }`;
		if ( ! ID.test( id ) ) throw new Error( `'${ id }' is no id` );
		if ( this.table.has( id ) || this.world.exists( id ) ) throw new Error( `there is a '${ id }' already` );
		this.do( [ 'put', id, this.here( inside ) ] );
		if ( ! inside ) this.seen( id );
		return id;

	}

	set<T>( id: Id, fact: Fact<T>, value: NoInfer<T> ): void {

		if ( ! this.facts.has( fact.name ) ) throw new Error( `${ fact.name } is not among the words of this world` );
		this.write( id, fact.name, value );

	}

	/** Takes back what is written: the fact is as if it had never been. */
	clear( id: Id, fact: Fact<any> ): void { this.do( [ 'clear', id, fact.name ] ); }

	/** Writes some cells of a field that is there, from one on. */
	cells( id: Id, fact: Fact<Field>, from: number, values: ArrayLike<number> ): void {

		const field = this.table.read( id, fact.name ) as Cells | undefined;
		if ( ! field || from < 0 || from + values.length > field.length ) throw new RangeError( `${ fact.name } of '${ id }' has no cells ${ from } to ${ from + values.length }` );
		const now = field.slice( 0, values.length );
		now.set( values );
		if ( ! now.every( Number.isFinite ) ) throw new TypeError( `${ fact.name } of '${ id }': a cell holds a finite number` );
		this.do( [ 'cells', id, fact.name, from, now ] );

	}

	/** Puts a thing, with all that is in it, into another, or, given '', out of all. */
	move( id: Id, inside: Id ): void {

		const from = this.table.insideOf( id );
		if ( from === inside ) return;
		if ( id === WORLD ) throw new Error( 'the world is inside of nothing' );
		for ( let up = this.here( inside ); up; up = this.table.insideOf( up ) ) if ( up === id ) throw new Error( `'${ id }' cannot be inside itself` );
		this.do( [ 'put', id, inside ] );
		if ( ! inside ) this.seen( id );
		else if ( ! from ) this.clear( id, done );

	}

	/** Takes a thing out of the world, with all that is in it. */
	remove( id: Id ): void {

		if ( id === WORLD ) throw new Error( 'a world without its own thing is none' );
		for ( const each of this.table.within( id ).reverse() ) this.do( [ 'gone', each ] );

	}

	/** Has a piece go through the conversions it has not seen. */
	convert( root: Id ): void {

		const mine = ( id: Id ): Id => { if ( this.table.rootOf( id ) !== root ) throw new Error( `'${ id }' is not of the piece that is converted` ); return id; };
		const draft: Draft = {
			root,
			having: ( name ) => this.table.within( root ).filter( ( id ) => this.table.read( id, name ) !== undefined ).sort(),
			read: ( id, name ) => this.table.read( mine( id ), name ),
			write: ( id, name, value ) => this.write( mine( id ), name, value ),
			clear: ( id, name ) => this.do( [ 'clear', mine( id ), name ] ),
			make: ( inside ) => this.make( mine( inside ) ),
		};
		for ( const vocabulary of this.world.vocabularies ) for ( const conversion of this.world.toCome( root, vocabulary ) ) conversion.run( draft );
		this.seen( root );

	}

	/** Writes a fact by its name, whether or not it is declared here: for what comes from elsewhere. */
	write( id: Id, name: string, value: unknown ): void {

		const fact = this.facts.get( name );
		let kept: unknown;
		try { kept = fact ? fact.shape.keep( value ) : keepPlain( value ); } catch ( error ) { throw new TypeError( `${ name } of '${ id }': ${ ( error as Error ).message }` ); }
		if ( Object.is( kept, this.table.read( this.here( id ), name ) ) ) return;
		this.do( [ 'set', id, name, kept ] );

	}

	/** For World.change alone: nothing more is written with this. */
	end(): void {

		if ( this.given ) { const { given } = this; this.given = 0; this.set( WORLD, count, this.world.peek( WORLD, count, WORLD ) + given ); }
		this.over = true;

	}

	/** For World.change alone: all is as it was. */
	undo(): void {

		this.over = true;
		while ( this.back.length ) this.table.apply( this.back.pop()!, this.tell );

	}

	/** Marks a piece as gone through every conversion there is. */
	private seen( root: Id ): void {

		const last = this.world.vocabularies.flatMap( ( { name, conversions } ) => conversions.length ? [ [ name, conversions[ conversions.length - 1 ].name ] ] : [] );
		const now = { ...this.world.peek( root, done, root ), ...Object.fromEntries( last ) as Record<string, string> };
		if ( Object.keys( now ).length ) this.set( root, done, now );

	}

	private here( id: Id ): Id {

		if ( id && ! this.table.has( id ) ) throw new Error( `'${ id }' is not here: there is none, or its piece is to be brought first` );
		return id;

	}

	private do( op: Op ): void {

		if ( this.over ) throw new Error( 'this change is made: what comes later is another' );
		const id = op[ 1 ];
		if ( op[ 0 ] !== 'put' ) this.here( id );
		if ( this.table.has( id ) ) this.pieces.add( this.table.rootOf( id ) );
		this.back.push( ...this.table.apply( op, this.tell ) );
		if ( this.table.has( id ) ) this.pieces.add( this.table.rootOf( id ) );
		this.ops.push( op );

	}

}
