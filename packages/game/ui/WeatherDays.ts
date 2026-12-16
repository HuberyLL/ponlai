import { level, stroke, upright, type Point } from './Brush.ts';
import { attr, css, el, flag, svgEl, text } from './dom.ts';
import { InkPath } from './InkPath.ts';
import { iconSvg, setIcon } from './Icons.ts';
import { nightness, weatherIcon, weatherKind } from './data/weather.ts';
import { airWords } from './data/explain.ts';
import { PALETTE } from './Palette.ts';
import { onLanguage, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';
import { Veil } from './Veil.ts';

// Two days' weather, opened from the weather at the top centre: the air as one brushed curve.
//
// Two days' weather (docs/design/ui.md, Weather forecast), opened by the pointer on the weather at
// the top centre: today and tomorrow, midnight to midnight, as one brushed curve of the air's
// temperature, thick by day and thin by night. The hours gone by are faint, a drop stands at now;
// each day's lowest and highest are written where they fall, and the weather of every sixth hour to
// come stands in a row beneath. Under it one line says what such air means for people.
//
// The numbers are the rules' (Game.dayCurve, dayAir, forecast), so they are what then happens.
// It draws when it opens and each game quarter hour while open.

const DAY = 268, W = DAY * 2, TOP = 46, TALL = 74, SKY = 150, H = 178, EVERY = 6, MARKS = 48 / EVERY;
const DELAY = 120, GRACE = 160;

export class WeatherDays {

	private readonly root: HTMLElement;
	private readonly body: HTMLElement;
	private readonly veil: Veil;
	private readonly shared: UiShared;
	private readonly curve: InkPath;
	private readonly now: SVGGElement;
	private readonly notes: HTMLElement;
	private readonly marks: SVGSVGElement[] = [];
	private readonly line: HTMLElement;
	private open = false;
	private timer = 0;
	private drawn = '';

	constructor( parent: Element, from: HTMLElement, shared: UiShared ) {

		this.shared = shared;
		const root = this.root = el( 'div', 'pl-days', parent );
		this.veil = new Veil( root, 'deep', 56 );
		const body = this.body = el( 'div', 'body', root );
		const svg = svgEl( 'svg', { class: 'curve pl-sh', width: W, height: H, viewBox: `0 0 ${ W } ${ H }`, 'aria-hidden': 'true' }, body );
		svgEl( 'path', { d: upright( DAY, 12, H - 8, 1.6, 0.6, { entry: 0.2, exit: 0.4 } ), fill: PALETTE.gao, opacity: 0.4 }, svg );
		this.curve = new InkPath( svg, { colour: PALETTE.gao }, 71, 0.3 );
		this.now = svgEl( 'g', { fill: PALETTE.jingbai }, svg );
		svgEl( 'circle', { r: 4.4 }, this.now );
		this.notes = el( 'div', 'notes', body );
		for ( let i = 0; i < MARKS; i ++ ) this.marks.push( body.appendChild( iconSvg( 'sun', 22, 'turn pl-sh' ) ) );
		const under = svgEl( 'svg', { class: 'under', width: W, height: 6, viewBox: `0 0 ${ W } 6`, 'aria-hidden': 'true' }, body );
		svgEl( 'path', { d: level( 2, W * 0.6, 3, 1.2, 0.6, { entry: 0.1, exit: 0.6 } ), fill: PALETTE.gao, opacity: 0.3 }, under );
		this.line = el( 'p', '', body );
		for ( const e of [ from, body ] ) {

			e.addEventListener( 'pointerenter', () => this.turn( true ) );
			e.addEventListener( 'pointerleave', () => this.turn( false ) );

		}
		onLanguage( () => {

			this.drawn = '';

		} );

	}

	private turn( on: boolean ): void {

		clearTimeout( this.timer );
		this.timer = window.setTimeout( () => {

			this.open = on;
			flag( this.root, 'in', on );

		}, on ? DELAY : GRACE );

	}

	/** Per frame, at game hour `hour` (since day one's midnight). */
	update( hour: number ): void {

		if ( ! this.open ) return;
		const { game } = this.shared, today = Math.floor( hour / 24 ), key = `${ Math.floor( hour * 4 ) }|${ today }`;
		if ( key === this.drawn ) return;
		this.drawn = key;
		const days = [ 0, 1 ].map( ( d ) => ( { curve: game.dayCurve( today + d ), air: game.dayAir( today + d ) } ) );
		const all = days.flatMap( ( d, i ) => ( d.curve ?? [] ).map( ( s ) => ( { x: ( i + s.hour / 24 ) * DAY, hour: i * 24 + s.hour, air: s.air } ) ) );
		const low = Math.min( ...all.map( ( s ) => s.air ) ), high = Math.max( ...all.map( ( s ) => s.air ) );
		const y = ( air: number ) => TOP + TALL * ( 1 - ( air - low ) / Math.max( high - low, 1 ) );
		const points: Point[] = [], widths: number[] = [];
		for ( const s of all ) {

			if ( points.length > 0 && s.x <= points[ points.length - 1 ].x ) continue;
			points.push( { x: Math.min( Math.max( s.x, 1 ), W - 1 ), y: y( s.air ) } );
			const end = Math.min( 1, 0.15 + s.x / 24, 0.1 + ( W - s.x ) / 60 );
			widths.push( ( 1.5 + 2.4 * ( 1 - nightness( s.hour ) ) ) * end );

		}
		// (the rules' curve has corners, where the sun rises and the sky turns; a brush rounds them)
		const soft = ( v: readonly number[] ) => v.map( ( _, i ) => {

			let sum = 0, all = 0;
			for ( let d = - 4; d <= 4; d ++ ) {

				const g = Math.exp( - d * d / 5 );
				sum += g * v[ Math.min( Math.max( i + d, 0 ), v.length - 1 ) ];
				all += g;

			}
			return sum / all;

		} );
		const ys = soft( points.map( ( p ) => p.y ) ), ws = soft( widths );
		points.forEach( ( p, i ) => {

			p.y = ys[ i ];
			widths[ i ] = ws[ i ];

		} );
		const into = hour - today * 24, gone = into / 48;
		this.curve.setPaint( { colour: PALETTE.gao, gradient: { x1: 0, x2: W, stops: [ [ 0, 0.3 ], [ Math.max( gone - 0.004, 0 ), 0.38 ], [ Math.min( gone + 0.004, 1 ), 1 ], [ 1, 0.8 ] ] } } );
		this.curve.set( stroke( points, widths, { entry: 0, exit: 0 } ) );
		attr( this.now, 'transform', `translate(${ ( gone * W ).toFixed( 1 ) } ${ y( game.air() ).toFixed( 1 ) })` );
		// the days' names, and the lowest and highest where they fall
		this.notes.textContent = '';
		const note = ( className: string, x: number, at: number, words: string ) => {

			const e = el( 'span', className, this.notes, words );
			e.style.left = `${ x.toFixed( 1 ) }px`;
			e.style.top = `${ at.toFixed( 1 ) }px`;

		};
		const inside = ( x: number ) => Math.min( Math.max( x, 14 ), W - 14 );
		days.forEach( ( d, i ) => {

			note( 'day pl-title', i * DAY + ( i ? 14 : 0 ), 6, t( i ? 'air.tomorrow' : 'air.today' ) );
			if ( ! d.air ) return;
			note( 'air pl-num', inside( ( i + d.air.lowAt / 24 ) * DAY ), y( d.air.low ) + 8, t( 'air.now', { air: Math.round( d.air.low ) } ) );
			note( 'air pl-num', inside( ( i + d.air.highAt / 24 ) * DAY ), y( d.air.high ) - 27, t( 'air.now', { air: Math.round( d.air.high ) } ) );

		} );
		// the sky at every sixth hour, in a row under the curve
		const turns = game.forecast( 48 );
		this.marks.forEach( ( mark, i ) => {

			const at = today * 24 + 3 + i * EVERY;
			let kind = weatherKind( turns[ 0 ]?.from ?? game.weatherNow().shown );
			for ( const turn of turns ) if ( hour + turn.at + turn.duration / 2 <= at ) kind = weatherKind( turn.to );
			setIcon( mark, weatherIcon( kind, at % 24 ) );
			css( mark, 'opacity', at < hour ? '0' : '1' );
			css( mark, 'transform', `translate(${ ( ( at - today * 24 ) / 48 * W - 11 ).toFixed( 1 ) }px,${ SKY }px)` );

		} );
		text( this.line, airWords( game.air() ) );
		this.veil.set( 4, 22, W - 4, this.body.offsetHeight - 6, 1 );

	}

}
