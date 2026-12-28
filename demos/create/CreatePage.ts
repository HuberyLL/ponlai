// The page where a person is made: the person stands on open ground in the light of an afternoon, and beside them
// lie the pages they are made on (game/interface/create.ts). A drag beside the page turns them, the
// wheel from their face to all of them.
//
// What is made is a look (packages/render/people), a few names and small numbers. The browser keeps the
// last one, `person` in the address brings one, and the code under the page hands it on.
import * as THREE from 'three/webgpu';
import { startScene, bakeRainCollision, createMovingShadows, defaultPlant, neutralFields, neutralLattice, placeVegetation, PersonMaker, inTheMaking, Vegetation, type RenderParts, type SceneContent } from '../../packages/render/index.ts';
import type { PersonLook, PersonSex as Sex } from '../../packages/render/data.ts';
import { browserHost } from '../../packages/render/browser.ts';
import { gpuDevice } from '../../packages/render/detail/index.ts';
import type { Look } from '../../packages/render/setup.ts';
import type { InterfaceDevice } from '../../packages/ui/index.ts';
import { AGES, BEARDS, DYES, EYES, FACES, HAIRS, HUES, INKS, LIPS, PALETTE, WEARS, codeOf, dealtLook, firstLook, lookOfCode } from '../../game/content/index.ts';
import { MAKING, MakingInterface, SLIDERS, type Making, type MakingPage } from '../../game/interface/index.ts';
import { settings } from '../AppSettings.ts';
import { groundDisc, surface } from '../scenes/TestScene.ts';
import { Cover } from './Cover.ts';
import { Portrait } from './Portrait.ts';

const LEVEL = 2, SAND: [ number, number, number ] = [ 0.42, 0.35, 0.26 ], KEPT = 'ponlai.person';
/** where the camera stands, round from the south toward the west: the sun of the afternoon is behind it and to one side */
const FROM = 60 * Math.PI / 180;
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

export async function startCreatePage( look: Look ): Promise<void> {

	const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: document.getElementById( 'loading' ) } );
	const asked = settings.get( 'person' ), first = ( asked ? lookOfCode( asked ) : lookOfCode( localStorage.getItem( KEPT ) ?? '' ) ) ?? firstLook( 'woman' );
	const files = PersonMaker.read( first ), stand = new THREE.Group(), world = new THREE.Group();
	stand.position.y = LEVEL;
	files.catch( ( e: Error ) => { document.querySelector( '#loading span' )!.textContent = `${ e.message }: tools/people/creator.py makes the files of this page`; } );
	let maker: PersonMaker | null = null, parts!: RenderParts, portrait!: Portrait, cover!: Cover, pages!: MakingInterface, neutral!: ReturnType<typeof neutralFields>, drawn = - 1, last = 0;
	const bench = new Bench( first, () => {

		void maker!.set( bench.look );
		if ( ! asked ) localStorage.setItem( KEPT, codeOf( bench.look ) );

	}, () => { [ portrait.wanted.turn, portrait.wanted.far ] = VIEWS[ bench.page ]; portrait.wanted.lift = 0; } );
	const page = settings.get( 'making' ) as MakingPage | null;
	if ( page && MAKING.includes( page ) ) bench.page = page;

	const look_ = ( dt: number ): void => {

		// (till somebody is there, where one of common height would be)
		if ( maker === null ) { portrait.step( dt, [ 1.52, 0.03 ], 1.66 ); return; }
		const { eye: { centre: [ a, b ] }, ahead, height } = maker.numbers;
		portrait.step( dt, [ ( a[ 1 ] + b[ 1 ] ) / 2 - 0.02, ( a[ 2 ] + b[ 2 ] ) / 2 - 0.05 ], height );
		stand.updateMatrixWorld();
		maker.look( portrait.gaze( new THREE.Vector3( ...a ).add( new THREE.Vector3( ...b ) ).multiplyScalar( 0.5 ), ahead ) );

	};
	const content: SceneContent = {
		afterSky( { render } ) {

			parts = render;
			portrait = new Portrait( render.camera, stand, FROM );
			const [ turn, far ] = VIEWS[ bench.page ];
			Object.assign( portrait.wanted, { turn: Number( settings.get( 'round' ) ?? turn * 180 / Math.PI ) * Math.PI / 180, far: Number( settings.get( 'afar' ) ?? far ) } );
			portrait.settle();
			look_( 0 );

		},
		afterLight: ( { render } ) => createMovingShadows( render, { low: LEVEL, high: LEVEL + 2.4, top: LEVEL + 2.4 } ),
		passes: () => ( { rainCeiling: LEVEL + 8, extraPasses: [] } ),
		ground( { shared } ) {

			neutral = neutralFields( { half: 64, shore: - 1000, floor: LEVEL, xform: shared.shoreXform.value } );
			return { fields: neutral.fields, shoreData: neutral.shoreData };

		},
		async afterGround( { render } ) {

			maker = new PersonMaker( await files, PALETTE, first, inTheMaking );
			stand.add( maker.group );
			world.add( groundDisc( LEVEL, surface( 'ground', SAND ) ), stand );
			render.scene.add( world );
			world.updateMatrixWorld( true );

		},
		ambient: () => ( { ambientData: neutralLattice( { ground: LEVEL, albedo: SAND } ), world: { group: world } } ),
		afterAmbient( { render, shared } ) {

			const vegetation = new Vegetation( ( sites, kindName ) => defaultPlant( shared, sites, kindName ) ), ground = [ world.children[ 0 ] ];
			placeVegetation( render, vegetation, { ground } );
			render.sunShadow.setCasters( new THREE.Box3( new THREE.Vector3( - 1, LEVEL, - 1 ), new THREE.Vector3( 1, LEVEL + 2.4, 1 ) ) );
			bakeRainCollision( render, vegetation, { ground, area: neutral.bounds } );

		},
		water: () => ( { fields: neutral.fields, landBox: { x0: - 1, z0: - 1, x1: 1, z1: 1 } } ),
		async afterWater( { render, sizing } ) {

			render.water!.mesh.visible = false;
			sizing.resize();
			cover = new Cover( gpuDevice<InterfaceDevice>( render.renderer ), render.renderer.domElement );
			pages = new MakingInterface( cover.ui, bench );
			bench.told = ( id ) => pages.told( id );
			cover.pen.clear( 1600, 900 );
			await pages.rehearse( cover.pen );

		},
		frame: () => ( { weatherEffects: { rain: false, wetness: false }, content: () => ( { afterDay( _time, _dt, rawDt ) { look_( rawDt ); } } ) } ),
		// (the interface lies over the picture of the same frame; a frame that drew none leaves the last)
		wrapLoop: ( body ) => ( time ) => {

			body( time );
			const { frame } = parts.renderer.info, dt = last ? Math.min( ( time - last ) / 1000, 0.05 ) : 1 / 60;
			if ( frame === drawn ) return;
			drawn = frame;
			last = time;
			cover.draw( dt );

		},
		onRevealed: () => cover.listen( { key: ( code, down ) => pages.key( code, down ), drag: ( x, y ) => portrait.drag( x, y ), wheel: ( by ) => portrait.zoom( by * 1.6 ) }, PAGE ),
		handles: () => ( { handles: () => ( { making: { bench, maker, portrait, cover } } ) } ),
	};
	await startScene( host, { look, defaults: { hour: 15, dayLength: 2880, weather: 'clear', parkedWeather: true }, dynamicScale: false }, content );

}
