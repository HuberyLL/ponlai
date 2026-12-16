import * as THREE from 'three/webgpu';
import { highlight, type HighlightStyle } from '../../render/index.ts';
import { CLICK_SLOP, type Copies } from '../../island/index.ts';
import type { Resource } from '../../island/land.ts';
import type { Game } from '../Game.ts';
import { groundPoint, pointerRay } from '../pick.ts';
import type { EntityId } from '../sim/types.ts';
import { PALETTE } from './Palette.ts';
import type { UiShared } from './Shared.ts';

// What the player points at and has selected, and its highlight.
//
// What the player points at and has selected (docs/design/ui.md): an islander, a building with
// something in it, a pile on the ground, a tree, a bamboo clump or an outcrop. Under the pointer it
// lights up faintly at once (a tree or a stone after DWELL, so a pointer crossing the grove lights
// nothing on its way); a click selects it, and its light grows to the full one. What cannot be used
// (the meadow's plants, a wall) answers nothing.
//
// The light is the render pipeline's (post/Highlight.ts): two slots, one for the selection and one for
// what is pointed at. A slot's light fades out before it takes another object, and an object keeps its
// slot when it goes from pointed at to selected, so nothing jumps. It runs on real time, as the rest
// of the interface's motion does, and draws nothing while nobody is pointed at or selected.
//
// Picking is by shape, not by pixels: an islander by the figure's box on screen, the others by the
// pointer's ray against the box they stand in (a tree's crown as an ellipsoid), the nearest along
// the ray, and none behind the ground.

/** Something on the island the player can point at. */
export interface Subject {
	/** unique among subjects: its kind and its id */
	key: string;
	kind: 'person' | 'building' | 'pile' | 'resource';
	id: string;
	resource?: Resource;
}

interface Context {
	canvas: HTMLCanvasElement;
	camera: THREE.PerspectiveCamera;
	resourceCopies( resource: Resource ): Copies | null;
	resourceBox( resource: Resource ): THREE.Box3;
}

interface Slot { subject: Subject | null; meshes: THREE.Object3D[]; stamp: string; strength: number; chosen: number; box: THREE.Box3 }

/** how long the pointer rests before a tree or a stone answers (ms) */
const DWELL = 150;
// how fast a highlight comes and goes, and grows to the selected one (ms)
const IN = 130, OUT = 85, CHOOSE = 160;
// the share of the full highlight under the pointer
const FAINT = 0.5;

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _box = new THREE.Box3(), _ray = new THREE.Ray();

export class Focus {

	/** what is under the pointer, and since when (the interface's time, ms) */
	hover: Subject | null = null;
	since = 0;
	selected: Subject | null = null;
	/** whether the pointer may point and select (not while placing a building or reading the record) */
	able = (): boolean => true;
	/** called when the selection changes */
	onSelect: ( s: Subject | null ) => void = () => {};
	private readonly shared: UiShared;
	private readonly context: Context;
	private readonly slots: Slot[] = [ 0, 1 ].map( () => ( { subject: null, meshes: [], stamp: '', strength: 0, chosen: 0, box: new THREE.Box3() } ) );
	private readonly style: HighlightStyle = { colour: new THREE.Color().setStyle( PALETTE.gao, THREE.LinearSRGBColorSpace ), sigma: 4, gain: 0, lift: 0, rim: 0, glow: 0, shade: 0, behind: 0, bias: 0.3 };
	// the resources' boxes, found once: they do not move
	private boxes: { subject: Subject; box: THREE.Box3 }[] | null = null;
	private roster: readonly Resource[] | null = null;
	private pointer: { x: number; y: number } | null = null;
	private down: { x: number; y: number } | null = null;
	private candidate: Subject | null = null;
	private candidateSince = 0;
	private last = 0;

	constructor( shared: UiShared, context: Context ) {

		this.shared = shared;
		this.context = context;
		const { canvas } = context;
		canvas.addEventListener( 'pointermove', ( e ) => {

			this.pointer = e.pointerType === 'touch' || e.buttons !== 0 ? null : { x: e.clientX, y: e.clientY };

		} );
		canvas.addEventListener( 'pointerleave', () => {

			this.pointer = null;

		} );
		canvas.addEventListener( 'pointerdown', ( e ) => {

			this.down = e.button === 0 && ! e.altKey && ! e.ctrlKey ? { x: e.clientX, y: e.clientY } : null;

		} );
		canvas.addEventListener( 'pointerup', ( e ) => {

			const down = this.down;
			this.down = null;
			this.pointer = { x: e.clientX, y: e.clientY };
			if ( ! down || e.button !== 0 || Math.hypot( e.clientX - down.x, e.clientY - down.y ) >= CLICK_SLOP || ! this.able() ) return;
			const hit = this.pick( e.clientX, e.clientY );
			this.select( hit && hit.key !== this.selected?.key ? hit : null );

		} );

	}

	/** Builds the highlight's pipelines of the props and of one resource of each kind off the frame,
	 * so the first thing pointed at does not stall it (an islander's are built as their figure
	 * loads: app/main.ts `loadLook`). */
	async compile( props: readonly THREE.Object3D[] ): Promise<void> {

		const kinds = new Map( this.game.sim.resources.list.map( ( r ) => [ r.kind, r ] ) );
		await highlight.compile( [
			...props.flatMap( ( p ) => highlight.copies( p ) ),
			...[ ...kinds.values() ].flatMap( ( r ) => this.context.resourceCopies( r )?.meshes ?? [] ),
		] );

	}

	/** Where the pointer is over the scene (client px), or null. */
	get pointerAt(): { x: number; y: number } | null {

		return this.pointer;

	}

	/** A new simulation: nothing pointed at or selected. */
	reset(): void {

		this.boxes = null;
		this.hover = this.candidate = null;
		this.select( null );

	}

	select( subject: Subject | null ): void {

		if ( subject?.key === this.selected?.key ) return;
		this.selected = subject;
		this.shared.selected = subject?.kind === 'person' ? subject.id : null;
		this.onSelect( subject );

	}

	/** A subject by its kind and id. */
	subject( kind: Subject[ 'kind' ], id: string ): Subject {

		return { key: `${ kind }:${ id }`, kind, id, resource: kind === 'resource' ? this.game.sim.resources.get( id ) : undefined };

	}

	/** The world box a subject stands in, as drawn; null when it is gone. */
	box( s: Subject, out: THREE.Box3 ): THREE.Box3 | null {

		if ( s.kind === 'resource' ) return s.resource ? out.copy( this.resources().find( ( r ) => r.subject.id === s.id )?.box ?? this.context.resourceBox( s.resource ) ) : null;
		if ( s.kind === 'person' ) {

			if ( ! this.game.anchor( s.id, _v ) ) return null;
			const h = this.game.figureHeight( s.id );
			out.min.set( _v.x - 0.7, _v.y - 0.05, _v.z - 0.7 );
			out.max.set( _v.x + 0.7, _v.y + h * 1.15, _v.z + 0.7 );
			return out;

		}
		const object = this.game.drawn( s.id );
		return object ? out.setFromObject( object ) : null;

	}

	// (an islander whose figure is not in yet is still there)
	private gone( s: Subject ): boolean {

		return s.kind === 'person' ? ! this.game.sim.villager( s.id ) : this.box( s, _box ) === null;

	}

	private get game(): Game {

		return this.shared.game;

	}

	private resources(): { subject: Subject; box: THREE.Box3 }[] {

		const roster = this.game.sim.resources.list;
		if ( ! this.boxes || roster !== this.roster ) {

			this.roster = roster;
			this.boxes = [];
			for ( const resource of roster ) {

				const box = this.context.resourceBox( resource );
				if ( ! box.isEmpty() ) this.boxes.push( { subject: { key: `resource:${ resource.id }`, kind: 'resource', id: resource.id, resource }, box } );

			}

		}
		return this.boxes;

	}

	/** What stands at a point of the window (client px), or null. */
	pick( clientX: number, clientY: number ): Subject | null {

		const person = this.personAt( clientX, clientY );
		if ( person ) return this.subject( 'person', person );
		const ray = _ray.copy( pointerRay( this.context.canvas, this.context.camera, clientX, clientY ) );
		const ground = groundPoint( ray, this.game.sim.grid );
		const reach = ground ? Math.hypot( ground.x - ray.origin.x, ground.z - ray.origin.z ) / Math.max( Math.hypot( ray.direction.x, ray.direction.z ), 1e-6 ) : Infinity;
		let best: Subject | null = null, nearest = reach + 1.2;
		const take = ( s: Subject, t: number | null ) => {

			if ( t === null || t >= nearest ) return;
			nearest = t;
			best = s;

		};
		// small things first: a chest under a crown is still the chest
		for ( const b of this.game.sim.state.buildings ) {

			const s = this.subject( 'building', b.id ), box = this.box( s, _box );
			if ( box ) take( s, ray.intersectBox( box.expandByScalar( 0.12 ), _v )?.distanceTo( ray.origin ) ?? null );

		}
		for ( const p of this.game.sim.state.piles ) {

			const s = this.subject( 'pile', p.id ), box = this.box( s, _box );
			if ( box ) take( s, ray.intersectBox( box.expandByScalar( 0.12 ), _v )?.distanceTo( ray.origin ) ?? null );

		}
		if ( best ) return best;
		for ( const r of this.resources() ) if ( ray.intersectsBox( r.box ) ) take( r.subject, hit( ray, r.box, r.subject.resource!.kind ) );
		return best;

	}

	// the islander whose figure on screen holds the point: head to foot, a third of it either side
	private personAt( clientX: number, clientY: number ): EntityId | null {

		const { camera } = this.context, rect = this.context.canvas.getBoundingClientRect();
		const at = ( p: THREE.Vector3 ) => {

			p.project( camera );
			return p.set( ( p.x * 0.5 + 0.5 ) * rect.width + rect.left, ( 0.5 - p.y * 0.5 ) * rect.height + rect.top, p.z );

		};
		let best: EntityId | null = null, near = 12;
		for ( const v of this.game.sim.state.villagers ) {

			if ( ! this.game.anchor( v.id, _a ) ) continue;
			_b.copy( _a ).y += this.game.figureHeight( v.id );
			at( _a );
			at( _b );
			if ( _a.z > 1 ) continue;
			const size = Math.abs( _a.y - _b.y ), half = Math.max( size / 4, 8 );
			const dy = clientY < _b.y ? _b.y - clientY : clientY > _a.y ? clientY - _a.y : 0;
			const d = Math.hypot( Math.max( Math.abs( clientX - _b.x ) - half, 0 ), dy );
			if ( d < near ) {

				near = d;
				best = v.id;

			}

		}
		return best;

	}

	/** Per frame: what is pointed at, and the highlights. */
	update(): void {

		const now = this.shared.now, dt = Math.min( now - this.last, 100 );
		this.last = now;
		const at = this.pointer && this.able() ? this.pick( this.pointer.x, this.pointer.y ) : null;
		if ( at?.key !== this.candidate?.key ) {

			this.candidate = at;
			this.candidateSince = now;

		}
		const next = at && ( at.kind !== 'resource' || now - this.candidateSince >= DWELL || at.key === this.hover?.key ) ? at : null;
		if ( next?.key !== this.hover?.key ) {

			this.hover = next;
			this.since = now;

		}
		this.context.canvas.style.cursor = this.hover && this.able() ? 'pointer' : '';
		if ( this.selected && this.gone( this.selected ) ) this.select( null );
		this.lights( dt );

	}

	private lights( dt: number ): void {

		const wanted = [ this.selected, this.hover?.key === this.selected?.key ? null : this.hover ];
		for ( const s of wanted ) {

			if ( ! s || this.slots.some( ( slot ) => slot.subject?.key === s.key ) ) continue;
			const free = this.slots.findIndex( ( slot ) => slot.subject === null );
			if ( free >= 0 ) this.take( free, s );

		}
		this.slots.forEach( ( slot, k ) => {

			const s = slot.subject;
			if ( ! s ) return;
			const on = wanted.some( ( w ) => w?.key === s.key ), chosen = s.key === this.selected?.key;
			slot.strength = Math.min( Math.max( slot.strength + ( on ? dt / IN : - dt / OUT ), 0 ), 1 );
			slot.chosen = Math.min( Math.max( slot.chosen + ( chosen ? dt / CHOOSE : - dt / CHOOSE ), 0 ), 1 );
			const box = this.box( s, _box );
			if ( ! box && on ) return;
			if ( slot.strength === 0 || ! box ) {

				highlight.set( k, [] );
				slot.subject = null;
				slot.strength = slot.chosen = 0;
				return;

			}
			// (a figure that grew or was swapped is copied again)
			if ( s.kind !== 'resource' && this.stamp( s ) !== slot.stamp ) this.copy( k, s );
			slot.box.copy( box );
			highlight.move( k, box );
			this.draw( k, slot, s );

		} );

	}

	private take( k: number, s: Subject ): void {

		const slot = this.slots[ k ];
		slot.subject = s;
		slot.strength = slot.chosen = 0;
		this.copy( k, s );

	}

	private stamp( s: Subject ): string {

		let stamp = '';
		this.game.drawn( s.id )?.traverse( ( o ) => {

			if ( ( o as THREE.Mesh ).isMesh && o.visible ) stamp += `${ o.id }:${ ( o as THREE.Mesh ).geometry.id } `;

		} );
		return stamp;

	}

	private copy( k: number, s: Subject ): void {

		const slot = this.slots[ k ];
		if ( s.kind === 'resource' ) {

			const copies = s.resource ? this.context.resourceCopies( s.resource ) : null;
			slot.meshes = copies?.meshes ?? [];
			if ( copies ) slot.box.copy( copies.box );

		} else {

			const object = this.game.drawn( s.id );
			slot.stamp = this.stamp( s );
			slot.meshes = object ? highlight.copies( object ) : [];

		}
		highlight.set( k, slot.meshes, slot.box );

	}

	// A slot's highlight this frame: half of it under the pointer, the whole when selected. A crown
	// takes less: its many lit leaves add up.
	private draw( k: number, slot: Slot, s: Subject ): void {

		const style = this.style, camera = this.context.camera, ease = ( t: number ) => t * t * ( 3 - 2 * t );
		const dpr = devicePixelRatio, depth = Math.max( slot.box.getCenter( _v ).distanceTo( camera.position ), 1 );
		const perMetre = camera.projectionMatrix.elements[ 5 ] * innerHeight * dpr / 2 / depth;
		const leafy = s.kind === 'resource' && s.resource!.kind !== 'stone';
		style.sigma = leafy ? Math.min( Math.max( perMetre * 0.16, 3 * dpr ), 10 * dpr ) : Math.min( Math.max( perMetre * 0.1, 4 * dpr ), 10 * dpr );
		style.gain = leafy ? 1.15 : s.kind === 'person' ? 0.42 : 0.5;
		style.lift = leafy ? 0.022 : s.kind === 'person' ? 0.14 : 0.12;
		style.rim = leafy ? 0.16 : 0.22;
		style.glow = leafy ? 0.2 : 0.34;
		style.shade = leafy ? 0 : 0.26;
		// (an outcrop is bedded in the ground: what lies under it is no part of what is pointed at)
		const bedded = s.resource?.kind === 'stone';
		style.behind = bedded ? 0 : s.kind === 'person' ? 0.24 : leafy ? 0.035 : 0.14;
		style.bias = bedded ? 0.1 : s.kind === 'person' ? 0.35 : 0.5;
		highlight.style( k, ease( slot.strength ) * ( FAINT + ( 1 - FAINT ) * ease( slot.chosen ) ), style );

	}

}

// How far along a ray it meets a resource: an outcrop's box, a crown's ellipsoid or its trunk.
function hit( ray: THREE.Ray, box: THREE.Box3, kind: string ): number | null {

	const c = box.getCenter( new THREE.Vector3() ), r = box.getSize( new THREE.Vector3() ).multiplyScalar( kind === 'stone' ? 0.5 : 0.42 );
	const o = ray.origin.clone().sub( c ).divide( r ), d = ray.direction.clone().divide( r );
	const a = d.dot( d ), b = o.dot( d ), q = b * b - a * ( o.dot( o ) - 1 );
	return q < 0 ? null : ( - b - Math.sqrt( q ) ) / a;

}
