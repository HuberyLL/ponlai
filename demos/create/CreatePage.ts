// The page where a person is made: the person stands on open ground in the light of an afternoon, and beside them
// lie the pages they are made on (game/interface/create.ts). A drag beside the page turns them, the
// wheel from their face to all of them.
//
// What is made is a look (packages/render/people), a few names and small numbers. The browser keeps the
// last one, `person` in the address brings one, and the code under the page hands it on.
import * as THREE from 'three/webgpu';
import { PersonMaker } from '../../packages/render/index.ts';
import type { PersonLook, PersonSex as Sex } from '../../packages/render/data.ts';
import type { InterfaceDevice } from '../../packages/ui/index.ts';
import { People, plainWorld } from '../../packages/world/index.ts';
import { AGES, BEARDS, DYES, EYES, FACES, HAIRS, HUES, INKS, LIPS, PALETTE, WEARS, codeOf, dealtLook, firstLook, lookOfCode } from '../../game/content/index.ts';
import { MAKING, MakingInterface, SLIDERS, type Making, type MakingPage } from '../../game/interface/index.ts';
import { settings } from '../AppSettings.ts';
import { failed, openPage } from '../stage/page.ts';
import { Cover } from './Cover.ts';
import { Portrait } from './Portrait.ts';

/** the ground's height (m), and the hour: the sun of the afternoon stands a third of the way up, as a portrait's lamp does */
const LEVEL = 2, HOUR = 15, KEPT = 'ponlai.person';
/** where the camera stands, round from the south toward the east (radians): the sun is behind it and 45 degrees to its left, the side they turn their face to */
const FROM = - 13 * Math.PI / 180;
/** what of the picture's width the page takes */
const PAGE = 0.58;
/** where each page looks from: round from straight ahead, and from the face (0) to all of them (1) */
const VIEWS: Record<MakingPage, readonly [ number, number ]> = { face: [ 0.35, 0 ], features: [ 0.35, 0 ], body: [ 0.4, 1 ], skin: [ 0.3, 0.2 ], hair: [ 0.6, 0.18 ], clothes: [ 0.4, 1 ] };

/** What was made, page by page, and what is drawn of it. */
class Bench implements Making {

	look: PersonLook;
	page: MakingPage = 'face';
	readonly lists = { faces: FACES, hairs: HAIRS, beards: BEARDS, wears: WEARS, inks: INKS, lips: LIPS, eyes: EYES, hues: HUES, dyes: DYES, ages: AGES };
	told: ( id: string ) => void = () => {};
	private readonly changed: () => void;
	private readonly turned: () => void;

	constructor( look: PersonLook, changed: () => void, turned: () => void ) {

		this.look = look;
		this.changed = changed;
		this.turned = turned;

	}

	open( page: MakingPage ): void { if ( page === this.page ) return; this.page = page; this.turned(); }

	change( to: Partial<PersonLook> ): void { this.look = { ...this.look, ...to }; this.changed(); }

	become( sex: Sex ): void {

		if ( sex === this.look.sex ) return;
		const { face, other, much, parts, fold, hair, beard, wear, dyes, sex: _, ...both } = this.look;
		this.change( { ...firstLook( sex ), ...both } );

	}

	act( id: 'dice' | 'share' | 'reset' ): void {

		if ( id === 'dice' ) this.change( dealtLook( this.look.sex, crypto.getRandomValues( new Uint32Array( 1 ) )[ 0 ], SLIDERS ) );
		else if ( id === 'reset' ) this.change( firstLook( this.look.sex ) );
		else void navigator.clipboard.writeText( codeOf( this.look ) ).then( () => this.told( 'share' ) );

	}

}

export async function startCreatePage(): Promise<void> {

	const asked = settings.get( 'person' ), first = ( asked ? lookOfCode( asked ) : lookOfCode( localStorage.getItem( KEPT ) ?? '' ) ) ?? firstLook( 'woman' );
	const files = PersonMaker.read( first ).catch( ( e: Error ) => failed( new Error( `${ e.message }: tools/people/creator.py makes the files of this page` ) ) );
	const { stage: { kit, canvas, format }, world, look, shows } = await openPage( { hour: HOUR, weather: 'clear' }, ( kit, sky, upscaler ) => plainWorld( kit, { level: LEVEL }, sky, upscaler ) );
	let people!: People;
	const maker = new PersonMaker( await files, PALETTE, first, ( ...all ) => people = new People( kit, world, ...all ) ), stand = new THREE.Group(), portrait = new Portrait( look, stand, FROM );
	world.guests.push( people );
	stand.position.y = LEVEL;
	stand.add( maker.group );
	const bench = new Bench( first, () => {

		void maker.set( bench.look );
		if ( ! asked ) localStorage.setItem( KEPT, codeOf( bench.look ) );

	}, () => { [ portrait.wanted.turn, portrait.wanted.far ] = VIEWS[ bench.page ]; portrait.wanted.lift = 0; } );
	const page = settings.get( 'making' ) as MakingPage | null;
	if ( page && MAKING.includes( page ) ) bench.page = page;
	const [ turn, far ] = VIEWS[ bench.page ];
	Object.assign( portrait.wanted, { turn: Number( settings.get( 'round' ) ?? turn * 180 / Math.PI ) * Math.PI / 180, far: Number( settings.get( 'afar' ) ?? far ) } );
	portrait.settle();

	// ( one goes on looking at them while the page's time stands )
	const step = ( _dt: number, went: number ): void => {

		const { eye: { centre: [ a, b ] }, ahead, height } = maker.numbers;
		portrait.step( went, [ ( a[ 1 ] + b[ 1 ] ) / 2 - 0.02, ( a[ 2 ] + b[ 2 ] ) / 2 - 0.05 ], height, canvas.clientWidth / Math.max( canvas.clientHeight, 1 ) );
		stand.updateMatrixWorld( true );
		maker.look( portrait.gaze( new THREE.Vector3( ...a ).add( new THREE.Vector3( ...b ) ).multiplyScalar( 0.5 ), ahead ) );

	};
	const cover = new Cover( kit.device as object as InterfaceDevice, format, canvas ), pages = new MakingInterface( cover.ui, bench );
	bench.told = ( id ) => pages.told( id );
	cover.pen.clear( 1600, 900 );
	await pages.rehearse( cover.pen );
	cover.listen( { key: ( code, down ) => pages.key( code, down ), drag: ( x, y ) => portrait.drag( x, y ), wheel: ( by ) => portrait.zoom( by * 1.6 ) }, PAGE );
	shows( { step, over: ( to, went, shown ) => cover.draw( shown, to, went ), handles: { making: { bench, maker, portrait, cover } } } );

}
