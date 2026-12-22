import * as THREE from 'three/webgpu';
import { FIGURE_HEIGHT, bakedFor, type Villager as Figure, type LookColours } from '../../island/index.ts';
import { type Body, type Sex } from '../../island/land.ts';
import type { EntityId } from '../sim/types.ts';
import type { Sim } from '../sim/Sim.ts';
import { stageOf } from '../sim/buildings.ts';
import { buildingKind, buildingKinds } from '../sim/registry.ts';
import { isRunning } from '../sim/supply.ts';
import { isHeavy } from '../sim/work.ts';
import type { BuildingState, Villager } from '../sim/types.ts';
import { standIn } from './StandIn.ts';
import { BedView, deckAbove, sleeperAt } from './BedView.ts';
import { CampfireView, FLAME_SCALE, type Fires } from './CampfireView.ts';
import { ChestView } from './ChestView.ts';
import { PileView, groupPiles } from './PileView.ts';
import { hashAt } from './Props.ts';
import { SiteView } from './SiteView.ts';
import { VillagerView, disposeFigure, type Carry, type Rest } from './VillagerView.ts';

// The game drawn into the island scene: its islanders, construction sites and buildings.
//
// The game drawn into the island scene: its islanders, the items lying on the ground (PileView) and
// its buildings, each a construction site
// (SiteView, the same stages for every kind) until it is built and then its kind's own model
// (MODELS: ChestView, BedView, CampfireView), or, for a kind art has not drawn yet, its site finished (`modelOf`). Each
// frame it diffs the simulation's islanders and buildings by id (create, update, remove) and keeps
// every view in place between frames, so a steady scene allocates nothing. The buildings cast into the sun's shadow map, which is redrawn only as the sun turns
// (SunShadow.ts): whatever changes their shape (a site set down or grown by a piece, a building
// finished) asks for a redraw. A prop may rise above everything the island grows, so each prop's
// box grows the sun map's casters (GameViewOptions.holdOpaque).
// An islander at work at a place that stands somewhere faces it, one asleep on a built bed lies
// down on it and one asleep anywhere else lies down where they stand, and one waiting within the
// warmth of a lit fire sits down facing it (`restOf`, VillagerView): the rules turn a body only as
// it walks, stand a sleeper beside the bed and have a body wait by a fire, and this is what the
// figure shows of it. What a body carries of the heavy pieces it carries in its arms (`carryOf`).
//
// First draws: a mesh whose material or vertex layout nothing on screen has drawn yet builds its
// pipelines in the frame that first shows it, synchronously: the chest's model stalled the frame
// it appeared in by about 0.7 s on a cold shader cache (its main pass and its shadow-map pass),
// the placement ring by about 0.2 s. So everything that can first show mid-game has a sample in
// `propSamples` (each kind's model and its construction site; the HUD adds its own,
// GameHud.samples), and the game compiles their pipelines off the frame once its first frame has
// drawn (Game.render, GameContext.compileDraws). A sample must be built as the real thing is (the same view class,
// material and attributes, castShadow and receiveShadow), since that is what the pipelines are
// keyed by, and shares the real thing's material where it can, so that the shaders are built too
// (Props.ts buildingMaterial: every building and site shares one). The samples are never drawn and
// are kept for the app's life: disposing one would
// release the pipelines it shares with the props drawn later. An islander's figure has no sample:
// each load brings its own material, so `loadLook` hands a figure over only once its own draws
// are compiled (main.ts), and a figure taken over on a load keeps the pipelines it drew with.

export interface GameViewOptions {
	sim: Sim;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	/** redraw the sun's shadow map: what casts into it changed */
	invalidateSunShadow(): void;
	/** grow the sun's shadow casters to hold a prop's box (GameContext) */
	holdOpaque( box: THREE.Box3 ): void;
	/** a skinned islander figure for a look index (packages/island/characters/looks.ts), with a body where the look takes one */
	loadLook( look: number, body: Body ): Promise<Figure>;
	/** an islander's sex and age (its figure keeps the sex it was made with) */
	body( v: Readonly<Villager> ): Readonly<Body>;
	/** the colours of a look index, for the stand-in shown when its figure cannot load */
	lookColours( look: number ): LookColours;
	/** where the campfires burn (the render pipeline's: CampfireView) */
	fires: Fires;
	/** game ticks per second of the scene's clock at the game's normal pace (the day's length):
	 * the meadow's trail recovers by it (world/Trample.ts) */
	ticksPerSecond(): number;
}

// Figures kept from the last GameView for the next one, by look, sex and what their load baked in
// for the body's age (`spareKey`: a beard, the hair's grey): a loaded game has the same islanders,
// and taking a figure over is instant where loading it again leaves the islanders unseen for a
// moment. The next view disposes whatever it does not take.
const spares = new Map<string, Figure[]>();
const spareKey = ( look: number, sex: Sex, baked: string ) => `${ look } ${ sex } ${ baked }`;

function disposeSpares(): void {

	for ( const list of spares.values() ) for ( const f of list ) disposeFigure( f );
	spares.clear();

}

let samples: THREE.Object3D[] | null = null;

/** One of each model the game can first show mid-game (see "First draws" above), made once. */
export function propSamples(): THREE.Object3D[] {

	if ( samples ) return samples;
	samples = [];
	for ( const { id: kind, work } of buildingKinds() ) {

		// (holding a supply, so a kind that runs on one stands as it does running: the campfire lit)
		const sample = ( done: number ): BuildingState => ( { id: kind, kind, x: 0, z: 0, worked: { heavy: work.heavy * done, fine: work.fine * done }, items: {}, stored: 1 } );
		samples.push( modelOf( sample( 1 ), 0, null ).mesh );
		// its site half built (the marks, the frame, the pile)
		samples.push( new SiteView( sample( 0.5 ), 0 ).mesh );

	}
	// and items lying on the ground, one of them
	samples.push( new PileView( { id: 'pile', x: 0, z: 0, items: { stone: 1 } }, 0 ).mesh );
	return samples;

}

/** A built building's model; one that shows a state of the building (a fire lit) follows it each
 * frame, saying whether its shape changed. */
interface BuildingModel { readonly mesh: THREE.Mesh; update?( b: BuildingState ): boolean; dispose(): void }

/** The finished models art has drawn, by building kind (sim/registry.ts BuildingDef). */
/** (`fires` null: a sample's, which lights no fire) */
const MODELS: Readonly<Record<string, ( b: BuildingState, ground: number, fires: Fires | null ) => BuildingModel>> = {
	chest: ( b, ground ) => new ChestView( b, ground ),
	bed: ( b, ground ) => new BedView( b, ground ),
	campfire: ( b, ground, fires ) => new CampfireView( b, ground, fires ),
};

/** A built building's model: its kind's own, else its site finished (the frame standing whole). */
function modelOf( b: BuildingState, ground: number, fires: Fires | null ): BuildingModel {

	return Object.hasOwn( MODELS, b.kind ) ? MODELS[ b.kind ]( b, ground, fires ) : new SiteView( b, ground );

}

/** the seats round a fire, and how near its middle (m) the feet of one sitting or lying there come:
 * outside its stones and its flame (CampfireView.ts) */
const SEATS = 6, FEET = 0.55;
/** how far ahead of its root a seated figure's feet reach (m: the clip Sit, a leg stretched out),
 * and how far to its root's left a lying one's soles lie (m: the clip LieDown's end; they lie down
 * to their right) */
const SITTING_REACH = 0.65, LYING_SOLES = 0.2;

/** What an islander carries in its arms: the heavy kind its bag holds most of (none: nothing heavy). */
function carryOf( v: Readonly<Villager> ): Carry | null {

	let best: Carry | null = null;
	for ( const kind in v.bag ) {

		const n = v.bag[ kind ];
		if ( n > 0 && isHeavy( kind ) && ( ! best || n > best.n || ( n === best.n && kind < best.kind ) ) ) best = { kind, n };

	}
	return best;

}

/** A building as drawn: its site until it is built, then its model. */
interface BuildingDraw { x: number; z: number; site: SiteView | null; model: BuildingModel | null; stamp: number }

export class GameView {

	private readonly options: GameViewOptions;
	private readonly group = new THREE.Group();
	// the islanders and the props, each in a group of its own under `group`, named for the
	// profiler's content list (app/main.ts)
	private readonly islanders = new THREE.Group();
	private readonly props = new THREE.Group();
	private readonly villagers: VillagerView[] = [];
	private readonly byId = new Map<EntityId, VillagerView>();
	private readonly buildings = new Map<string, BuildingDraw>();
	private readonly piles = new Map<string, PileView>();
	// the seats taken round each fire (by its id): who sits where, and the frame they last rested there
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
		// (the fire's bake loads now, not in the frame the first fire is lit in)
		options.fires.preload();

	}

	/** Where an islander stands as drawn this frame (its feet, world metres), into `out`; false
	 * while nothing is drawn for it. The interface hangs its marks there (ui/People.ts). */
	anchor( id: EntityId, out: THREE.Vector3 ): boolean {

		const view = this.byId.get( id );
		if ( ! view || ! view.drawn ) return false;
		out.copy( view.root.position );
		return true;

	}

	/** The top of an islander's head as drawn this frame (world metres), into `out`, wherever its
	 * pose puts it (VillagerView `crown`); false while nothing is drawn for it. The interface's words
	 * and alerts hang over it (ui/People.ts). */
	crown( id: EntityId, out: THREE.Vector3 ): boolean {

		const view = this.byId.get( id );
		if ( ! view || ! view.drawn ) return false;
		out.copy( view.crown );
		return true;

	}

	/** An islander's height as drawn (m, feet to crown): its figure's, or a stand-in's. */
	figureHeight( id: EntityId ): number {

		return this.byId.get( id )?.figure?.height ?? FIGURE_HEIGHT;

	}

	/** An islander's, a building's or a pile's object as drawn, for the highlight to copy; null while nothing
	 * is drawn for it. */
	drawn( id: string ): THREE.Object3D | null {

		const view = this.byId.get( id );
		if ( view ) return view.drawn ? view.root : null;
		const pile = this.piles.get( id );
		if ( pile ) return pile.mesh;
		const draw = this.buildings.get( id );
		return draw?.model?.mesh ?? draw?.site?.mesh ?? null;

	}

	/** The islanders drawn, which part the meadow (world/Trample.ts). */
	walkers(): VillagerView[] {

		return this.villagers.filter( ( v ) => v.drawn );

	}

	/** True once the view has drawn a frame and every islander shows something (its figure or a stand-in). */
	get ready(): boolean {

		return this.stamp > 0 && this.villagers.every( ( v ) => v.drawn );

	}

	/**
	 * Per frame, after the simulation advanced: sync the islanders and animate their figures (the
	 * frame's first pass then draws their shadows: render's lighting/MovingShadows.ts).
	 */
	update( realDt: number ): void {

		if ( this.disposed ) return;
		const { sim } = this.options;
		const state = sim.state, grid = sim.grid;
		// the game's pace against real time: 1 while it runs, 0 while paused
		const factor = sim.paused ? 0 : 1;
		const stamp = ++ this.stamp;
		const kindOf = ( place: unknown ) => typeof place === 'string' ? sim.resources.get( place )?.kind : undefined;

		// one figure a frame puts on a body prepared for its age (a copy of its meshes and rig)
		let swap = true;
		for ( const v of state.villagers ) {

			let view = this.byId.get( v.id );
			const body = this.options.body( v );
			if ( ! view ) {

				view = new VillagerView( v.id, v.look, body.sex );
				this.villagers.push( view );
				this.byId.set( v.id, view );
				this.islanders.add( view.root );
				const spare = spares.get( spareKey( v.look, body.sex, bakedFor( body ) ) )?.pop();
				if ( spare ) view.attach( spare );

			}
			view.stamp = stamp;
			if ( ! view.drawn && ! view.loading ) this.load( view, body.age );
			if ( view.update( v, body.age, grid, this.above, sim.alpha, realDt, factor, swap, this.restOf( v ), carryOf( v ), kindOf ) ) swap = false;
			view.record( state.systems.clock.tick + sim.alpha, this.options.ticksPerSecond() );

		}
		// the figures this view did not take over from the last one
		if ( spares.size > 0 ) disposeSpares();
		this.sweep( stamp );
		this.sweepSeats( stamp );
		if ( this.syncPlaces( stamp ) ) this.options.invalidateSunShadow();

	}

	// Where an islander's body rests while they do something at a place (the header): asleep on a
	// built bed, stepping up onto its deck and lying down along it; resting within a lit fire's warmth (waiting, or asleep), sitting
	// or lying down at a seat of their own by it, facing it; asleep anywhere else, lying down where
	// they are, as is one who still lies where they came to, just woken (Villager.lying); at work at
	// a place that stands somewhere (a resource, a building, a pile, another islander), facing it.
	// None: as the rules turn them.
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

	// How high above the ground what stands at a point is to stand on: a built bed's deck, else 0.
	private readonly above = ( x: number, z: number ): number => {

		for ( const b of this.options.sim.state.buildings ) {

			if ( b.kind !== 'bed' || Math.abs( b.x - x ) > 1.5 || Math.abs( b.z - z ) > 1.5 || stageOf( b ) !== 'built' ) continue;
			const h = deckAbove( b, x, z );
			if ( h > 0 ) return h;

		}
		return 0;

	};

	// the lit fire whose warmth a body is in, the nearest (none: none)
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

	// An islander's seat by a fire: one of SEATS round it, from a bearing of the fire's own, their
	// feet FEET from its middle: sitting, they face it; lying, they stand side on to it and lie down
	// away from it, their soles toward it. One coming to rest by the fire takes the free seat nearest the side they stand on,
	// and keeps it while they rest there (`seats`, swept each frame of those who no longer do), so
	// a seat is never taken twice and nobody is moved by another's coming.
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
		const a = base + seat.k * step, r = FEET + ( lying ? LYING_SOLES : SITTING_REACH );
		return { x: fire.x + Math.sin( a ) * r, z: fire.z + Math.cos( a ) * r, turn: a + ( lying ? Math.PI / 2 : Math.PI ) };

	}

	// the seats of those who no longer rest by a fire this frame let go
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

	// A prop into the scene, and its box into the sun's casters.
	private add( mesh: THREE.Mesh ): void {

		this.props.add( mesh );
		this.options.holdOpaque( new THREE.Box3().setFromObject( mesh ) );

	}

	/** Draw the buildings and the piles as the state holds them; true when what casts a shadow changed. */
	private syncPlaces( stamp: number ): boolean {

		const { sim } = this.options;
		const state = sim.state, grid = sim.grid;
		let changed = false;
		for ( const b of state.buildings ) {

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

				draw.site = new SiteView( b, ground );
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
		const groups = groupPiles( state.piles );
		for ( const p of state.piles ) {

			let draw = this.piles.get( p.id );
			const group = groups.get( p.id )!;
			if ( draw && ! draw.draws( p ) ) {

				draw.dispose();
				draw = undefined;

			}
			if ( draw ) changed = draw.update( p, group ) || changed;
			else {

				this.piles.set( p.id, draw = new PileView( p, grid.height( p.x, p.z ), group ) );
				this.add( draw.mesh );
				changed = true;

			}

		}
		if ( this.piles.size > state.piles.length ) for ( const [ id, draw ] of this.piles ) if ( ! state.piles.some( ( p ) => p.id === id ) ) {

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

	/** Remove views whose islander was not seen this frame. */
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
		// the next view takes these over (anything older is stale by now)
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
