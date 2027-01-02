// Beasts on the graphics card: each its skin and what grows on it, drawn into whatever picture its owner draws.
//
// The skin with all that is bare, the hair, and scales or feathers where it has any ( Laid.ts ) are a draw each. What differs from one kind to the next lies in buffers of its own ( Breed.ts ), so
// one more kind costs no shader, and one more beast of it no more than its bones. Its owner hands over each step of its motion ( Carried.ts ).
//
// What they cost follows what a picture shows of them. Who stands outside it is not drawn; of the hair a kernel picks what catches the eye
// ( fursift.wgsl ), and the farther off, the fewer and the broader the strands are ( fur.wgsl `keptAt` ). The skin and what is laid on it as a
// mesh have thinner ones for afar ( detail/Levels.ts ), and the light's maps take theirs by how large a texel is.
//
// How a picture keeps what a pixel tells of itself is its owner's to say ( `BeastHost` ), as it is for people ( people/Drawn.ts ).
import { BUFFER, type Bindings, type ComputePass, type GpuBuffer, type Kit, type RenderPass } from '../detail/index.ts';
import type { RenderState } from '../detail/Gpu.ts';
import { heldTo, levelAt, type Level } from '../detail/Levels.ts';
import bodies from '../light/bodies.wgsl?raw';
import type { Seeing as Sees } from '../people/Drawn.ts';
import beast from './beast.wgsl?raw';
import { Breed, evened } from './Breed.ts';
import type { Limb } from './Bulk.ts';
import { Carried, ROWS, type Shaped, type Triple } from './Carried.ts';
import type { CoatHead } from './CoatFile.ts';
import fur from './fur.wgsl?raw';
import sift from './fursift.wgsl?raw';
import type { Grown } from './Grown.ts';
import hide from './hide.wgsl?raw';
import { Laid, type Dress } from './Laid.ts';
import type { LaidFile } from './LaidFile.ts';
import stirs from './stirs.wgsl?raw';

/** What the picture that beasts are drawn into is like. */
export interface BeastHost {
	/** code with `struct Told`, `tells`, `thinTells`, `strandTells` and `wetAt` ( packages/world/guests/ ), and what that binds */
	tells: string;
	binds(): Bindings;
	/** how hide, metal, hair, what is thin and a feather are called in it */
	whats: readonly [ number, number, number, number, number ];
	targets: object[];
	depth: object;
	/** and the depth of the maps that they cast their shade by */
	castDepth: object;
}

/** As the eye sees in one picture; `wind`: how the air goes over the ground there, metres a second. */
export interface Seeing extends Sees { wind?: Readonly<Triple> }
/** A map of the light that they are drawn into: `toClip`, the world into it; `flat`, how wide its texels are, metres; `k`, the how manieth of at most four; `holds`, whether it needs each of them, in the order of `there`. */
export interface CastMap { toClip: GpuBuffer; flat: number; k: number; holds: readonly boolean[] }

/** A body: where the joints of its bones are at rest, and its skin; `kind`: what each point is of ( 0 hide, 1 horn, 2 eye, 3 tongue, 4 feather, 5 a fin ); `levels`: where in `index` and then in `thinner`
 * the triangles of its fins, of its feathers and of all the rest are, and their thinner ones. */
export interface Bare { name: string; at: readonly Triple[]; position: Float32Array; normal: Float32Array; index: Uint32Array; thinner: Uint32Array; levels: Record<'rest' | 'feathers' | 'fins', readonly Level[]>; bone: Uint8Array; share: Uint8Array; kind: Uint8Array }

/** a draw's vertex buffers: how far apart the rows lie, and each attribute's place, where in the row it begins and how it is written; of a skin's a map of the light takes the first `CASTS` */
const rows = ( arrayStride: number, ...attributes: [ number, number, string ][] ): object => ( { arrayStride, attributes: attributes.map( ( [ shaderLocation, offset, format ] ) => ( { shaderLocation, offset, format } ) ) } );
const HIDE = [ rows( 12, [ 0, 0, 'float32x3' ] ), rows( 4, [ 2, 0, 'uint32' ] ), rows( 4, [ 3, 0, 'unorm8x4' ] ), rows( 12, [ 1, 0, 'float32x3' ] ), rows( 8, [ 4, 0, 'unorm8x4' ], [ 5, 4, 'unorm8x4' ] ) ], CASTS = 3;
/** the corners a ribbon may have along a piece, in steps of it: one list of strands for each */
const BENDS = [ [ 0, 4 ], [ 0, 2, 4 ], [ 0, 1, 2, 3, 4 ], [ 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4 ] ] as const, LISTS = BENDS.length, DRAW = 5;
const RIBBONS = BENDS.map( ( at, k ) => ( { from: BENDS.slice( 0, k ).reduce( ( n, b ) => n + ( b.length - 1 ) * 6, 0 ), count: ( at.length - 1 ) * 6 } ) );
/** how many pieces one group of the kernel sifts */
const GROUP = 256;
/** what fur.wgsl has of the same names; how much of all strands one list has room for, and the most that all lists hold together */
const BREADTH = 0.42, BREADTH_CAST = 1.2, LEAST_SHARE = 0.02, FOLLOWERS = 5, ROOM = 0.6, MOST = 6e6;
/** where in a beast's numbers is written how much of its hair is there, how many times as large as its model it is, how long its hair, and the how manieth of all it is */
const GROWN = 20, LARGE = 21, COAT = 22, NTH = 23;
/** how far past its joints a body reaches with its flesh and its hair at the least, metres */
const ROUND = 0.2;

const NONE = { count: 0, from: 0 };
const CALM: Triple = [ 0, 0, 0 ];

/** One of them. */
export class OneBeast {

	readonly carried: Carried;
	/** whether it is drawn at all */
	visible = true;
	/** the middle of it in the world, and how far it reaches from there, metres */
	readonly middle: [ number, number, number ] = [ 0, 0, 0 ];
	far = 1;
	/** how large a pixel is on what of it is nearest to the eye, in metres of its model: one twice as large shows as much from twice as far; and whether the eye may see any of it */
	pixel = 0;
	seen = true;
	/** as how large a pixel, and a texel of each of the light's maps, it is taken for which of the thinner meshes shows it */
	private readonly held = [ 0, 0, 0, 0, 0 ];
	/** the first of its lists, and how many of its pieces the next draw asks for */
	readonly lists: number;
	pieces = 0;
	/** the coat that its numbers tell of */
	private wearing: CoatHead | null = null;
	readonly numbers: Float32Array = new Float32Array( 24 );
	readonly bones: Float32Array;
	readonly buffers: Record<'numbers' | 'bones' | 'lists', GpuBuffer>;
	limbs: readonly Limb[];
	large = 1;
	private skinReach: number;
	private past: Float64Array | null = null;
	/** the picture that comes now, and the last that it told the card how it stands for */
	private sees: Pick<Seeing, 'eye' | 'turn'> = { eye: [ 0, 0, 0 ], turn: NaN };
	private told = NaN;

	constructor( private readonly kit: Kit, readonly breed: Breed, readonly nth: number, whats: BeastHost[ 'whats' ], id: number ) {

		const { bare: { name, at }, limbs } = breed;
		this.carried = new Carried( at );
		this.lists = nth * LISTS;
		this.bones = new Float32Array( at.length * ( 2 * ROWS + 8 ) );
		this.numbers.set( [ ...whats.slice( 0, 3 ), id ] );
		this.numbers.set( whats.slice( 3 ), 18 );
		this.numbers[ 12 ] = at.length * ROWS / 4;
		this.numbers[ LARGE ] = this.numbers[ COAT ] = 1;
		this.numbers[ NTH ] = nth;
		this.limbs = limbs;
		this.skinReach = this.reaches();
		this.buffers = { numbers: kit.uniform( `${ name }, numbers`, this.numbers ), bones: kit.buffer( `${ name }, bones`, this.bones.byteLength ), lists: kit.uniform( `${ name }, lists`, Uint32Array.of( this.lists, 0, 0, 0 ) ) };

	}

	get bare(): Bare { return this.breed.bare; }

	/** How far its skin reaches from its joints. */
	private reaches(): number {

		const { bare: { at, bone, position }, carried: { shape }, breed: { reach } } = this, known = reach.get( shape );
		if ( known ) return known;
		let far = 0;
		const grown = at.map( ( _, b ) => { const own = shape?.flesh[ b ]; return own ? Math.max( own.from, own.to ) : 1; } );
		for ( let i = 0; i < position.length / 3; i ++ ) {

			const b = bone[ i * 4 ], j = at[ b ], g = shape?.ways[ b ], x = position[ i * 3 ] - j[ 0 ], y = position[ i * 3 + 1 ] - j[ 1 ], z = position[ i * 3 + 2 ] - j[ 2 ];
			const u = g ? g[ 0 ] * x + g[ 1 ] * y + g[ 2 ] * z : x, v = g ? g[ 3 ] * x + g[ 4 ] * y + g[ 5 ] * z : y, w = g ? g[ 6 ] * x + g[ 7 ] * y + g[ 8 ] * z : z;
			far = Math.max( far, grown[ b ] * Math.sqrt( u * u + v * v + w * w ) );

		}
		far = Math.max( far, ROUND * this.large );
		reach.set( shape, far );
		return far;

	}

	/** Gives it a build of its own: its motion has to be that of such a body. */
	shaped( shape: Shaped ): void {

		const { ways, flesh, large, coat } = shape;
		this.carried.shape = shape;
		this.large = this.numbers[ LARGE ] = large;
		this.numbers[ COAT ] = coat;
		// ( a limb is as much thicker as its bone's space has grown, taken for all ways alike )
		this.limbs = this.breed.limbs.map( ( { thick, ...limb } ) => { const [ a, b, c, d, e, f, g, h, i ] = ways[ limb.bone ]; const { from, to } = flesh[ limb.bone ] ?? { from: 1, to: 1 }; return { ...limb, thick: thick * ( from + to ) / 2 * Math.cbrt( a * ( e * i - f * h ) - b * ( d * i - f * g ) + c * ( d * h - e * g ) ) }; } );
		flesh.forEach( ( grown, b ) => this.bones.set( grown ? [ ...grown.at, grown.from, ...grown.way, grown.to ] : Array<number>( 8 ).fill( 0 ), this.bare.at.length * 2 * ROWS + b * 8 ) );
		this.skinReach = this.reaches();
		this.numbers[ GROWN ] = - 1;

	}

	/** Takes where it is, for the picture that comes now. */
	find( { eye, clip, focal, turn }: Seeing ): void {

		const { carried, large, breed: { coat }, middle, bare: { at: { length: n } } } = this;
		this.sees = { eye, turn };
		let near = Infinity, far = 0;
		for ( let k = 0; k < 3; k ++ ) {

			let low = Infinity, high = - Infinity;
			for ( let b = 0; b < n; b ++ ) { const v = carried.joint( b, k ); if ( v < low ) low = v; if ( v > high ) high = v; }
			middle[ k ] = ( low + high ) / 2;

		}
		// ( the nearest of its joints, for one may stand between the coils of a long one )
		for ( let b = 0; b < n; b ++ ) {

			const x = carried.joint( b, 0 ), y = carried.joint( b, 1 ), z = carried.joint( b, 2 );
			near = Math.min( near, ( x - eye[ 0 ] ) ** 2 + ( y - eye[ 1 ] ) ** 2 + ( z - eye[ 2 ] ) ** 2 );
			far = Math.max( far, ( x - middle[ 0 ] ) ** 2 + ( y - middle[ 1 ] ) ** 2 + ( z - middle[ 2 ] ) ** 2 );

		}
		this.far = Math.sqrt( far ) + this.skinReach + 0.5 * large * ( coat?.long ?? 0 );
		this.pixel = Math.max( Math.sqrt( near ) - this.skinReach, 0.05 ) / focal / large;
		this.seen = true;
		for ( let side = 0; side < 4 && this.seen; side ++ ) {

			const axis = side >> 1, way = side & 1 ? - 1 : 1, x = clip[ 3 ] + clip[ axis ] * way, y = clip[ 7 ] + clip[ 4 + axis ] * way, z = clip[ 11 ] + clip[ 8 + axis ] * way;
			this.seen = x * ( middle[ 0 ] - eye[ 0 ] ) + y * ( middle[ 1 ] - eye[ 1 ] ) + z * ( middle[ 2 ] - eye[ 2 ] ) > - this.far * Math.hypot( x, y, z );

		}

	}

	/** Tells the card how it stands, once a picture and only if that or one of its maps shows it. */
	tell(): void {

		const { sees: { eye, turn }, told } = this;
		if ( told === turn ) return;
		this.told = turn;
		const { carried: { rows }, bones, numbers, breed: { coat, grown, bare: { at } } } = this, share = grown?.share ?? 1, n = at.length, half = n * ROWS;
		// ( how it was in the picture before, if that has shown it )
		if ( told !== turn - 1 || ! this.past ) ( this.past ??= new Float64Array( half ) ).set( rows );
		bones.set( rows, 0 );
		bones.set( this.past, half );
		for ( let h = 0; h < 2; h ++ ) for ( let b = 0, from = h ? this.past : rows; b < n; b ++ ) {

			const o = b * ROWS, p = h * half + o, [ x, y, z ] = at[ b ], off = ( r: number ): number => eye[ r ] - from[ o + r * 4 ] * x - from[ o + r * 4 + 1 ] * y - from[ o + r * 4 + 2 ] * z - from[ o + r * 4 + 3 ], u = off( 0 ), v = off( 1 ), w = off( 2 ), e = from[ o + 20 ], f = from[ o + 21 ], g = from[ o + 22 ];
			for ( let r = 0; r < 3; r ++ ) {

				const swung = r === 0 ? f * w - g * v : r === 1 ? g * u - e * w : e * v - f * u;
				bones[ p + r * 4 + 3 ] = from[ o + r * 4 + 3 ] - eye[ r ];
				// ( what a turn leaves behind is told as if it went about the eye: a shader only adds how far a place is from there )
				bones[ p + 12 + r ] = from[ o + 12 + r ] + swung;
				bones[ p + 16 + r ] = from[ o + 16 + r ] + swung * 0.5;

			}

		}
		this.past.set( rows );
		this.kit.device.queue.writeBuffer( this.buffers.bones, 0, bones );
		if ( coat && coat !== this.wearing ) {

			this.wearing = coat;
			numbers.set( [ ...coat.lo, coat.far, ...coat.size, coat.thick, n * ROWS / 4, coat.long, coat.room, coat.wide, coat.pieces, coat.first ], 4 );
			numbers[ GROWN ] = - 1;

		}
		if ( numbers[ GROWN ] !== Math.fround( share ) ) { numbers[ GROWN ] = share; this.kit.device.queue.writeBuffer( this.buffers.numbers, 0, numbers ); }

	}

	/** What share of its hair is drawn where a pixel is so large on it, metres of its model, and as how many strands each of those ( fur.wgsl `keptAt` ). `breadth`: half how broad those that stay are, pixels. */
	kept( pixel: number, breadth = BREADTH ): { share: number; copies: number } {

		const needed = this.breed.coat!.wide / ( breadth * pixel );
		return { share: Math.min( Math.max( needed, LEAST_SHARE ), 1 ), copies: Math.min( Math.max( Math.ceil( needed ), 1 ), FOLLOWERS ) };

	}

	/** The same for the eye's picture or for one of the light's maps. */
	pixelOf( map?: CastMap ): number { return map ? map.flat / this.large : this.pixel; }

	/** As how large a pixel or a texel it is taken for which of its thinner meshes is drawn there. */
	fine( map?: CastMap ): number {

		const k = map ? map.k + 1 : 0;
		return this.held[ k ] = heldTo( this.held[ k ], this.pixelOf( map ) );

	}

	destroy(): void { for ( const one of Object.values( this.buffers ) ) one.destroy(); }

}

export class DrawnBeasts {

	readonly beasts: readonly OneBeast[];
	private readonly breeds: readonly Breed[];
	private readonly told = new Float32Array( 32 );
	private readonly sees: GpuBuffer;
	private readonly ribbons: GpuBuffer;
	/** the strands that a draw shows, list after list, and the draws that take them */
	private found: GpuBuffer;
	private readonly draws: GpuBuffer;
	private readonly laid: Laid;
	private readonly states: Record<'hide' | 'fur', { state: RenderState; code: string[] }>;
	/** ( counted down from the last number that a pixel can tell, for people's sets are counted up from the first: people/Drawn.ts ) */
	private static ids = 255;

	/** `bares`: the body of each of them; those of one kind share theirs. */
	constructor( private readonly kit: Kit, private readonly host: BeastHost, bares: readonly Bare[] ) {

		const breeds = new Map( [ ...new Set( bares ) ].map( ( bare ) => [ bare, new Breed( kit, bare ) ] ) );
		this.breeds = [ ...breeds.values() ];
		this.beasts = bares.map( ( bare, k ) => new OneBeast( kit, breeds.get( bare )!, k, host.whats, DrawnBeasts.ids -- & 255 ) );
		const lists = Math.max( bares.length, 1 ) * LISTS;
		this.sees = kit.buffer( 'beasts, sees', this.told.byteLength, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.ribbons = kit.filled( 'beasts, ribbons', evened( ribbonIndices() ), BUFFER.INDEX | BUFFER.COPY_DST );
		this.found = kit.buffer( 'beasts, strands seen', lists * 8 );
		this.draws = kit.buffer( 'beasts, draws of strands', lists * DRAW * 4, BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.INDIRECT );
		this.laid = new Laid( kit, bares.length * 2 );
		const { tells, targets, depth } = host, common = [ beast, stirs, bodies, tells ], as = ( name: string, code: string, buffers: object[] ) => ( { code: [ ...common, code ], state: { vertex: `vs_${ name }`, fragment: `fs_${ name }`, buffers, targets, depth, primitive: { cullMode: 'none' } } } );
		this.states = { hide: as( 'hide', hide, HIDE ), fur: as( 'fur', fur, [] ) };

	}

	/** Takes where everybody is and how they stand, for the picture that comes now. */
	find( seeing: Seeing ): void {

		const { eye, clip, near, focal, toward, turn, wind = CALM } = seeing, { told } = this;
		told.set( clip, 0 );
		// ( places are counted from the eye, where a view's own shift of the world comes to nothing but its near plane )
		told.set( [ 0, 0, near, 0, ...eye, 1 / focal, ...toward, turn ], 12 );
		told.set( wind, 28 );
		this.kit.device.queue.writeBuffer( this.sees, 0, told );
		for ( const one of this.beasts ) one.carried.wind = wind;
		for ( const one of this.beasts ) if ( one.visible ) one.find( seeing );
		void this.grow();

	}

	private growing: Promise<void> | null = null;
	/** The one whose coat lacks the most of what is shown of it, or that has the most to spare, and how many pieces it is to have. */
	private get grows(): { grown: Grown; to: number } | null {

		let most: { grown: Grown; to: number } | null = null;
		const shares = new Map<Grown, number>();
		for ( const one of this.there ) if ( one.breed.grown ) shares.set( one.breed.grown, Math.max( shares.get( one.breed.grown ) ?? 0, one.kept( one.pixel ).share ) );
		for ( const [ grown, share ] of shares ) {

			const to = grown.wants( share );
			if ( to !== grown.has && ( ! most || to / grown.has > most.to / most.grown.has ) ) most = { grown, to };

		}
		return most;

	}
	/** Reads some more of one's coat or lets go of some, one after the other: a card has other things to do. */
	private grow(): Promise<void> {

		if ( this.growing ) return this.growing;
		const one = this.grows;
		return one ? this.growing = one.grown.to( one.to ).then( () => { this.growing = null; } ) : Promise.resolve();

	}
	/** Whether everybody has all of the coat that the last picture asked for. */
	get settled(): boolean { return ! this.growing && ! this.grows; }
	async settle(): Promise<void> { while ( ! this.settled ) await this.grow(); }

	/** Puts scales or feathers on all of a kind. */
	lay( breed: Breed, file: LaidFile ): void { breed.lay( this.laid, file ); }

	/** Those who are to be drawn: into a map of the light, or where the eye sees them. */
	private each( map?: CastMap ): OneBeast[] {

		const those = this.there.filter( ( one, k ) => map ? map.holds[ k ] : one.seen );
		for ( const one of those ) one.tell();
		return those;

	}
	get there(): OneBeast[] { return this.beasts.filter( ( one ) => one.visible ); }
	private dressed( map?: CastMap ): { dress: Dress; nth: number; code: readonly string[]; bindings: Bindings; fine: number }[] {

		const code = this.states.hide.code.slice( 0, - 1 );
		return this.each( map ).flatMap( ( one ) => one.breed.dresses.flatMap( ( dress, which ) => dress ? [ { dress, nth: one.nth * 2 + which, code, bindings: this.bindings( one, map ), fine: one.fine( map ) } ] : [] ) );

	}
	private haired( map?: CastMap ): OneBeast[] { return this.each( map ).filter( ( one ) => one.pieces > 0 ); }

	private bindings( one: OneBeast, map?: CastMap ): Bindings {

		return { ...this.host.binds(), sees: this.sees, mapClip: map?.toClip ?? this.sees, beast: one.buffers.numbers, beastBones: one.buffers.bones, furLists: one.buffers.lists, furSeen: this.found, ...( one.breed.grown ? { furPoints: one.breed.grown.points, furRows: one.breed.grown.about } : {} ) };

	}

	/** Picks out the strands that a picture shows, just before it is drawn: the eye's, or one of the light's maps. */
	sift( map?: CastMap ): void {

		if ( ! map ) this.laid.sift( this.dressed() );
		const { kit, beasts, sees, draws } = this, { queue } = kit.device, view = map ? map.k + 1 : 0, lists = beasts.length * LISTS, begins = new Uint32Array( lists * 2 ), counts = new Uint32Array( lists * DRAW );
		if ( map ) queue.writeBuffer( sees, ( 24 + map.k ) * 4, Float32Array.of( map.flat ) );
		for ( const one of beasts ) one.pieces = 0;
		const wants = this.each( map ).flatMap( ( one ) => {

			const { coat, grown } = one.breed;
			if ( ! coat || ! grown ) return [];
			// ( hair no longer than two texels of a map throws no shade of its own there ( fursift.wgsl ): where the longest is none, nobody is asked )
			if ( map && coat.long * one.large * Math.max( 1, one.numbers[ COAT ] ) < 2 * map.flat ) return [];
			// ( as many as are drawn where it is nearest, of those that are there )
			const { share, copies } = one.kept( one.pixelOf( map ), map ? BREADTH_CAST : BREADTH );
			one.pieces = Math.min( coat.first + Math.ceil( ( coat.pieces - coat.first ) * share ), grown.has );
			return [ { one, room: Math.ceil( one.pieces * copies * ROOM ) + GROUP } ];

		} );
		if ( wants.length === 0 ) return;
		const all = wants.reduce( ( n, { room } ) => n + room * LISTS, 0 ), less = Math.min( 1, MOST / all );
		let from = lists * 2;
		for ( const { one, room } of wants ) RIBBONS.forEach( ( ribbon, k ) => {

			const list = one.lists + k, holds = Math.floor( room * less );
			begins.set( [ from, from + holds ], list * 2 );
			counts.set( [ ribbon.count, 0, ribbon.from, list << 8, 0 ], list * DRAW );
			from += holds;

		} );
		this.found = kit.roomy( this.found, from * 4 );
		queue.writeBuffer( this.found, 0, begins );
		queue.writeBuffer( draws, 0, counts );
		kit.computing( 'beasts, sift', ( pass ) => {

			const step = kit.compute( 'beasts, sift', [ ...this.states.fur.code, sift ], 'sift', { MAP: view } );
			for ( const { one } of wants ) step.run( pass, { ...this.bindings( one, map ), furFound: this.found, furDraws: draws }, Math.ceil( one.pieces / GROUP ) );

		} );

	}

	/** Draws them into the picture. */
	stand( pass: RenderPass ): void {

		const { hide, fur } = this.states;
		this.bared( pass, 'beasts, hide', hide.code, hide.state, HIDE.length );
		for ( const { dress, nth, code, bindings, fine } of this.dressed() ) this.laid.stand( pass, dress, nth, code, bindings, fine, hide.state );
		this.furred( pass, 'beasts, fur', fur.code, fur.state );

	}

	/** Draws them into a map of the light. */
	cast( pass: RenderPass, map: CastMap ): void {

		const { hide, fur } = this.states, only = { fragment: null, targets: undefined, depth: this.host.castDepth, constants: { MAP: map.k + 1 } };
		this.bared( pass, 'beasts, hide, cast', hide.code, { ...hide.state, ...only, vertex: 'vs_hide_cast', buffers: HIDE.slice( 0, CASTS ) }, CASTS, map );
		for ( const { dress, code, bindings, fine } of this.dressed( map ) ) this.laid.cast( pass, dress, code, bindings, fine, { ...hide.state, ...only } );
		this.furred( pass, 'beasts, fur, cast', fur.code, { ...fur.state, ...only, fragment: 'fs_fur_cast' }, map );

	}

	/** `slots`: how many of a body's vertex buffers the draw takes. */
	private bared( pass: RenderPass, label: string, code: string[], state: RenderState, slots: number, map?: CastMap ): void {

		for ( const one of this.each( map ) ) {

			const { buffers: { place, bone, share, normal, look, index }, bare: { levels: { rest, feathers, fins } }, dresses: [ scales, plumage ] } = one.breed, fine = one.fine( map );
			this.kit.render( label, code, state ).set( pass, this.bindings( one, map ) );
			[ place, bone, share, normal, look ].slice( 0, slots ).forEach( ( b, slot ) => pass.setVertexBuffer( slot, b ) );
			pass.setIndexBuffer( index, 'uint32' );
			// ( once its feathers and fins are laid on they are drawn from there, finer )
			for ( const part of [ rest, plumage ? null : feathers, scales?.thin[ 0 ].count ? null : fins ] ) {

				const { count, from } = part ? levelAt( part, fine ) : NONE;
				if ( count ) pass.drawIndexed( count, 1, from );

			}

		}

	}

	private furred( pass: RenderPass, label: string, code: string[], state: RenderState, map?: CastMap ): void {

		for ( const one of this.haired( map ) ) {

			this.kit.render( label, code, state ).set( pass, this.bindings( one, map ) );
			pass.setIndexBuffer( this.ribbons, 'uint16' );
			for ( let k = 0; k < LISTS; k ++ ) pass.drawIndexedIndirect( this.draws, ( one.lists + k ) * DRAW * 4 );

		}

	}

	/** Works out what the strands look like that a picture shows: `code`, a kernel of its owner's that asks `strandLooks` for each pixel of a part of it, eight by eight at once; `part`: where that part begins and ends for a beast, in pixels. */
	comb( pass: ComputePass, code: string, bindings: Bindings, part: ( one: OneBeast ) => { from: GpuBuffer; wide: number; high: number } | null ): void {

		for ( const one of this.haired() ) {

			const where = part( one );
			if ( where ) this.kit.compute( 'beasts, comb', [ ...this.states.fur.code, code ], 'comb' ).run( pass, { ...this.bindings( one ), ...bindings, combs: where.from }, Math.ceil( where.wide / 8 ), Math.ceil( where.high / 8 ) );

		}

	}

	destroy(): void { for ( const one of [ ...this.beasts, ...this.breeds, this.laid, this.sees, this.ribbons, this.found, this.draws ] ) one.destroy(); }

}

/** The corners of all the ribbons a piece may be drawn as ( fur.wgsl `vs_fur` ), by how often they bend. */
function ribbonIndices(): Uint16Array {

	return Uint16Array.from( BENDS.flatMap( ( along ) => along.slice( 1 ).flatMap( ( to, k ) => {

		const a = along[ k ] * 2 << 1, b = to * 2 << 1;
		return [ a, a + 1, b + 1, a, b + 1, b ];

	} ) ) );

}
