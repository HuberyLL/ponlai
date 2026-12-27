// The pages one opens while the world waits: the bag, the map, and a trade; and what is said over the
// world while one talks or builds.
import { acts, aim, all, amount, choice, entry, on, over, page, rim, say, thing, when, words, type KeyAct, type Choice, type Key, type Option, type Saying } from '../../packages/ui/sentences.ts';
import type { Gain, Item, Play } from './Play.ts';
import { word } from './words.ts';

/** What the pages need of the interface they are part of. */
export interface Desk {
	play: Play;
	/** which page lies open */
	open(): string | null;
	/** the place the pointer is on, or what is carried came from; else the one chosen last */
	at(): string | null;
	/** the foot of a page, and the names of the pages at its head */
	foot( of: () => readonly Option[], pick: ( id: string ) => void ): Choice;
	head(): Choice;
}

const lies = ( play: Play, id: string ) => { const it = play.lies( id ); return it && thing( it.name, it.picture, { count: it.count } ); };
const slot = ( play: Play, id: string, o: Partial<Option> = {} ): Option => ( { id, name: '', holds: () => lies( play, id ), takes: ( from ) => play.closed( from, id ), ...o } );

/** A thing told in full. */
function told( of: () => Item | null, note: ( it: Item ) => string ) {

	return [ thing( () => of()?.name ?? '', () => of()?.picture ?? '', { sort: 'shown' } ), words( () => of()?.name ?? '', 'name' ), words( () => { const it = of(); return it ? note( it ) : ''; }, 'aside' ), words( () => of()?.about ?? '' ) ];

}
const heavy = ( it: Item ) => `${ it.kind }　${ word( 'thing.weight' ) } ${ it.weight.toFixed( 1 ) }`;

export function bag( desk: Desk ): readonly Saying[] {

	const { play } = desk, there = when( () => desk.open() === 'bag' ), { worn, pack, quick } = play.places;
	let chosen: string | null = null;
	// once chooses it, again puts it to its use
	const pick = ( id: string ) => { if ( chosen === id && play.useOf( id ) ) play.use( id ); chosen = id; }, put = ( to: string, from: string ) => { play.move( from, to ); chosen = to; }, field = ( of: readonly Option[], sort = '' ) => choice( of, () => chosen, pick, { put, sort } );
	const at = () => desk.at() ?? chosen, it = () => play.lies( at() ?? '' );
	const gain = ( of: Gain, most: number, name = of as string ) => amount( word( `body.${ name }` ), () => play.gain( of, null ), { most, would: () => play.gain( of, at() ) } );
	const does = (): readonly Option[] => { const id = at(), use = id && play.lies( id ) ? play.useOf( id ) : null; return [ ...( use ? [ { id: 'use', name: word( `foot.${ use }` ) } ] : [] ), ...( id && play.lies( id ) ? [ { id: 'drop', name: word( 'foot.drop' ) } ] : [] ), { id: 'back', name: word( 'foot.back' ) } ]; };
	return [
		say( desk.head(), there, page( 'top' ) ),
		say( field( worn.map( ( w ) => slot( play, w.id, { name: w.name } ) ) ), there, page( 'left' ) ),
		say( [ gain( 'health', 100 ), gain( 'food', 100 ), gain( 'harm', 60 ), gain( 'guard', 40 ) ], there, page( 'left' ) ),
		say( field( pack.map( ( id ) => slot( play, id ) ) ), there, page( 'middle' ) ),
		say( field( quick.map( ( id, i ) => slot( play, id, { key: { text: String( i + 1 ) } } ) ), 'quick' ), there, page( 'middle' ) ),
		say( amount( word( 'body.burden' ), () => play.burden.now, { most: () => play.burden.most, sort: 'burden' } ), there, page( 'middle' ) ),
		say( told( it, heavy ), there, page( 'right' ) ),
		say( desk.foot( does, ( id ) => { const from = at(); if ( from && id === 'use' ) play.use( from ); if ( from && id === 'drop' ) play.drop( from ); } ), there, page( 'foot' ) ),
	];

}

export function map( desk: Desk ): readonly Saying[] {

	const { play } = desk, there = when( () => desk.open() === 'map' );
	let chosen: string | null = null;
	const sites = choice( () => play.sites.map( ( s ): Option => ( { id: s.id, name: s.name, picture: s.picture, at: s.at } ) ), () => play.goal?.id ?? null, ( id ) => { chosen = id; play.setGoal( play.goal?.id === id ? null : id ); }, { land: play.land } );
	const it = () => play.sites.find( ( s ) => s.id === ( desk.at() ?? chosen ?? play.goal?.id ) ), away = ( at: readonly [ number, number ] ) => `${ Math.round( Math.hypot( at[ 0 ] - play.at[ 0 ], at[ 1 ] - play.at[ 1 ] ) ) } ${ word( 'own.metres' ) }`;
	return [
		say( desk.head(), there, page( 'top' ) ),
		say( sites, there, page( 'whole' ) ),
		say( [ words( () => it()?.name ?? ( play.goal ? word( 'map.flag' ) : '' ), 'name' ), words( () => { const s = it(), flag = play.goal; return s ? `${ s.kind }　${ away( s.at ) }` : flag ? away( flag.at ) : ''; }, 'aside' ), words( () => it()?.about ?? '' ) ], there, page( 'right' ) ),
		say( desk.foot( () => [ ...( play.goal ? [ { id: 'unaim', name: word( 'foot.unaim' ) } ] : [] ), { id: 'back', name: word( 'foot.back' ) } ], ( id ) => { if ( id === 'unaim' ) play.setGoal( null ); } ), there, page( 'foot' ) ),
	];

}

export function trade( desk: Desk ): readonly Saying[] {

	const { play } = desk, now = () => play.trade!, there = when( () => play.trade !== null ), { pack } = play.places;
	let last: string | null = null;
	const at = () => last = desk.at() ?? last, it = () => play.lies( at() ?? '' ), put = ( to: string, from: string ) => play.move( from, to );
	const field = ( of: () => readonly string[] ) => choice( () => play.trade ? of().map( ( id ) => slot( play, id ) ) : [], () => null, ( id ) => play.use( id ), { put } );
	return [
		say( words( word( 'page.trade' ), 'name' ), there, page( 'top' ) ),
		say( field( () => pack.slice( 0, 20 ) ), there, page( 'left' ) ),
		say( [ words( word( 'trade.give' ), 'aside' ), field( () => now().give ) ], there, page( 'left' ) ),
		say( words( () => play.trade?.thinks ?? '', 'speech', { by: () => play.trade?.by ?? '' } ), there, page( 'middle' ) ),
		say( amount( '', () => play.trade?.given ?? 0, { against: () => play.trade?.asked ?? 0, most: 200 } ), there, page( 'middle' ) ),
		say( choice( [ { id: 'deal', name: word( 'trade.deal' ), slow: 0.6, barred: () => play.trade?.barred ?? null } ], () => null, () => now().deal(), { sort: 'act' } ), there, page( 'middle' ) ),
		say( told( it, ( i ) => i.worth === undefined ? i.kind : `${ i.kind }　${ word( 'trade.worth' ) } ${ i.worth }` ).slice( 1 ), there, page( 'middle' ) ),
		say( field( () => now().theirs ), there, page( 'right' ) ),
		say( [ words( word( 'trade.take' ), 'aside' ), field( () => now().take ) ], there, page( 'right' ) ),
		say( desk.foot( () => [ { id: 'back', name: word( 'foot.leave' ) } ], () => {} ), there, page( 'foot' ) ),
	];

}

/** What the player is writing: null while they are not. */
export interface Writing { text: string; caret: number }

export function talk( desk: Desk, writing: () => Writing | null, begin: () => void, number: ( i: number ) => Key ): { sayings: readonly Saying[]; answers: Choice; offers: () => readonly Option[] } {

	const { play } = desk, there = when( () => play.talk !== null && play.trade === null ), now = () => play.talk!;
	const offers = (): readonly Option[] => {

		if ( ! play.talk ) return [];
		const own = [ ...now().offers.map( ( o ) => ( { id: o.id, name: o.says, note: o.note, barred: o.barred ? () => o.barred! : undefined } ) ), { id: ' say', name: word( 'talk.say' ) }, { id: ' leave', name: word( 'talk.leave' ) } ];
		return own.map( ( o, i ) => ( { ...o, key: number( i ) } ) );

	};
	const answers = choice( offers, () => null, ( id ) => { if ( id === ' say' ) begin(); else if ( id === ' leave' ) now().leave(); else now().answer( id ); } );
	return { answers, offers, sayings: [
		// (what is written stands under what was said to it)
		say( entry( () => writing()?.text ?? '', () => writing()?.caret ?? 0, word( 'talk.hint' ) ), all( there, when( () => writing() !== null ) ), rim( 'bottom' ) ),
		say( words( () => play.talk?.says ?? '', 'speech', { by: () => play.talk?.by ?? '', coming: () => play.talk?.thinks ?? false } ), there, rim( 'bottom' ) ),
		say( answers, all( there, when( () => writing() === null && ! now().thinks ) ), rim( 'right' ) ),
	] };

}

export function building( desk: Desk, does: () => readonly KeyAct[], turns: Choice[ 'turns' ] ): readonly Saying[] {

	const { play } = desk, now = () => play.building!, there = when( () => play.building !== null ), nowhere = { x: 0, y: 0, r: 0, ahead: false };
	const kinds = choice( () => ( play.building?.kinds ?? [] ).map( ( k ) => ( { id: k.id, name: k.name } ) ), () => play.building?.kind ?? null, ( id ) => now().setKind( id ), { sort: 'pages', turns } );
	const parts = choice( () => ( play.building?.parts ?? [] ).map( ( p, i ): Option => ( { id: p.id, name: p.name, picture: p.picture, key: { text: String( i + 1 ) }, costs: p.costs.map( ( c ) => thing( c.name, c.picture, { count: c.have, of: c.of } ) ) } ) ), () => play.building?.part ?? null, ( id ) => now().setPart( id ) );
	return [
		say( acts( does ), there, rim( 'bottom' ) ),
		say( parts, there, rim( 'bottom' ) ),
		say( kinds, there, rim( 'bottom' ) ),
		say( aim( () => play.building?.spread ?? 1, () => play.building?.barred === null ), there, on( () => play.building?.spot() ?? nowhere ) ),
		say( words( () => play.building?.barred ?? '' ), all( there, when( () => ( play.building?.barred ?? null ) !== null ) ), over( () => play.building?.spot() ?? nowhere ) ),
	];

}
