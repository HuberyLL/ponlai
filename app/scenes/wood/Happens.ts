// What happens in the wood for the effects to show (packages/render/effects/): asked for by the name of its kind,
// where and when. The wood lends its wind, its ground, the shapes of what flies about, its fire and what glows in it.
import { along, unit, type GpuBuffer, type Kit, type Light, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import { Effects, KINDS, campfire, spores, type Copies, type Happening, type Kind } from '../../../packages/render/effects/index.ts';
import type { Open } from './Airborne.ts';
import type { Movers } from './Movers.ts';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import breeze from './breeze.wgsl?raw';

/** `at`: where, along x and z, on the ground, or with its height between the two; the rest as the effects have it (Happening.ts `Happening`), but `kind` by its name, or in numbers. */
export interface Asked { kind: string | Kind; at?: readonly number[]; when?: number; until?: number; seed?: number; size?: number; much?: number; hard?: number; places?: Happening[ 'places' ]; toward?: Vec; ground?: Vec; light?: Vec; bright?: number }

/** How far shapes go from their middle along their own axes, on the whole. */
const halfOf = ( boxes: readonly ( readonly number[] )[] ) => [ 0, 1, 2 ].map( ( a ) => boxes.reduce( ( sum, b ) => sum + ( b[ a + 3 ] - b[ a ] ) / 2 / boxes.length, 0 ) ) as unknown as Vec;

export class Happens {

	private readonly effects: Effects;
	private view: PlaceView = { eye: [ 0, 0, 0 ], target: [ 0, 0, - 1 ], fov: 40 };
	private told = false;

	constructor( kit: Kit, private readonly place: Place, private readonly asked: readonly Asked[] ) {

		this.effects = new Effects( kit, { breeze: { code: place.sway.code + breeze, bindings: place.sway.bindings }, ground: ( x, z ) => place.groundAt( x, z ), shapes: Object.fromEntries( Object.entries( place.file.shapes ?? {} ).map( ( [ name, meshes ] ) => [ name, { meshes, half: halfOf( meshes.map( ( m ) => place.file.meshes[ m ].box ) ) } ] ) ), draws: { layout: place.layout, draw: ( pass, copies ) => place.draw( pass, copies ) }, fires: place.played ? { campfire: place.played } : {} } );

	}

	look( view: PlaceView ): void { this.view = view; }

	/** What each asks for. (The fire's light and the plants' are known once the light shines.) */
	private happening( { kind, at = [], when = 0, seed = 1, light, bright = 1, ...more }: Asked ): Happening {

		const { place } = this, [ x = 0, y = 0, z = y ] = at, where: Vec = at.length === 3 ? [ x, y, z ] : [ x, at.length ? place.groundAt( x, y ) : 0, y ];
		if ( kind === 'campfire' ) {

			const fire = place.embers();
			if ( fire ) return { kind: campfire( light ?? fire.light, bright ), at: fire.foot, when, seed, ...more };

		}
		if ( kind === 'spores' ) return { kind: spores( light ?? [ 30, 30, 30 ] ), at: [ 0, 0, 0 ], when, seed, ...more, places: place.shown.slice( 0, 256 ) };
		const own = typeof kind === 'string' ? KINDS[ kind ] : kind;
		// (places on the ground, unless they say how high)
		if ( more.places ) more.places = more.places.map( ( p ) => ( p.at.length === 3 ? p : { ...p, at: [ p.at[ 0 ], place.groundAt( p.at[ 0 ], p.at[ 1 ] ) + 0.02, p.at[ 1 ] ] as Vec } ) );
		if ( ! own ) throw new Error( `no effect is called '${ String( kind ) }'` );
		return { kind: own, at: where, when, seed, ...more };

	}

	private tell(): void {

		if ( ! this.told ) this.effects.happen( this.asked.map( ( a ) => this.happening( a ) ) );
		this.told = true;

	}

	/** What shines by a second: what does in the wood itself, and what happens there. */
	lit( shining: Shining, time: number ): Shining {

		this.tell();
		// (what the wind does among the stems on the whole: breeze.wgsl)
		const { toward: [ x, z ], strength } = this.place.breeze, lamps = this.effects.lamps( time, [ 0.33 * strength * x, 0, 0.33 * strength * z ] );
		return lamps.length > 0 ? { ...shining, lamps: [ ...( shining.lamps ?? [] ), ...lamps ] } : shining;

	}

	/** Finds all of it as it is while a frame is open, and hands back the pieces that are to be drawn with the wood's own things. */
	find( light: Light, things: Things, open: Open, movers?: Movers ): Copies {

		const { effects, view: { eye, target } } = this, off = target.map( ( t, a ) => t - eye[ a ] ) as unknown as Vec;
		this.tell();
		effects.find( light, things.eye, open, ( far ) => along( eye, unit( far < 4 ? off : [ off[ 0 ], 0, off[ 2 ] ] ), far ), movers?.now );
		return effects.copies;

	}

	lay( light: Light, things: Things, frame: GpuBuffer, turn: number ): void { this.effects.lay( light, things, frame, turn, this.view.eye ); }

	destroy(): void { this.effects.destroy(); }

}
