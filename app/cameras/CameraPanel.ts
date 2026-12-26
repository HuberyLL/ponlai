// The camera page's buttons and sliders: which view is on, the film's moves, and the numbers of the shot.
//
// It is a developer's tool: its words are English and not the player's interface.
import GUI from 'lil-gui';
import type { Shot } from '../../packages/camera/index.ts';

export interface Choice { key: string; name: string; label: string }

export interface PanelHooks {
	views: readonly Choice[];
	moves: readonly Choice[];
	choose( name: string ): void;
	/** the shot whose numbers the sliders set, as the page holds it */
	shot(): Shot;
	/** a number was set by hand */
	changed(): void;
	options: { mouseLook: boolean; round: boolean; unrest: number; turnRate: number };
	setMouseLook( on: boolean ): void;
	/** false in the test mode */
	shown: boolean;
}

const STYLE = `
#camera-bar { position: fixed; left: 50%; bottom: 14px; translate: -50%; width: max-content; max-width: 96vw; z-index: 5; display: flex; flex-direction: column; align-items: center; gap: 6px; font: 13px/1.3 ui-sans-serif, system-ui, sans-serif; color: #f2f2ee; }
#camera-bar .row { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; }
#camera-bar button { font: inherit; color: inherit; background: #10181bb0; border: 1px solid #fff3; border-radius: 6px; padding: 5px 10px; cursor: pointer; white-space: nowrap; }
#camera-bar button:hover { background: #24343ac0; }
#camera-bar button.on { background: #e9e4d4; color: #14201f; border-color: #e9e4d4; }
#camera-bar button b { opacity: 0.6; font-weight: 600; margin-right: 5px; }
#camera-help { text-shadow: 0 1px 2px #000c; text-align: center; max-width: 86vw; }
`;

export class CameraPanel {

	private readonly hooks: PanelHooks;
	private readonly buttons = new Map<string, HTMLButtonElement>();
	private readonly help: HTMLElement;
	private readonly gui: GUI;
	private numbers: GUI | null = null;

	constructor( hooks: PanelHooks ) {

		this.hooks = hooks;
		document.head.append( Object.assign( document.createElement( 'style' ), { textContent: STYLE } ) );
		const bar = Object.assign( document.createElement( 'div' ), { id: 'camera-bar' } );
		this.help = Object.assign( document.createElement( 'div' ), { id: 'camera-help' } );
		bar.append( this.help );
		for ( const choices of [ hooks.views, hooks.moves ] ) {

			const row = Object.assign( document.createElement( 'div' ), { className: 'row' } );
			for ( const { key, name, label } of choices ) {

				const button = document.createElement( 'button' );
				button.append( Object.assign( document.createElement( 'b' ), { textContent: key } ), label );
				// (a button that keeps the focus would take the keys)
				button.addEventListener( 'click', () => { button.blur(); hooks.choose( name ); } );
				this.buttons.set( name, button );
				row.append( button );

			}
			bar.append( row );

		}
		document.body.append( bar );
		this.gui = new GUI( { title: 'Camera' } );
		const { options } = hooks;
		this.gui.add( options, 'round' ).name( 'walk the round alone (R)' ).listen();
		this.gui.add( options, 'mouseLook' ).name( 'mouse look (M, Esc)' ).listen().onChange( ( on: boolean ) => hooks.setMouseLook( on ) );
		this.gui.add( options, 'turnRate', 0.8, 6, 0.1 ).name( 'turn per drag' );
		if ( ! hooks.shown ) { bar.style.display = 'none'; this.gui.hide(); }

	}

	/** Shows which view is on, how it is worked, and its numbers. */
	show( name: string, help: string ): void {

		for ( const [ of, button ] of this.buttons ) button.classList.toggle( 'on', of === name );
		this.help.textContent = help;
		this.numbers?.destroy();
		const shot = this.hooks.shot(), folder = this.numbers = this.gui.addFolder( `shot: ${ shot.name }` ), changed = () => this.hooks.changed();
		const row = ( of: object, key: string, label: string, low: number, high: number, step: number ) => {

			const v = ( of as Record<string, unknown> )[ key ];
			if ( typeof v === 'number' ) folder.add( of as Record<string, number>, key, low, high, step ).name( label ).onChange( changed );
			// (a number that changes with the zoom: at the farthest and at the nearest)
			else if ( v && typeof v === 'object' && 'far' in v ) for ( const end of [ 'far', 'near' ] ) folder.add( v as Record<string, number>, end, low, high, step ).name( `${ label }, ${ end }` ).onChange( changed );

		};
		row( shot, 'fov', 'lens (degrees)', 10, 100, 1 );
		row( shot, 'size', `size (${ shot.unit ?? 'heights' })`, 0, shot.unit === 'metres' ? 40 : 8, 0.05 );
		row( shot, 'opening', 'lens open (m)', 0, 0.12, 0.005 );
		row( shot, 'point', 'height on the subject', 0, 1.2, 0.01 );
		row( shot, 'pitch', 'looks down', - 30, 85, 1 );
		row( shot, 'yaw', 'turned from its facing', - 180, 180, 1 );
		row( shot, 'x', 'place across', - 0.9, 0.9, 0.02 );
		row( shot, 'y', 'place up', - 0.9, 0.9, 0.02 );
		if ( shot.follow ) for ( const [ key, label ] of [ [ 'along', 'follows over the ground (s)' ], [ 'rise', 'follows up and down (s)' ], [ 'turn', 'follows turns (s)' ] ] ) row( shot.follow, key, label, 0, 2, 0.02 );
		row( shot, 'sway', 'unrest of the hand', 0, 0.03, 0.001 );
		row( shot, 'arrive', 'arrives in (s)', 0.1, 4, 0.1 );

	}

}
