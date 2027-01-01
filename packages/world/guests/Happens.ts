// What happens in the open world and is soon over, or burns there: fire and its smoke, sparks, dust, what is thrown about, spells and the
// elements ( packages/render/effects/ ), as one of the world's guests. This lends the effects what the world has, its wind near the ground, how
// high its ground and its water lie, what its earth is like, the shapes of what flies about ( Pieces.ts ) and its light, and asks them for
// what they have to show at the right moments of a picture ( Guest.ts ). The world's own haze lies before it all; they add none to it.
import { BUFFER, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { Effects, KINDS, body, brighter, campfire, flickers, parseFire, spores, tried, type Copies, type Happening, type Kind } from '../../render/effects/index.ts';
import type { Lamp, Mist, Vec } from '../../render/light/index.ts';
import type { Around } from '../light/Around.ts';
import { GUESTS, type Draws, type Guest, type Lit, type Moment } from './Guest.ts';
import { Pieces } from './Pieces.ts';
import { linesOfFigure } from './Shapes.ts';
import among from './among.wgsl?raw';
import writes from './writes.wgsl?raw';

/** `sunlit`: how many times as brightly it shines by day, for what has to be seen in the sun. `free`: it lies wherever its shapes do in the world, and no ground is asked for. `at`: where, along x and z, as high over the ground or the water there as such a thing is held, or with its height between the two; none: some metres before the eye that first sees it. The
 * rest as the effects have it ( Happening.ts `Happening` ), but `kind` by its name, an element on a shape ( `water@stream`: trials.ts ), of whose numbers some may be others ( `with` ), or in numbers. */
export interface Wanted { kind: string | Kind; free?: boolean; sunlit?: number; with?: Parameters<typeof tried>[ 1 ]; at?: readonly number[]; when?: number; until?: number; seed?: number; size?: number; much?: number; hard?: number; places?: Happening[ 'places' ]; toward?: Vec; ground?: Vec; light?: Vec; bright?: number }

/** What of the world this asks. */
interface World { readonly around: Around | null; readonly tiles: { highAt( x: number, z: number ): number | null }; readonly cooked: { sea: number | null } }

/** how far before the eye it happens, metres, where nobody says */
const BEFORE = 5;
/** which way the wind blows, as the world's plants have it ( World.ts ), and what part of it goes near the ground on the whole ( among.wgsl ) */
const BLOWS = [ 0.86, 0.51 ] as const, AMONG = 0.33;
/** how long a picture is open, seconds */
const OPEN = 1 / 60;
/**
 * What holds where nobody says otherwise, for an element by its shape and for the rest by its name. `held`: how high over the ground it is; without, it is on the
 * ground. `goes`: a gate opens toward the eye that first sees it, chips fly to who strikes, and sand goes with the wind; without, up. `hard`: sand springs from sand.
 */
const USUAL: Readonly<Record<string, { held?: number; goes?: 'eye' | 'wind'; hard?: number }>> = {
	ball: { held: 1.3 }, blade: { held: 0.95 }, ring: { held: 0.75 }, gate: { held: 1.3, goes: 'eye' }, axeBlow: { held: 0.9, goes: 'eye' }, drifting: { goes: 'wind', hard: 1 },
};
const usual = ( { kind }: Wanted ): typeof USUAL[ string ] => ( typeof kind === 'string' ? USUAL[ kind.split( '@' ).pop()! ] : undefined ) ?? {};
/** What smoke and sparks are told of the haze: next to none, for the world has its own. */
const MIST = { thick: 1e-8, ahead: 0.8 };
/** so high over the ground its flame begins, metres: the wood lies under it */
const FOOT = 0.05;
/** The ground has not changed where it lies no farther from what it was, metres. */
const SAME = 0.005;
/** So long has a camp fire burned that nobody saw begin, seconds. */
const BURNED = 70;

/**
 * A camp fire as the wood has it whose picture was agreed on: where in its flame its light lies, about its foot, and what part of it each place stands for; what it
 * brings to a white card a metre off to its side, and what part of that to one over it; and how bright its embers are.
 */
const FIRE = {
	places: [ [ - 0.006, 0.469, 0.015, 0.035 ], [ 0.019, 0.29, - 0.018, 0.057 ], [ - 0.012, 0.054, 0.051, 0.066 ], [ - 0.004, 0.294, 0.033, 0.069 ], [ 0.034, 0.196, - 0.025, 0.051 ], [ - 0.011, 0.15, 0.047, 0.067 ], [ 0.038, 0.033, 0.004, 0.066 ], [ - 0.027, 0.134, - 0.035, 0.075 ], [ 0.05, 0.156, 0.017, 0.054 ], [ 0.045, 0.092, 0.031, 0.061 ], [ - 0.051, 0.102, 0.017, 0.05 ], [ 0.001, 0.376, 0.019, 0.075 ], [ - 0.032, 0.044, - 0.034, 0.083 ], [ 0.028, 0.094, - 0.038, 0.058 ], [ 0.01, 0.222, 0.039, 0.064 ], [ - 0.025, 0.216, - 0.013, 0.07 ] ],
	light: [ 0.365, 0.11, 0.0034 ] as Vec, top: 0.271, embers: [ 25.9, 7.8, 0.24 ] as Vec, wide: 0.24,
};
/** its wood: which way each log lies, how long and how thick it is, how far its burning end is from the middle and how high; and so many coals */
const LOGS = [ [ 0.2, 0.46, 1, 0.03, 0.1 ], [ 1.5, 0.4, 0.85, 0.05, 0.13 ], [ 2.7, 0.44, 1.1, 0.02, 0.06 ], [ 4, 0.42, 0.9, 0.05, 0.12 ], [ 5.2, 0.38, 1.05, 0.04, 0.07 ] ] as const, COALS = 22;

/** The great moon lights a night so many times as brightly as the moon that the effects were made under (energies.ts `GIVES`), and the picture shows it no brighter: what shines in it shines as much more. In how small steps that comes and goes with the moon, stops. */
const MOONLIGHT = 7, STEPS = 1 / 8;
/** by day the light of what burns on a body is left out from twice so far on, and grows fainter on the way there, metres */
const LIT_BY_DAY = 14;

/** Chance by a number, 0 to 1. */
const lot = ( n: number ): number => { let h = Math.imul( n + 1, 0x9e3779b1 ); h = Math.imul( h ^ h >>> 15, 0x85ebca77 ); return ( ( h ^ h >>> 13 ) >>> 0 ) / 4294967296; };
const over = ( { kind }: Happening ): boolean => kind.holds?.some( ( held ) => held.where === 'person' ) ?? false;

export class Happens implements Guest {

	private readonly effects: Effects;
	private readonly pieces: Pieces;
	private readonly wind: GpuBuffer;
	private readonly eye: GpuBuffer;
	private readonly burns: GpuBuffer;
	private readonly mist: Mist;
	private readonly header: ReturnType<typeof parseFire>[ 'header' ] | null;
	private asked: readonly Wanted[] = [];
	/** what was asked for, as it is by day; and as it shines now, by so many times as brightly: on the whole, and then each of them */
	private plain: readonly Happening[] = [];
	private told: readonly Happening[] = [];
	private by: readonly number[] = [ 1 ];
	/** those of them that are camp fires, and what those burn; and figures that hold something, where a world has none of its own */
	private burning: readonly boolean[] = [];
	private fires: readonly Happening[] = [];
	private readonly wood: Copies;
	private settled = true;
	/** how high the ground lay at each when they were told: near the eye it comes more finely than from afar, and then they are told anew */
	private lain: readonly number[] = [];
	/** whether anything of it is to be seen in this picture */
	private shows = false;

	/** `fire`: the file of a camp fire's flame ( render/fire/FireFormat.ts ); without it one has none. */
	constructor( private readonly kit: Kit, private readonly world: World, fire: ArrayBuffer | null = null ) {

		const around = world.around!, pieces = this.pieces = new Pieces( kit ), { at, off, long, size } = linesOfFigure();
		this.wind = kit.buffer( 'what happens, wind', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.eye = kit.buffer( 'what happens, eye', 144, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.burns = kit.buffer( 'what happens, burns', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.wood = { instances: kit.buffer( 'the wood of fires', 48 * 512 ), draws: [] };
		this.mist = { ...MIST, top: around.floor[ 1 ] + 200, far: around.bounds.hi[ 0 ] };
		this.header = fire && parseFire( fire ).header;
		this.effects = new Effects( kit, {
			bodies: { person: body( at, off, long, size, { thing: 'person' } ) }, things: { sword: pieces.shapes.sword.meshes },
			breeze: { code: around.sway.code + among, bindings: { ...around.sway.bindings, wind: this.wind } }, drift: () => [ AMONG * BLOWS[ 0 ], 0, AMONG * BLOWS[ 1 ] ],
			ground: ( x, z ) => this.highAt( x, z ), shapes: pieces.shapes, draws: { layout: [], draw: () => {} }, writes: { code: writes, targets: GUESTS.targets.map( ( { format } ) => format ) }, fires: fire ? { campfire: fire } : {}, casts: true, smooth: true, lately: true,
		} );

	}

	/** All that ever happens: what is over, or has not begun, costs nothing. */
	happen( asked: readonly Wanted[] ): void {

		this.asked = asked;
		this.settled = false;

	}

	/** All that it was told to let happen and where that is, each under the name it was asked for by, for what is heard of it. */
	get happenings(): readonly { name: string; of: Happening }[] { return this.plain.map( ( of, k ) => { const { kind } = this.asked[ k ]; return { name: typeof kind === 'string' ? kind : '', of }; } ); }

	/** how high the ground lies, or the sea over it */
	private highAt( x: number, z: number ): number { return Math.max( this.world.tiles.highAt( x, z ) ?? - 1e4, this.world.cooked.sea ?? - 1e4 ); }

	/** Tells the effects what was asked for, once the ground there is known. */
	private tell( { still: { eye, toward } }: Moment ): void {

		const { world: { around, tiles } } = this, flat = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1, before = [ eye[ 0 ] + toward[ 0 ] / flat * BEFORE, eye[ 2 ] + toward[ 2 ] / flat * BEFORE ];
		const lies = this.asked.map( ( { at = before, free } ) => free ? 0 : tiles.highAt( at[ 0 ], at[ at.length - 1 ] ) );
		if ( ! lies.every( ( high ) => high !== null ) || ( this.settled && lies.every( ( high, k ) => Math.abs( high - this.lain[ k ] ) < SAME ) ) ) return;
		this.lain = lies;
		// ( where nobody said where, or which way, it stays as the eye had it that first saw it )
		this.asked = this.asked.map( ( one ) => {

			const { at = one.free ? [ 0, 0, 0 ] : before } = one, { goes, hard } = usual( one ), x = eye[ 0 ] - at[ 0 ], z = eye[ 2 ] - at[ at.length - 1 ], far = Math.hypot( x, z );
			const toward: Vec | undefined = goes === 'wind' ? [ BLOWS[ 0 ], 0, BLOWS[ 1 ] ] : goes === 'eye' && far > 0 ? [ x / far, 0, z / far ] : undefined;
			return { ...one, at, toward: one.toward ?? toward, hard: one.hard ?? hard };

		} );
		const fires: Happening[] = [], happenings = this.asked.map( ( { kind, free: _, sunlit: __, with: other, at = before, when, seed = 1, light, bright = 1, ...more } ): Happening => {

			const name = typeof kind === 'string' ? kind : '', x = at[ 0 ], z = at[ at.length - 1 ], held = usual( { kind } ).held ?? 0, where: Vec = [ x, at.length === 3 ? at[ 1 ] : this.highAt( x, z ) + held, z ];
			// ( places on the ground, unless they say how high )
			if ( more.places ) more.places = more.places.map( ( p ) => ( p.at.length === 3 ? p : { ...p, at: [ p.at[ 0 ], this.highAt( p.at[ 0 ], p.at[ 1 ] ) + 0.02, p.at[ 1 ] ] as Vec } ) );
			const all = { at: where, seed, ground: around!.earthAt( x, z ), ...more };
			if ( name === 'campfire' ) {

				const fire = { ...all, at: [ where[ 0 ], where[ 1 ] + FOOT * ( more.size ?? 1 ), where[ 2 ] ] as Vec, kind: campfire( light ?? FIRE.embers.map( ( c ) => c * bright ) as unknown as Vec, bright ), when: when ?? - BURNED };
				fires.push( fire );
				return fire;

			}
			if ( name === 'spores' ) return { ...all, kind: spores( light ?? [ 30, 30, 30 ] ), when: when ?? 0, at: [ 0, 0, 0 ], places: more.places ?? springs( where, ( a, b ) => this.highAt( a, b ) ) };
			const own = typeof kind !== 'string' ? kind : kind.includes( '@' ) ? tried( kind, other ) : KINDS[ kind ];
			if ( ! own ) throw new Error( `no effect is called '${ name }'` );
			return { ...all, kind: own, when: when ?? 0 };

		} );
		this.settled = true;
		this.plain = happenings;
		this.burning = happenings.map( ( one ) => fires.includes( one ) );
		this.by = [];

	}

	/** Tells the effects how brightly it all shines under the moon that there is. */
	private shine( moonlit: number ): void {

		const by = ( sunlit: number ): number => 2 ** ( Math.round( ( Math.log2( MOONLIGHT ) * moonlit + Math.log2( sunlit ) * ( 1 - moonlit ) ) / STEPS ) * STEPS ), all = [ 1, ...this.asked.map( ( { sunlit = 1 } ) => sunlit ) ].map( by );
		if ( all.every( ( much, k ) => much === this.by[ k ] ) ) return;
		this.by = all;
		this.told = this.plain.map( ( one, k ) => ( all[ k + 1 ] === 1 ? one : { ...one, kind: brighter( one.kind, all[ k + 1 ] ) } ) );
		this.fires = this.told.filter( ( _, k ) => this.burning[ k ] );
		this.effects.happen( this.told );

	}

	/** The wood and the coals of a fire, and who holds something: where each copy of a mesh lies. */
	private lay( time: number ): void {

		const { kit, wood, pieces: { shapes } } = this, rows: number[] = [], draws: Copies[ 'draws' ] = [];
		const put = ( mesh: number, m: readonly number[] ): void => { draws.push( { mesh, first: rows.length / 12, count: 1 } ); rows.push( ...m ); };
		const there = ( { when, until = Infinity }: Happening ): boolean => time >= when && time < until;
		for ( const { at: [ x, y, z ], seed, size = 1 } of this.fires.filter( there ) ) {

			LOGS.forEach( ( [ turn, long, thick, near, high ], k ) => {

				// ( its burning end lies on the others, the far one on the ground )
				const a = turn + 0.35 * lot( 31 * seed + k ), l = long * size, r = 0.105 * l * thick, out = [ Math.cos( a ), Math.sin( a ) ], far = near * size + l * 0.97, low = this.highAt( x + out[ 0 ] * far, z + out[ 1 ] * far ) + 0.8 * r, up = y + ( high - FOOT ) * size, rise = Math.min( Math.max( ( low - up ) / l, - 0.6 ), 0.6 ), flat = Math.sqrt( 1 - rise * rise );
				const along = [ out[ 0 ] * flat, rise, out[ 1 ] * flat ], side = [ - out[ 1 ], 0, out[ 0 ] ], over_ = [ - out[ 0 ] * rise, flat, - out[ 1 ] * rise ], mid = [ x + out[ 0 ] * near * size + along[ 0 ] * l / 2, up + along[ 1 ] * l / 2, z + out[ 1 ] * near * size + along[ 2 ] * l / 2 ];
				put( shapes.logs.meshes[ k % shapes.logs.meshes.length ], [ 0, 1, 2 ].flatMap( ( c ) => [ along[ c ] * l, over_[ c ] * l * thick, side[ c ] * l * thick, mid[ c ] ] ) );

			} );
			for ( let k = 0; k < COALS; k ++ ) {

				const [ a, b, c, d ] = [ 0, 1, 2, 3 ].map( ( n ) => lot( 97 * seed + 4 * k + n + 1000 ) ), r = 0.2 * Math.sqrt( a ) * size, wide = ( 0.03 + 0.045 * c ) * size, px = x + r * Math.cos( 6.283 * b ), pz = z + r * Math.sin( 6.283 * b ), s = Math.sin( 6.283 * d ) * wide, q = Math.cos( 6.283 * d ) * wide;
				put( shapes.coals.meshes[ k % shapes.coals.meshes.length ], [ q, 0, - s, px, 0, wide, 0, this.highAt( px, pz ) + 0.3 * wide, s, 0, q, pz ] );

			}

		}
		for ( const { at: [ x, y, z ], size = 1 } of this.told.filter( ( h ) => over( h ) && there( h ) ) ) put( shapes.figure.meshes[ 0 ], [ size, 0, 0, x, 0, size, 0, y, 0, 0, size, z ] );
		wood.draws = draws;
		if ( rows.length ) kit.device.queue.writeBuffer( wood.instances, 0, Float32Array.from( rows.slice( 0, 12 * 512 ) ) );

	}

	find( now: Moment ): void {

		this.tell( now );
		this.shine( now.moonlit );
		const { kit, effects, world: { around } } = this, { time, view, still, light } = now, { queue } = kit.device, { eye, toward } = still;
		// ( told whether or not the light is there yet: it begins with the air it will have )
		around!.mist = this.told.length ? this.mist : null;
		this.shows = light !== null && this.told.length > 0;
		if ( ! this.shows ) return;
		queue.writeBuffer( this.wind, 0, Float32Array.of( ...BLOWS, 1, time, ...eye, still.focal ) );
		const width = 2 * still.focal * still.wide, height = 2 * still.focal * still.half, [ jx, jy ] = shiftOf( view, still );
		queue.writeBuffer( this.eye, 0, Float32Array.of( ...still.clip, ...eye, still.near, ...still.right.map( ( c ) => c * still.wide ), Math.round( width ), ...still.up.map( ( c ) => c * still.half ), Math.round( height ), ...toward, - 1e9, jx, jy, 1, 0 ) );
		const flat = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1;
		effects.find( light!, this.eye, { from: time - OPEN / 2, long: OPEN }, ( far ) => eye.map( ( e, a ) => e + far * ( far < 4 ? toward[ a ] : a === 1 ? 0 : toward[ a ] / flat ) ) as unknown as Vec );
		const [ worn ] = effects.worn( time ).filter( ( w ) => w.thing === 'person' );
		queue.writeBuffer( this.burns, 0, Float32Array.of( ...FIRE.embers.map( ( c ) => 0.12 * c * this.by[ 0 ] ), time, around!.soil.half, worn?.gone ?? 0, 0, 0, ...( worn?.light ?? [ 0, 0, 0 ] ), 0 ) );
		this.lay( time );

	}

	get idle(): boolean { return ! this.shows; }
	readonly glows = true;

	round(): readonly { at: Vec; far: number }[] { return this.shows ? [ ...this.effects.round(), ...this.wood.draws.length ? [ ...this.fires, ...this.told.filter( over ) ].map( ( h ) => ( { at: [ h.at[ 0 ], h.at[ 1 ] + ( over( h ) ? 0.9 : 0.1 ), h.at[ 2 ] ] as Vec, far: ( over( h ) ? 1.05 : 0.65 ) * ( h.size ?? 1 ) } ) ) : [] ] : []; }

	cast( pass: RenderPass, { toClip, rows }: { toClip: GpuBuffer; rows: GpuBuffer } ): void {

		for ( const copies of [ this.effects.copies, this.wood ] ) this.pieces.cast( pass, copies, toClip );
		this.effects.cast( pass, rows );

	}

	lamps( { time, still: { eye }, moonlit }: Moment ): readonly Lamp[] {

		const { effects, fires, header, told } = this;
		if ( ! told.length ) return [];
		return [ ...fires.filter( ( { when, until = Infinity } ) => time >= when && time < until ).map( ( { at, seed, size = 1, kind: { plays } } ): Lamp => {

			const flicker = header ? flickers( header, { wide: FIRE.wide * size, seed }, time ) : 1, bright = ( plays?.bright ?? 1.2 ) / 1.2;
			return { places: FIRE.places.map( ( [ x, y, z, share ] ) => ( { at: [ at[ 0 ] + x * size, at[ 1 ] + ( y + 0.03 ) * size, at[ 2 ] + z * size ], share } ) ), light: FIRE.light.map( ( c ) => c * bright * size ** 2 ) as unknown as Vec, top: FIRE.top, eyes: 4, size: 512, now: FIRE.places.map( () => flicker ) };

		} ), ...effects.lamps( { from: time - OPEN / 2, long: OPEN } ).flatMap( ( lamp ) => {

			// ( what burns on a body lights hardly more than that body by day, and nobody sees that from afar )
			if ( ! lamp.goes ) return [ lamp ];
			const [ { at } ] = lamp.places, far = Math.min( Math.max( ( Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] - eye[ 2 ] ) - LIT_BY_DAY ) / LIT_BY_DAY, 0 ), 1 ), shows = 1 - far * ( 1 - moonlit );
			return shows > 0 ? [ { ...lamp, now: lamp.places.map( () => shows ) } ] : [];

		} ) ];

	}

	stand( pass: RenderPass ): void {

		if ( ! this.shows ) return;
		for ( const copies of [ this.effects.copies, this.wood ] ) this.pieces.stand( pass, copies, this.eye, this.burns, this.world.around!.soil.map );
		this.effects.stand( pass, this.eye );

	}

	shade( { light, seen, sum, maps, still: { eye } }: Lit ): void {

		if ( ! this.shows ) return;
		this.effects.shade( light, seen, sum, eye, maps );

	}

	upon( { light, seen, sum, turn, still: { eye } }: Lit ): void {

		if ( ! this.shows ) return;
		this.effects.lay( light, seen, sum, turn, eye );
		this.effects.upon( light, seen, sum, turn, eye, this.eye );

	}

	late( { light, seen }: Lit, gathered: GpuTexture ): Draws | null { return this.shows ? this.effects.late( light, seen, gathered ) : null; }

	destroy(): void {

		const { around } = this.world;
		if ( around ) around.mist = null;
		for ( const one of [ this.effects, this.pieces, this.wind, this.eye, this.burns, this.wood.instances ] ) one.destroy();

	}

}

/** By how much a view is shifted against another, in halves of the picture. */
function shiftOf( view: Moment[ 'view' ], { toward, eye, clip }: Moment[ 'still' ] ): [ number, number ] {

	// ( a place straight ahead, a metre off: there the shift is all that the two differ in )
	const p = [ 0, 1, 2 ].map( ( k ) => eye[ k ] + toward[ k ] ), at = ( m: ArrayLike<number>, r: number ): number => m[ r ] * p[ 0 ] + m[ 4 + r ] * p[ 1 ] + m[ 8 + r ] * p[ 2 ] + m[ 12 + r ];
	return [ at( view.clip, 0 ) - at( clip, 0 ), at( view.clip, 1 ) - at( clip, 1 ) ];

}

/** Where spores rise from when nobody says: a few dozen places of the ground round about. */
function springs( [ x, , z ]: Vec, high: ( x: number, z: number ) => number ): NonNullable<Happening[ 'places' ]> {

	return Array.from( { length: 48 }, ( _, k ) => { const a = 2.39996 * k, r = 6 * Math.sqrt( ( k + 0.5 ) / 48 ), px = x + r * Math.cos( a ), pz = z + r * Math.sin( a ); return { at: [ px, high( px, pz ) + 0.03, pz ] as Vec, wide: 0.05, light: [ 0.02, 0.05, 0.045 ] as Vec }; } );

}
