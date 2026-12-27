// All facts that are at hand, and nothing else: which thing has what, and which thing is inside which.
//
// A thing is inside another ( an apple in a bag, the bag with a person ) or in none. One in none is the root of a piece: all that is in it,
// at any depth, is saved, brought and let go with it, and goes where it goes. So where a fact is kept follows from what it is about.
//
// The table knows facts by their names alone. It takes in what an old save holds, and what another world's people bring along, whether or
// not anybody here has declared it. Who may write what is World.ts's to see to.
//
// Whatever is listed comes in the order of the ids. The order in which things came about would be lost by a save, and a rule that
// goes by it would go on otherwise after one.
import type { Id, Op } from './change.ts';
import { type Cells, isCells } from './shape.ts';

interface Thing { inside: Id; readonly holds: Ids; readonly has: Set<Column> }
interface Column { readonly name: string; readonly values: Map<Id, unknown>; /** those that have it; null: nobody asked yet */ order: Ids | null }

/** All facts of one piece at one moment: what nothing changes any more. */
export interface Piece {
	readonly root: Id;
	/** in order, the root among them, and for each the thing it is inside; '': none */
	readonly things: readonly ( readonly [ Id, Id ] )[];
	/** by name, and for each those that have it, in order */
	readonly facts: readonly ( readonly [ string, readonly ( readonly [ Id, unknown ] )[] ] )[];
}

/** Ids in order. A list that was given out stays as it was: a rule may go through it and move what it finds there. */
class Ids {

	private list: Id[];
	private lent = false;

	constructor( list: Id[] = [] ) { this.list = list; }

	get all(): readonly Id[] { this.lent = true; return this.list; }

	enter( id: Id ): void { this.own().splice( this.placeOf( id ), 0, id ); }
	leave( id: Id ): void { this.own().splice( this.placeOf( id ), 1 ); }
	/** One that comes after all others. */
	add( id: Id ): void { this.own().push( id ); }

	private own(): Id[] {

		if ( this.lent ) { this.list = this.list.slice(); this.lent = false; }
		return this.list;

	}

	private placeOf( id: Id ): number {

		let a = 0, b = this.list.length;
		while ( a < b ) { const m = ( a + b ) >> 1; if ( this.list[ m ] < id ) a = m + 1; else b = m; }
		return a;

	}

}
const NONE: readonly Id[] = Object.freeze( [] );
export const inOrder = <T>( pairs: Iterable<readonly [ string, T ]> ): ( readonly [ string, T ] )[] => [ ...pairs ].sort( ( [ a ], [ b ] ) => a < b ? - 1 : a > b ? 1 : 0 );

export class Table {

	private readonly things = new Map<Id, Thing>();
	private readonly columns = new Map<string, Column>();
	/** fields that a piece was taken with: the next write goes to a copy */
	private readonly taken = new WeakSet<Cells>();

	has( id: Id ): boolean { return this.things.has( id ); }
	/** What a thing is inside of; '': none. */
	insideOf( id: Id ): Id { return this.thing( id ).inside; }
	holds( id: Id ): readonly Id[] { return this.thing( id ).holds.all; }
	read( id: Id, name: string ): unknown { return this.columns.get( name )?.values.get( id ); }
	/** The names of the facts a thing has. */
	namesOf( id: Id ): string[] { return Array.from( this.thing( id ).has, ( c ) => c.name ).sort(); }

	/** Those that have a fact, in order. */
	having( name: string ): readonly Id[] {

		const column = this.columns.get( name );
		return column ? ( column.order ??= new Ids( [ ...column.values.keys() ].sort() ) ).all : NONE;

	}

	rootOf( id: Id ): Id {

		for ( ;; ) { const { inside } = this.thing( id ); if ( ! inside ) return id; id = inside; }

	}

	roots(): Id[] { return Array.from( this.things ).filter( ( [ , t ] ) => ! t.inside ).map( ( [ id ] ) => id ).sort(); }

	/** A thing and all that is in it, whoever holds before what is held. */
	within( id: Id ): Id[] {

		const all = [ id ];
		for ( let i = 0; i < all.length; i ++ ) all.push( ...this.thing( all[ i ] ).holds.all );
		return all;

	}

	/** Does one thing to the facts. Gives what would undo it, last thing first, and tells which facts of which things it touched. */
	apply( op: Op, touched: ( id: Id, name: string ) => void ): Op[] {

		const id = op[ 1 ];
		switch ( op[ 0 ] ) {

			case 'put': {

				const thing = this.things.get( id ), to = op[ 2 ];
				if ( to ) this.thing( to ).holds.enter( id );
				if ( ! thing ) {

					this.things.set( id, { inside: to, holds: new Ids(), has: new Set() } );
					return [ [ 'gone', id ] ];

				}
				const from = thing.inside;
				if ( from ) this.thing( from ).holds.leave( id );
				thing.inside = to;
				return [ [ 'put', id, from ] ];

			}
			case 'gone': {

				const thing = this.thing( id ), back: Op[] = [];
				for ( const column of thing.has ) {

					back.push( [ 'set', id, column.name, column.values.get( id ) ] );
					this.empty( column, id );
					touched( id, column.name );

				}
				if ( thing.inside ) this.thing( thing.inside ).holds.leave( id );
				this.things.delete( id );
				back.push( [ 'put', id, thing.inside ] );
				return back;

			}
			case 'set': {

				const [ , , name, value ] = op, before = this.write( id, name, value );
				// ( the change that told it is still to be read by others )
				if ( isCells( value ) ) this.taken.add( value );
				touched( id, name );
				return [ before === undefined ? [ 'clear', id, name ] : [ 'set', id, name, before ] ];

			}
			case 'clear': {

				const name = op[ 2 ], column = this.columns.get( name ), before = column?.values.get( id );
				if ( ! column || before === undefined ) return [];
				this.empty( column, id );
				this.thing( id ).has.delete( column );
				touched( id, name );
				return [ [ 'set', id, name, before ] ];

			}
			case 'cells': {

				const [ , , name, from, values ] = op;
				let field = this.read( id, name ) as Cells;
				if ( this.taken.has( field ) ) this.write( id, name, field = field.slice() );
				const before = field.slice( from, from + values.length );
				field.set( values, from );
				touched( id, name );
				return [ [ 'cells', id, name, from, before ] ];

			}

		}

	}

	/** The piece of a root as it is now. It costs a list of what is in it: the values are shared, since none is ever changed but fields, which are copied when they next are. */
	take( root: Id ): Piece {

		const ids = this.within( root ).sort(), facts = new Map<string, [ Id, unknown ][]>();
		for ( const id of ids ) for ( const { name, values } of this.thing( id ).has ) {

			const value = values.get( id );
			if ( isCells( value ) ) this.taken.add( value );
			const those = facts.get( name );
			if ( those ) those.push( [ id, value ] ); else facts.set( name, [ [ id, value ] ] );

		}
		return { root, things: ids.map( ( id ) => [ id, this.thing( id ).inside ] ), facts: inOrder( facts ) };

	}

	/** Every fact, a line each, in order. */
	told(): string[] {

		return this.roots().flatMap( ( root ) => {

			const { things, facts } = this.take( root );
			return [ ...things.map( ( [ id, inside ] ) => `${ id } in ${ inside || 'none' }` ), ...facts.flatMap( ( [ name, those ] ) => those.map( ( [ id, value ] ) => `${ id } ${ name } ${ isCells( value ) ? `[${ value.join() }]` : JSON.stringify( value ) }` ) ) ];

		} ).sort();

	}

	/** Takes in a piece that is not here. */
	load( { things, facts }: Piece ): void {

		for ( const [ id, inside ] of things ) this.things.set( id, { inside, holds: new Ids(), has: new Set() } );
		// (in order already)
		for ( const [ id, inside ] of things ) if ( inside ) this.thing( inside ).holds.add( id );
		for ( const [ name, those ] of facts ) for ( const [ id, value ] of those ) this.write( id, name, value );

	}

	/** Lets go of a piece: its facts are elsewhere. */
	drop( root: Id ): void {

		for ( const id of this.within( root ).reverse() ) {

			for ( const column of this.thing( id ).has ) this.empty( column, id );
			this.things.delete( id );

		}

	}

	private thing( id: Id ): Thing {

		const thing = this.things.get( id );
		if ( ! thing ) throw new Error( `'${ id }' is not here` );
		return thing;

	}

	private write( id: Id, name: string, value: unknown ): unknown {

		let column = this.columns.get( name );
		if ( ! column ) this.columns.set( name, column = { name, values: new Map(), order: null } );
		const before = column.values.get( id );
		if ( before === undefined ) {

			this.thing( id ).has.add( column );
			column.order?.enter( id );

		}
		column.values.set( id, value );
		return before;

	}

	private empty( column: Column, id: Id ): void {

		column.values.delete( id );
		column.order?.leave( id );

	}

}
