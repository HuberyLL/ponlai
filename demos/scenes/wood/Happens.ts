// What happens in the wood for the effects to show (packages/render/effects/): asked for by the name of its kind,
// where and when. The wood lends its wind, its ground, the shapes of what flies about, the people and things that may hold
// an energy, its fire and what glows in it.
import type { GpuBuffer, Kit, RenderPass } from '../../../packages/render/detail/index.ts';
import { along, unit, type SmallLight, type Light, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import { Effects, KINDS, body, campfire, spores, tried, type Copies, type Happening, type Kind } from '../../../packages/render/effects/index.ts';
import type { Open } from './Airborne.ts';
import type { Movers } from './Movers.ts';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import breeze from './breeze.wgsl?raw';

/** `at`: where, along x and z, on the ground, or with its height between the two; the rest as the effects have it (Happening.ts `Happening`), but `kind` by its name, an element on a shape (`water@stream`: trials.ts), of whose numbers some may be others (`with`), or in numbers. */
export interface Asked { kind: string | Kind; with?: Parameters<typeof tried>[ 1 ]; at?: readonly number[]; when?: number; until?: number; seed?: number; size?: number; much?: number; hard?: number; places?: Happening[ 'places' ]; toward?: Vec; ground?: Vec; light?: Vec; bright?: number }

/** The most plants that spores rise from; and how far off from where they are asked for, metres. */
const SPRINGS = 256, NEAR = 14;

/** What glows round a place, the nearest first. */
function springs( glows: readonly SmallLight[], [ x, , z ]: Vec ): readonly SmallLight[] {

	const off = ( { at }: SmallLight ) => Math.hypot( at[ 0 ] - x, at[ 2 ] - z );
	return glows.filter( ( g ) => off( g ) < NEAR ).sort( ( a, b ) => off( a ) - off( b ) ).slice( 0, SPRINGS );

}

/** How far shapes go from their middle along their own axes, on the whole. */
const halfOf = ( boxes: readonly ( readonly number[] )[] ) => [ 0, 1, 2 ].map( ( a ) => boxes.reduce( ( sum, b ) => sum + ( b[ a + 3 ] - b[ a ] ) / 2 / boxes.length, 0 ) ) as unknown as Vec;

export class Happens {

	private readonly effects: Effects;
	private view: PlaceView = { eye: [ 0, 0, 0 ], target: [ 0, 0, - 1 ], fov: 40 };
	private told = false;

	constructor( kit: Kit, private readonly place: Place, private readonly asked: readonly Asked[] ) {

		const { bodies = {}, shapes = {}, things, meshes } = place.file, numbers = ( [ offset, count ]: readonly [ number, number ] ) => new Float32Array( place.data, offset, count );
		this.effects = new Effects( kit, { bodies: Object.fromEntries( Object.entries( bodies ).map( ( [ name, { at, off, long, size } ] ) => [ name, body( numbers( at ), numbers( off ), long, size, { thing: name } ) ] ) ), things, views: place.views, breeze: { code: place.sway.code + breeze, bindings: place.sway.bindings }, drift: () => this.drift, ground: ( x, z ) => place.groundAt( x, z ), shapes: Object.fromEntries( Object.entries( shapes ).map( ( [ name, own ] ) => [ name, { meshes: own, half: halfOf( own.map( ( m ) => meshes[ m ].box ) ) } ] ) ), draws: { layout: place.layout, draw: ( pass, copies ) => place.draw( pass, copies ) }, fires: place.played ? { campfire: place.played.file } : {} } );

	}

	look( view: PlaceView ): void { this.view = view; }

	/** What the wind does among the stems on the whole (breeze.wgsl). */
	private get drift(): Vec {

		const { toward: [ x, z ], strength } = this.place.breeze;
		return [ 0.33 * strength * x, 0, 0.33 * strength * z ];

	}

	/** What each asks for; nothing, where the fire it is about does not burn. (The fire's light and the plants' are known once the light shines.) */
	private happening( { kind, with: other, at = [], when = 0, seed = 1, light, bright = 1, ...more }: Asked ): Happening | null {

		const { place } = this, [ x = 0, y = 0, z = y ] = at, where: Vec = at.length === 3 ? [ x, y, z ] : [ x, at.length ? place.groundAt( x, y ) : 0, y ];
		if ( kind === 'campfire' ) {

			const fire = place.embers();
			return fire && { kind: campfire( light ?? fire.light, bright ), at: fire.foot, when, seed, ...more };

		}
		if ( kind === 'spores' ) return { kind: spores( light ?? [ 30, 30, 30 ] ), at: [ 0, 0, 0 ], when, seed, ...more, places: springs( place.shown, where ) };
		const own = typeof kind !== 'string' ? kind : kind.includes( '@' ) ? tried( kind, other ) : KINDS[ kind ];
		// (places on the ground, unless they say how high)
		if ( more.places ) more.places = more.places.map( ( p ) => ( p.at.length === 3 ? p : { ...p, at: [ p.at[ 0 ], place.groundAt( p.at[ 0 ], p.at[ 1 ] ) + 0.02, p.at[ 1 ] ] as Vec } ) );
		if ( ! own ) throw new Error( `no effect is called '${ String( kind ) }'` );
		// (what a body holds is where that stands)
		const holds = own.holds?.map( ( held ) => ( typeof held.where === 'string' ? place.file.bodies?.[ held.where ]?.foot : undefined ) ).find( ( foot ) => foot !== undefined );
		return { kind: own, at: at.length === 0 && holds ? holds : where, when, seed, ...more };

	}

	private tell(): void {

		if ( ! this.told ) this.effects.happen( this.asked.map( ( a ) => this.happening( a ) ).filter( ( h ) => h !== null ) );
		this.told = true;

	}

	/** What shines by a second, for as long as a game's frame is open: what does in the wood itself, and what happens there. */
	lit( shining: Shining, time: number ): Shining {

		this.tell();
		const lamps = this.effects.lamps( { from: time - 1 / 120, long: 1 / 60 } );
		return lamps.length > 0 ? { ...shining, lamps: [ ...( shining.lamps ?? [] ), ...lamps ] } : shining;

	}

	/** Finds all of it as it is while a frame is open, and hands back the pieces that are to be drawn with the wood's own things. */
	find( light: Light, things: Things, open: Open, movers?: Movers ): Copies {

		const { effects, view: { eye, target } } = this, off = target.map( ( t, a ) => t - eye[ a ] ) as unknown as Vec;
		this.tell();
		effects.find( light, things.eye, open, ( far ) => along( eye, unit( far < 4 ? off : [ off[ 0 ], 0, off[ 2 ] ] ), far ), movers?.now );
		this.place.wear( effects.worn( open.from + open.long / 2 ) );
		return effects.copies;

	}

	/** Draws what is solid of the elements among the wood's things. */
	stand( pass: RenderPass, things: Things ): void { this.effects.stand( pass, things.eye ); }

	lay( light: Light, things: Things, frame: GpuBuffer, turn: number ): void { this.effects.lay( light, things, frame, turn, this.view.eye ); }

	/** What of the elements is seen through, over all else. */
	upon( light: Light, things: Things, frame: GpuBuffer, turn: number ): void { this.effects.upon( light, things, frame, turn, this.view.eye, things.eye ); }

	destroy(): void { this.effects.destroy(); }

}
