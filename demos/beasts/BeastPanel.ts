// The beasts' page's controls: who is followed, how it is steered, and what it is doing now.
//
// It is a developer's tool: its words are English and not the player's interface.
import GUI from 'lil-gui';
import { PACES, type BeastPace } from '../../packages/beasts/index.ts';

export interface BeastState { beast: string; byItself: boolean; pace: BeastPace; time: number }

const STYLE = `
#beast-readout { position: fixed; left: 14px; top: 12px; z-index: 5; color: #f2f2ee; font: 13px/1.5 ui-monospace, Menlo, monospace; text-shadow: 0 1px 2px #000a; pointer-events: none; white-space: pre; }
#beast-help { position: fixed; left: 14px; bottom: 12px; z-index: 5; color: #f2f2ee; font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; text-shadow: 0 1px 2px #000a; pointer-events: none; }
`;
const HELP = 'W A S D: steer it · E Q: up, down, for one that flies; down near the ground it lands · Shift: fast · 1 2 3: walk, trot, run · click: it goes there, a bird to stand · drag: look round · wheel: nearer · Tab: the next beast · Space: it goes by itself again';

export class BeastPanel {

	private readonly readout: HTMLElement;
	private last = '';
	private readonly gui: GUI;

	constructor( readonly state: BeastState, beasts: readonly string[], hooks: { follow( name: string ): void }, shown: boolean ) {

		document.head.append( Object.assign( document.createElement( 'style' ), { textContent: STYLE } ) );
		this.readout = Object.assign( document.createElement( 'div' ), { id: 'beast-readout' } );
		document.body.append( this.readout );
		if ( shown ) document.body.append( Object.assign( document.createElement( 'div' ), { id: 'beast-help', textContent: HELP } ) );
		this.gui = new GUI( { title: 'Beasts' } );
		this.gui.add( state, 'beast', [ ...beasts ] ).name( 'follow' ).listen().onChange( hooks.follow );
		this.gui.add( state, 'byItself' ).name( 'goes by itself' ).listen();
		this.gui.add( state, 'pace', [ ...PACES ] ).name( 'pace when steered' ).listen();
		this.gui.add( state, 'time', 0.1, 1, 0.05 ).name( 'slow motion' );
		if ( ! shown ) this.gui.hide();

	}

	show( text: string ): void {

		if ( text === this.last ) return;
		this.last = text;
		this.readout.textContent = text;

	}

}
