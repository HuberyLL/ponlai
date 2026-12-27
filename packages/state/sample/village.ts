// A sample world: a village on a land that has no end, where people pick, plant, fell, sell, walk about and think slowly.
//
// It is here for the kernel's check (tools/state/verify-state.mjs) and to be read as an example of rules on the table of facts:
// - The land is worked out from the seed. A place is written of once somebody has been there, a tree once somebody has touched it.
// - What somebody is at is a fact with its end, so there is no timer. `due` says when they are to decide again, and the world goes from
//   one such hour to the next.
// - Causes are kept and not how far things have come: when a tree was planted and last picked, not how large it is.
// - A thought is asked for outside and may take long. That it is waited for is a fact ( `asked` ), so it is asked for again after an
//   opening, and an answer to what is no longer asked changes nothing.
// - Which land is open, and which version of it, is a list of facts: the world grows by one more.
import { cells, type Edit, type Fact, fact, flag, id, type Id, list, lot, maybe, number, one, record, text, vocabulary, type World, WORLD } from '../index.ts';
import { ITEM, PERSON } from './shared.ts';

export interface Area { x0: number; z0: number; x1: number; z1: number; land: string }

export const FACTS = {
	// the world
	now: fact( number, 0 ),
	seed: fact( text, '' ),
	home: fact( record<{ x: number; z: number }>( { x: number, z: number } ), { x: 0, z: 0 } ),
	areas: fact( list( record<Area>( { x0: number, z0: number, x1: number, z1: number, land: text } ) ), [] ),
	// a place
	land: fact( text, '' ),
	grass: fact( cells( 'f32' ), new Float32Array() ),
	grown: fact( number, 0 ),
	// a tree
	planted: fact( maybe( number ), null ),
	picked: fact( maybe( number ), null ),
	felled: fact( flag, false ),
	// a person
	at: fact( maybe( record<{ place: string; x: number; z: number }>( { place: id, x: number, z: number } ) ), null ),
	doing: fact( record<{ what: 'idle' | 'walk' | 'pick' | 'sell' | 'plant' | 'fell' | 'think'; to: string }>( { what: one( 'idle', 'walk', 'pick', 'sell', 'plant', 'fell', 'think' ), to: id } ), { what: 'idle', to: '' } ),
	due: fact( maybe( number ), null ),
	thinks: fact( flag, false ),
	asked: fact( maybe( number ), null ),
	// a person or the store
	gold: fact( number, 0 ),
};
export const VILLAGE = vocabulary( 'village', FACTS );
const F = VILLAGE.facts, { memory } = PERSON.facts, { what } = ITEM.facts;

export const STORE = 'store';
const SIDE = 16, DAY = 24, RIPENS = 48, GROWS_UP = 240, PRICE = 3;
type Kind = ReturnType<typeof F.doing.shape.keep>[ 'what' ];

export const placeId = ( x: number, z: number ): Id => `place/${ x },${ z }`;
const placeOf = ( place: Id ): [ number, number ] => place.slice( 6 ).split( ',' ).map( Number ) as [ number, number ];

export class Village {

	readonly world: World;
	/** what is paid with; null: apples are given away */
	private readonly money: Fact<number> | null;
	/** who decides next: the hours in order, and whose they are */
	private readonly agenda: () => [ number, Id ][];

	constructor( world: World, money: Fact<number> | null = F.gold ) {

		this.world = world;
		this.money = money;
		const sort = ( list: [ number, Id ][] ): [ number, Id ][] => list.sort( ( [ s, a ], [ t, b ] ) => s - t || ( a < b ? - 1 : 1 ) );
		const entry = ( who: Id ): [ number, Id ][] => { const due = world.has( who ) ? world.get( who, F.due ) : null; return due === null ? [] : [ [ due, who ] ]; };
		this.agenda = world.derive( [ F.due ], () => sort( world.having( F.due ).flatMap( entry ) ), ( list, who ) => {

			const at = list.findIndex( ( [ , id ] ) => id === who );
			if ( at >= 0 ) list.splice( at, 1 );
			list.push( ...entry( who ) );
			sort( list );

		} );

	}

	/** Begins a village in an empty world. */
	static found( world: World, { seed, people, home = { x: 0, z: 0 }, areas }: { seed: string; people: number; home?: { x: number; z: number }; areas: readonly Area[] } ): Village {

		world.change( 'founded', '', ( edit ) => {

			edit.set( WORLD, F.seed, seed );
			edit.set( WORLD, F.home, home );
			edit.set( WORLD, F.areas, areas );
			edit.set( edit.make( '', STORE ), F.gold, 5000 );
			for ( let n = 0; n < people; n ++ ) {

				const who = edit.make( '' );
				edit.set( who, PERSON.facts.name, `N${ n }` );
				edit.set( who, PERSON.facts.looks, lot( seed, n, 'tall' ) < 0.5 ? 'tall' : 'short' );
				edit.set( who, F.thinks, n % 3 === 0 );
				settleIn( edit, who, placeId( home.x, home.z ), lot( seed, who, 'first' ) );

			}

		} );
		return new Village( world );

	}

	/** A village that was opened: its people and its store are brought, and the places when somebody is there. */
	static async wake( world: World, money?: Fact<number> | null ): Promise<Village> {

		await Promise.all( world.roots().filter( ( root ) => ! root.startsWith( 'place/' ) ).map( ( root ) => world.bring( root ) ) );
		return new Village( world, money );

	}

	get now(): number { return this.world.get( WORLD, F.now ); }
	people(): readonly Id[] { return this.world.having( F.at ); }

	/** The hour at which something happens next. */
	next(): number { return Math.min( this.agenda()[ 0 ]?.[ 0 ] ?? Infinity, this.people().length ? this.dayAfter() : Infinity ); }

	/** Lets all happen that happens until an hour. */
	async run( until: number ): Promise<void> {

		for ( let t = this.next(); t <= until; t = this.next() ) {

			if ( t === this.dayAfter() ) await this.day( t ); else await this.turn( this.agenda()[ 0 ][ 1 ], t );

		}

	}

	/** Who waits for a thought, since when, and what is asked. */
	questions(): { who: Id; since: number; question: string }[] {

		return this.world.having( F.asked ).flatMap( ( who ) => {

			const since = this.world.get( who, F.asked );
			return since === null ? [] : [ { who, since, question: `You remember: ${ this.world.get( who, memory ).join( '; ' ) }. What do you think?` } ];

		} );

	}

	/** Brings a thought; false: it is not waited for any more. */
	async answer( who: Id, since: number, thought: string, now: number ): Promise<boolean> {

		const { world } = this, waits = (): boolean => world.has( who ) && world.get( who, F.asked ) === since;
		if ( ! waits() ) return false;
		await world.bring( world.get( who, F.at )!.place );
		if ( ! waits() ) return false;
		world.change( 'thought', who, ( edit ) => {

			edit.set( WORLD, F.now, now );
			edit.set( who, memory, [ ...world.get( who, memory ), thought ].slice( - 6 ) );
			edit.set( who, F.asked, null );
			this.begin( edit, who, now );

		} );
		return true;

	}

	/** Opens more of the land. What is open stays as it is. */
	open( area: Area ): void { this.world.change( 'opened', '', ( edit ) => edit.set( WORLD, F.areas, [ ...this.world.get( WORLD, F.areas ), area ] ) ); }

	/** Which land a place has: the one it was first set foot on with, or that of the first area it lies in; '': it is not open. */
	landOf( place: Id ): string { return this.world.peek( place, F.land, place ) || this.openedAs( place ); }

	/** Which land a place would have, were it set foot on now. */
	private openedAs( place: Id ): string {

		const [ x, z ] = placeOf( place );
		return this.world.get( WORLD, F.areas ).find( ( a ) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1 )?.land ?? '';

	}

	/** The trees that stand in a place that is here: those of the land that nobody felled, and those that were planted. */
	trees( place: Id ): Id[] {

		const { world } = this, [ x, z ] = placeOf( place ), { x: hx, z: hz } = world.get( WORLD, F.home ), land = this.landOf( place );
		const many = Math.floor( ( land === 'rich' ? 9 : 3 ) + 5 * lot( world.get( WORLD, F.seed ), land, x - hx, z - hz, 'trees' ) );
		const grown = Array.from( { length: many }, ( _, n ) => `${ place }/tree/${ n }` ).filter( ( tree ) => ! world.peek( tree, F.felled, place ) );
		return [ ...grown, ...world.has( place ) ? world.holds( place ).filter( ( tree ) => world.get( tree, F.planted ) !== null ) : [] ];

	}

	private dayAfter(): number { return ( Math.floor( this.now / DAY ) + 1 ) * DAY; }

	/** A day has gone by: the grass grows where somebody is. Where nobody is it is made up for when somebody comes. */
	private async day( now: number ): Promise<void> {

		const places = [ ...new Set( this.people().map( ( who ) => this.world.get( who, F.at )!.place ) ) ].sort();
		await Promise.all( places.map( ( place ) => this.world.bring( place ) ) );
		this.world.change( 'a day', '', ( edit ) => {

			edit.set( WORLD, F.now, now );
			for ( const place of places ) this.grow( edit, place, now );
			// the store has something for one of those that ever sold there, each in turn
			const { money } = this, sold = money ? this.world.having( money ).filter( ( who ) => who !== STORE ) : [];
			if ( money && sold.length ) { const who = sold[ now / DAY % sold.length ]; edit.set( who, money, this.world.get( who, money ) + 1 ); }

		} );

	}

	private grow( edit: Edit, place: Id, now: number ): void {

		const { world } = this;
		if ( ! world.has( place ) ) {

			edit.set( edit.make( '', place ), F.land, this.landOf( place ) );
			edit.set( place, F.grass, new Float32Array( SIDE * SIDE ).fill( 0.5 ) );

		} else {

			const left = Math.exp( - 0.02 * ( now - world.get( place, F.grown ) ) );
			edit.cells( place, F.grass, 0, Array.from( world.get( place, F.grass ), ( g ) => 1 - ( 1 - g ) * left ) );

		}
		edit.set( place, F.grown, now );

	}

	/** Somebody is done with what they were at, and decides what next. */
	private async turn( who: Id, now: number ): Promise<void> {

		const { world } = this, doing = world.get( who, F.doing ), { place } = world.get( who, F.at )!;
		await world.bring( doing.what === 'walk' ? doing.to : place );
		world.change( doing.what, who, ( edit ) => {

			edit.set( WORLD, F.now, now );
			this.finish( edit, who, doing.what, doing.to, now );
			this.begin( edit, who, now );

		} );

	}

	private finish( edit: Edit, who: Id, kind: Kind, to: Id, now: number ): void {

		const { world } = this, { place } = world.get( who, F.at )!, apples = world.holds( who ).filter( ( thing ) => world.get( thing, what ) === 'an apple' );
		// ( a place that nobody walked to, where the first people live, is written of when they do something there )
		const ground = (): Id => { if ( ! world.has( place ) ) this.grow( edit, place, now ); return place; };
		const touch = ( tree: Id ): Id => { if ( ! world.has( tree ) ) edit.make( ground(), tree ); return tree; };
		if ( kind === 'walk' ) {

			const x = lot( who, now, 'x' ) * 100, z = lot( who, now, 'z' ) * 100, cell = Math.floor( z / 100 * SIDE ) * SIDE + Math.floor( x / 100 * SIDE );
			this.grow( edit, to, now );
			edit.set( who, F.at, { place: to, x, z } );
			edit.cells( to, F.grass, cell, [ world.get( to, F.grass )[ cell ] / 2 ] );

		} else if ( kind === 'pick' && this.trees( place ).includes( to ) && this.ripe( to, place, now ) ) {

			edit.set( touch( to ), F.picked, now );
			edit.set( edit.make( who ), what, 'an apple' );

		} else if ( kind === 'sell' ) for ( const apple of apples ) {

			const { money } = this;
			if ( money && world.get( STORE, money ) < PRICE ) break;
			edit.move( apple, STORE );
			if ( ! money ) continue;
			edit.set( STORE, money, world.get( STORE, money ) - PRICE );
			edit.set( who, money, world.get( who, money ) + PRICE );

		} else if ( kind === 'plant' && apples.length ) {

			edit.remove( apples[ 0 ] );
			edit.set( edit.make( ground() ), F.planted, now );

		} else if ( kind === 'fell' && this.trees( place ).includes( to ) ) {

			if ( world.peek( to, F.planted, place ) !== null ) edit.remove( to ); else edit.set( touch( to ), F.felled, true );
			edit.set( edit.make( who ), what, 'a log' );

		}

	}

	private begin( edit: Edit, who: Id, now: number ): void {

		const { world } = this, { place } = world.get( who, F.at )!, draw = ( of: string ): number => lot( world.get( WORLD, F.seed ), who, now, of );
		const pick = ( from: readonly Id[] ): Id => from[ Math.floor( draw( 'which' ) * from.length ) ] ?? '';
		const r = draw( 'what' ), things = world.holds( who ).length, set = ( kind: Kind, to: Id, due: number | null ): void => { edit.set( who, F.doing, { what: kind, to } ); edit.set( who, F.due, due ); };
		if ( r < 0.12 && world.get( who, F.thinks ) ) { edit.set( who, F.asked, now ); set( 'think', '', null ); return; }
		const trees = this.trees( place ), due = now + 1 + 5 * draw( 'long' );
		if ( r < 0.4 ) {

			const [ x, z ] = placeOf( place ), near = [ placeId( x - 1, z ), placeId( x + 1, z ), placeId( x, z - 1 ), placeId( x, z + 1 ) ].filter( ( p ) => this.openedAs( p ) );
			set( near.length ? 'walk' : 'idle', pick( near ), due );

		} else if ( r < 0.75 ) set( things > 4 ? 'sell' : 'pick', things > 4 ? '' : pick( trees.filter( ( tree ) => this.ripe( tree, place, now ) ) ), due );
		else if ( r < 0.85 ) set( 'plant', '', due );
		else set( trees.length > 3 && r < 0.95 ? 'fell' : 'idle', trees.length > 3 && r < 0.95 ? pick( trees ) : '', due );

	}

	private ripe( tree: Id, place: Id, now: number ): boolean {

		const planted = this.world.peek( tree, F.planted, place ), picked = this.world.peek( tree, F.picked, place );
		return ( planted === null || now - planted > GROWS_UP ) && ( picked === null || now - picked > RIPENS );

	}

}

/** Gives somebody what it takes to live in the village. */
export function settleIn( edit: Edit, who: Id, place: Id, due: number ): void {

	edit.set( who, F.at, { place, x: 50, z: 50 } );
	edit.set( who, F.doing, { what: 'idle', to: '' } );
	edit.set( who, F.asked, null );
	edit.set( who, F.due, due );

}
