// What is heard, to look at ( key N, or `?sound` ): who sounds, from where and how loudly, what the ear is used to, and who makes way for whom. So one can see why something is not
// heard: it has no recording, it is too far off, something louder is on, or its group is turned down. The groups' volumes are set here too.
import { GROUPS, type Group, type Sounding } from '../../packages/sound/index.ts';
import type { Heard } from './Heard.ts';

const STYLE = `
.meter { position: fixed; top: 14px; right: 14px; width: 308px; max-height: calc( 100vh - 28px ); overflow: hidden; box-sizing: border-box; padding: 12px 14px; background: #0d1416d9; color: #dfe8e4; font: 500 12px/1.5 ui-sans-serif, system-ui, sans-serif; border-radius: 6px; }
.meter canvas { position: static; display: block; width: 280px; height: 150px; margin: 8px 0; }
.meter table { width: 100%; border-collapse: collapse; }
.meter td { padding: 1px 0; white-space: nowrap; }
.meter td + td { text-align: right; padding-left: 8px; font-variant-numeric: tabular-nums; }
.meter .rows { min-height: 252px; margin-top: 6px; }
.meter .quiet { color: #8fa09a; }
.meter .row { background: linear-gradient( #4f8f86, #4f8f86 ) no-repeat left bottom / 0 2px; }
.meter input { width: 92px; height: 12px; margin: 0; vertical-align: middle; accent-color: #7cc0b5; }
.meter .missing { color: #e0a070; white-space: normal; }
`;
/** how often it is written anew, seconds; how many rows; and the softest that has a bar, decibels under the loudest a speaker can give */
const ANEW = 0.1, ROWS = 14, SOFTEST = - 66;
const COLOURS: Readonly<Record<Group, string>> = { music: '#c9a5dd', ambience: '#7cc0b5', sounds: '#e8c27a', voices: '#f09a8a', interface: '#a9b4bf' };

const db = ( v: number ): string => v < - 99 ? '–' : v.toFixed( 0 );
/** how much of a bar a loudness fills, 0 to 1 */
const full = ( v: number ): number => Math.min( 1, Math.max( 0, 1 - v / SOFTEST ) );

export class Meter {

	private readonly box = document.createElement( 'div' );
	private readonly head = document.createElement( 'div' );
	private readonly round = document.createElement( 'canvas' );
	private readonly rows = document.createElement( 'div' );
	private readonly groups = new Map<Group, { row: HTMLTableRowElement; tells: HTMLTableCellElement; slide: HTMLInputElement }>();
	private last = - Infinity;

	constructor( private readonly heard: Heard, private on: boolean ) {

		const { box, head, round, rows } = this, table = document.createElement( 'table' );
		box.className = 'meter';
		rows.className = 'rows';
		[ round.width, round.height ] = [ 560, 300 ];
		for ( const g of GROUPS ) {

			const row = table.insertRow(), slide = Object.assign( document.createElement( 'input' ), { type: 'range', min: '0', max: '100', value: '100', ariaLabel: `${ g } volume` } );
			row.className = 'row';
			row.insertCell().textContent = g;
			row.cells[ 0 ].style.color = COLOURS[ g ];
			const tells = row.insertCell();
			row.insertCell().append( slide );
			slide.addEventListener( 'input', () => { if ( heard.hearing ) heard.hearing.volumes[ g ] = Number( slide.value ); } );
			// ( a key that is meant for the land does not move a slider )
			slide.addEventListener( 'change', () => slide.blur() );
			this.groups.set( g, { row, tells, slide } );

		}
		box.append( head, table, round, rows );
		box.hidden = ! on;
		document.head.append( Object.assign( document.createElement( 'style' ), { textContent: STYLE } ) );
		document.body.append( box );

	}

	turn(): void { this.on = ! this.on; this.box.hidden = ! this.on; }

	show(): void {

		if ( ! this.on ) return;
		const { heard: { hearing, speakers, missing }, head, groups, rows } = this;
		if ( ! hearing || ! speakers ) { head.textContent = 'Click the picture or press a key: a browser lets a page sound only after that.'; return; }
		if ( hearing.now < this.last + ANEW && hearing.now >= this.last ) return;
		this.last = hearing.now;
		const all = hearing.soundings.filter( ( one ) => one.from <= hearing.now ).sort( ( a, b ) => b.comes - a.comes ), out = speakers.metered( 'all' );
		head.innerHTML = `The world is at <b>${ db( hearing.loudness ) } dB</b>, the ear is used to <b>${ db( hearing.used ) }</b><br><span class="quiet">${ all.filter( ( one ) => one.heard ).length } of ${ all.length } played, out at ${ db( out.level ) } dB, peak ${ db( out.peak ) }</span>`;
		for ( const [ g, { row, tells, slide } ] of groups ) {

			const { level } = speakers.metered( g );
			// ( with the game's interface its own page sets them )
			slide.value = String( hearing.volumes[ g ] );
			row.style.backgroundSize = `${ 100 * full( level ) }% 2px`;
			tells.textContent = `${ db( level ) }   ${ hearing.groups[ g ] < - 0.5 || hearing.groups[ g ] > 0.5 ? `${ hearing.groups[ g ] > 0 ? '+' : '' }${ db( hearing.groups[ g ] ) }` : '' }`;

		}
		rows.replaceChildren( ...all.slice( 0, ROWS ).map( ( one ) => this.row( one ) ) );
		if ( missing.length ) rows.append( Object.assign( document.createElement( 'div' ), { className: 'missing', textContent: `No recording: ${ [ ...new Set( missing.map( ( take ) => take.replace( /-\d+$/, '' ) ) ) ].join( ', ' ) }` } ) );
		this.draw( all );

	}

	/** One that sounds: its name, how loud it is at the ear and how loud it is played. */
	private row( one: Sounding ): HTMLElement {

		const row = document.createElement( 'div' ), { heard, name, level, comes, sound: { group } } = one;
		row.className = heard ? 'row' : 'row quiet';
		row.style.cssText = `display: flex; justify-content: space-between; background-size: ${ heard ? 100 * full( comes ) : 0 }% 2px; font-variant-numeric: tabular-nums`;
		row.append( Object.assign( document.createElement( 'span' ), { textContent: name } ), Object.assign( document.createElement( 'span' ), { textContent: `${ group === 'music' || group === 'interface' ? '' : `${ db( level ) } dB → ` }${ heard ? db( comes ) : 'not heard' }` } ) );
		if ( heard ) ( row.firstChild as HTMLElement ).style.color = COLOURS[ group ];
		return row;

	}

	/** From where each comes, the way one looks at the top: in the middle what comes from all round. */
	private draw( all: readonly Sounding[] ): void {

		const { round } = this, pen = round.getContext( '2d' )!, { width, height } = round, r = height / 2 - 16, x = width / 2, y = height / 2;
		pen.clearRect( 0, 0, width, height );
		pen.strokeStyle = '#dfe8e430';
		pen.lineWidth = 2;
		pen.beginPath();
		pen.arc( x, y, r, 0, 2 * Math.PI );
		pen.moveTo( x, y - r - 12 );
		pen.lineTo( x, y - r + 8 );
		pen.stroke();
		for ( const one of all ) {

			if ( ! one.heard || ! one.at ) continue;
			const [ right, , behind ] = one.way, flat = Math.hypot( right, behind ) || 1, much = full( one.comes );
			pen.fillStyle = COLOURS[ one.sound.group ];
			pen.globalAlpha = 0.25 + 0.75 * much;
			pen.beginPath();
			pen.arc( x + right / flat * r * one.pointed, y + behind / flat * r * one.pointed, 4 + 16 * much, 0, 2 * Math.PI );
			pen.fill();

		}
		pen.globalAlpha = 1;

	}

}
