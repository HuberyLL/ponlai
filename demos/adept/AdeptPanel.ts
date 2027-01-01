// The adepts' page's words and switches: what the keys do, what the body is at, and how the one across fights.
//
// It is a developer's tool: its words are English and not the player's interface.
import GUI from 'lil-gui';

export const PEOPLE = [ 'the man', 'the woman' ] as const;
export const RIVALS = [ 'fights', 'fences', 'stands about' ] as const;
export const HANDS = [ 'as is their way', 'at the sides', 'folded before', 'one on the back', 'both on the back', 'one back, one at the belt', 'two fingers up' ] as const;
/** `faces`: the two face whoever looks on, instead of the way they look; `keys`: what the keys do is told as he plays, too */
export interface AdeptState { faces: boolean; you: typeof PEOPLE[ number ]; rival: typeof RIVALS[ number ]; hands: typeof HANDS[ number ]; time: number; far: number; turnRate: number; keys: boolean }

const STYLE = `
#adept-page { position: fixed; inset: 0; z-index: 5; pointer-events: none; color: #f2f2ee; font: 13px/1.6 ui-sans-serif, system-ui, sans-serif; text-shadow: 0 1px 2px #000c; }
#adept-page .readout { position: absolute; left: 16px; top: 12px; font-family: ui-monospace, Menlo, monospace; white-space: pre; }
#adept-page .keys { position: absolute; left: 16px; bottom: 14px; display: grid; grid-template-columns: auto auto; gap: 0 12px; }
#adept-page .keys b { font-weight: 600; text-align: right; opacity: 0.75; }
#adept-page .aim { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -3px; border-radius: 50%; background: #fff; opacity: 0.75; box-shadow: 0 0 3px #000; }
#adept-page .aim.on { background: #ffb060; opacity: 1; scale: 1.7; }
#adept-page .aim.keeps { width: 13px; height: 13px; margin: -8px; background: none; border: 1.5px solid #ffb060; scale: 1; }
#adept-page .start { position: absolute; left: 50%; top: 62%; translate: -50%; padding: 8px 16px; border-radius: 8px; background: #10181bb8; font-size: 15px; }
#adept-page .hidden { display: none; }
`;
const KEYS: readonly ( readonly [ string, string ] )[] = [
	[ 'W A S D', 'go' ], [ 'Shift', 'slip out of the way, the way one goes, and back without one; held: on at a run, and in the air as fast as one can' ], [ 'Z', 'at leisure, or not' ], [ 'Space / C', 'a leap, and held: into the air / down, land' ], [ 'F', 'on and off the sword' ],
	[ 'left button', 'strike, one after another; on the way or in the air, cast; held: draw a greater one together' ], [ 'right button', 'hold up a guard; at the last moment it sends back what comes' ], [ 'Tab', 'keep the other in sight, or not' ],
	[ 'T', 'take the sword into the hand, and put it away: the left button cuts with it, one cut after another, and thrusts at a run; held: a heavy cut' ], [ '7 8 9 0 -', 'great spells: pressed out · struck down · thrown up · planted · heaved' ],
	[ 'N M', 'kick · sweep' ], [ 'J K', 'duck · bend back under it' ],
	[ '1 – 6', 'palm · from the sky · twelve swords · the bell · swords round one · a sweep' ], [ 'X', 'sit down, and mend' ],
	[ 'E B V', 'greet · bow · show the way' ], [ 'G R', 'gather from the ground · swallow a pill' ], [ 'Q', 'how he stands, one after another: arms folded, waiting, thinking, looking at something, ready, hurt, on one knee' ], [ 'P', 'the other one fights in the air, fences on the ground, or stands about' ], [ 'wheel', 'nearer, farther' ], [ 'H', 'keep this in sight, or not' ],
];

const element = ( name: string, text = '' ) => Object.assign( document.createElement( 'div' ), { className: name, textContent: text } );

export class AdeptPanel {

	private readonly readout = element( 'readout' );
	private readonly keys = element( 'keys' );
	private readonly aim = element( 'aim' );
	private readonly start = element( 'start', 'Click to take over the mouse · Esc gives it back' );
	private last = '';
	/** What it says is what is so, after a key changed that. */
	readonly follows: () => void;

	constructor( readonly state: AdeptState, hooks: { you(): void; hands(): void; hurt(): void; again(): void }, shown: boolean ) {

		document.head.append( Object.assign( document.createElement( 'style' ), { textContent: STYLE } ) );
		const page = Object.assign( document.createElement( 'div' ), { id: 'adept-page' } );
		for ( const [ key, does ] of KEYS ) this.keys.append( Object.assign( document.createElement( 'b' ), { textContent: key } ), Object.assign( document.createElement( 'span' ), { textContent: does } ) );
		page.append( this.readout, this.keys, this.aim, this.start );
		document.body.append( page );
		const gui = new GUI( { title: 'Adepts' } );
		gui.add( state, 'you', [ ...PEOPLE ] ).name( 'you are' ).onChange( hooks.you );
		const rival = gui.add( state, 'rival', [ ...RIVALS ] ).name( 'the other one' );
		const far = gui.add( state, 'far', 0.4, 2.4, 0.05 ).name( 'how far off the view is' );
		this.follows = () => { rival.updateDisplay(); far.updateDisplay(); };
		gui.add( state, 'hands', [ ...HANDS ] ).name( 'idle hands' ).onChange( hooks.hands );
		gui.add( state, 'faces' ).name( 'seen from before' );
		gui.add( state, 'time', 0.1, 1, 0.05 ).name( 'slow motion' );
		gui.add( state, 'turnRate', 0.8, 5, 0.1 ).name( 'mouse speed' );
		gui.add( hooks, 'hurt' ).name( 'be badly hurt' );
		gui.add( hooks, 'again' ).name( 'begin again' );
		gui.close();
		if ( ! shown ) gui.hide();

	}

	/** `on`: what he aims at is the other. `keeps`: where in the picture that is, while the view keeps it in sight (shares of its width and its height) */
	show( text: string, locked: boolean, on: boolean, keeps: readonly [ number, number ] | null ): void {

		this.start.classList.toggle( 'hidden', locked );
		this.aim.classList.toggle( 'hidden', ! locked );
		this.aim.classList.toggle( 'on', on );
		this.aim.classList.toggle( 'keeps', keeps !== null );
		this.aim.style.left = `${ ( keeps?.[ 0 ] ?? 0.5 ) * 100 }%`;
		this.aim.style.top = `${ ( keeps?.[ 1 ] ?? 0.5 ) * 100 }%`;
		// (who plays wants to see what he does)
		this.keys.classList.toggle( 'hidden', locked && ! this.state.keys );
		if ( text === this.last ) return;
		this.last = text;
		this.readout.textContent = text;

	}

}
