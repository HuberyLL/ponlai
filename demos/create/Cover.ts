// The interface over a finished picture: its letters and pen, and the mouse and the keys, which it hears
// before the page does.
import { Interface, InterfaceSheet, Letters, Pen, type InterfaceDevice } from '../../packages/ui/index.ts';
import { lookOf } from '../../game/interface/index.ts';
import { Settings } from '../../game/interface/data.ts';
import 'lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css';
import '@fontsource/ma-shan-zheng/400.css';
import { DEFAULT_QUALITY, PICTURE_GRAPHICS, createGraphics } from '../../packages/render/setup.ts';

type Target = Parameters<InterfaceSheet[ 'draw' ]>[ 0 ];
/** how many units high the picture is to the interface */
const HIGH = 900;

export interface Hands { key( code: string, down: boolean ): void; /** a drag beside the page, in shares of the picture's height */ drag( x: number, y: number ): void; wheel( by: number ): void }

export class Cover {

	readonly ui = new Interface( lookOf( new Settings( createGraphics( [ PICTURE_GRAPHICS ] ), DEFAULT_QUALITY ) ) );
	readonly pen: Pen;
	private readonly letters = new Letters( document.fonts );
	private readonly sheet: InterfaceSheet;
	private lived = 0;

	/** `canvas`: where the picture and this are shown, by the same card, in this `format`. */
	constructor( device: InterfaceDevice, format: string, private readonly canvas: HTMLCanvasElement ) {

		this.sheet = new InterfaceSheet( device, format );
		this.pen = new Pen( this.letters );

	}

	/** Draws the finished picture and the interface over it. */
	draw( picture: object, to: object, dt: number ): void {

		const { canvas, pen, letters, ui, sheet } = this;
		this.lived += dt;
		letters.turn();
		pen.clear( canvas.width, canvas.height, ui.size );
		ui.frame( dt, pen );
		sheet.over( picture as Parameters<InterfaceSheet[ 'over' ]>[ 0 ] );
		sheet.draw( to as Target, pen, letters, this.lived );

	}

	/** Takes the mouse and the keys up. `page`: how much of the picture's width is the page's; what is done beside it is the hands'. */
	listen( hands: Hands, page: number ): void {

		const { canvas, ui } = this, unit = () => HIGH / innerHeight, down = new Set<string>();
		let from: { x: number; y: number } | null = null;
		// (the head and the foot of the page go right across)
		const beside = ( e: MouseEvent ) => e.clientX > innerWidth * page && e.clientY > innerHeight * 0.12 && e.clientY < innerHeight * 0.9;
		canvas.style.touchAction = 'none';
		canvas.addEventListener( 'pointermove', ( e ) => {

			if ( from ) { hands.drag( ( e.clientX - from.x ) / innerHeight, ( e.clientY - from.y ) / innerHeight ); from = { x: e.clientX, y: e.clientY }; }
			ui.move( e.clientX * unit(), e.clientY * unit() );

		} );
		canvas.addEventListener( 'pointerdown', ( e ) => {

			canvas.setPointerCapture( e.pointerId );
			ui.move( e.clientX * unit(), e.clientY * unit() );
			if ( beside( e ) || e.button !== 0 ) from = { x: e.clientX, y: e.clientY }; else ui.press();

		} );
		const up = (): void => { if ( from ) from = null; else ui.release(); };
		canvas.addEventListener( 'pointerup', up );
		canvas.addEventListener( 'pointercancel', up );
		canvas.addEventListener( 'contextmenu', ( e ) => e.preventDefault() );
		canvas.addEventListener( 'wheel', ( e ) => {

			e.preventDefault();
			const by = e.deltaY * ( e.deltaMode ? 16 : 1 );
			if ( beside( e ) || ! ui.wheel( by * unit() ) ) hands.wheel( by / innerHeight );

		}, { passive: false } );
		addEventListener( 'keydown', ( e ) => {

			if ( e.metaKey || e.ctrlKey || /^F\d+$/.test( e.code ) ) return;
			e.preventDefault();
			if ( e.repeat && ! e.code.startsWith( 'Arrow' ) ) return;
			down.add( e.code );
			hands.key( e.code, true );

		} );
		addEventListener( 'keyup', ( e ) => { if ( down.delete( e.code ) ) hands.key( e.code, false ); } );
		addEventListener( 'blur', () => { for ( const code of down ) hands.key( code, false ); down.clear(); } );

	}

}
