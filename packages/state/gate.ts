// How somebody goes from one world to another, whatever the two are: out of the one, into the other, and never in both or in neither.
//
// Who goes takes along all that is in them: they are one piece. They leave by a change that puts the piece, as it is written, under
// `away/<who>` in the world they go from: there are no such people there any more, and nothing is lost if the parcel is. The parcel is
// sent as often as need be. The other world takes it in once, by one change, and answers a second time what it answered the first.
// Whom it refuses comes back to life where they left. A world that never answers holds them up: whether they came in is known there alone.
//
// What they are is told in facts, and each world reads those it has words for:
// - shared words ( `shared` ) everybody may say of themselves: a name, looks, what they remember, what a thing is;
// - what this world has no words for lies with them untouched, and goes on with them: a home's facts come home again;
// - what is in this world's own words is believed of a world it trusts. Of any other it is not: who has been here has what they had
//   when they left, for the things they bring back, and who has not has nothing.
// Then the world gives them what it takes to live there ( `admit` ), and there it may read what they were elsewhere and make something of
// it: so much of that money is so much strength here. Who comes a second time has what they left with, and `admit` leaves that be.
//
// So a person is one save that goes along: what they are everywhere, and what they have come to in each world, side by side.
//
// Only what got its id from `Edit.make` can go: such an id is the same thing in every world.
import type { Id } from './change.ts';
import { readPiece } from './piece.ts';
import { flag, number, text } from './shape.ts';
import type { Piece } from './Table.ts';
import { fact, STATE, vocabulary } from './vocabulary.ts';
import { type Edit, type World, WORLD } from './World.ts';

/** The words a world needs to have a gate. */
export const GATE = vocabulary( 'gate', {
	/** on the world: how many have left */
	tickets: fact( number, 0 ),
	/** on `away/<who>`: the number of the journey, what they left with, and whether they are known to have come in */
	ticket: fact( number, 0 ),
	parcel: fact( text, '' ),
	there: fact( flag, false ),
	/** on `from/<world>/<who>`: the number of their last journey from there, and what it was answered. There is one for each that ever came, however often. */
	last: fact( number, 0 ),
	answer: fact( text, '' ),
} );
const { tickets, ticket, parcel, there, last, answer } = GATE.facts, { done } = STATE.facts;

export type Sign = ( text: string ) => Promise<string>;
/** Whether a text was signed by a world. */
export type Check = ( world: string, text: string, signature: string ) => Promise<boolean>;

export interface Customs {
	sign: Sign;
	check: Check;
	/** the vocabularies in which anybody may speak of themselves */
	shared: readonly string[];
	/** the worlds whose word is taken in this world's own vocabularies: others that go by the same rules */
	trusted?: readonly string[];
	/** Gives who came what it takes to live here, where they do not have it from before; throws why they cannot. */
	admit( edit: Edit, who: Id, from: string ): void;
	/** the longest parcel that is opened, letters */
	most?: number;
}

interface Parcel { from: string; to: string; ticket: number; who: Id; piece: string }
interface Answer { from: string; to: string; ticket: number; who: Id; told: string }
const CAME = 'came', GIVEN = /^[a-z0-9-]+:[0-9a-z]+$/;
const awayOf = ( who: Id ): Id => `away/${ who }`, visitOf = ( world: string, who: Id ): Id => `from/${ world }/${ who }`;

const seal = async ( what: Parcel | Answer, sign: Sign ): Promise<string> => { const body = JSON.stringify( what ); return JSON.stringify( [ body, await sign( body ) ] ); };

async function open<T extends Parcel | Answer>( sealed: string, world: World, check: Check, most = 4e6 ): Promise<T> {

	if ( sealed.length > most ) throw new Error( 'this parcel is too large' );
	const [ body, signature ] = JSON.parse( sealed ) as [ string, string ], what = JSON.parse( body ) as T;
	if ( ! await check( what.from, body, signature ) ) throw new Error( `this is not from the world '${ what.from }', though it says so` );
	if ( what.to !== world.name ) throw new Error( `this is for the world '${ what.to }'` );
	return what;

}

/** Has somebody leave for another world. Their parcel is `parcelOf`. */
export function leave( world: World, who: Id, to: string ): void {

	if ( world.insideOf( who ) ) throw new Error( `'${ who }' is inside of '${ world.insideOf( who ) }' and cannot leave by itself` );
	const piece = world.copy( who ), odd = readPiece( piece ).things.find( ( [ id ] ) => ! GIVEN.test( id ) );
	if ( odd ) throw new Error( `'${ odd[ 0 ] }' is a name of this world alone and cannot leave it` );
	world.change( `left for ${ to }`, who, ( edit ) => {

		const n = world.get( WORLD, tickets ) + 1, away = edit.make( '', awayOf( who ) );
		edit.set( WORLD, tickets, n );
		edit.set( away, ticket, n );
		edit.set( away, parcel, JSON.stringify( { from: world.name, to, ticket: n, who, piece } satisfies Parcel ) );
		edit.remove( who );

	} );

}

/** What is to be sent to the world somebody left for, again and again until its answer is here ( `settle` ). */
export async function parcelOf( world: World, who: Id, sign: Sign ): Promise<string> {

	if ( ! await world.bring( awayOf( who ) ) ) throw new Error( `'${ who }' has not left` );
	const what = JSON.parse( world.get( awayOf( who ), parcel ) ) as Parcel;
	await world.kept();
	return seal( what, sign );

}

/** Takes in who comes, or refuses them. Gives the answer for the world they come from; throws when the parcel is nobody's word. */
export async function arrive( world: World, sealed: string, { sign, check, shared, trusted = [], admit, most }: Customs ): Promise<string> {

	const { from, to, ticket: n, who, piece } = await open<Parcel>( sealed, world, check, most ), visit = visitOf( from, who ), away = awayOf( who );
	if ( ! GIVEN.test( who ) || ! Number.isSafeInteger( n ) || n < 1 ) throw new Error( 'this is no parcel' );
	await world.bring( visit );
	await world.bring( away );
	const before = world.peek( visit, last, visit );
	// ( who left again has come back since: nobody waits for this answer )
	if ( n < before ) throw new Error( `this journey of '${ who }' is long over` );
	let told = world.peek( visit, answer, visit );
	if ( n > before ) {

		const note = ( edit: Edit ): void => {

			if ( ! world.has( visit ) ) edit.make( '', visit );
			edit.set( visit, last, n );
			edit.set( visit, answer, told );

		};
		try {

			world.change( `came from ${ from }`, who, ( edit ) => {

				const brought = readPiece( piece ), left = world.has( away ) ? readPiece( ( JSON.parse( world.get( away, parcel ) ) as Parcel ).piece ) : null;
				if ( brought.root !== who || ! brought.things.every( ( [ id, inside ] ) => GIVEN.test( id ) && ( inside !== '' ) === ( id !== who ) ) ) throw new Error( 'this is not one person and what is with them' );
				if ( who.startsWith( `${ world.name }:` ) && ! left ) throw new Error( `'${ who }' did not leave from here` );
				const ours = new Set( world.vocabularies.map( ( v ) => v.name ).filter( ( v ) => ! shared.includes( v ) ) );
				takeIn( edit, brought, left, ( v ) => ! ours.has( v ) || trusted.includes( from ) );
				if ( left ) edit.remove( away );
				admit( edit, who, from );
				told = CAME;
				note( edit );

			} );

		} catch ( error ) {

			told = `refused: ${ ( error as Error ).message }`;
			world.change( `refused from ${ from }`, who, note );

		}

	}
	// ( what is told outside has to last )
	await world.kept();
	return seal( { from: to, to: from, ticket: n, who, told }, sign );

}

/** Hears how a journey ended: who was refused is where they were again. Gives why, or null when they came in. */
export async function settle( world: World, sealed: string, check: Check ): Promise<string | null> {

	const { from, ticket: n, who, told } = await open<Answer>( sealed, world, check ), away = awayOf( who );
	await world.bring( away );
	const came = told === CAME;
	// ( an answer may come twice, or after the next journey has begun )
	if ( ! world.has( away ) || world.get( away, ticket ) !== n || world.get( away, there ) ) return came ? null : told;
	const sent = JSON.parse( world.get( away, parcel ) ) as Parcel;
	if ( sent.to !== from ) throw new Error( `'${ who }' did not leave for '${ from }'` );
	if ( came ) world.change( `is in ${ from }`, who, ( edit ) => edit.set( away, there, true ) );
	else world.change( `back from ${ from }, ${ told }`, who, ( edit ) => { takeIn( edit, readPiece( sent.piece ), null, () => true ); edit.remove( away ); } );
	return came ? null : told;

}

/** Makes the things of a piece here, each fact as it was brought where its vocabulary is `believed`, and else as it was `before`. */
function takeIn( edit: Edit, brought: Piece, before: Piece | null, believed: ( vocabulary: string ) => boolean ): void {

	const inside = new Map( brought.things ), made = new Set<Id>( [ '' ] );
	const make = ( id: Id ): void => {

		if ( made.has( id ) ) return;
		make( inside.get( id )! );
		edit.make( inside.get( id )!, id );
		made.add( id );

	};
	for ( const id of inside.keys() ) make( id );
	const through: Record<string, string> = {};
	for ( const [ piece, takes ] of [ [ brought, believed ], [ before, ( v: string ) => ! believed( v ) ] ] as const ) for ( const [ name, those ] of piece?.facts ?? [] ) {

		// each vocabulary has gone through the conversions of where it is taken from
		if ( name === done.name ) { for ( const [ v, last ] of Object.entries( those[ 0 ][ 1 ] as Record<string, string> ) ) if ( takes( v ) ) through[ v ] = last; continue; }
		if ( ! takes( name.split( '.' )[ 0 ] ) || name.startsWith( 'state.' ) || name.startsWith( 'gate.' ) ) continue;
		for ( const [ id, value ] of those ) if ( inside.has( id ) ) edit.write( id, name, value );

	}
	if ( Object.keys( through ).length ) edit.set( brought.root, done, through ); else edit.clear( brought.root, done );
	edit.convert( brought.root );

}
