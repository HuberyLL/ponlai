import type { Game } from '../Game.ts';
import { uprightStroke } from './Brush.ts';
import { clockWords } from './clock.ts';
import { iconSvg, setIcon } from './Icons.ts';
import type { WeatherName } from '../../render/weather.ts';
import { nightness, weatherIcon, weatherKind } from './data/weather.ts';
import type { WeatherKind } from './data/weather.ts';
import { attr, css, el, svgEl, text } from './dom.ts';
import { InkPath } from './InkPath.ts';
import { onLanguage, t as words } from './i18n/i18n.ts';
import { PALETTE } from './Palette.ts';
import type { UiShared } from './Shared.ts';
import { WeatherDays } from './WeatherDays.ts';

// The weather at the top of the screen: now, large, and the hours ahead as a forecast shows them.
//
// The weather at the top centre (docs/design/ui.md, Weather forecast): the weather now as one live
// icon in parts with the air's temperature, then the hours ahead, every third hour of the day as a
// column of its own: the hour, the weather then and the air then. The pointer on it opens two
// days' weather (WeatherDays.ts).
//
// - The live icon is the sun (or moon), a cloud and a cloud behind, each part's weight, place and
//   size blended from the kinds of the front under way (data/weather.ts `live`): a cloud slides in and
//   the sun shrinks behind it through a mask; at sunset the sun sinks and the moon rises. Its small
//   motions (the rays turning, the cloud drifting) follow the game's clock, so a paused game holds
//   it still and a paused page's frame is still.
// - As an hour comes, its column leaves at the left, the others move up and a new one enters at the
//   right. What a column says is the rules' weather read ahead (Game.forecast, Game.dayCurve), read
//   again each game minute, so it is the weather that then comes, before a save and after its load.
//
// Rules: it writes only what changed; its label for screen readers says the weather now and at each
// hour shown.

/** the hours between two columns, how many stand, and the room of each */
const STEP = 3, SHOWN = 5, GAP = 54;
// the columns kept: those that stand, the one that left and the one to come
const CELLS = SHOWN + 2;
const DIVIDER = uprightStroke( 3, 1, 43, 2, 0.6 );
const smooth = ( a: number, b: number, x: number ) => {

	const k = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return k * k * ( 3 - 2 * k );

};
const f2 = ( v: number ) => v.toFixed( 2 );

// the live icon's parts: rays and a ring for the sun, the moon's crescent,
// the cloud's line and its base, and the faint cloud behind
const RAYS = 'M24.8 16 Q26.6 17.15 28.4 16 Q26.6 14.85 24.8 16 Z M22.22 22.22 Q22.62 24.37 24.77 24.77 Q24.37 22.62 22.22 22.22 Z M16 24.8 Q14.85 26.6 16 28.4 Q17.15 26.6 16 24.8 Z M9.78 22.22 Q7.63 22.62 7.23 24.77 Q9.38 24.37 9.78 22.22 Z M7.2 16 Q5.4 14.85 3.6 16 Q5.4 17.15 7.2 16 Z M9.78 9.78 Q9.38 7.63 7.23 7.23 Q7.63 9.38 9.78 9.78 Z M16 7.2 Q17.15 5.4 16 3.6 Q14.85 5.4 16 7.2 Z M22.22 9.78 Q24.37 9.38 24.77 7.23 Q22.62 7.63 22.22 9.78 Z';
const CORE = 'M16 9.4 a6.6 6.6 0 1 0 0.01 0 Z M16.5 11 a4.8 4.8 0 1 0 0.01 0 Z';
const MOON = 'M23.46 19.6 A9.2 9.2 0 1 1 14.04 6.85 A8 8 0 0 0 23.46 19.6 Z';
const CLOUD_LINE = 'M5.6 16.6 C2.8 16.2 3.2 11.8 6.5 12 C6.5 7.5 12.5 6.5 14 10 C15.5 5 23.5 5.5 23.5 11 C27.3 10.6 28.8 15.6 26 16.6';
const CLOUD_BASE = 'M4.6 16.4 C11 19.3 20 19.1 27 16.2 C20 18 11 18.2 4.6 16.4 Z';
const CLOUD_FILL = 'M5.6 16.6 C2.8 16.2 3.2 11.8 6.5 12 C6.5 7.5 12.5 6.5 14 10 C15.5 5 23.5 5.5 23.5 11 C27.3 10.6 28.8 15.6 26 16.6 C20 18.6 11 18.8 5.6 16.6 Z';
const BACK = 'M14.6 12.3 C15 8.6 20.4 7.6 21.9 10.6 C23.8 8.5 28.9 9.5 28.6 13.7';

let masks = 0;

const degrees = ( air: number ) => words( 'air.now', { air: Math.round( air ) } );

interface Cell { root: HTMLElement; hour: HTMLElement; icon: SVGSVGElement; air: HTMLElement }

export class Forecast {

	readonly root: HTMLElement;
	private readonly sun: SVGGElement;
	private readonly rays: SVGGElement;
	private readonly core: SVGPathElement;
	private readonly moon: SVGGElement;
	private readonly moonFace: SVGPathElement;
	private readonly back: SVGGElement;
	private readonly backDrift: SVGGElement;
	private readonly cloud: SVGGElement;
	private readonly cloudDrift: SVGGElement;
	private readonly cut: SVGGElement;
	private readonly air: HTMLElement;
	private readonly days: WeatherDays;
	private readonly cells: Cell[] = [];
	private readAt = NaN;

	constructor( parent: Element, shared: UiShared ) {

		const root = this.root = el( 'div', 'pl-sky', parent );
		root.setAttribute( 'role', 'img' );
		const live = svgEl( 'svg', { class: 'live pl-sh', viewBox: '0 0 32 32', 'aria-hidden': 'true' }, root );
		const id = `pl-wx${ masks ++ }`;
		const mask = svgEl( 'mask', { id, maskUnits: 'userSpaceOnUse', x: - 10, y: - 10, width: 52, height: 52 }, svgEl( 'defs', {}, live ) );
		svgEl( 'rect', { x: - 10, y: - 10, width: 52, height: 52, fill: '#fff' }, mask );
		// the cloud cuts the light behind it, a little wider than itself
		this.cut = svgEl( 'g', { opacity: 0 }, mask );
		svgEl( 'path', { d: CLOUD_FILL, fill: '#000', stroke: '#000', 'stroke-width': 3.4, 'stroke-linejoin': 'round' }, this.cut );
		const lit = svgEl( 'g', { mask: `url(#${ id })` }, live );
		this.sun = svgEl( 'g', {}, lit );
		this.rays = svgEl( 'g', {}, this.sun );
		svgEl( 'path', { d: RAYS, fill: 'currentColor' }, this.rays );
		this.core = svgEl( 'path', { d: CORE, fill: 'currentColor', 'fill-rule': 'evenodd' }, this.sun );
		this.moon = svgEl( 'g', { opacity: 0 }, lit );
		this.moonFace = svgEl( 'path', { d: MOON, fill: 'currentColor' }, this.moon );
		this.back = svgEl( 'g', { opacity: 0 }, live );
		this.backDrift = svgEl( 'g', {}, this.back );
		svgEl( 'path', { d: BACK, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.7 }, this.backDrift );
		this.cloud = svgEl( 'g', { opacity: 0 }, live );
		this.cloudDrift = svgEl( 'g', {}, this.cloud );
		svgEl( 'path', { d: CLOUD_LINE, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, this.cloudDrift );
		svgEl( 'path', { d: CLOUD_BASE, fill: 'currentColor' }, this.cloudDrift );
		this.air = el( 'span', 'air pl-num', root );
		const divider = svgEl( 'svg', { class: 'pl-divider pl-sh', width: 6, height: 44, viewBox: '0 0 6 44', 'aria-hidden': 'true' }, root );
		divider.style.opacity = '0.6';
		new InkPath( divider, { colour: PALETTE.gao }, 12 ).set( DIVIDER );
		const hours = el( 'div', 'hours', root );
		css( hours, 'width', `${ SHOWN * GAP }px` );
		for ( let i = 0; i < CELLS; i ++ ) {

			const cell = el( 'div', 'cell', hours );
			css( cell, 'width', `${ GAP }px` );
			this.cells.push( { root: cell, hour: el( 'span', 'hour pl-num', cell ), icon: cell.appendChild( iconSvg( 'sun', 24, 'pl-sh' ) ), air: el( 'span', 'then pl-num', cell ) } );

		}
		this.days = new WeatherDays( parent, root, shared );
		// (the hours are written as they are read: a change of language reads them again)
		onLanguage( () => {

			this.readAt = NaN;

		} );

	}

	/** Per frame: the weather at game hour `t` (hours since day one's midnight). */
	update( game: Game, t: number ): void {

		const now = game.weatherNow();
		this.drawLive( this.weights( now.from, now.to, now.progress ), nightness( t ), t );
		// the hours ahead, read again each game minute (and at once after a jump of the clock)
		if ( ! ( Math.abs( t - this.readAt ) < 1 / 60 ) ) {

			this.readAt = t;
			this.read( game, t, weatherKind( now.shown ) );

		}
		text( this.air, degrees( game.air() ) );
		this.days.update( t );

	}

	// Writes the columns: hour `k * STEP` (since day one's midnight) has the cell k modulo CELLS, so
	// a column keeps its element while it moves up.
	private read( game: Game, t: number, now: WeatherKind ): void {

		const first = Math.floor( t / STEP ) + 1, format = game.settings.choice( 'clock' ), turns = game.forecast( ( SHOWN + 2 ) * STEP );
		const curves = new Map<number, ReturnType<Game[ 'dayCurve' ]>>(), said: string[] = [];
		for ( let i = 0; i < CELLS; i ++ ) {

			const at = i - 1, k = first + at, cell = this.cells[ ( k % CELLS + CELLS ) % CELLS ];
			css( cell.root, 'transform', `translateX(${ at * GAP }px)` );
			css( cell.root, 'opacity', at >= 0 && at < SHOWN ? '1' : '0' );
			// (the one that left goes as it stood)
			if ( at < 0 ) continue;
			const hour = k * STEP, day = Math.floor( hour / 24 ), of = hour - day * 24;
			let kind = turns.length > 0 ? weatherKind( turns[ 0 ].from ) : now;
			for ( const turn of turns ) if ( t + turn.at + turn.duration / 2 <= hour ) kind = weatherKind( turn.to );
			if ( ! curves.has( day ) ) curves.set( day, game.dayCurve( day, 1 ) );
			const air = curves.get( day )?.[ of ]?.air;
			text( cell.hour, clockWords( of, 0, format ).digits );
			setIcon( cell.icon, weatherIcon( kind, of ) );
			text( cell.air, air === undefined ? '' : degrees( air ) );
			if ( at < SHOWN && air !== undefined ) said.push( words( 'weather.at', { hour: of, kind: kind.name, air: Math.round( air ) } ) );

		}
		attr( this.root, 'aria-label', words( 'weather.label', { now: now.name, air: Math.round( game.air() ), hours: said.join( words( 'list.then' ) ) } ) );

	}

	// The kinds of the front under way as weights summing to one (eased across the front).
	private weights( from: WeatherName, to: WeatherName, progress: number ): Map<WeatherKind, number> {

		const w = new Map<WeatherKind, number>(), q = smooth( 0, 1, progress );
		const add = ( kind: WeatherKind, a: number ) => w.set( kind, ( w.get( kind ) ?? 0 ) + a );
		add( weatherKind( from ), 1 - q );
		add( weatherKind( to ), q );
		return w;

	}

	// The live icon's parts from the kinds' weights and the night factor n; `t` (game hours) drives
	// its small motions.
	private drawLive( weights: Map<WeatherKind, number>, n: number, t: number ): void {

		let day = 0, night = 0, coverDay = 0, coverNight = 0, cloud = 0, cx = 0, cy = 0, size = 0, back = 0;
		for ( const [ kind, w ] of weights ) {

			const live = kind.live, toNight = kind.night ? n : 0;
			day += w * live.light * ( 1 - toNight );
			night += w * live.light * toNight;
			coverDay += w * live.light * live.cover * ( 1 - toNight );
			coverNight += w * live.light * live.cover * toNight;
			back += w * live.back;
			if ( live.cloud ) {

				cloud += w;
				cx += w * live.cloud[ 0 ];
				cy += w * live.cloud[ 1 ];
				size += w * live.cloud[ 2 ];

			}

		}
		const kS = day > 0 ? coverDay / day : 0, kM = night > 0 ? coverNight / night : 0;
		// the sun shrinks toward the upper left as cloud takes the sky and sinks a little at sunset;
		// the moon the other way
		const sS = 1 - 0.4 * kS, sx = 16 - 6 * kS, sy = 16 - 6.4 * kS + 5 * n;
		const sM = 1 - 0.46 * kM, mx = 15 - 5 * kM, my = 16 - 7 * kM + 5 * ( 1 - n );
		if ( cloud > 0.001 ) {

			cx /= cloud;
			cy /= cloud;
			size /= cloud;

		} else {

			cx = 2;
			cy = 7;
			size = 1;

		}
		cloud = Math.min( cloud, 1 );
		// a cloud coming or going drifts in from the right or out to it
		cx += ( 1 - cloud ) * 7;
		const cloudAt = `translate(${ f2( cx ) } ${ f2( cy ) }) scale(${ f2( size ) })`;
		attr( this.sun, 'opacity', f2( day ) );
		attr( this.sun, 'transform', `translate(${ f2( sx - 16 * sS ) } ${ f2( sy - 16 * sS ) }) scale(${ f2( sS ) })` );
		attr( this.moon, 'opacity', f2( night ) );
		attr( this.moon, 'transform', `translate(${ f2( mx - 15 * sM ) } ${ f2( my - 16 * sM ) }) scale(${ f2( sM ) })` );
		attr( this.back, 'opacity', f2( Math.min( back, 1 ) ) );
		attr( this.back, 'transform', `translate(${ f2( ( 1 - Math.min( back, 1 ) ) * 5 ) } 0)` );
		attr( this.cloud, 'opacity', f2( cloud ) );
		attr( this.cloud, 'transform', cloudAt );
		attr( this.cut, 'opacity', f2( cloud ) );
		attr( this.cut, 'transform', cloudAt );
		// the small motions, by game time: the rays turn once in 18 game minutes (18 s at 1x), the
		// sun's ring breathes, the moon rocks and the clouds drift a pixel and a half
		const minutes = t * 60;
		attr( this.rays, 'transform', `rotate(${ f2( ( minutes / 18 * 360 ) % 360 ) } 16 16)` );
		attr( this.core, 'transform', `translate(16 16) scale(${ ( 1 + 0.035 * ( 1 - Math.cos( minutes / 3.2 * 2 * Math.PI ) ) ).toFixed( 3 ) }) translate(-16 -16)` );
		attr( this.moonFace, 'transform', `rotate(${ f2( - 5 * Math.cos( minutes / 7 * 2 * Math.PI ) ) } 16 16)` );
		const drift = - 1.5 * Math.cos( minutes / 10 * 2 * Math.PI );
		attr( this.cloudDrift, 'transform', `translate(${ f2( drift ) } 0)` );
		attr( this.backDrift, 'transform', `translate(${ f2( - drift ) } 0)` );

	}

}
