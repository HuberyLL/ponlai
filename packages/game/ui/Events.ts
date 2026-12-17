import * as THREE from 'three/webgpu';
import { troubleIcon, troubles } from './Body.ts';
import { buildingKind } from '../sim/registry.ts';
import { supplyLook, supplyWords } from './data/supplies.ts';
import { css, el, flag, text } from './dom.ts';
import type { Flight } from './Flight.ts';
import type { Focus } from './Focus.ts';
import { iconSvg } from './Icons.ts';
import { lookup, onLanguage, t } from './i18n/i18n.ts';
import { outOf } from './Outages.ts';
import type { UiShared } from './Shared.ts';

// What happens on the island that the player should know, as icons down the right edge.
//
// What happens on the island that the player should know (docs/design/ui.md, Events): each kind one
// icon at the right edge, under the record's button, the newest at the bottom. A new one says its
// sentence for SAY, then folds to its icon; the pointer on it opens it again. The same thing
// happening to several islanders is one icon with a count. A click takes the camera there and
// selects whom it is about; clicked again, the next of them.
//
// What is wrong with someone (Body.ts `troubles`, the icons over their heads) stands while it is so
// and goes when it is cured; so does a building out of what it runs on (Outages.ts: a campfire out of
// fuel), one icon for all of a kind of building, which takes the camera there and opens its card. A
// death and a building finished (the simulation's events, sim/events.ts) stay until the player has
// looked.

const SAY = 6000, LEAVE = 320;
// the kind of an entry for buildings out of their supply: this and the building's kind
const OUT = 'out.';
const supplyOf = ( entry: string ): string => buildingKind( entry.slice( OUT.length ) )?.runs?.supply ?? '';

interface Entry {
	kind: string;
	icon: string | null;
	alarm: boolean;
	/** the islanders it is about (a death's: a name), or a place */
	who: string[];
	places: Map<string, THREE.Vector3>;
	building?: string;
	/** it stays until looked at */
	stays: boolean;
	root: HTMLButtonElement;
	words: HTMLElement;
	count: HTMLElement;
	until: number;
	next: number;
	gone: number;
}

export class Events {

	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly flight: Flight;
	private readonly root: HTMLElement;
	private entries: Entry[] = [];
	// where each building out of its supply stands
	private readonly spots = new Map<string, THREE.Vector3>();

	constructor( parent: Element, shared: UiShared, focus: Focus, flight: Flight ) {

		this.shared = shared;
		this.focus = focus;
		this.flight = flight;
		this.root = el( 'div', 'pl-events', parent );
		this.root.setAttribute( 'role', 'log' );
		shared.game.listen( ( e ) => {

			const at = new THREE.Vector3();
			if ( e.kind === 'died' ) {

				shared.game.anchor( e.who, at );
				this.tell( 'died', 'died', [ e.who ], { alarm: true, at } );

			} else if ( e.kind === 'built' ) {

				const b = shared.game.sim.state.buildings.find( ( x ) => x.id === e.building );
				this.tell( 'built', 'build', [ e.building ], { at: b && at.set( b.x, shared.game.sim.grid.height( b.x, b.z ), b.z ), building: e.of } );

			}

		} );
		onLanguage( () => this.entries.forEach( ( e ) => this.write( e ) ) );

	}

	reset(): void {

		for ( const e of this.entries ) e.root.remove();
		this.entries = [];
		this.spots.clear();

	}

	// something that stays until it is looked at
	private tell( kind: string, icon: string, who: string[], { alarm = false, at, building }: { alarm?: boolean; at?: THREE.Vector3; building?: string } = {} ): void {

		let entry = this.entries.find( ( e ) => e.kind === kind && e.stays && e.gone === 0 );
		if ( ! entry ) this.entries.push( entry = this.entry( kind, icon, alarm, true ) );
		for ( const id of who ) {

			if ( ! entry.who.includes( id ) ) entry.who.push( id );
			if ( at ) entry.places.set( id, at );

		}
		entry.building = building;
		entry.next = 0;
		this.say( entry );

	}

	update(): void {

		const now = this.shared.now, { sim } = this.shared.game;
		// what is wrong with whom
		const wrong = new Map<string, string[]>();
		for ( const v of sim.state.villagers ) for ( const x of troubles( v ) ) wrong.set( x, [ ...wrong.get( x ) ?? [], v.id ] );
		// which buildings are out of what they run on (Outages.ts), by their kind
		const out = new Set<string>();
		for ( const b of sim.state.buildings ) {

			if ( outOf( b ) === null ) continue;
			const kind = `${ OUT }${ b.kind }`;
			wrong.set( kind, [ ...wrong.get( kind ) ?? [], b.id ] );
			out.add( b.id );
			if ( ! this.spots.has( b.id ) ) this.spots.set( b.id, new THREE.Vector3( b.x, sim.grid.height( b.x, b.z ), b.z ) );

		}
		for ( const id of this.spots.keys() ) if ( ! out.has( id ) ) this.spots.delete( id );
		for ( const [ kind, who ] of wrong ) {

			let entry = this.entries.find( ( e ) => e.kind === kind && e.gone === 0 );
			if ( ! entry ) this.entries.push( entry = this.entry( kind, kind.startsWith( OUT ) ? supplyLook( supplyOf( kind ) ).out : troubleIcon( kind ), true, false ) );
			for ( const id of who ) if ( this.spots.has( id ) ) entry.places.set( id, this.spots.get( id )! );
			if ( who.join() === entry.who.join() ) continue;
			const more = who.some( ( id ) => ! entry.who.includes( id ) );
			entry.who = who;
			if ( more ) this.say( entry );
			else this.write( entry );

		}
		for ( const e of this.entries ) {

			if ( ! e.stays && ! wrong.has( e.kind ) && e.gone === 0 ) this.leave( e );
			flag( e.root, 'said', now < e.until );
			if ( e.gone > 0 && now > e.gone ) e.root.remove();

		}
		this.entries = this.entries.filter( ( e ) => e.gone === 0 || now <= e.gone );

	}

	private entry( kind: string, icon: string | null, alarm: boolean, stays: boolean ): Entry {

		const root = el( 'button', `pl-event${ alarm ? ' alarm' : '' }`, this.root );
		root.type = 'button';
		const words = el( 'span', 'words', root ), face = el( 'span', 'face', root );
		face.appendChild( iconSvg( icon, 26, 'pl-sh' ) );
		const count = el( 'span', 'count pl-num', face );
		const entry: Entry = { kind, icon, alarm, who: [], places: new Map(), stays, root, words, count, until: 0, next: 0, gone: 0 };
		root.addEventListener( 'click', ( e ) => {

			this.look( entry );
			if ( e.detail > 0 ) root.blur();

		} );
		requestAnimationFrame( () => flag( root, 'in', true ) );
		return entry;

	}

	private say( e: Entry ): void {

		e.until = this.shared.now + SAY;
		this.write( e );

	}

	private write( e: Entry ): void {

		if ( e.kind.startsWith( OUT ) ) {

			// (a kind of building's: its name, with how many are out)
			const said = supplyWords( supplyOf( e.kind ), 'event', { building: this.shared.buildingName( e.kind.slice( OUT.length ) ) } );
			text( e.words, said );
			e.root.setAttribute( 'aria-label', said );
			text( e.count, e.who.length > 1 ? String( e.who.length ) : '' );
			return;

		}
		const names = e.who.map( ( id ) => this.shared.personName( id ) ), n = names.length;
		const who = n > 2 ? t( 'event.many', { who: names[ 0 ], count: n } ) : names.join( t( 'list.and' ) );
		const values = { who, building: e.building ? this.shared.buildingName( e.building ) : '' };
		const said = lookup( `event.need.${ e.kind }`, '', values ) || lookup( `event.${ e.kind }`, who, values );
		text( e.words, said );
		e.root.setAttribute( 'aria-label', said );
		text( e.count, n > 1 ? String( n ) : '' );

	}

	private leave( e: Entry ): void {

		e.gone = this.shared.now + LEAVE;
		// (its height closes, so the others slide up)
		css( e.root, 'pointer-events', 'none' );
		flag( e.root, 'in', false );

	}

	// take the camera to the next of those it is about
	private look( e: Entry ): void {

		const id = e.who[ e.next % Math.max( e.who.length, 1 ) ], at = new THREE.Vector3();
		e.next ++;
		const { game } = this.shared;
		if ( id !== undefined && game.sim.villager( id ) && game.anchor( id, at ) ) {

			at.y += 0.9;
			this.flight.go( at );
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
		if ( e.stays && e.next >= e.who.length ) this.leave( e );

	}

}
