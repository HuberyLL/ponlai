import * as THREE from 'three/webgpu';
import { FIGURE_HEIGHT, bakedFor, type Villager as Figure, type LookColours } from '../../island/index.ts';
import { type Body, type Sex } from '../../island/land.ts';
import type { EntityId } from '../sim/types.ts';
import type { Sim } from '../sim/Sim.ts';
import { stageOf } from '../sim/buildings.ts';
import { pileKind } from '../sim/piles.ts';
import { buildingKind, buildingKinds } from '../sim/registry.ts';
import { isRunning } from '../sim/supply.ts';
import { isHeavy } from '../sim/work.ts';
import type { BuildingState, PileState, Villager } from '../sim/types.ts';
import { standIn } from './StandIn.ts';
import { BedView, deckAbove, sleeperAt } from './BedView.ts';
import { CampfireView, FLAME_SCALE, type Fires } from './CampfireView.ts';
import { ChestView } from './ChestView.ts';
import type { HeapAt } from './Pieces.ts';
import { PileView, groupPiles, heapOf } from './PileView.ts';
import { hashAt } from './Props.ts';
import { SiteView } from './SiteView.ts';
import { VillagerView, alike, disposeFigure, type Carry, type Heap, type Rest } from './VillagerView.ts';

// The game drawn into the island scene: its islanders, construction sites and buildings.
//
// Each frame it diffs the simulation's islanders, buildings and piles by id and keeps every view in
// place between frames, so a steady scene allocates nothing. The buildings cast into the sun's
// shadow map, which is redrawn only as the sun turns (SunShadow.ts), so whatever changes their
// shape asks for a redraw. A prop may rise above everything the island grows, so each prop's box
// grows the sun map's casters (GameViewOptions.holdOpaque).
//
// First draws: a mesh whose material or vertex layout nothing on screen has drawn yet builds its
// pipelines in the frame that first shows it, synchronously: the chest's model stalled its frame by
// about 0.7 s on a cold shader cache, the placement ring by about 0.2 s. So everything that can
// first show mid-game has a sample in `propSamples` (the HUD adds its own, GameHud.samples), and
// the game compiles their pipelines off the frame once its first frame has drawn (Game.render,
// GameContext.compileDraws). A sample must be built as the real thing is (the same view class,
// material and attributes, castShadow and receiveShadow), since that is what the pipelines are
// keyed by, and shares the real thing's material where it can, so that the shaders are built too
// (Props.ts buildingMaterial). The samples are never drawn and are kept for the app's life:
// disposing one would release the pipelines it shares with the props drawn later. An islander's
// figure has no sample: each load brings its own material, so `loadLook` hands a figure over only
// once its own draws are compiled.

export interface GameViewOptions {
	sim: Sim;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	invalidateSunShadow(): void;
	/** grow the sun's shadow casters to hold a prop's box (GameContext) */
	holdOpaque( box: THREE.Box3 ): void;
	/** `look`: an index of packages/island/characters/looks.ts; the body is used where the look
	 * takes one */
	loadLook( look: number, body: Body ): Promise<Figure>;
	/** a figure keeps the sex it was made with */
	body( v: Readonly<Villager> ): Readonly<Body>;
	/** for the stand-in shown when its figure cannot load */
	lookColours( look: number ): LookColours;
	fires: Fires;
	/** game ticks per second of the scene's clock at the game's normal pace: the meadow's trail
	 * recovers by it (world/Trample.ts) */
	ticksPerSecond(): number;
}

// Figures kept from the last GameView for the next one, by look, sex and what their load baked in
// for the body's age (a beard, the hair's grey): a loaded game has the same islanders, and loading
// a figure again leaves its islander unseen for a moment. The next view disposes whatever it does
// not take.
const spares = new Map<string, Figure[]>();
const spareKey = ( look: number, sex: Sex, baked: string ) => `${ look } ${ sex } ${ baked }`;

function disposeSpares(): void {

	for ( const list of spares.values() ) for ( const f of list ) disposeFigure( f );
	spares.clear();

}

let samples: THREE.Object3D[] | null = null;

/** One of each model the game can first show mid-game (see "First draws" above). */
export function propSamples(): THREE.Object3D[] {

	if ( samples ) return samples;
	samples = [];
	for ( const { id: kind, work } of buildingKinds() ) {

		// holding a supply, so a kind that runs on one stands as it does running
		const sample = ( done: number ): BuildingState => ( { id: kind, kind, x: 0, z: 0, worked: { heavy: work.heavy * done, fine: work.fine * done }, items: {}, stored: 1 } );
		samples.push( modelOf( sample( 1 ), 0, null ).mesh );
		// half built, so it shows the marks, the frame and a heap
		samples.push( new SiteView( sample( 0.5 ), () => 0 ).mesh );

	}
	samples.push( new PileView( { id: 'pile', x: 0, z: 0, items: { stone: 1 } }, () => 0 ).mesh );
	return samples;

}

/** `update` follows a state of the building (a fire lit) each frame, saying whether its shape
 * changed. */
interface BuildingModel { readonly mesh: THREE.Mesh; update?( b: BuildingState ): boolean; dispose(): void }

/** By building kind (sim/registry.ts BuildingDef); one without a row shows its site finished. */
/** `fires` null: a sample's, which lights no fire */
const MODELS: Readonly<Record<string, ( b: BuildingState, ground: number, fires: Fires | null ) => BuildingModel>> = {
	chest: ( b, ground ) => new ChestView( b, ground ),
	bed: ( b, ground ) => new BedView( b, ground ),
	campfire: ( b, ground, fires ) => new CampfireView( b, ground, fires ),
};

function modelOf( b: BuildingState, ground: number, fires: Fires | null ): BuildingModel {

	return Object.hasOwn( MODELS, b.kind ) ? MODELS[ b.kind ]( b, ground, fires ) : new SiteView( b, () => ground );

}

/** the seats round a fire, and how near its middle (m) the feet of one sitting or lying there come:
 * outside its stones and its flame (CampfireView.ts) */
const SEATS = 6, FEET = 0.55;
/** how far ahead of its hips the feet of a body sitting or lying on its back reach (m) */
const SITTING_REACH = 0.9, LYING_REACH = 0.95;

/** how far from where it stands (m) an islander goes to take a thing from its heap, or to lay it there */
const REACH = 1.6;

/** The heavy kind its bag holds most of; null: nothing heavy. */
function carryOf( v: Readonly<Villager> ): Carry | null {

	let best: Carry | null = null;
	for ( const kind in v.bag ) {

		const n = v.bag[ kind ];
		if ( n > 0 && isHeavy( kind ) && ( ! best || n > best.n || ( n === best.n && kind < best.kind ) ) ) best = { kind, n };

	}
	return best;

}

/** Its site until it is built, then its model. */
interface BuildingDraw { x: number; z: number; site: SiteView | null; model: BuildingModel | null; stamp: number }

export class GameView {

	private readonly options: GameViewOptions;
	private readonly group = new THREE.Group();
	// named for the profiler's content list (app/main.ts)
	private readonly islanders = new THREE.Group();
	private readonly props = new THREE.Group();
	private readonly villagers: VillagerView[] = [];
	private readonly byId = new Map<EntityId, VillagerView>();
	private readonly buildings = new Map<string, BuildingDraw>();
	private readonly piles = new Map<string, PileView>();
	// by the fire's id: who sits where, and the frame they last rested there
	private readonly seats = new Map<string, Map<EntityId, { k: number; stamp: number }>>();
	private stamp = 0;
	private disposed = false;

	constructor( options: GameViewOptions ) {

		this.options = options;
		this.group.name = 'game';
		this.islanders.name = 'islanders';
		this.props.name = 'buildings';
		this.group.add( this.islanders, this.props );
		options.scene.add( this.group );
		options.fires.setScale( FLAME_SCALE );
		// the fire's bake loads now, not in the frame the first fire is lit in
		options.fires.preload();
		// (and the figures, so that their pipelines build beside the world's while the page loads)
		for ( const v of options.sim.state.villagers ) this.viewOf( v );

	}

	/** Its feet (world metres), into `out`; false while nothing is drawn for it. */
	anchor( id: EntityId, out: THREE.Vector3 ): boolean {

		const view = this.byId.get( id );
		if ( ! view || ! view.drawn ) return false;
		out.copy( view.root.position );
		return true;

	}

	/** World metres, into `out`, wherever its pose puts it; false while nothing is drawn for it. */
	crown( id: EntityId, out: THREE.Vector3 ): boolean {

		const view = this.byId.get( id );
		if ( ! view || ! view.drawn ) return false;
		out.copy( view.crown );
		return true;

	}

	/** In metres, feet to crown. */
	figureHeight( id: EntityId ): number {

		return this.byId.get( id )?.figure?.height ?? FIGURE_HEIGHT;

	}

	/** An islander's, a building's or a pile's object, for the highlight to copy; null while
	 * nothing is drawn for it. */
	drawn( id: string ): THREE.Object3D | null {

		const view = this.byId.get( id );
		if ( view ) return view.drawn ? view.root : null;
		const pile = this.piles.get( id );
		if ( pile ) return pile.mesh;
		const draw = this.buildings.get( id );
		return draw?.model?.mesh ?? draw?.site?.mesh ?? null;

	}

	/** Those that part the meadow (world/Trample.ts). */
	walkers(): VillagerView[] {

		return this.villagers.filter( ( v ) => v.drawn );

	}

	/** True once the view has drawn a frame and every islander shows something (its figure or a
	 * stand-in). */
	get ready(): boolean {

		return this.stamp > 0 && this.villagers.every( ( v ) => v.drawn );

	}

	/**
	 * Per frame, after the simulation advanced and before the frame's first pass, which draws the
	 * figures' shadows (render's lighting/MovingShadows.ts).
	 */
	update( realDt: number ): void {

		if ( this.disposed ) return;
		const { sim } = this.options;
		const state = sim.state, grid = sim.grid;
		const factor = sim.paused ? 0 : 1;
		const stamp = ++ this.stamp;
		const kindOf = ( place: unknown ) => typeof place === 'string' ? sim.resources.get( place )?.kind : undefined;

		// one figure a frame puts on a body prepared for its age (a copy of its meshes and rig)
		let swap = true;
		for ( const v of state.villagers ) {

			const body = this.options.body( v ), view = this.viewOf( v );
			view.stamp = stamp;
			const carry = carryOf( v );
			if ( ! alike( carry, view.carries ) ) view.heap = this.heapBy( v, view.carries, carry );
			view.carries = carry;
			if ( view.update( v, body.age, grid, this.above, sim.alpha, realDt, factor, swap, this.restOf( v ), carry, kindOf ) ) swap = false;
			view.record( state.systems.clock.tick + sim.alpha, this.options.ticksPerSecond() );

		}
		if ( spares.size > 0 ) disposeSpares();
		this.sweep( stamp );
		this.sweepSeats( stamp );
		if ( this.syncPlaces( stamp ) ) this.options.invalidateSunShadow();

	}

	// An islander's view, made at its first call, its figure taken over from the last view or loading.
	private viewOf( v: Readonly<Villager> ): VillagerView {

		const body = this.options.body( v );
		let view = this.byId.get( v.id );
		if ( ! view ) {

			view = new VillagerView( v.id, v.look, body.sex );
			this.villagers.push( view );
			this.byId.set( v.id, view );
			this.islanders.add( view.root );
			const spare = spares.get( spareKey( v.look, body.sex, bakedFor( body ) ) )?.pop();
			if ( spare ) view.attach( spare );

		}
		if ( ! view.drawn && ! view.loading ) this.load( view, body.age );
		return view;

	}

	// The rules turn a body only as it walks, stand a sleeper beside the bed and have a body wait
	// by a fire; this is what the figure shows of it. Null: as the rules turn them.
	private restOf( v: Readonly<Villager> ): Rest | null {

		const call = v.action?.call;
		const { sim } = this.options;
		const args = ( call?.args ?? {} ) as { action?: unknown; place?: unknown };
		const asleep = call?.tool === 'do' && args.action === 'sleep';
		if ( call?.tool === 'wait' || asleep ) {

			const b = asleep ? sim.state.buildings.find( ( x ) => x.id === args.place ) : undefined;
			if ( b && stageOf( b ) === 'built' ) return { posture: 'lie', seat: sleeperAt( b ) };
			const fire = this.fireBy( v );
			if ( fire ) return { posture: asleep ? 'lie' : 'sit', seat: this.seatBy( fire, v, asleep ) };
			return asleep ? { posture: 'lie' } : null;

		}
		if ( ! call && v.lying ) return { posture: 'lie' };
		if ( call?.tool !== 'do' || typeof args.place !== 'string' ) return null;
		const b = sim.state.buildings.find( ( x ) => x.id === args.place );
		const at = b ?? sim.resources.get( args.place ) ?? sim.state.piles.find( ( p ) => p.id === args.place ) ?? sim.villager( args.place )?.pos;
		return at ? { face: { x: at.x, z: at.z } } : null;

	}

	// A built bed's deck, else 0.
	private readonly above = ( x: number, z: number ): number => {

		for ( const b of this.options.sim.state.buildings ) {

			if ( b.kind !== 'bed' || Math.abs( b.x - x ) > 1.5 || Math.abs( b.z - z ) > 1.5 || stageOf( b ) !== 'built' ) continue;
			const h = deckAbove( b, x, z );
			if ( h > 0 ) return h;

		}
		return 0;

	};

	// the nearest lit fire whose warmth a body is in
	private fireBy( v: Readonly<Pick<Villager, 'pos'>> ): BuildingState | undefined {

		let best: BuildingState | undefined, near = Infinity;
		for ( const b of this.options.sim.state.buildings ) {

			const warms = buildingKind( b.kind )?.warms, d = Math.hypot( b.x - v.pos.x, b.z - v.pos.z );
			if ( warms && d < warms.radius && d < near && isRunning( b ) ) {

				best = b;
				near = d;

			}

		}
		return best;

	}

	// One of SEATS round the fire, from a bearing of the fire's own: sitting, they face it; lying,
	// they lie down away from it, their soles toward it. One coming to rest takes the free seat
	// nearest the side they stand on and keeps it while they rest there, so a seat is never taken
	// twice and nobody is moved by another's coming.
	private seatBy( fire: BuildingState, v: Readonly<Villager>, lying: boolean ): { x: number; z: number; turn: number } {

		let table = this.seats.get( fire.id );
		if ( ! table ) this.seats.set( fire.id, table = new Map() );
		const base = hashAt( fire.x, fire.z, 7 ) * 2 * Math.PI, step = 2 * Math.PI / SEATS;
		let seat = table.get( v.id );
		if ( ! seat ) {

			const taken = new Set( [ ...table.values() ].map( ( t ) => t.k ) ), side = Math.atan2( v.pos.x - fire.x, v.pos.z - fire.z );
			let k = 0, best = Infinity;
			for ( let n = 0; n < SEATS; n ++ ) {

				const off = Math.abs( Math.atan2( Math.sin( base + n * step - side ), Math.cos( base + n * step - side ) ) );
				if ( ! taken.has( n ) && off < best ) {

					k = n;
					best = off;

				}

			}
			table.set( v.id, seat = { k, stamp: this.stamp } );

		}
		seat.stamp = this.stamp;
		const a = base + seat.k * step, r = FEET + ( lying ? LYING_REACH : SITTING_REACH );
		return { x: fire.x + Math.sin( a ) * r, z: fire.z + Math.cos( a ) * r, turn: a + Math.PI };

	}

	private sweepSeats( stamp: number ): void {

		for ( const [ fire, table ] of this.seats ) {

			for ( const [ id, seat ] of table ) if ( seat.stamp !== stamp ) table.delete( id );
			if ( table.size === 0 ) this.seats.delete( fire );

		}

	}

	private load( view: VillagerView, age: number ): void {

		const look = view.look;
		view.loading = true;
		this.options.loadLook( look, { sex: view.sex, age } ).then( ( figure ) => {

			// the islander may have gone (or the game closed) while its figure loaded
			if ( this.disposed || this.byId.get( view.id ) !== view ) disposeFigure( figure );
			else view.attach( figure );

		}, ( error: unknown ) => {

			if ( this.disposed || this.byId.get( view.id ) !== view ) return;
			// a stand-in, so the islander stays seen
			view.showStandIn( standIn( look, this.options.lookColours( look ) ) );
			view.loading = false;
			console.error( `Could not load the figure for look ${ look }`, error );

		} );

	}

	private add( mesh: THREE.Mesh ): void {

		this.props.add( mesh );
		this.options.holdOpaque( new THREE.Box3().setFromObject( mesh ) );

	}

	// The heap that a thing lies in which an islander has just taken up, or comes to lie in which it
	// has put down: the pile's or the site's its last call named, or the nearest pile of the kind for
	// the ground.
	private heapBy( v: Readonly<Villager>, had: Carry | null, has: Carry | null ): Heap | null {

		const { piles, buildings } = this.options.sim.state, { place } = ( v.last?.call.args ?? {} ) as { place?: unknown };
		const far = ( at: { x: number; z: number } ) => Math.hypot( at.x - v.pos.x, at.z - v.pos.z );
		const heap = ( id: string, at: HeapAt | null ): Heap => ( { id, at: at && far( at ) < REACH ? at : null } );
		if ( has && ( ! had || has.n > had.n ) ) {

			// (as it was drawn: the pile may be gone with what was taken)
			const from = typeof place === 'string' ? this.piles.get( place ) : undefined;
			return from ? heap( place as string, from.heap ) : null;

		}
		if ( ! had ) return null;
		const site = buildings.find( ( b ) => b.id === place ), drawn = site && this.buildings.get( site.id )?.site;
		if ( site ) return drawn ? heap( site.id, drawn.heapOf( site, had.kind ) ) : null;
		const pile = piles.filter( ( p ) => pileKind( p ) === had.kind && far( p ) < REACH ).sort( ( a, b ) => far( a ) - far( b ) )[ 0 ];
		return pile ? heap( pile.id, heapOf( groupPiles( piles ).get( pile.id )! ) ) : null;

	}

	// The buildings and the piles as they are drawn: the rules have a thing in its heap as soon as it is
	// put down, and until the hands have laid it there it is in them alone.
	private laid(): { buildings: readonly BuildingState[]; piles: readonly PileState[] } {

		let { buildings, piles }: { buildings: readonly BuildingState[]; piles: readonly PileState[] } = this.options.sim.state;
		for ( const { bears, carries, heap } of this.villagers ) {

			if ( ! heap || ! bears || alike( bears, carries ) ) continue;
			const { kind } = bears, n = bears.n - ( carries?.kind === kind ? carries.n : 0 );
			if ( n <= 0 ) continue;
			const without = <T extends BuildingState | PileState>( p: T ): T => p.id === heap.id ? { ...p, items: { ...p.items, [ kind ]: Math.max( ( p.items[ kind ] ?? 0 ) - n, 0 ) } } : p;
			buildings = buildings.map( without );
			piles = piles.map( without ).filter( ( p ) => p.items[ pileKind( p ) ] > 0 );

		}
		return { buildings, piles };

	}

	/** True when what casts a shadow changed. */
	private syncPlaces( stamp: number ): boolean {

		const { grid } = this.options.sim, { buildings, piles } = this.laid(), height = ( x: number, z: number ) => grid.height( x, z );
		let changed = false;
		for ( const b of buildings ) {

			let draw = this.buildings.get( b.id );
			// a different building under the same id (a loaded game's) is drawn anew
			if ( draw && ( draw.x !== b.x || draw.z !== b.z ) ) {

				this.drop( draw );
				draw = undefined;

			}
			if ( ! draw ) this.buildings.set( b.id, draw = { x: b.x, z: b.z, site: null, model: null, stamp } );
			draw.stamp = stamp;
			const ground = grid.height( b.x, b.z );
			if ( stageOf( b ) === 'built' ) {

				if ( draw.model ) {

					if ( draw.model.update?.( b ) ) changed = true;
					continue;

				}
				draw.site?.dispose();
				draw.site = null;
				draw.model = modelOf( b, ground, this.options.fires );
				this.add( draw.model.mesh );
				changed = true;

			} else if ( ! draw.site ) {

				draw.site = new SiteView( b, height );
				this.add( draw.site.mesh );
				changed = true;

			} else if ( draw.site.update( b ) ) changed = true;

		}
		for ( const [ id, draw ] of this.buildings ) {

			if ( draw.stamp === stamp ) continue;
			this.drop( draw );
			this.buildings.delete( id );
			changed = true;

		}
		const groups = groupPiles( piles );
		for ( const p of piles ) {

			let draw = this.piles.get( p.id );
			const group = groups.get( p.id )!;
			if ( draw && ! draw.draws( p ) ) {

				draw.dispose();
				draw = undefined;

			}
			if ( draw ) changed = draw.update( p, height, group ) || changed;
			else {

				this.piles.set( p.id, draw = new PileView( p, height, group ) );
				this.add( draw.mesh );
				changed = true;

			}

		}
		if ( this.piles.size > piles.length ) for ( const [ id, draw ] of this.piles ) if ( ! piles.some( ( p ) => p.id === id ) ) {

			draw.dispose();
			this.piles.delete( id );
			changed = true;

		}
		return changed;

	}

	private drop( draw: BuildingDraw ): void {

		draw.site?.dispose();
		draw.model?.dispose();
		draw.site = draw.model = null;

	}

	private sweep( stamp: number ): void {

		const list = this.villagers;
		for ( let k = list.length - 1; k >= 0; k -- ) {

			const view = list[ k ];
			if ( view.stamp === stamp ) continue;
			list.splice( k, 1 );
			if ( this.byId.get( view.id ) === view ) this.byId.delete( view.id );
			view.dispose();

		}

	}

	dispose(): void {

		if ( this.disposed ) return;
		this.disposed = true;
		// the next view takes these over; anything older is stale by now
		disposeSpares();
		for ( const v of this.villagers ) {

			const f = v.release();
			if ( ! f ) continue;
			const key = spareKey( v.look, v.sex, f.baked );
			let list = spares.get( key );
			if ( ! list ) spares.set( key, list = [] );
			list.push( f );

		}
		for ( const v of this.villagers ) v.dispose();
		this.villagers.length = 0;
		this.byId.clear();
		for ( const draw of this.buildings.values() ) this.drop( draw );
		this.buildings.clear();
		for ( const draw of this.piles.values() ) draw.dispose();
		this.piles.clear();
		this.group.removeFromParent();

	}

}
