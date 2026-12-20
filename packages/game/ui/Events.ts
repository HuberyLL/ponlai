import * as THREE from 'three/webgpu';
import type { SimEvent } from '../sim/events.ts';
import { troubleIcon, troubles } from './Body.ts';
import { stroke, type Point } from './Brush.ts';
import { supplyLook, supplyWords } from './data/supplies.ts';
import { css, el, flag, svgEl, text } from './dom.ts';
import type { Flight } from './Flight.ts';
import type { Focus } from './Focus.ts';
import { iconSvg } from './Icons.ts';
import { lookup, onLanguage, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// What happens on the island that the player should know, as icons down the right edge, by grade.
//
// What happens on the island that the player should know (docs/design/ui.md, Events): each kind one
// icon at the right edge, under the record's button, the newest at the bottom. A new one says its
// sentence for a few seconds, then folds to its icon; the pointer on it opens it again. The same
// thing happening to several islanders, or at several places, is one icon with a count, and its
// sentence names them all (up to MANY).
//
// Each kind has a grade, by what it asks of the player, its colour (Palette.ts) and the shape round
// its icon:
// - loss (墨, an ink disc under a 缟 icon): what cannot be undone, a death. It stays until the player has looked.
// - danger (朱, a triangle): someone in danger now (Body.ts `troubles`, the icons over their
//   heads). It stands while it is so and goes when it is cured, whatever the player does.
// - feat (金, a lozenge): what the islanders achieved, a building finished. Its sentence holds a
//   little longer and its icon lights once as it comes; it goes once looked at, or by itself after
//   FEAT_LIFE.
// - news (缟, the icon alone): the island's news, a fire lit, out or low on fuel. It goes by itself
//   after NEWS_LIFE.
// A click takes the camera to the first it is about and selects them (a building: opens its card);
// each click goes on to the next. Once every one of a loss or a feat has been looked at, it goes. A
// right click clears a loss, a feat or news unlooked at; a danger cannot be cleared and gives a small
// shake. The column holds at most MOST: past it the oldest news goes first, then the oldest feat;
// losses and dangers are never pushed out. What goes stays in the record.
//
// Rules: it hears the simulation's events (Game.listen) for what happened and reads the state each
// frame only for who is in danger now and where things stand. What ages by the game (how long news
// and a feat stay) reads the game's clock, so a paused game holds them; the sentence's few seconds
// and the motion are the interface's own, on real time.

/** the four grades, in their order of weight */
export type Grade = 'loss' | 'danger' | 'feat' | 'news';

// how long a new entry says its sentence (ms), by grade; how long one leaving takes to close (ms)
const SAY: Readonly<Record<Grade, number>> = { loss: 8000, danger: 6000, feat: 9000, news: 6000 };
const LEAVE = 320;
// how long news and a feat stay by themselves (game seconds: an hour, and three)
const NEWS_LIFE = 3600, FEAT_LIFE = 3 * 3600;
// the most entries in the column (it stays clear of the bottom right's mallet), and the most names a
// sentence lists before it counts the rest
const MOST = 8, MANY = 3;

interface Entry {
	kind: string;
	grade: Grade;
	icon: string | null;
	/** what it is about, in the order it happened: islanders, a death's islander, buildings */
	who: string[];
	places: Map<string, THREE.Vector3>;
	/** a building kind, or a supply, its sentence names */
	building?: string;
	supply?: string;
	root: HTMLButtonElement;
	words: HTMLElement;
	count: HTMLElement;
	until: number;
	/** the tick it came or last grew at */
	tick: number;
	next: number;
	gone: number;
}

const _at = new THREE.Vector3();

export class Events {

	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly flight: Flight;
	private readonly root: HTMLElement;
	private entries: Entry[] = [];

	constructor( parent: Element, shared: UiShared, focus: Focus, flight: Flight ) {

		this.shared = shared;
		this.focus = focus;
		this.flight = flight;
		this.root = el( 'div', 'pl-events', parent );
		this.root.setAttribute( 'role', 'log' );
		shared.game.listen( ( e ) => this.hear( e ) );
		onLanguage( () => this.entries.forEach( ( e ) => this.write( e ) ) );

	}

	reset(): void {

		for ( const e of this.entries ) e.root.remove();
		this.entries = [];

	}

	// what happened that the column tells
	private hear( e: SimEvent ): void {

		const sim = this.shared.game.sim;
		const spot = ( id: string ) => {

			const b = sim.state.buildings.find( ( x ) => x.id === id );
			return b ? new THREE.Vector3( b.x, sim.grid.height( b.x, b.z ), b.z ) : undefined;

		};
		switch ( e.kind ) {

			case 'died': this.tell( 'died', 'loss', 'died', e.who, e.tick, new THREE.Vector3( e.at.x, sim.grid.height( e.at.x, e.at.z ), e.at.z ) ); break;
			case 'built': this.tell( 'built', 'feat', 'build', e.building, e.tick, spot( e.building ), { building: e.of } ); break;
			case 'started': case 'stopped': case 'low': {

				// (a fire lit again is no longer out or low; one out is no longer low)
				const over = e.kind === 'started' ? [ 'stopped', 'low' ] : e.kind === 'stopped' ? [ 'started', 'low' ] : [];
				for ( const x of this.entries ) if ( x.gone === 0 && x.supply === e.supply && over.some( ( k ) => x.kind === `${ k }.${ e.supply }` ) ) this.drop( x, e.building );
				const look = supplyLook( e.supply );
				this.tell( `${ e.kind }.${ e.supply }`, 'news', e.kind === 'started' ? look.icon : look.out, e.building, e.tick, spot( e.building ), { building: e.of, supply: e.supply } );
				break;

			}

		}

	}

	// something that happened: a new entry of its kind, or one more in the entry there is
	private tell( kind: string, grade: Grade, icon: string, who: string, tick: number, at: THREE.Vector3 | undefined, words: { building?: string; supply?: string } = {} ): void {

		let entry = this.entries.find( ( e ) => e.kind === kind && e.gone === 0 );
		if ( ! entry ) this.entries.push( entry = this.entry( kind, grade, icon ) );
		if ( ! entry.who.includes( who ) ) entry.who.push( who );
		if ( at ) entry.places.set( who, at );
		Object.assign( entry, words );
		entry.tick = tick;
		this.say( entry );
		this.crowd();

	}

	// one it was about is no longer so (a fire lit again): out of its entry, which goes once empty
	private drop( e: Entry, who: string ): void {

		if ( ! e.who.includes( who ) ) return;
		e.who = e.who.filter( ( x ) => x !== who );
		if ( e.who.length === 0 ) this.leave( e );
		else this.write( e );

	}

	update(): void {

		const now = this.shared.now, { sim } = this.shared.game, tick = sim.state.systems.clock.tick;
		// who is in danger of what, now
		const danger = new Map<string, string[]>();
		for ( const v of sim.state.villagers ) for ( const x of troubles( v ) ) danger.set( x, [ ...danger.get( x ) ?? [], v.id ] );
		for ( const [ kind, who ] of danger ) {

			let entry = this.entries.find( ( e ) => e.kind === kind && e.gone === 0 );
			if ( ! entry ) this.entries.push( entry = this.entry( kind, 'danger', troubleIcon( kind ) ) );
			if ( who.join() === entry.who.join() ) continue;
			const more = who.some( ( id ) => ! entry.who.includes( id ) );
			entry.who = who;
			if ( more ) this.say( entry );
			else this.write( entry );

		}
		for ( const e of this.entries ) {

			if ( e.gone === 0 ) {

				const life = e.grade === 'news' ? NEWS_LIFE : e.grade === 'feat' ? FEAT_LIFE : Infinity;
				if ( ( e.grade === 'danger' && ! danger.has( e.kind ) ) || tick - e.tick > life ) this.leave( e );

			}
			flag( e.root, 'said', now < e.until );
			if ( e.gone > 0 && now > e.gone ) e.root.remove();

		}
		this.entries = this.entries.filter( ( e ) => e.gone === 0 || now <= e.gone );

	}

	// past MOST, the oldest news goes, then the oldest feat
	private crowd(): void {

		for ( const grade of [ 'news', 'feat' ] as const ) {

			const live = this.entries.filter( ( e ) => e.gone === 0 );
			let over = live.length - MOST;
			for ( const e of live ) if ( over > 0 && e.grade === grade ) {

				this.leave( e );
				over --;

			}

		}

	}

	private entry( kind: string, grade: Grade, icon: string | null ): Entry {

		const root = el( 'button', `pl-event ${ grade }`, this.root );
		root.type = 'button';
		const words = el( 'span', 'words', root ), face = el( 'span', 'face', root );
		const shape = SHAPES[ grade ];
		if ( shape ) svgEl( 'path', { d: shape, fill: 'currentColor' }, svgEl( 'svg', { class: 'grade pl-sh', viewBox: '0 0 44 44', width: 44, height: 44, 'aria-hidden': 'true' }, face ) );
		face.appendChild( iconSvg( icon, grade === 'news' ? 24 : 20, 'pl-sh icon' ) );
		const count = el( 'span', 'count pl-num', face );
		const entry: Entry = { kind, grade, icon, who: [], places: new Map(), root, words, count, until: 0, tick: this.shared.game.sim.state.systems.clock.tick, next: 0, gone: 0 };
		root.addEventListener( 'click', ( e ) => {

			this.look( entry );
			if ( e.detail > 0 ) root.blur();

		} );
		root.addEventListener( 'contextmenu', ( e ) => {

			e.preventDefault();
			this.clear( entry );

		} );
		requestAnimationFrame( () => flag( root, 'in', true ) );
		return entry;

	}

	private say( e: Entry ): void {

		e.until = this.shared.now + SAY[ e.grade ];
		this.write( e );
		// (a feat's icon lights once as it comes or grows)
		if ( e.grade === 'feat' ) {

			flag( e.root, 'lit', false );
			void e.root.offsetWidth;
			flag( e.root, 'lit', true );

		}

	}

	private write( e: Entry ): void {

		const shared = this.shared, n = e.who.length;
		let said: string;
		if ( e.supply !== undefined ) said = supplyWords( e.supply, e.kind.startsWith( 'low.' ) ? 'event' : e.kind.slice( 0, e.kind.indexOf( '.' ) ), { building: this.buildings( e ) } );
		else if ( e.grade === 'feat' ) said = t( 'event.built', { building: this.buildings( e ) } );
		else {

			const names = e.who.map( ( id ) => shared.personName( id ) );
			const who = n > MANY ? t( 'event.many', { who: names.slice( 0, MANY - 1 ).join( t( 'list.and' ) ), count: n } ) : names.join( t( 'list.and' ) );
			said = lookup( `event.need.${ e.kind }`, '', { who } ) || lookup( `event.${ e.kind }`, who, { who } );

		}
		text( e.words, said );
		e.root.setAttribute( 'aria-label', said );
		text( e.count, n > 1 ? String( n ) : '' );

	}

	// the buildings an entry names, each kind once (a feat's: the kinds finished; news: the kind)
	private buildings( e: Entry ): string {

		const sim = this.shared.game.sim, kinds = e.who.map( ( id ) => sim.state.buildings.find( ( b ) => b.id === id )?.kind ?? e.building ?? '' );
		return [ ...new Set( kinds ) ].map( ( k ) => this.shared.buildingName( k ) ).join( t( 'list.and' ) );

	}

	private leave( e: Entry ): void {

		e.gone = this.shared.now + LEAVE;
		// (its height closes, so the others slide up)
		css( e.root, 'pointer-events', 'none' );
		flag( e.root, 'in', false );

	}

	// a right click: gone unlooked at, but a danger, which shakes a little and stays
	private clear( e: Entry ): void {

		if ( e.gone > 0 ) return;
		if ( e.grade !== 'danger' ) {

			this.leave( e );
			return;

		}
		flag( e.root, 'nope', false );
		void e.root.offsetWidth;
		flag( e.root, 'nope', true );

	}

	// take the camera to the next of those it is about; a loss or a feat goes once each was looked at
	private look( e: Entry ): void {

		const id = e.who[ e.next % Math.max( e.who.length, 1 ) ];
		e.next ++;
		const { game } = this.shared;
		if ( id !== undefined && game.sim.villager( id ) && game.anchor( id, _at ) ) {

			_at.y += 0.9;
			this.flight.go( _at );
			const s = this.focus.subject( 'person', id );
			if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

		} else if ( id !== undefined && e.places.has( id ) ) {

			this.flight.go( e.places.get( id )! );
			// (a building's: selected, its card open)
			if ( game.sim.state.buildings.some( ( b ) => b.id === id ) ) {

				const s = this.focus.subject( 'building', id );
				if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

			}

		}
		if ( ( e.grade === 'loss' || e.grade === 'feat' ) && e.next >= e.who.length ) this.leave( e );

	}

}

// The shape round a grade's icon in a 44 px square: a loss's ink blot (`blot`); a danger's triangle
// and a feat's lozenge, one brush stroke round it that closes where it began; news has none.
function round( corners: readonly Point[], width: number ): string {

	// along each side, bowed out a hair, and on past the first corner
	const points: Point[] = [], n = corners.length;
	for ( let k = 0; k <= n; k ++ ) {

		const a = corners[ k % n ], b = corners[ ( k + 1 ) % n ];
		const nx = b.y - a.y, ny = a.x - b.x, l = Math.hypot( nx, ny ) || 1, steps = k === n ? 3 : 8;
		for ( let i = 0; i < steps; i ++ ) {

			const s = i / 8, bow = Math.sin( Math.PI * s ) * 0.8;
			points.push( { x: a.x + ( b.x - a.x ) * s + nx / l * bow, y: a.y + ( b.y - a.y ) * s + ny / l * bow } );

		}

	}
	return stroke( points, width, { entry: 0.08, exit: 0.1, start: 0.45, end: 0.2, swell: 0.12 } ).d;

}

// A drop of ink under a death's icon: a disc whose edge wanders a little, as ink spreads in paper.
function blot(): string {

	const points: string[] = [];
	for ( let i = 0; i < 36; i ++ ) {

		const a = i / 36 * Math.PI * 2, r = 19 + 0.9 * Math.sin( 3 * a + 0.7 ) + 0.6 * Math.sin( 7 * a + 2.1 ) + 0.35 * Math.sin( 11 * a );
		points.push( `${ ( 22 + r * Math.cos( a ) ).toFixed( 2 ) } ${ ( 22 + r * Math.sin( a ) ).toFixed( 2 ) }` );

	}
	return `M${ points.join( 'L' ) }Z`;

}

const SHAPES: Readonly<Record<Grade, string | null>> = {
	loss: blot(),
	danger: round( [ { x: 22, y: 3.5 }, { x: 40.5, y: 37 }, { x: 3.5, y: 37 } ], 2.4 ),
	feat: round( [ { x: 22, y: 2.5 }, { x: 41.5, y: 22 }, { x: 22, y: 41.5 }, { x: 2.5, y: 22 } ], 2.4 ),
	news: null,
};
