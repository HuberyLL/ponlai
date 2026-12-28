// Making one's own person: the pages a player shapes a face and a body on, with the person in sight beside them.
//
// Six pages, from the whole to what is worn: the face as a whole, its parts, the body, the skin, the hair, the
// clothes. A line is a slider or one of several, as on the settings' pages; what the lines set is a look
// (packages/render/people), which `Making` holds and draws. What there is to choose from comes with it, so
// a new hair in the lists needs only its word.
import type { Interface, Pen } from '../../packages/ui/index.ts';
import { amount, choice, page, say, when, words, type Choice, type Fact, type Option, type Saying } from '../../packages/ui/sentences.ts';
import { greyAt, type Part, type PersonLook, type PersonSex as Sex } from '../../packages/render/data.ts';
import { sealOf } from './keys.ts';
import { word, written } from './words.ts';

export const MAKING = [ 'face', 'features', 'body', 'skin', 'hair', 'clothes' ] as const;
export type MakingPage = typeof MAKING[ number ];

/** The person being made, and what they can be made of. */
export interface Making {
	readonly look: PersonLook;
	readonly page: MakingPage;
	open( page: MakingPage ): void;
	/** the look with something of it changed */
	change( to: Partial<PersonLook> ): void;
	/** another sex: everything else that there is of both stays */
	become( sex: Sex ): void;
	act( id: 'dice' | 'share' | 'reset' ): void;
	readonly lists: { faces: Record<Sex, string[]>; hairs: Record<Sex, string[]>; beards: string[]; wears: Record<Sex, string[]>; inks: string[]; lips: string[]; eyes: string[]; hues: string[]; dyes: string[]; ages: readonly [ number, number ] };
}

/** the sliders of each part of the face, and which part of the mix it is */
const FEATURES: readonly ( readonly [ Part, string, readonly string[] ] )[] = [
	[ 'eyes', 'eyes', [ 'eyesLarge', 'eyesOpen', 'eyesSlant', 'eyesApart', 'eyesHigh', 'eyesDeep' ] ],
	[ 'brow', 'brow', [ 'browHigh', 'browRidge', 'foreheadHigh', 'foreheadFull' ] ],
	[ 'nose', 'nose', [ 'noseBridge', 'noseBack', 'noseLong', 'noseTip', 'noseUp', 'noseWing' ] ],
	[ 'mouth', 'mouth', [ 'mouthWide', 'lipUpper', 'lipLower', 'mouthCorner', 'mouthHigh', 'mouthOut' ] ],
	[ 'jaw', 'cheeks', [ 'faceWide', 'cheekbone', 'cheek', 'jawWide', 'jawLow', 'chinLong', 'chinWide', 'chinOut' ] ],
	[ 'ears', 'ears', [ 'earsLarge', 'earsOut' ] ],
];
const FRAME = [ 'tall', 'leg', 'shoulder', 'hip', 'bone', 'neck' ], FLESH = [ 'fat', 'fit', 'waist', 'bust', 'arms', 'thighs', 'calves' ];
/** every slider there is, for dice */
export const SLIDERS = [ ...FEATURES.flatMap( ( [ , , of ] ) => of ), ...FRAME, ...FLESH ];

/** the keys of the foot, and those that turn the pages */
const FEET: Readonly<Record<string, string>> = { dice: 'KeyR', share: 'KeyC', reset: 'KeyX' }, TURNS = [ 'KeyQ', 'KeyE' ] as const;
const NAMES: Readonly<Record<string, string>> = { NumpadEnter: 'Enter', Equal: '=', Minus: '-', KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' };

function pagesOf( making: Making, foot: Choice ): readonly Saying[] {

	const { lists } = making, look = (): PersonLook => making.look, line = ( id: string ): string => word( `make.line.${ id }` ), called = ( id: string ): string => word( `make.choice.${ id }` );
	const section = ( id: string ): Fact => words( word( `make.section.${ id }` ), 'section' );
	/** a slider that goes both ways from its middle, and one from nothing to all */
	const both = ( id: string ): Fact => amount( line( id ), () => ( look().slides[ id ] ?? 0 ) * 50 + 50, { most: 100, step: 1, standard: 50, from: - 50, set: ( to ) => making.change( { slides: { ...look().slides, [ id ]: ( to - 50 ) / 50 } } ) } );
	const share = ( id: string, now: () => number, set: ( to: number ) => void, standard: number ): Fact => amount( line( id ), () => now() * 100, { most: 100, step: 1, standard: standard * 100, set: ( to ) => set( to / 100 ) } );
	const one = ( id: string, of: () => readonly Option[], chosen: () => string, pick: ( id: string ) => void ): Fact => choice( of, chosen, pick, { name: line( id ) } );
	const named = ( ids: readonly string[] ): Option[] => ids.map( ( id ) => ( { id, name: called( id ) } ) );
	const faces = (): Option[] => lists.faces[ look().sex ].map( ( id, k ) => ( { id, name: String( k + 1 ) } ) );
	const skin = ( id: keyof PersonLook[ 'skin' ], standard: number ): Fact => share( id, () => look().skin[ id ], ( to ) => making.change( { skin: { ...look().skin, [ id ]: to } } ), standard );
	const paint = ( id: 'lipsMuch' | 'cheeks' | 'lids' | 'line' ): Fact => share( id, () => look().paint[ id ], ( to ) => making.change( { paint: { ...look().paint, [ id ]: to } } ), 0 );
	const dye = ( id: string, k: 0 | 1 ): Fact => one( id, () => named( [ 'same', ...lists.dyes ] ), () => look().dyes?.[ k ] ?? 'same', ( to ) => {

		const now: [ string, string ] = [ ...look().dyes ?? [ 'hemp', 'indigo' ] ];
		now[ k ] = to;
		making.change( { dyes: to === 'same' ? null : now } );

	} );
	const part = ( of: Part ): Fact => one( 'of', () => [ { id: 'own', name: called( 'own' ) }, ...faces() ], () => look().parts[ of ] ?? 'own', ( to ) => {

		const { [ of ]: _, ...others } = look().parts;
		making.change( { parts: to === 'own' ? others : { ...others, [ of ]: to } } );

	} );
	const is = ( sex: Sex ) => (): boolean => look().sex === sex;

	const pages: Record<MakingPage, { of: Fact[]; only?: () => boolean }[]> = {
		face: [ { of: [
			section( 'who' ), one( 'sex', () => named( [ 'woman', 'man' ] ), () => look().sex, ( id ) => making.become( id as Sex ) ), one( 'face', faces, () => look().face, ( id ) => making.change( { face: id } ) ),
			amount( line( 'age' ), () => look().age - lists.ages[ 0 ], { most: lists.ages[ 1 ] - lists.ages[ 0 ], step: 1, standard: 25 - lists.ages[ 0 ], from: lists.ages[ 0 ], set: ( to ) => making.change( { age: to + lists.ages[ 0 ] } ) } ),
			section( 'mix' ), one( 'other', faces, () => look().other, ( id ) => making.change( { other: id, much: look().much || 0.5 } ) ), share( 'much', () => look().much, ( to ) => making.change( { much: to } ), 0 ),
			section( 'eyes' ), one( 'fold', () => [ 'fan', 'inner', 'none' ].map( ( id ) => ( { id, name: called( id === 'none' ? 'single' : id ) } ) ), () => look().fold, ( id ) => making.change( { fold: id as PersonLook[ 'fold' ] } ) ),
			one( 'eyes', () => named( lists.eyes ), () => look().eyes, ( id ) => making.change( { eyes: id } ) ),
		] } ],
		features: [ { of: FEATURES.flatMap( ( [ of, name, sliders ] ) => [ section( name ), part( of ), ...sliders.map( both ) ] ) } ],
		body: ( [ 'woman', 'man' ] as const ).map( ( sex ) => ( { only: is( sex ), of: [ section( 'frame' ), ...FRAME.map( both ), section( 'flesh' ), ...FLESH.filter( ( id ) => id !== 'bust' || sex === 'woman' ).map( both ) ] } ) ),
		skin: [ { of: [
			section( 'tone' ), skin( 'mel', 0.4 ), skin( 'blood', 0.5 ), skin( 'tan', 0.4 ), section( 'surface' ), skin( 'freckles', 0.2 ), skin( 'rough', 0.4 ), skin( 'oily', 0.4 ),
			one( 'moles', () => [ 'off', 'on' ].map( ( id ) => ( { id, name: word( `choice.${ id }` ) } ) ), () => look().moles ? 'on' : 'off', ( id ) => making.change( { moles: id === 'on' } ) ),
			section( 'paint' ), one( 'lips', () => named( lists.lips ), () => look().paint.lips, ( id ) => making.change( { paint: { ...look().paint, lips: id, lipsMuch: look().paint.lipsMuch || 0.6 } } ) ), ...( [ 'lipsMuch', 'cheeks', 'lids', 'line' ] as const ).map( paint ),
			section( 'ink' ), one( 'ink', () => named( [ 'none', ...lists.inks ] ), () => look().ink[ 0 ] ?? 'none', ( id ) => making.change( { ink: id === 'none' ? [] : [ id ] } ) ),
		] } ],
		hair: ( [ 'woman', 'man' ] as const ).map( ( sex ) => ( { only: is( sex ), of: [
			section( 'hair' ), one( 'hair', () => named( lists.hairs[ sex ] ), () => look().hair, ( id ) => making.change( { hair: id } ) ), one( 'hue', () => named( lists.hues ), () => look().hue, ( id ) => making.change( { hue: id } ) ),
			share( 'grey', () => look().grey ?? greyAt( look().age ), ( to ) => making.change( { grey: to } ), 0 ),
			...( sex === 'man' ? [ section( 'beard' ), one( 'beard', () => named( [ 'none', ...lists.beards ] ), () => look().beard ?? 'none', ( id ) => making.change( { beard: id === 'none' ? null : id } ) ) ] : [] ),
		] } ) ),
		clothes: [ { of: [ section( 'clothes' ), one( 'wear', () => lists.wears[ look().sex ].map( ( id, k ) => ( { id, name: String( k + 1 ) } ) ), () => look().wear, ( id ) => making.change( { wear: id } ) ), section( 'dyes' ), dye( 'cloth', 0 ), dye( 'figures', 1 ) ] } ],
	};
	const book = choice( MAKING.map( ( id ) => ( { id, name: word( `page.${ id }` ) } ) ), () => making.page, ( id ) => making.open( id as MakingPage ), { sort: 'pages', turns: [ () => sealOf( TURNS[ 0 ] ), () => sealOf( TURNS[ 1 ] ) ] } );
	return [
		say( book, when( () => true ), page( 'top', true ) ),
		...MAKING.flatMap( ( id ) => pages[ id ].map( ( { of, only } ) => say( of, when( () => making.page === id && ( only?.() ?? true ) ), page( 'left', true ) ) ) ),
		say( foot, when( () => true ), page( 'foot', true ) ),
	];

}

/** The pages with their keys, over whatever picture the page draws. */
export class MakingInterface {

	private readonly ui: Interface;
	private readonly making: Making;
	private readonly foot: Choice;

	constructor( ui: Interface, making: Making ) {

		this.ui = ui;
		this.making = making;
		this.foot = choice( Object.keys( FEET ).map( ( id ) => ( { id, name: word( `foot.${ id }` ), key: () => sealOf( FEET[ id ] ), ...( id === 'reset' ? { slow: 0.8 } : {} ) } ) ), () => null, ( id ) => making.act( id as 'dice' ), { sort: 'foot' } );
		ui.show( pagesOf( making, this.foot ) );

	}

	/** Everything it can say said once, out of sight, so that nothing has to be made ready later. */
	async rehearse( pen: Pen ): Promise<void> { await this.ui.rehearse( pen, written ); }

	/** A key went down or up, by its place on the keyboard. */
	key( code: string, down: boolean ): void {

		const { ui, making } = this, turn = ( TURNS as readonly string[] ).indexOf( code ), does = Object.keys( FEET ).find( ( id ) => FEET[ id ] === code );
		if ( ! down ) { ui.end(); ui.key( NAMES[ code ] ?? code, false ); return; }
		if ( turn >= 0 ) making.open( MAKING[ ( MAKING.indexOf( making.page ) + ( turn ? 1 : MAKING.length - 1 ) ) % MAKING.length ] );
		else if ( does ) ui.begin( this.foot, does );
		else ui.key( NAMES[ code ] ?? code );

	}

	/** Says once that something was done. */
	told( id: string ): void { this.ui.tell( word( `make.told.${ id }` ) ); }

}
