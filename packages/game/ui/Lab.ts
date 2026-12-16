import * as THREE from 'three/webgpu';
import { at, buildingMaterial, hashAt, LOG, PropBuilder } from '../view/Props.ts';
import type { Villager } from '../sim/types.ts';
import { stage, type Reading } from './Body.ts';
import { CARD_STYLES, type Cards } from './Card.ts';
import { staged } from './CardContent.ts';
import { el, flag } from './dom.ts';
import type { Events } from './Events.ts';
import type { Flight } from './Flight.ts';
import type { Focus, PileDraw } from './Focus.ts';
import { lookup } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// The interface prototype's panel: puts the island in a situation so its interface can be tried.
//
// The interface prototype's panel (`prototype` in the address), at the bottom left: the card's style,
// a situation (someone hungry, cold and ill; several standing together; in the bamboo; on the white
// sand; a tree, a stone, a pile and a chest side by side), the hour, the camera's distance and an
// event. What it stages of a body is laid over the readings (Body.ts `stage`), never written to the
// simulation; it does move islanders, place a chest and set the clock, so the prototype's address
// turns the save off (`autosave=off`).

const t = ( key: string ) => lookup( key, key );

interface Parts { cards: Cards; focus: Focus; flight: Flight; events: Events; scene: THREE.Scene }

const WOOD_AT = { x: 0, z: 0 };
const HOURS = { morning: 10, noon: 12.6, dusk: 17.75, night: 22.5 };
const ILL: Partial<Reading> = { needs: { satiety: 9, hydration: 61, energy: 34 }, temperature: 34.2, sick: true, health: 41, bag: { bamboo: 2, fish: 3 } };

export class Lab {

	private readonly shared: UiShared;
	private readonly parts: Parts;
	private readonly piles: PileDraw[] = [];
	private told = 0;
	private begun = false;

	constructor( parent: Element, shared: UiShared, parts: Parts ) {

		this.shared = shared;
		this.parts = parts;
		parts.focus.piles = () => this.piles;
		const root = el( 'div', 'pl-lab open', parent );
		const fold = el( 'button', 'fold', root, () => t( 'lab.title' ) );
		fold.addEventListener( 'click', () => {

			root.classList.toggle( 'open' );
			fold.blur();

		} );
		const choices = <K extends string>( label: string, keys: readonly K[], words: ( k: K ) => string, act: ( k: K ) => void, first: K | null ) => {

			const row = el( 'div', 'choices', root );
			el( 'span', 'label', row, () => t( label ) );
			const all = keys.map( ( k ) => {

				const b = el( 'button', '', row, () => words( k ) );
				b.dataset.key = k;
				flag( b, 'on', k === first );
				b.addEventListener( 'click', () => {

					if ( first !== null ) for ( const o of all ) flag( o, 'on', o === b );
					act( k );
					b.blur();

				} );
				return b;

			} );

		};
		choices( 'lab.card', CARD_STYLES, ( k ) => t( `lab.style.${ k }` ), ( k ) => {

			parts.cards.style = k;

		}, parts.cards.style );
		choices( 'lab.scene', [ 'calm', 'ill', 'crowd', 'grove', 'sand', 'things' ], ( k ) => t( `lab.scenes.${ k }` ), ( k ) => this.situation( k ), 'calm' );
		choices( 'lab.time', [ 'morning', 'noon', 'dusk', 'night' ], ( k ) => t( `lab.times.${ k }` ), ( k ) => this.hour( HOURS[ k ] ), 'morning' );
		choices( 'lab.camera', [ 'near', 'middle', 'far' ], ( k ) => t( `lab.cameras.${ k }` ), ( k ) => this.distance( k ), 'middle' );
		choices( 'lab.event', [ 'next' ], () => t( 'event.go' ), () => this.event(), null );

	}

	reset(): void {

		stage.clear();
		staged.piles.clear();
		staged.coming.clear();
		for ( const p of this.piles.splice( 0 ) ) p.object.removeFromParent();
		this.begun = false;

	}

	/** Per frame: the first situation, once someone is there to read. */
	update(): void {

		if ( this.begun || this.villagers.length === 0 ) return;
		this.begun = true;
		this.calm();

	}

	private get sim() {

		return this.shared.game.sim;

	}

	private get villagers(): Villager[] {

		return this.sim.state.villagers;

	}

	private point( x: number, z: number, up = 0.9 ): THREE.Vector3 {

		return new THREE.Vector3( x, this.sim.grid.height( x, z ) + up, z );

	}

	// everyone well, with something in their bags
	private calm(): void {

		const some: Partial<Reading>[] = [
			{ needs: { satiety: 72, hydration: 46, energy: 83 }, health: 96, bag: { bamboo: 4, fish: 2 } },
			{ needs: { satiety: 58, hydration: 81, energy: 64 }, health: 100, bag: { leaf: 6 } },
			{ needs: { satiety: 90, hydration: 70, energy: 38 }, health: 88, bag: {} },
		];
		this.villagers.forEach( ( v, i ) => stage.set( v.id, some[ i % some.length ] ) );

	}

	/** Put an islander somewhere, standing. */
	private put( v: Villager, x: number, z: number ): void {

		v.pos = { x, z };
		v.prev = { x, z };
		v.path = null;

	}

	situation( kind: string ): void {

		const { focus, flight } = this.parts, [ first ] = this.villagers;
		if ( ! first ) return;
		focus.select( null );
		this.calm();
		const choose = ( v: Villager ) => {

			flight.go( this.point( v.pos.x, v.pos.z ) );
			focus.select( focus.subject( 'person', v.id ) );

		};
		if ( kind === 'calm' ) choose( first );
		else if ( kind === 'ill' ) {

			stage.set( first.id, ILL );
			choose( first );

		} else if ( kind === 'crowd' ) {

			const c = { ...first.pos }, wrong: Partial<Reading>[] = [ ILL, { needs: { satiety: 14, hydration: 12, energy: 70 }, health: 72, bag: { fish: 1 } }, { needs: { satiety: 66, hydration: 58, energy: 11 }, temperature: 39.6, health: 84, bag: {} } ];
			this.villagers.slice( 0, 3 ).forEach( ( v, i ) => {

				stage.set( v.id, wrong[ i ] );
				this.put( v, c.x + [ 0, 0.85, - 0.6 ][ i ], c.z + [ 0, 0.3, 0.7 ][ i ] );

			} );
			choose( first );

		} else if ( kind === 'grove' ) {

			// among the bamboo clumps that stand closest
			const bamboo = this.sim.resources.list.filter( ( r ) => r.kind === 'bamboo' );
			const crowd = ( p: { x: number; z: number } ) => bamboo.reduce( ( n, r ) => n + ( Math.hypot( r.x - p.x, r.z - p.z ) < 7 ? 1 : 0 ), 0 );
			const spot = this.open( ( p ) => crowd( p ) );
			this.put( first, spot.x, spot.z );
			choose( first );

		} else if ( kind === 'sand' ) {

			// the lowest open ground: the beach
			const spot = this.open( ( p ) => - Math.abs( this.sim.grid.height( p.x, p.z ) - 1.1 ) );
			this.put( first, spot.x, spot.z );
			choose( first );

		} else this.things( first );

	}

	// the walkable place that scores most (every other cell)
	private open( score: ( p: { x: number; z: number } ) => number ): { x: number; z: number } {

		const { grid } = this.sim;
		let best = { ...this.villagers[ 0 ].pos }, most = - Infinity;
		for ( let i = 0; i < grid.cols; i += 2 ) for ( let j = 0; j < grid.rows; j += 2 ) {

			const c = { i, j };
			if ( ! grid.walkable( c ) ) continue;
			const p = grid.centre( c ), s = score( p ) - Math.hypot( p.x, p.z ) * 0.002;
			if ( s > most ) {

				most = s;
				best = p;

			}

		}
		return best;

	}

	// a pile and a chest by the stone nearest the islanders, a tree near
	private things( near: Villager ): void {

		const { grid, resources } = this.sim, { game } = this.shared;
		const apart = ( a: { x: number; z: number }, b: { x: number; z: number } ) => Math.hypot( a.x - b.x, a.z - b.z );
		const trees = resources.list.filter( ( r ) => r.kind === 'pine' || r.kind === 'palm' );
		const open = ( p: { x: number; z: number } ) => grid.walkable( grid.cellAt( p ) );
		if ( this.piles.length === 0 ) {

			const stone = resources.list.filter( ( r ) => r.kind === 'stone' ).sort( ( a, b ) => Math.min( ...trees.map( ( x ) => apart( x, a ) ) ) + apart( a, near.pos ) * 0.1 - Math.min( ...trees.map( ( x ) => apart( x, b ) ) ) - apart( b, near.pos ) * 0.1 )[ 0 ];
			if ( ! stone ) return;
			const around = Array.from( { length: 48 }, ( _, k ) => ( { x: stone.x + Math.cos( k * 0.7 ) * ( 2.2 + k * 0.09 ), z: stone.z + Math.sin( k * 0.7 ) * ( 2.2 + k * 0.09 ) } ) ).filter( open );
			const wood = around[ 0 ] ?? WOOD_AT, object = pileOf( wood.x, wood.z, grid.height( wood.x, wood.z ) );
			this.parts.scene.add( object );
			this.piles.push( { id: 'wood', object } );
			staged.piles.set( 'wood', { wood: 7 } );
			for ( const p of around.filter( ( x ) => apart( x, wood ) > 2 ) ) if ( game.placeBlueprint( 'chest', p.x, p.z ) === null ) break;
			const chest = this.sim.state.buildings[ this.sim.state.buildings.length - 1 ];
			if ( chest ) {

				chest.worked = 1e9;
				staged.piles.set( chest.id, { bamboo: 6, fish: 4, leaf: 12 } );

			}
			const coming = this.villagers[ 1 ] ?? near;
			staged.coming.set( 'pile:wood', { who: coming.id, to: 'take' } );
			staged.coming.set( `resource:${ stone.id }`, { who: near.id, to: 'dig' } );

		}
		const at = this.piles[ 0 ].object.position;
		this.parts.flight.go( this.point( at.x, at.z ) );
		this.parts.focus.select( this.parts.focus.subject( 'pile', 'wood' ) );

	}

	private hour( to: number ): void {

		const { clock } = this.sim.state.systems;
		clock.startHour += to - this.sim.hour();
		if ( clock.startHour < 0 ) clock.startHour += 24;

	}

	private distance( to: string ): void {

		const { flight } = this.parts, controls = flight.controls;
		if ( ! controls ) return;
		const { minDistance, maxDistance } = controls;
		flight.go( controls.target.clone(), to === 'near' ? minDistance : to === 'far' ? maxDistance : Math.min( minDistance * 1.5, maxDistance ) );

	}

	// one thing after another that happens on an island
	private event(): void {

		const { events } = this.parts, [ a, b, c ] = this.villagers, k = this.told ++ % 5;
		if ( ! a ) return;
		const place = ( v: Villager ) => this.point( v.pos.x, v.pos.z );
		if ( k === 0 ) events.tell( 'born', 'born', [ ( b ?? a ).id ], { at: place( b ?? a ) } );
		else if ( k === 1 ) events.tell( 'storm', 'storm', [], { alarm: true } );
		else if ( k === 2 ) stage.set( ( b ?? a ).id, { ...stage.get( ( b ?? a ).id ), needs: { satiety: 12, hydration: 55, energy: 60 } } );
		else if ( k === 3 ) stage.set( ( c ?? a ).id, { ...stage.get( ( c ?? a ).id ), needs: { satiety: 8, hydration: 40, energy: 60 } } );
		else {

			events.tell( 'died', 'died', [ ( c ?? a ).id ], { alarm: true, at: place( c ?? a ) } );
			this.calm();

		}

	}

}

// seven logs stacked three, then two, then two across: the stand-in for a pile of wood
function pileOf( x: number, z: number, y: number ): THREE.Mesh {

	const b = new PropBuilder();
	[ [ - 0.24, 0.11 ], [ 0, 0.11 ], [ 0.24, 0.11 ], [ - 0.12, 0.31 ], [ 0.12, 0.31 ], [ 0, 0.5 ], [ 0.46, 0.1 ] ].forEach( ( [ ox, oy ], i ) => {

		const r = 0.105 + 0.02 * hashAt( x, z, i ), long = 1.15 + 0.2 * hashAt( x, z, i + 9 ), f = 0.8 + 0.4 * hashAt( x, z, i + 20 );
		b.add( LOG, [ 0.12 * f, 0.075 * f, 0.045 * f ], at( ox, oy, - long / 2, r, long, r, Math.PI / 2, 0, 0.05 * ( hashAt( x, z, i + 30 ) - 0.5 ) ) );
		for ( const end of [ - 1, 1 ] ) b.add( LOG, [ 0.3, 0.2, 0.11 ], at( ox, oy, end * long / 2 - ( end > 0 ? 0 : 0.012 ), r * 0.86, 0.014, r * 0.86, Math.PI / 2 ) );

	} );
	const mesh = new THREE.Mesh( b.geometry( 'pile of wood' ), buildingMaterial() );
	mesh.name = 'pile of wood';
	mesh.position.set( x, y, z );
	mesh.rotation.y = hashAt( x, z, 3 ) * Math.PI;
	mesh.castShadow = mesh.receiveShadow = true;
	return mesh;

}
