// The beasts' page's controls: who is followed, how it is steered, and what it is doing now.
//
// It is a developer's tool: its words are English and not the player's interface.
import GUI, { type Controller } from 'lil-gui';
import { PACES, type BeastPace } from '../../packages/beasts/index.ts';
import type { Blow } from './Bout.ts';

export interface BeastState { beast: string; byItself: boolean; pace: BeastPace; time: number }

const STYLE = `
#beast-readout { position: fixed; left: 14px; top: 12px; z-index: 5; color: #f2f2ee; font: 13px/1.5 ui-monospace, Menlo, monospace; text-shadow: 0 1px 2px #000a; pointer-events: none; white-space: pre; }
#beast-help { position: fixed; left: 14px; bottom: 12px; z-index: 5; color: #f2f2ee; font: 13px/1.5 ui-sans-serif, system-ui, sans-serif; text-shadow: 0 1px 2px #000a; pointer-events: none; }
`;
const HELP = 'W A S D: steer it · E Q: up, down, for one that flies; down near the ground it lands · Shift: fast · 1 2 3: walk, trot, run · click: it goes there, a bird to stand · drag: look round · wheel: nearer · J K L: its three spells at the nearest · H: what it does to whoever is right before it · U: it gives way · O: it guards itself · I: it is struck · F: the two fight by themselves · Tab: the next beast · Space: it goes by itself again';

export class BeastPanel {

	private readonly readout: HTMLElement;
	private last = '';
	private readonly gui: GUI;
	private readonly blows: Controller[];

	constructor( readonly state: BeastState, beasts: readonly string[], private readonly hooks: { follow( name: string ): void; strikes( blow: Blow ): void; fights(): void; /** what its spells and the last of its moves are called */ moves(): readonly string[] }, shown: boolean ) {

		document.head.append( Object.assign( document.createElement( 'style' ), { textContent: STYLE } ) );
		this.readout = Object.assign( document.createElement( 'div' ), { id: 'beast-readout' } );
		document.body.append( this.readout );
		if ( shown ) document.body.append( Object.assign( document.createElement( 'div' ), { id: 'beast-help', textContent: HELP } ) );
		this.gui = new GUI( { title: 'Beasts' } );
		this.gui.add( state, 'beast', [ ...beasts ] ).name( 'follow' ).listen().onChange( hooks.follow );
		this.gui.add( state, 'byItself' ).name( 'goes by itself' ).listen();
		this.gui.add( state, 'pace', [ ...PACES ] ).name( 'pace when steered' ).listen();
		this.gui.add( state, 'time', 0.1, 1, 0.05 ).name( 'slow motion' );
		const fights = this.gui.addFolder( 'Fights' ), blow = ( blow: Blow, name: string ): Controller => fights.add( { strikes: () => hooks.strikes( blow ) }, 'strikes' ).name( name );
		this.blows = ( [ 0, 1, 2, 3 ] as const ).map( ( n ) => blow( n, '' ) );
		blow( 'slips', 'gives way (U)' );
		blow( 'wards', 'guards itself (O)' );
		blow( 'reels', 'is struck (I)' );
		fights.add( hooks, 'fights' ).name( 'two by themselves (F)' );
		if ( ! shown ) this.gui.hide();

	}

	show( text: string ): void {

		const { blows, hooks } = this;
		hooks.moves().forEach( ( does, n ) => { const name = `${ does } (${ 'JKLH'[ n ] })`; if ( blows[ n ]._name !== name ) blows[ n ].name( name ); } );
		if ( text === this.last ) return;
		this.last = text;
		this.readout.textContent = text;

	}

}
