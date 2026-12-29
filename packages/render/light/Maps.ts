// Depth maps along many directions at once: the sun's disc, or the whole sky.
//
// One map along the middle of the sun draws every shadow's edge equally hard and forgets every layer
// of leaves under the first. Here each direction has a map of its own: a place asks them all, and the
// width of a shadow's edge, the round spots under a gap in the leaves and the shade of leaves over
// leaves come out by themselves. A few levels lie round one middle, each wider and coarser.
//
// Each map has a middle of its own, and goes after the camera by whole texels: so what stays in it falls on the
// same texels as before, and no shadow's edge crawls. A map that need not be drawn for every picture may lag
// behind the others: whoever asks a place asks each map whether it reaches there.
//
// Where a map goes on, most of what it shows is what it showed before. So as long as its light comes from where it came
// from, what it still shows is moved over (slid.wgsl), and only the strips that have come in at its edges are drawn.
import { BUFFER, TEXTURE, type Bindings, type Encoder, type GpuBuffer, type GpuTexture, type Kit, type RenderPass, type RenderStep } from '../detail/Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import common from './common.wgsl?raw';
import depth from './depth.wgsl?raw';
import rest from './restdepth.wgsl?raw';
import still from './still.wgsl?raw';
import slid from './slid.wgsl?raw';

/** A half space: a sphere is out of it when a x + b y + c z + d < - radius. */
export type Plane = readonly [ number, number, number, number ];
/** The low things that sway (ferns, grass), those that no wind moves (stones), the high ones (trees) and the ground. */
export type Which = readonly ( 'low' | 'firm' | 'high' | 'ground' )[];
export const EVERYTHING: Which = [ 'low', 'firm', 'high', 'ground' ];

/** How things move in the wind: a shader file with the functions of still.wgsl, and what it binds, in group 0 from 20 on. */
export interface Sway { code: string; bindings: Bindings }
export const STILL: Sway = { code: still, bindings: {} };

/** What stands before the sun and the moon and is in no map, clouds: a shader file with the function of unveiled.wgsl, and what it binds, in group 2 from 40 on. */
export interface Veil { code: string; bindings: Bindings }

/** One map as `Fine` is told of it: its half spaces, the way to the light, how far from where it is may a surface be drawn, metres, and its numbers u, v and d (common.wgsl `Map`), twelve;
 * its layer, and some layer that still holds an older map with that one's numbers: of about the same things, seen from about there. Null where there is none. */
export interface FineMap { planes: readonly Plane[]; toward: Vec; flat: number; numbers: readonly number[]; layer: number; past: { layer: number; numbers: readonly number[] } | null }

/** Casters that a system of their own draws, for each map as fine as it can tell and no finer, and hardly any that others hide from the light (packages/render/detail/). A few
 * maps go together: first what the older maps do not hide is found, and drawn; then what these themselves still show of the rest. */
export interface Fine {
	/** how many maps may go together */
	readonly together: number;
	begin( encoder: Encoder, depth: GpuTexture, maps: readonly FineMap[], which: Which ): void;
	finish( encoder: Encoder ): void;
	/** Draws what was found for the k-th of them; `code` says where its corners go (restdepth.wgsl), from its own bindings and `kinds`, what each of its materials is. */
	draw( pass: RenderPass, k: number, go: 1 | 2, code: string, bindings: Bindings ): void;
	/** whether it draws what stands round lamps too; where not, all of that is drawn copy by copy */
	readonly lamps: boolean;
	/** Finds what stands on some sides of a lamp (Lamps.ts), no more of them than may go together, and draws it for the k-th of them. */
	round( encoder: Encoder, sides: readonly LampSide[] ): void;
	side( pass: RenderPass, k: number, code: string, bindings: Bindings ): void;
}

/** One side of a lamp as `Fine` is told of it: where the lamp is, the half spaces of what it sees there, from the world into the map (column by column), how many texels across that is, and whether it takes what is thick or what is not. */
export interface LampSide { at: Vec; planes: readonly Plane[]; matrix: readonly number[]; size: number; thick: boolean }

/** What casts shade. */
export interface Casters<List extends { instances: GpuBuffer } = { instances: GpuBuffer }> {
	/** the vertex buffers: the place at location 0, the rows of its matrix at 2 to 4, the material's number at 5 */
	readonly layout: readonly object[];
	/** what things are made of (common.wgsl `Material`) */
	readonly materials: GpuBuffer;
	/** how it moves; by default it does not. The maps hold all of it as it rests */
	readonly sway?: Sway;
	/** what the sun's and the moon's light has come through before it reaches the maps (unveiled.wgsl); by default nothing */
	readonly veil?: Veil;
	/** the box all of it stands in */
	readonly bounds: { lo: Vec; hi: Vec };
	/** most of them, for the maps of things at rest */
	readonly fine?: Fine | null;
	/** what reaches into all the half spaces, and a little of what stands round it; the buffer stays the casters' own. `some`: of that the thick things alone (common.wgsl's kinds), all but those, or what `fine` does not draw */
	list( planes: readonly Plane[], which: Which, some?: 'thick' | 'thin' | 'left' ): List;
	draw( pass: RenderPass, list: List ): void;
}

/** One level of maps: how far round the middle it reaches; how high over it the places stand that are to ask it, and how far under it, metres. */
export interface Level { reach: number; tall: number; deep?: number }

/** Levels that reach so far each, for places that stand so high over the ground. The last of them, and those marked `all`, serve them however much the land rises and falls (`relief`, metres): whoever finds no place in a finer one finds it there. */
export function levelsOf( reaches: readonly number[], tall: number | readonly number[], relief: number, all = false ): Level[] {

	return reaches.map( ( reach, i ) => {

		const land = i === reaches.length - 1 || all ? Math.min( reach / 2, relief ) : 0;
		return { reach, tall: ( typeof tall === 'number' ? tall : tall[ i ] ) + land, deep: land };

	} );

}

export interface MapsOptions {
	label: string;
	size: number;
	/** directions at once */
	count: number;
	/** the finest first */
	levels: readonly Level[];
	which: Which;
	/** levels farther out, each a single map along the first direction: from there a light far off is one direction */
	beyond?: readonly Level[];
	/** how much nearer to the light than the places that ask a map it still tells one height from another, metres: what stands farther off counts as standing there. All of it by default */
	over?: number;
	/** one level is asked at a time, and drawn anew for it: they all take the same layers, one after another */
	shared?: boolean;
	/** so far may a map lag behind the camera, over how far it reaches */
	slack?: number;
	/** a map that goes on keeps what it still shows, and only what has come in is drawn. Not those beyond: where these begin, not everything has come that is to stand there */
	slides?: boolean;
	/** so far from where it is may a surface be drawn, over how wide a texel is */
	coarse?: number;
}

const FLOATS = 24, LIGHT = 16, STRIDE = 256, SLACK = 0.02;
/** A map that slides is drawn anew once it has gone so far, over how far it reaches: the ground that it showed from afar is finer by then. And once it stands so much higher or lower, metres:
 * it shows as much more under the places that ask it. */
const ANEW = 0.5, RISES = 1.5;
/** So many of them slide together: each may have two strips, and no more of those go together than `Fine` takes. */
const ASIDE = 4;
/** As many steps does its depth have (depth16unorm). */
const DEEP = 65535;
/** Where the corners go of what `fine` draws. */
const FINELY = common + rest;
/** What `fine` draws of leaves is not quite where they are, and what lies before its own place would shade it: it is drawn so much further off, over how far it may be astray. */
const ASTRAY = 0.35;
/** So little may a direction have turned for its texels to turn with it, radians. */
const TURNED = 0.035;

/** Half as wide and as high as a map is: its receivers fill a round slab, that is narrower when it is seen aslant. */
export const halfOf = ( d: Vec, reach: number, high: number ): [ number, number ] => [ reach, reach * d[ 1 ] + high / 2 * Math.hypot( d[ 0 ], d[ 2 ] ) + 0.05 ];

/** `middle`, moved by less than a texel along a map's own ways `u` and `v`, so that its texels lie as those do of one that stood at `was`: by default, one in the middle of the world. */
export function onTexels( middle: Vec, u: Vec, v: Vec, texel: readonly number[], was: Vec = [ 0, 0, 0 ] ): Vec {

	const [ a, b ] = [ u, v ].map( ( axis, i ) => {

		const far = dot( axis, middle ) - dot( axis, was );
		return Math.round( far / texel[ i ] ) * texel[ i ] - far;

	} );
	return middle.map( ( m, i ) => m + a * u[ i ] + b * v[ i ] ) as unknown as Vec;

}

export class Maps {

	readonly depth: GpuTexture;
	/** every map's numbers (common.wgsl `Map`), level by level */
	readonly numbers: GpuBuffer;
	readonly layers: number;
	private readonly each: GpuBuffer;
	private readonly step: RenderStep;
	private readonly planes: Plane[][] = [];
	/** in which direction and round which middle each map was drawn last, where they are wanted, and which are to be drawn now */
	private stands: { d: Vec; c: Vec }[] = [];
	/** round which middle each was last drawn as a whole, and which now only slide: by how many texels, and how much deeper what they show lies then */
	private readonly wholes: Vec[] = [];
	private readonly slid = new Map<number, { by: [ number, number ]; deeper: number }>();
	/** what those showed that slide together */
	private aside: GpuTexture | null = null;
	private wanted: { layer: number; d: Vec; c: Vec; lags: number }[] = [];
	private light: readonly Vec[] = [];
	private turns = 0;
	private due: number[] = [];
	/** as what each layer of the picture was drawn last (common.wgsl `Map`), and which of them was drawn last of all */
	private readonly shows: ( readonly number[] )[] = [];
	private latest = - 1;
	private readonly told: ( readonly number[] )[] = [];
	/** what the shaders are told of all of them, close together and one by one */
	private readonly packed: Float32Array;
	private readonly spread: Float32Array;
	/** how far each layer reaches, how high a slab its receivers fill and how far that goes under the middle, and which direction it is drawn along: level by level, then those beyond */
	private readonly kept: readonly { reach: number; high: number; deep: number; i: number }[];

	constructor( private readonly kit: Kit, private readonly casters: Casters, readonly options: MapsOptions ) {

		const { label, size, count, levels, beyond = [] } = options, kept = ( { reach, tall, deep = 0 }: Level, i: number ) => ( { reach, high: tall + deep, deep, i } );
		this.kept = [ ...levels.flatMap( ( level ) => Array.from( { length: count }, ( _, i ) => kept( level, i ) ) ), ...beyond.map( ( level ) => kept( level, 0 ) ) ];
		this.layers = this.kept.length;
		this.depth = kit.texture( label, 'depth16unorm', [ size, size, options.shared ? count : this.layers ], TEXTURE.TARGET | TEXTURE.SAMPLED | ( options.slides ? TEXTURE.COPY_SRC : 0 ) );
		this.packed = new Float32Array( this.layers * FLOATS );
		this.spread = new Float32Array( this.layers * STRIDE / 4 );
		this.numbers = kit.buffer( `${ label } numbers`, this.layers * FLOATS * 4 );
		this.each = kit.buffer( `${ label } numbers, one by one`, this.layers * STRIDE, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.step = kit.render( label, common + depth, { fragment: null, buffers: [ ...casters.layout ], primitive: { cullMode: 'none' }, depth: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less' } } );

	}

	/** Says where the maps are wanted: `light` is what each direction brings to a card that faces it. `only`: one level's alone, the others are not to be asked; `some`: from one direction up to another; `turns`: so far may a direction have turned, radians, where that is more than its texels tell. Hands back how far each lags behind that, over how far it may. */
	want( directions: readonly Vec[], light: readonly Vec[], middle: Vec, { only, some: [ first, end ] = [ 0, Infinity ], turns = 0 }: { only?: number; some?: readonly [ number, number ]; turns?: number } = {} ): number[] {

		const { size, count, slack = SLACK } = this.options, { stands } = this;
		this.light = light;
		this.turns = turns;
		this.wanted = this.kept.flatMap( ( { reach, high, deep, i }, layer ) => {

			if ( only !== undefined && Math.floor( layer / count ) !== only || i < first || i >= end ) return [];
			const d = directions[ i ], was = stands[ layer ], { u, v } = frameOf( d ), turned = was ? Math.hypot( ...d.map( ( a, k ) => a - was.d[ k ] ) ) : Infinity;
			const c = onTexels( [ middle[ 0 ], middle[ 1 ] - deep + high / 2, middle[ 2 ] ], u, v, halfOf( d, reach, high ).map( ( h ) => 2 * h / size ), turned < TURNED ? was.c : undefined );
			const lags = was ? Math.max( Math.hypot( ...c.map( ( a, k ) => a - was.c[ k ] ) ) / ( slack * reach ), turned / this.turning( layer ) ) : Infinity;
			return [ { layer, d, c, lags } ];

		} );
		return this.wanted.map( ( { lags } ) => lags );

	}

	/** So far may a map's direction turn, radians: what stands high still throws its shade within a texel of its place, or as far as was said. */
	private turning( layer: number ): number {

		const { reach, high } = this.kept[ layer ];
		return Math.max( 2 * reach / high / this.options.size, this.turns );

	}

	/** Points those of the maps that lag so far or farther to where they are wanted: they are to be drawn, the others stay as they are. Hands back how many. */
	aim( least = 0 ): number {

		const { size, count, levels, over = Infinity, coarse = 1 } = this.options, { lo, hi } = this.casters.bounds, { stands, light, wanted } = this;
		const due = wanted.filter( ( { lags } ) => lags >= least );
		this.slid.clear();
		for ( const { layer, d, c } of due ) {

			if ( this.slide( layer, d, c ) ) continue;
			stands[ layer ] = { d, c };
			this.wholes[ layer ] = c;

		}
		this.due = due.map( ( { layer } ) => layer ).sort( ( a, b ) => a - b );
		const { packed, spread } = this;
		for ( const { layer } of wanted ) if ( this.told[ layer ] ) {

			packed.set( light[ this.kept[ layer ].i ], layer * FLOATS + LIGHT );
			spread.set( light[ this.kept[ layer ].i ], layer * STRIDE / 4 + LIGHT );

		}
		for ( const { layer } of due ) {

			if ( this.slid.has( layer ) ) continue;
			const { d, c } = stands[ layer ], { reach, high, i } = this.kept[ layer ], { u, v } = frameOf( d ), half = halfOf( d, reach, high ), flat = Math.hypot( d[ 0 ], d[ 2 ] );
			const along = [ lo, hi ].flatMap( ( a ) => [ lo, hi ].flatMap( ( b ) => [ lo, hi ].map( ( e ) => dot( d, [ a[ 0 ], b[ 1 ], e[ 2 ] ] ) ) ) );
			const deepest = reach * flat + high / 2 * d[ 1 ], slides = this.slides( layer ), near = slides ? dot( d, c ) + deepest + over : Math.min( Math.max( ...along ) + 0.1, dot( d, c ) + deepest + over ), far = slides ? dot( d, c ) - deepest - 1 - RISES : Math.max( Math.min( ...along ), dot( d, c ) - deepest - 1 ), range = near - far;
			// (two surfaces must differ by more than a rough one rises within a texel, or it shades itself. Leaves
			// are smooth and lie close to one another: little is enough for them, so whatever is rough is drawn
			// the rest further off)
			const rough = 0.002 + Math.min( 0.3 * 2 * half[ 0 ] / size, layer < levels.length * count ? 0.008 : 0.3 ), apart = Math.min( rough, 0.004 );
			const numbers = [
				...u.map( ( a ) => a / half[ 0 ] ), - dot( u, c ) / half[ 0 ],
				...v.map( ( a ) => a / half[ 1 ] ), - dot( v, c ) / half[ 1 ],
				...d.map( ( a ) => - a / range ), near / range,
				...d, size,
				...light[ i ], this.casters.fine ? ASTRAY * coarse * 2 * reach / size / range : 0,
				2 * half[ 0 ] ** 2 / size / range, 2 * half[ 1 ] ** 2 / size / range, apart / range, ( rough - apart ) / range,
			];
			this.tell( layer, numbers );
			this.planes[ layer ] = ( [ [ u, half[ 0 ] ], [ v, half[ 1 ] ] ] as const ).flatMap( ( [ axis, h ] ) => [ 1, - 1 ].map( ( s ): Plane => [ s * axis[ 0 ], s * axis[ 1 ], s * axis[ 2 ], h - s * dot( axis, c ) ] ) );

		}
		this.kit.device.queue.writeBuffer( this.numbers, 0, packed );
		this.kit.device.queue.writeBuffer( this.each, 0, spread );
		return this.due.length;

	}

	/** What the shaders are told of a map from now on. */
	private tell( layer: number, numbers: readonly number[] ): void {

		this.told[ layer ] = numbers;
		this.packed.set( numbers, layer * FLOATS );
		this.spread.set( numbers, layer * STRIDE / 4 );

	}

	/** Whether a map can keep what it still shows. */
	private slides( layer: number ): boolean {

		const { slides, over, shared, levels, count } = this.options;
		return slides === true && over !== undefined && ! shared && !! this.casters.fine && layer < levels.length * count;

	}

	/** Lets a map slide to where it is wanted, or says that it cannot: it is another light's by now, or has gone too far since all of it was drawn. */
	private slide( layer: number, d: Vec, c: Vec ): boolean {

		const was = this.stands[ layer ], told = this.told[ layer ], { reach, high } = this.kept[ layer ], { size } = this.options, whole = this.wholes[ layer ];
		if ( ! this.slides( layer ) || ! was || ! told || Math.hypot( ...d.map( ( a, k ) => a - was.d[ k ] ) ) > 0.5 * this.turning( layer ) ) return false;
		if ( Math.abs( c[ 1 ] - whole[ 1 ] ) > RISES || Math.hypot( ...c.map( ( a, k ) => a - whole[ k ] ) ) > ANEW * reach ) return false;
		// (along its own ways, by whole texels, and toward its light by whole steps of its depth: nothing it shows is rounded again)
		const { u, v } = frameOf( was.d ), half = halfOf( was.d, reach, high ), go = c.map( ( a, k ) => a - was.c[ k ] ) as unknown as Vec, range = 1 / Math.hypot( told[ 8 ], told[ 9 ], told[ 10 ] );
		const [ right, up ] = [ u, v ].map( ( axis, i ) => Math.round( dot( axis, go ) / ( 2 * half[ i ] / size ) ) ), nearer = Math.round( dot( was.d, go ) / range * DEEP );
		const at = was.c.map( ( a, k ) => a + u[ k ] * right * 2 * half[ 0 ] / size + v[ k ] * up * 2 * half[ 1 ] / size + was.d[ k ] * nearer * range / DEEP ) as unknown as Vec, numbers = [ ...told ];
		numbers[ 3 ] = - dot( u, at ) / half[ 0 ];
		numbers[ 7 ] = - dot( v, at ) / half[ 1 ];
		numbers[ 11 ] = told[ 11 ] + nearer / DEEP;
		numbers.splice( LIGHT, 3, ...this.light[ this.kept[ layer ].i ] );
		this.slid.set( layer, { by: [ right, - up ], deeper: nearer / DEEP } );
		this.stands[ layer ] = { d: was.d, c: at };
		this.tell( layer, numbers );
		return true;

	}

	/** The strips that have come into a map as it slid: which of its texels, and the half spaces of what is seen there. */
	private strips( layer: number ): { rect: [ number, number, number, number ]; planes: Plane[] }[] {

		const { size } = this.options, { by: [ right, down ] } = this.slid.get( layer )!, { u, v } = frameOf( this.stands[ layer ].d ), { reach, high } = this.kept[ layer ], half = halfOf( this.stands[ layer ].d, reach, high ), { c } = this.stands[ layer ];
		const wide = Math.min( Math.abs( right ), size ), tall = Math.min( Math.abs( down ), size ), left = right > 0 ? size - wide : 0, top = down > 0 ? size - tall : 0;
		// (one over the whole height, and beside it one over the rest of the width)
		const rects = [ [ left, 0, wide, size ], [ right > 0 ? 0 : wide, top, size - wide, tall ] ] as [ number, number, number, number ][];
		return rects.filter( ( [ , , w, h ] ) => w > 0 && h > 0 ).map( ( rect ) => {

			const [ x, y, w, h ] = rect, from = [ x / size * 2 - 1, 1 - ( y + h ) / size * 2 ], to = [ ( x + w ) / size * 2 - 1, 1 - y / size * 2 ];
			return { rect, planes: [ u, v ].flatMap( ( axis, i ) => {

				const at = dot( axis, c );
				return [ [ ...axis, - ( at + from[ i ] * half[ i ] ) ], [ ...axis.map( ( a ) => - a ), at + to[ i ] * half[ i ] ] ] as unknown as Plane[];

			} ) };

		} );

	}

	/** Which layer of the picture has a map. */
	private placeOf( layer: number ): number { return this.options.shared ? layer % this.options.count : layer; }

	/** Round which place a map stands. */
	middle( layer: number ): Vec { return this.stands[ layer ].c; }

	/** What a map was drawn last as (common.wgsl `Map`). */
	numbersOf( layer: number ): readonly number[] { return this.told[ layer ]; }

	/** How far round a place all directions have a map that holds what stands there, metres: always as far, unless some of them lag farther behind than they may. */
	holding( middle: Vec ): number {

		const { count, levels, slack = SLACK } = this.options, last = ( levels.length - 1 ) * count, { reach } = levels.at( - 1 )!;
		return 0.98 * Math.min( reach * ( 1 - 1.5 * slack ), ...Array.from( { length: count }, ( _, i ) => reach - Math.hypot( this.stands[ last + i ].c[ 0 ] - middle[ 0 ], this.stands[ last + i ].c[ 2 ] - middle[ 2 ] ) ) );

	}

	/** Something else stands there: all the maps are to be drawn anew. */
	forget(): void { this.stands = []; }

	/** Draws the maps that are to be drawn. `together`: the directions lie so close that what one of a level sees serves them all. */
	draw( together = false ): void {

		const { count } = this.options, { due, shows, casters: { fine } } = this;
		if ( ! fine ) {

			let list: { instances: GpuBuffer } | null = null, level = - 1;
			for ( const layer of due ) {

				// (a single map of its own each, farther out)
				const own = layer < this.options.levels.length * count ? Math.floor( layer / count ) : layer;
				if ( ! together || own !== level || ! list ) {

					list = this.casters.list( together ? this.planes[ layer ].map( ( p ): Plane => [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 3 ] + 0.4 ] ) : this.planes[ layer ], this.options.which );
					level = own;

				}
				this.kit.submit( this.options.label, ( encoder ) => this.pass( encoder, layer, 'clear', list ) );

			}

		} else {

			const { slid } = this;
			if ( slid.size ) this.sliding( fine, [ ...slid.keys() ] );
			// (a layer without an older map goes by the last one drawn, so it waits for that; the first of all has nothing to go by)
			const whole = due.filter( ( layer ) => ! slid.has( layer ) ), old = whole.filter( ( layer ) => shows[ this.placeOf( layer ) ] ), some: number[][] = whole.filter( ( layer ) => ! shows[ this.placeOf( layer ) ] ).map( ( layer ) => [ layer ] );
			for ( let n = 0; n < old.length; n += fine.together ) some.push( old.slice( n, n + fine.together ) );
			for ( const layers of some ) this.finely( fine, layers );
			slid.clear();

		}
		this.due = [];

	}

	/** Draws a few maps with what `fine` has, and the rest as ever. */
	private finely( fine: Fine, layers: readonly number[] ): void {

		const { which, label, size, coarse = 1 } = this.options, { shows, told, latest } = this;
		const maps = layers.map( ( layer ) => ( { layer, place: this.placeOf( layer ) } ) ).map( ( { layer, place } ): FineMap => ( { planes: this.planes[ layer ], toward: this.stands[ layer ].d, flat: coarse * 2 * this.kept[ layer ].reach / size, numbers: told[ layer ], layer: place, past: shows[ place ] ? { layer: place, numbers: shows[ place ] } : latest >= 0 ? { layer: latest, numbers: shows[ latest ] } : null } ) );
		const lists = layers.map( ( layer ) => this.casters.list( this.planes[ layer ], which, 'left' ) );
		this.kit.submit( label, ( encoder ) => {

			fine.begin( encoder, this.depth, maps, which );
			layers.forEach( ( layer, k ) => this.pass( encoder, layer, 'clear', lists[ k ], ( pass, bindings ) => fine.draw( pass, k, 1, FINELY, bindings ) ) );
			fine.finish( encoder );
			layers.forEach( ( layer, k ) => this.pass( encoder, layer, 'load', null, ( pass, bindings ) => fine.draw( pass, k, 2, FINELY, bindings ) ) );

		} );
		for ( const layer of layers ) shows[ this.placeOf( layer ) ] = told[ layer ];
		this.latest = this.placeOf( layers.at( - 1 )! );

	}

	/** Moves over what some maps still show, and draws what has come in. */
	private sliding( fine: Fine, layers: readonly number[] ): void {

		const { kit, depth, shows, told, options: { which, label, size, coarse = 1 }, casters } = this;
		const strips = layers.flatMap( ( layer ) => this.strips( layer ).map( ( strip ) => ( { layer, ...strip } ) ) );
		this.aside ??= kit.texture( `${ label }, as they were`, 'depth16unorm', [ size, size, ASIDE ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		const step = kit.render( 'maps, slid', slid, { targets: [], depth: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'always' } } );
		// (a map's strips go together, and so many maps as there is room for what they showed)
		for ( let n = 0; n < layers.length; n += ASIDE ) {

			const those = layers.slice( n, n + ASIDE ), own = strips.filter( ( { layer } ) => those.includes( layer ) ), asides = this.aside;
			const maps = own.map( ( { layer, planes } ): FineMap => ( { planes, toward: this.stands[ layer ].d, flat: coarse * 2 * this.kept[ layer ].reach / size, numbers: told[ layer ], layer, past: null } ) );
			const lists = own.map( ( { planes } ) => casters.list( planes, which, 'left' ) ), told_ = those.map( ( layer ) => {

				const { by, deeper } = this.slid.get( layer )!, data = new ArrayBuffer( 16 );
				new Int32Array( data ).set( by );
				new Float32Array( data )[ 2 ] = deeper;
				return kit.uniform( 'slid', new Uint8Array( data ) );

			} );
			kit.submit( label, ( encoder ) => {

				if ( maps.length ) fine.begin( encoder, depth, maps, which );
				those.forEach( ( layer, k ) => encoder.copyTextureToTexture( { texture: depth, origin: [ 0, 0, layer ] }, { texture: asides, origin: [ 0, 0, k ] }, [ size, size, 1 ] ) );
				those.forEach( ( layer, k ) => this.pass( encoder, layer, 'clear', null, ( pass, bindings ) => {

					step.set( pass, { slid: told_[ k ], was: { texture: asides, view: asides.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) } } );
					pass.draw( 3 );
					own.forEach( ( { layer: of, rect }, i ) => {

						if ( of !== layer ) return;
						pass.setScissorRect( ...rect );
						this.step.set( pass, { ...bindings, materials: casters.materials } );
						casters.draw( pass, lists[ i ] );
						fine.draw( pass, i, 1, FINELY, bindings );

					} );

				} ) );
				if ( maps.length ) fine.finish( encoder );

			} );
			for ( const one of told_ ) one.destroy();

		}
		for ( const layer of layers ) shows[ layer ] = told[ layer ];

	}

	private pass( encoder: Encoder, layer: number, load: 'clear' | 'load', list: { instances: GpuBuffer } | null, more?: ( pass: RenderPass, bindings: Bindings ) => void ): void {

		const map = { buffer: this.each, offset: layer * STRIDE, size: FLOATS * 4 };
		const pass = encoder.beginRenderPass( { label: this.options.label, colorAttachments: [], depthStencilAttachment: { view: this.depth.createView( { dimension: '2d', baseArrayLayer: this.placeOf( layer ), arrayLayerCount: 1 } ), depthLoadOp: load, depthStoreOp: 'store', depthClearValue: 1 } } );
		if ( list ) {

			this.step.set( pass, { map, materials: this.casters.materials } );
			this.casters.draw( pass, list );

		}
		more?.( pass, { map } );
		pass.end();

	}

	destroy(): void {

		this.depth.destroy();
		this.aside?.destroy();
		this.numbers.destroy();
		this.each.destroy();

	}

}
