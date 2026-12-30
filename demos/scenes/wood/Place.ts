// A small piece of wood for judging the light: read from outside the repository, drawn by instances.
//
// The same file is read by the offline renderer whose picture is the standard, so that whatever
// differs between the two pictures is the light. It holds the meshes, where each stands, one plain
// colour for each material, points strewn evenly over every mesh (what the light's volume is made
// from) and the cameras.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../../../packages/render/detail/index.ts';
import { CARPET, copyAt, glossShare, glowingAs, type SmallLight, type Lamp, type Plane, type Strewn, type Stuff, type Sway, type Vec, type Which } from '../../../packages/render/light/index.ts';
import type { View, Wear } from '../../../packages/render/effects/index.ts';
import { Copies } from './Copies.ts';
import { Fine } from './Fine.ts';
import { danced, heightNow, type Draught, type Flame } from './Flames.ts';
import { Weather, type Pools } from './Weather.ts';
import wind from './wind.wgsl?raw';

type Slice = [ offset: number, count: number ];
export interface PlaceMaterial { name: string; front: Vec; through: Vec; gloss: number; matt: number; shine: number; leaf?: boolean; share?: number; metal?: boolean; check?: boolean; /** no wind moves it; nothing is seen through it, however coarse the cells */ firm?: boolean; thick?: boolean; /** what a flame's skin sends to every side */ emit?: Vec; /** what it is painted by */ skin?: PlaceSkin; /** its own light on itself is a part of what it shows: that of the one thing it is on, or of a whole carpet of them */ glows?: 'alone' | 'carpet'; /** how far its surface goes on, metres, where that is little (common.wgsl `wideOf`) */ wide?: number }
/** The numbers of a painted surface (wood.wgsl `Skin`): a leaf, a stem, soil or stone; its sheet or its grain is a layer of the place's pictures. */
interface PlaceSkin { kind: 'sheet' | 'rind' | 'soil' | 'stone'; gloss: number; shine: number; ages?: Vec[]; through?: Vec; share?: number; matt?: number; pale?: number; vein?: Vec; clear?: number; holes?: boolean; relief?: number; mottle?: number; sheet?: number; dust?: number; grain?: number; sides?: [ number, number ]; /** the light it gives of itself */ glow?: { ages: Vec[]; /** and what it turns back of the light of its own thing, or carpet */ back?: Vec[]; all: number; veins: number; inside: number; level: number; dots?: { other: Vec; along: [ number, number ] }; /** where only the veins shine: the picture of that, and what its white stands for */ mask?: { layer: number; much: number } } }
type Pictures = { size: number; layers: number };
/** `glow`: the light each of its corners gives of itself, three numbers each; `of`: whose light that is; `lights`: the same as a few small lights;
 * `seen`: what the eye sees of a plant's own light, with what its parts turn back of one another's */
interface PlaceMesh { name: string; material: number; big: boolean; position: Slice; normal: Slice; index: Slice; points: Slice; /** so closely are these strewn that they serve cells of this size, metres (Volume.ts `Strewn`); a tenth by default */ finest?: number; box: number[]; area: number; glow?: Slice; seen?: Slice; /** a flame's own look, corner by corner, over what it sends */ burns?: Slice; of?: Glowing; lights?: PlaceGlow[]; /** two half floats and four bytes a corner, for its skin */ uv?: Slice; tone?: Slice }
type PlaceGlow = Omit<SmallLight, 'kind' | 'copy' | 'parts'> & { parts?: PlaceGlow[] };
/** What glows as a carpet over the ground, all its many things together: its small lights as they lie. */
interface PlaceCarpet { of: Glowing; lights: PlaceGlow[] }
/** `only`: the hours it stands there, always by default; `but`: those at which it does not; `sees`: who sees it, if not both: the eye, or the maps and
 * cells that shadows and light are worked out with, for which something lighter stands in its place */
interface PlaceGroup { meshes: number[]; at: Slice; near: boolean; box: number[]; only?: string | string[]; but?: string[]; sees?: Sees }
type Sees = 'eye' | 'maps';
/** A flame: places in it, each with its share of the light (Lamps.ts `Lamp`). */
interface PlaceFire { places: [ ...at: Vec, share: number ][]; light: Vec; top: number }
/** What gives light of its own. */
export type Glowing = 'fire' | 'torches' | 'plants' | 'water';
export interface PlaceView { eye: Vec; target: Vec; fov: number }
export interface PlaceFile { stamps: Record<string, unknown>; materials: PlaceMaterial[]; meshes: PlaceMesh[]; groups: PlaceGroup[]; views: Record<string, PlaceView>; carpets?: PlaceCarpet[]; /** meshes for what flies about, a metre across, by the name of their shape (packages/render/effects/) */ shapes?: Record<string, number[]>; /** the camp fire */ fire?: PlaceFire; torches?: PlaceFire[]; /** how strong each light is in the wood that glows at night, over what the file says of it; and what part of that the eye sees, where a mesh does not say it itself */ glows?: Record<Glowing, number>; shown?: Partial<Record<Glowing, number>>; suns: Record<string, { sun: number; way: number; haze: number }>; /** the pictures its skins are painted with: sheets.bin and grains.bin beside it */ sheets?: Pictures; grains?: Pictures; /** where water stands after rain: pools.bin beside it */ pools?: Pools; /** how many leaves near the cameras let drops fall from their tips: where these rest is in tips.bin, with their kinds */ tips?: number; /** single leaves that fall (Leaffall.ts): the meshes of their shapes */ falling?: number[]; /** the heights of all the land, where it goes on past the ground's first mesh: an even square of them, row by row along z, from its corner on */ land?: { corner: number; gap: number; across: number; heights: Slice }; /** what moves when it is told to (Movers.ts), part by part: a mesh, and where its copies lie in it */ moving?: Record<string, { mesh: number; at: Slice }[]>; /** the meshes of what goes where an effect's shape goes */ things?: Record<string, number[]>; /** lines over a body that may hold an energy (packages/render/effects/Shape.ts), about its foot: where, and which way is off it */ bodies?: Record<string, { foot: Vec; at: Slice; off: Slice; long: number; size: number }>; /** pictures of other places taken with the same camera, in <name>.bin beside it: how large, how bright one looks here, and what light falls out of it (packages/render/effects/Threads.ts `View`) */ elsewhere?: Record<string, { wide: number; high: number; bright: number; light: Vec }> }

/** Heights where lines along x and along z cross, the same lines both ways: `high` tells that of the i-th along x and the j-th along z. */
interface Net { lines: number[]; high: ( i: number, j: number ) => number }

/** What is to be drawn: runs of the rows in a buffer, which belongs to whoever made the list. */
/** Groups that were chosen, by their numbers, and which of their meshes. */
type Chosen = readonly { group: number; meshes: readonly number[] }[];
export interface DrawList { instances: GpuBuffer; draws: { mesh: number; first: number; count: number }[]; triangles: number }

const ROW = 48;
/** The most one buffer may hold, bytes: a larger place lies in several. */
const MOST = 2 ** 28;
// (common.wgsl's kinds)
const LEAF = 1, HIGH = 2, METAL = 4, THICK = 8, GROUND = 16, SMALL = 32, FIRM = 64, GLOWS_ALL_OVER = 128, IN_A_CARPET = 65536;
/** How many of the ground's heights the wind knows, each way (wind.wgsl); over a wide land so far apart, metres, and round another place once one has gone so far. */
const ACROSS = 120, NEXT = 2, FURTHER = 24;

/** The most materials flame.wgsl knows. */
const FLAMES = 256;
/** The picture of the dots that some leaves shine in, among the sheets. */
const DOTS = 1;

/** The numbers of a skin (wood.wgsl `Skin`). */
const SKIN = 68;

/** How much brighter a glowing bit of wood is than the thin flame round it. */
const EMBERS = 24;

/** The hour at which it glows, and the camp fire burns as low as that night asks. */
const GLOWS = 'moon';

/** The vertex buffers a pipeline that draws the place reads: place and normal, the row of its matrix, the material's number. */
const LAYOUT = [
	{ arrayStride: 12, attributes: [ { shaderLocation: 0, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: 12, attributes: [ { shaderLocation: 1, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: ROW, stepMode: 'instance', attributes: [ 0, 1, 2 ].map( ( i ) => ( { shaderLocation: 2 + i, offset: i * 16, format: 'float32x4' } ) ) },
	{ arrayStride: 0, stepMode: 'instance', attributes: [ { shaderLocation: 5, offset: 0, format: 'uint32' } ] },
];
/** And for the eye: the light each corner gives of itself, and how strongly its material shows it; where on its sheet it lies, and its tone. */
const SEEN = [ ...LAYOUT, { arrayStride: 12, attributes: [ { shaderLocation: 6, offset: 0, format: 'float32x3' } ] }, { arrayStride: 0, stepMode: 'instance', attributes: [ { shaderLocation: 7, offset: 0, format: 'float32x3' } ] }, { arrayStride: 4, attributes: [ { shaderLocation: 8, offset: 0, format: 'float16x2' } ] }, { arrayStride: 4, attributes: [ { shaderLocation: 9, offset: 0, format: 'unorm8x4' } ] } ];

/** A wind: where it blows to, degrees from the east by the north; how hard, 1 for a fresh breeze; the second it is; and by how much of itself the light of plants and water comes and goes. */
export interface Wind { way: number; strength: number; time: number; waxes?: number }

/** How the place is painted: one grey for everything and nothing let through, to judge the light alone; its colours; its colours under their gloss; its real skins, where it has them. */
export type State = 'grey' | 'colour' | 'gloss' | 'real';

export class Place implements Stuff<DrawList> {

	readonly layout = LAYOUT;
	/** What moves when it is told to, part by part. */
	readonly moving: Readonly<Record<string, readonly { mesh: number; rows: Float32Array }[]>>;
	readonly seenLayout = SEEN;
	readonly bounds: { lo: Vec; hi: Vec };
	private readonly geometry: { from: number; buffer: GpuBuffer }[];
	readonly materials: GpuBuffer;
	/** what stands there at every hour, as the detail system draws it for the maps */
	fine: Fine | null = null;
	/** the points strewn over the meshes, one mesh after another, without the ground's */
	readonly points: GpuBuffer;
	readonly sway: Sway;
	/** what its things are painted with (wood.wgsl) */
	readonly paints: Bindings;
	readonly weather: Weather;
	/** where drops hang after rain, four numbers each, and how many there are */
	readonly tips: { at: GpuBuffer; count: number };
	private readonly skins: GpuBuffer;
	/** what has worn away of the things that can (wood.wgsl `worn`), and which those are */
	private readonly worn: GpuBuffer;
	private readonly wearing: readonly string[];
	/** the pictures of other places it has */
	readonly views: Readonly<Record<string, View>>;
	/** how the flames are torn about now (flame.wgsl) */
	readonly dance: GpuBuffer;
	private readonly air: GpuBuffer;
	/** the ground's heights, the finest first */
	private readonly ground: readonly Net[];
	/** round where the wind knows them */
	private about: Vec = [ 0, 0, 0 ];
	private draught: Draught | null = null;
	private readonly firstPoint: number[] = [];
	private state: State = 'gloss';
	private bare?: Vec;     // the ground's colour, as it is painted now
	private hour: string | null = null;
	/** how much of each light shines now; nothing: none */
	private shining: Partial<Record<Glowing, number>> = {};
	/** the ground's lowest and highest place */
	readonly floor: [ number, number ];
	/** what was found to stand there, by what was asked for */
	private readonly chosen = new Map<string, Chosen>();
	/** the small lights of all that glows now, and what that is */
	private glowing: { of: string; glows: readonly SmallLight[] } = { of: '', glows: [] };
	/** what each material sends to the eye, over what its corners say */
	private readonly shows: GpuBuffer;
	/** the same with four numbers each (sight.wgsl) */
	readonly shining4: GpuBuffer;
	/** and corners that give none */
	private readonly dark: GpuBuffer;
	/** the materials' numbers in order, read at a stride of 0: one number for a whole draw */
	private readonly numbers: GpuBuffer;
	private readonly kinds: readonly number[];
	/** which copies of each group stand where; their rows lie in this order in one buffer, group by group */
	private readonly copies: readonly Copies[];
	private readonly firstRow: readonly number[];
	private readonly rows: GpuBuffer;
	private readonly at: Float32Array[];

	private constructor( private readonly kit: Kit, readonly file: PlaceFile, readonly data: ArrayBuffer, sheets: ArrayBuffer | null, grains: ArrayBuffer | null, pools: ArrayBuffer | null, tips: ArrayBuffer | null, elsewhere: Readonly<Record<string, ArrayBuffer>> ) {

		const cuts = [ 0 ], ends: number[] = [];
		for ( const [ at, count ] of file.meshes.flatMap( ( { position, normal, index, glow, seen, burns, uv, tone } ): ( readonly [ number, number ] )[] => [ position, normal, index, ...[ glow, seen, burns ].filter( ( s ) => s !== undefined ), ...( uv && tone ? [ [ uv[ 0 ], uv[ 1 ] / 2 ], [ tone[ 0 ], tone[ 1 ] / 4 ] ] as const : [] ) ] ).sort( ( a, b ) => a[ 0 ] - b[ 0 ] ) ) {

			if ( at + count * 4 > cuts.at( - 1 )! + MOST ) cuts.push( at );
			ends[ cuts.length - 1 ] = Math.max( ends[ cuts.length - 1 ] ?? 0, at + count * 4 );

		}
		this.geometry = cuts.map( ( from, i ) => {

			const buffer = kit.buffer( `place geometry ${ i }`, ends[ i ] - from, BUFFER.VERTEX | BUFFER.INDEX | BUFFER.COPY_DST );
			kit.device.queue.writeBuffer( buffer, 0, data, from, ends[ i ] - from );
			return { from, buffer };

		} );
		this.numbers = kit.filled( 'place material numbers', Uint32Array.from( file.materials, ( _, i ) => i ), BUFFER.VERTEX );
		this.wearing = [ ...Object.keys( file.things ?? {} ), ...Object.keys( file.bodies ?? {} ) ].slice( 0, 7 );
		this.kinds = this.kindsOf();
		this.skins = kit.buffer( 'skins', file.materials.length * SKIN * 4 );
		this.worn = kit.uniform( 'worn away', new Float32Array( 32 ) );
		this.views = Object.fromEntries( Object.entries( file.elsewhere ?? {} ).map( ( [ name, { wide, high, bright, light } ] ) => {

			const picture = kit.texture( `elsewhere: ${ name }`, 'rgba16float', [ wide, high ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
			kit.device.queue.writeTexture( { texture: picture }, new Uint8Array( elsewhere[ name ] ), { bytesPerRow: wide * 8 }, [ wide, high ] );
			return [ name, { picture, bright, light } ];

		} ) );
		this.paints = {
			skins: this.skins, worn: this.worn, weave: kit.sampler( 'weave', true, 'repeat', 'repeat', 8 ),
			sheets: pictures( kit, 'sheets', 'rgba8unorm', file.sheets, sheets ), grains: pictures( kit, 'grains', 'rg16float', file.grains, grains ),
		};
		this.materials = kit.filled( 'place materials', this.colours( 'gloss' ) );
		this.at = file.groups.map( ( g ) => new Float32Array( data, g.at[ 0 ], g.at[ 1 ] ) );
		this.moving = Object.fromEntries( Object.entries( file.moving ?? {} ).map( ( [ name, parts ] ) => [ name, parts.map( ( { mesh, at } ) => ( { mesh, rows: new Float32Array( data, ...at ) } ) ) ] ) );
		this.copies = file.groups.map( ( g, i ) => {

			const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ], m = this.at[ i ], out = new Float32Array( m.length / 3 );
			for ( const k of g.meshes ) for ( let a = 0; a < 3; a ++ ) {

				lo[ a ] = Math.min( lo[ a ], file.meshes[ k ].box[ a ] );
				hi[ a ] = Math.max( hi[ a ], file.meshes[ k ].box[ a + 3 ] );

			}
			const c = lo.map( ( l, a ) => ( l + hi[ a ] ) / 2 ), r = Math.hypot( ...lo.map( ( l, a ) => ( hi[ a ] - l ) / 2 ) );
			for ( let n = 0; n < m.length / 12; n ++ ) {

				const o = n * 12;
				for ( let a = 0; a < 3; a ++ ) out[ n * 4 + a ] = m[ o + a * 4 ] * c[ 0 ] + m[ o + a * 4 + 1 ] * c[ 1 ] + m[ o + a * 4 + 2 ] * c[ 2 ] + m[ o + a * 4 + 3 ];
				out[ n * 4 + 3 ] = r * Math.hypot( m[ o ], m[ o + 4 ], m[ o + 8 ] );

			}
			return new Copies( out );

		} );
		let row = 0;
		this.firstRow = this.at.map( ( m ) => ( row += m.length / 12 ) - m.length / 12 );
		const packed = new Float32Array( row * 12 );
		this.copies.forEach( ( { order }, i ) => order.forEach( ( n, k ) => packed.set( this.at[ i ].subarray( n * 12, n * 12 + 12 ), ( this.firstRow[ i ] + k ) * 12 ) ) );
		this.rows = kit.filled( 'where things stand', packed, BUFFER.VERTEX | BUFFER.STORAGE );
		const strewn: Float32Array[] = [], counted = new Set( file.groups.filter( ( g ) => g.sees !== 'eye' ).flatMap( ( g ) => g.meshes ) );
		let total = 0;
		for ( const m of file.meshes ) {

			this.firstPoint.push( total );
			if ( m.name === 'ground' || ! counted.has( this.firstPoint.length - 1 ) ) continue;
			strewn.push( new Float32Array( data, m.points[ 0 ], m.points[ 1 ] ) );
			total += m.points[ 1 ] / 8;

		}
		const points = new Float32Array( total * 8 );
		strewn.forEach( ( s, i, all ) => points.set( s, all.slice( 0, i ).reduce( ( n, a ) => n + a.length, 0 ) ) );
		this.points = kit.filled( 'place points', points );
		this.ground = this.nets();
		const { square, heights } = this.heights( this.about );
		this.air = kit.uniform( 'wind', Float32Array.from( [ 1, 0, 0, 0, ...square, 0, 0, 0, 0, 0, ...heights ] ) );
		this.sway = { code: wind, bindings: { wind: this.air } };
		const ground = file.meshes.filter( ( m ) => m.name === 'ground' ).map( ( m ) => m.box );
		this.floor = [ Math.min( ...ground.map( ( b ) => b[ 1 ] ) ), Math.max( ...ground.map( ( b ) => b[ 4 ] ) ) ];
		const side = ( pick: ( ...n: number[] ) => number, from: number ) => [ 0, 1, 2 ].map( ( a ) => pick( ...file.groups.map( ( g ) => g.box[ from + a ] ) ) ) as unknown as Vec;
		this.bounds = { lo: side( Math.min, 0 ), hi: side( Math.max, 3 ) };
		this.shows = kit.buffer( 'what materials show of their own light', file.materials.length * 12, BUFFER.VERTEX | BUFFER.COPY_DST );
		this.shining4 = kit.uniform( 'what materials show, four by four', new Float32Array( 1024 ) );
		this.dance = kit.uniform( 'dance', new Float32Array( 4 + FLAMES * 8 ) );
		this.weather = new Weather( kit, this, file.pools, pools );
		this.tips = { count: file.tips ?? 0, at: kit.filled( 'tips', tips ? new Float32Array( tips ) : new Float32Array( 4 ) ) };
		this.dark = kit.buffer( 'no light', Math.max( ...file.meshes.map( ( m ) => m.position[ 1 ] ) ) * 4, BUFFER.VERTEX | BUFFER.COPY_DST );

	}

	static async load( kit: Kit, address: string ): Promise<Place> {

		const bytes = ( name: string ) => fetch( `${ address }place/${ name }.bin` ).then( ( r ) => r.arrayBuffer() );
		const [ file, data ] = await Promise.all( [ fetch( `${ address }place/place.json` ).then( ( r ) => r.json() as Promise<PlaceFile> ), bytes( 'place' ) ] );
		const place = new Place( kit, file, data, file.sheets ? await bytes( 'sheets' ) : null, file.grains ? await bytes( 'grains' ) : null, file.pools ? await bytes( 'pools' ) : null, file.tips ? await bytes( 'tips' ) : null, Object.fromEntries( await Promise.all( Object.keys( file.elsewhere ?? {} ).map( async ( name ) => [ name, await bytes( name ) ] as const ) ) ) );
		place.fine = await Fine.load( kit, address, place.kinds );
		return place;

	}

	/** The heights the file has: its ground's own points, on lines that are the same both ways, close together in the middle and wide apart outward; and past them the land's, where it has more. */
	private nets(): Net[] {

		const { file: { meshes, land }, data } = this, { position: [ offset, count ] } = meshes.find( ( m ) => m.name === 'ground' )!, p = new Float32Array( data, offset, count ), n = Math.round( Math.sqrt( count / 3 ) );
		const own: Net = { lines: Array.from( { length: n }, ( _, j ) => p[ j * 3 + 2 ] ), high: ( i, j ) => p[ ( i * n + j ) * 3 + 1 ] };
		if ( ! land ) return [ own ];
		const more = new Float32Array( data, ...land.heights );
		return [ own, { lines: Array.from( { length: land.across }, ( _, i ) => land.corner + i * land.gap ), high: ( i, j ) => more[ j * land.across + i ] } ];

	}

	/** Heights in an even square, for the wind: over all the ground there is, or, where the land goes on past it, round a place. There its rows lie on whole steps of the world, so that a place keeps its height when the square goes on. */
	private heights( about: Vec ): { square: number[]; heights: number[] } {

		const { lines } = this.ground[ 0 ], wide = this.ground.length > 1, gap = wide ? NEXT : ( lines.at( - 1 )! - lines[ 0 ] ) / ( ACROSS - 1 );
		const corner = [ about[ 0 ], about[ 2 ] ].map( ( m ) => wide ? ( Math.round( m / gap ) - ACROSS / 2 ) * gap : lines[ 0 ] ), [ xs, zs ] = corner.map( ( c ) => Array.from( { length: ACROSS }, ( _, k ) => c + k * gap ) );
		return { square: [ ...corner, gap ], heights: zs.flatMap( ( z ) => xs.map( ( x ) => this.groundAt( x, z ) ) ) };

	}

	/** Where one is: over a wide land the wind knows the ground's heights round there. */
	stand( about: Vec ): void {

		if ( this.ground.length === 1 || Math.hypot( about[ 0 ] - this.about[ 0 ], about[ 2 ] - this.about[ 2 ] ) < FURTHER ) return;
		const { square, heights } = this.heights( this.about = about );
		this.kit.device.queue.writeBuffer( this.air, 16, Float32Array.from( square ) );
		this.kit.device.queue.writeBuffer( this.air, 48, Float32Array.from( heights ) );

	}

	/** How high the ground is at a place, metres. */
	groundAt( x: number, z: number ): number {

		const { lines, high } = this.ground.find( ( { lines } ) => [ x, z ].every( ( p ) => p >= lines[ 0 ] && p <= lines.at( - 1 )! ) ) ?? this.ground.at( - 1 )!, [ [ i, f ], [ j, g ] ] = [ x, z ].map( ( p ) => {

			let lo = 0, hi = lines.length - 1;
			while ( hi - lo > 1 ) {

				const middle = ( lo + hi ) >> 1;
				if ( lines[ middle ] > p ) hi = middle;
				else lo = middle;

			}
			return [ lo, Math.min( 1, Math.max( 0, ( p - lines[ lo ] ) / ( lines[ hi ] - lines[ lo ] ) ) ) ];

		} );
		return ( high( i, j ) * ( 1 - f ) + high( i + 1, j ) * f ) * ( 1 - g ) + ( high( i, j + 1 ) * ( 1 - f ) + high( i + 1, j + 1 ) * f ) * g;

	}

	/** The wind that blows now. */
	get breeze(): Pick<Draught, 'toward' | 'strength'> { return this.draught ?? { toward: [ 1, 0 ], strength: 0 }; }

	/** Lets the wind blow, or the air be still; leaves nod under the rain, if it falls (`Weather.set` says so first); flames flicker, and what glows comes and goes, by the same clock. */
	blow( wind: Wind | null ): void {

		const { way, strength, time, waxes = 0 } = wind ?? { way: 0, strength: 0, time: 0 }, a = way * Math.PI / 180, { queue } = this.kit.device;
		queue.writeBuffer( this.air, 0, Float32Array.from( [ Math.cos( a ), - Math.sin( a ), strength, time ] ) );
		queue.writeBuffer( this.air, 28, Float32Array.of( waxes, wind ? this.weather.rains : 0 ) );
		this.draught = wind && { toward: [ Math.cos( a ), - Math.sin( a ) ], strength, time };
		this.flicker( wind );

	}

	/** Draws the flames as they are at a moment; what they light stays as it was at the last `blow`. */
	flicker( wind: Wind | null ): void {

		const { way, strength, time } = wind ?? { way: 0, strength: 0, time: 0 }, a = way * Math.PI / 180, dance = new Float32Array( 4 + FLAMES * 8 );
		dance.set( [ Math.cos( a ), - Math.sin( a ), strength, time ] );
		this.file.meshes.forEach( ( { material, burns }, i ) => {

			if ( ! this.emits( i ) ) return;
			const { foot, high, broad } = this.flameOf( i );
			dance.set( [ ...foot, high, broad, wind ? 1 : 0, burns ? 1 : 0 ], 4 + material * 8 );

		} );
		this.kit.device.queue.writeBuffer( this.dance, 0, dance );

	}

	/** What has worn away by now of the things that can, by their names, and the light that their edges give. */
	wear( all: readonly Wear[] ): void {

		const numbers = new Float32Array( 32 );
		for ( const { thing, gone, light } of all ) if ( this.wearing.includes( thing ) ) numbers.set( [ ...light, gone ], 4 * ( this.wearing.indexOf( thing ) + 1 ) );
		this.kit.device.queue.writeBuffer( this.worn, 0, numbers );

	}

	/** What each material is (common.wgsl's kinds; from bit 16 on which of the things it is that can wear away). */
	private kindsOf(): number[] {

		return this.file.materials.map( ( m, i ) => ( m.leaf ? LEAF : 0 ) | ( m.metal ? METAL : 0 ) | ( this.file.meshes.some( ( k ) => k.material === i && k.big ) ? HIGH : 0 ) | ( m.name === 'soil' ? THICK | GROUND : m.name === 'stone' || m.thick ? THICK : /\/(leaf|twig)$/.test( m.name ) ? SMALL : 0 ) | ( m.check || m.firm || /^(soil|stone|fire\/log)$/.test( m.name ) ? FIRM : 0 ) | ( m.glows || this.file.meshes.some( ( k ) => k.material === i && k.seen ) ? GLOWS_ALL_OVER : 0 ) | ( m.glows === 'carpet' ? IN_A_CARPET : 0 ) | Math.min( 255, Math.round( ( m.wide ?? 0 ) * 2000 ) ) << 8 | ( this.wearing.indexOf( m.name.split( '/' )[ 0 ] ) + 1 ) << 16 );

	}

	/** The materials as the shaders read them. */
	private colours( state: State, grey = 0.3 ): Float32Array {

		const out = new Float32Array( this.file.materials.length * 12 ), kinds = new Uint32Array( out.buffer );
		this.file.materials.forEach( ( m, i ) => {

			const plain = state === 'grey' && ! m.check, shine = state === 'gloss' || state === 'real' ? m.shine : 0;
			out.set( [ ...( plain ? [ grey, grey, grey ] : m.front ), m.gloss, ...( plain ? [ 0, 0, 0 ] : m.through ), m.matt, shine, 0, 1 - ( m.share ?? 0 ), ( glossShare( m.gloss, shine ) + glossShare( m.matt, shine ) ) / 2 ], i * 12 );
			kinds[ i * 12 + 9 ] = this.kinds[ i ];

		} );
		return out;

	}

	/** The skins as wood.wgsl reads them; all plain but in the state that asks for them. */
	private painted( state: State ): Float32Array {

		const out = new Float32Array( this.file.materials.length * SKIN ), none: Vec = [ 0, 0, 0 ];
		this.file.materials.forEach( ( { skin }, i ) => {

			if ( ! skin || state !== 'real' ) return;
			const { kind, ages = [ none, none, none, none, none, none ], through = none, vein = none, sides = [ 1, 1 ] } = skin, more = [ [ '', 'sheet', 'rind', 'soil', 'stone' ].indexOf( kind ), skin.relief ?? 0, skin.mottle ?? 0, skin.sheet ?? skin.grain ?? 0, skin.pale ?? 1, skin.share ?? 0 ];
			out.set( [ ...ages.flatMap( ( c, k ) => [ ...c, more[ k ] ] ), ...through, skin.clear ?? 1, ...vein, skin.dust ?? 0, skin.gloss, skin.matt ?? skin.gloss, skin.shine, skin.holes ? 1 : 0, ...sides, ...( skin.glow?.dots?.along ?? [ 1, 1 ] ) ], i * SKIN );
			const { glow } = skin;
			if ( ! glow ) return;
			const { mask, dots } = glow, how = [ mask ? 0 : glow.all, mask ? 0 : glow.veins, mask?.layer ?? ( dots ? DOTS : 0 ), glow.inside, glow.level * ( mask?.much ?? 1 ), 0 ];
			out.set( [ ...glow.ages.flatMap( ( c, k ) => [ ...c.map( ( v, a ) => v + ( glow.back?.[ k ][ a ] ?? 0 ) ), how[ k ] ] ), ...( dots?.other ?? none ), 0 ], i * SKIN + 40 );

		} );
		return out;

	}

	private stands( { only, but }: PlaceGroup, hour: string | null ): boolean {

		return ( ! only || ( hour !== null && [ only ].flat().includes( hour ) ) ) && ! ( hour !== null && but?.includes( hour ) );

	}

	/** Lets stand what stands at an hour; hands back a name for all of it. */
	show( hour: string ): string {

		this.hour = this.file.groups.some( ( g ) => this.stands( g, hour ) !== this.stands( g, null ) ) ? hour : null;
		return this.hour ?? 'as ever';

	}

	/** Lights what gives light of its own at that hour, those named; hands back the flames among them, and what glows. */
	kindle( wanted: ( of: Glowing ) => boolean ): { lamps: readonly Lamp[]; glows: readonly SmallLight[] } {

		const { file: { fire, torches = [], glows, shown = {}, materials, meshes }, hour } = this, strong = ( of: Glowing ) => wanted( of ) ? ( hour === GLOWS ? glows?.[ of ] ?? 0 : of === 'fire' ? 1 : 0 ) : 0;
		this.shining = { fire: hour ? strong( 'fire' ) : 0, torches: torches.length > 0 ? strong( 'torches' ) : 0, plants: strong( 'plants' ), water: strong( 'water' ) };
		const shows = new Float32Array( materials.length * 3 );
		materials.forEach( ( { emit, name, skin }, i ) => {

			const mesh = emit ? undefined : meshes.find( ( m ) => m.material === i ), of = emit ? ( name.startsWith( 'torch' ) ? 'torches' : 'fire' ) : skin?.glow ? 'plants' : mesh?.of;
			if ( of ) shows.set( ( emit ?? [ 1, 1, 1 ] ).map( ( c ) => c * this.shining[ of ]! * ( mesh?.seen ? 1 : shown[ of ] ?? 1 ) ), i * 3 );

		} );
		this.kit.device.queue.writeBuffer( this.shows, 0, shows );
		this.kit.device.queue.writeBuffer( this.shining4, 0, Float32Array.from( { length: materials.length * 4 }, ( _, i ) => i % 4 < 3 ? shows[ ( i >> 2 ) * 3 + i % 4 ] : 0 ) );
		// (a fire burns among its logs, and each part of it looks out through other gaps; a torch's flame stands free on its pole, and its middle sees what all of it sees)
		const { draught } = this, burning = ( name: string ) => this.standing( meshes.findIndex( ( m ) => m.name === name ) );
		const lamp = ( { places, light, top }: PlaceFire, much: number, flame: Flame, eyes: number, bright = draught ? heightNow( flame, draught.time ) : 1 ): Lamp => ( {
			eyes, size: 512, top, light: light.map( ( c ) => c * much * bright ) as unknown as Vec,
			places: places.map( ( [ x, y, z, share ] ) => ( { at: draught ? danced( flame, [ x, y, z ], draught ) : [ x, y, z ], share } ) ),
		} );
		return { lamps: [ ...( fire && this.shining.fire ? [ lamp( fire, this.shining.fire, burning( 'fire/flame' )[ 0 ], 16, draught ? this.played?.flickers( draught.time ) : 1 ) ] : [] ), ...( this.shining.torches ? burning( 'torch/flame' ).map( ( flame, i ) => lamp( torches[ i ], this.shining.torches!, flame, 1 ) ) : [] ) ], glows: this.glows() };

	}

	/** A flame's mesh as a flame, in its own room. */
	private flameOf( mesh: number ): Flame {

		const [ x0, y0, z0, x1, y1, z1 ] = this.file.meshes[ mesh ].box;
		return { foot: [ ( x0 + x1 ) / 2, y0, ( z0 + z1 ) / 2 ], high: y1 - y0, broad: ( x1 - x0 + z1 - z0 ) / 2 };

	}

	/** All copies of a flame's mesh, where they burn. */
	private standing( mesh: number ): Flame[] {

		const { foot, high, broad } = this.flameOf( mesh ), rows = this.at[ this.file.groups.findIndex( ( g ) => g.meshes.includes( mesh ) ) ];
		return Array.from( { length: rows.length / 12 }, ( _, i ) => {

			const m = rows.subarray( i * 12, i * 12 + 12 ), size = Math.hypot( m[ 1 ], m[ 5 ], m[ 9 ] );
			return { foot: [ 0, 1, 2 ].map( ( a ) => m[ a * 4 ] * foot[ 0 ] + m[ a * 4 + 1 ] * foot[ 1 ] + m[ a * 4 + 2 ] * foot[ 2 ] + m[ a * 4 + 3 ] ) as unknown as Vec, high: high * size, broad: broad * size };

		} );

	}

	/** The small lights of all that glows now, the same ones as long as that does not change. */
	private glows(): readonly SmallLight[] {

		const { file, hour, shining } = this, of = `${ hour } ${ shining.plants } ${ shining.water }`, glows: SmallLight[] = [];
		if ( of === this.glowing.of ) return this.glowing.glows;
		file.groups.forEach( ( group, i ) => {

			if ( ! this.stands( group, hour ) ) return;
			for ( const mesh of group.meshes ) {

				const { lights, of, material } = file.meshes[ mesh ], much = of ? shining[ of ] ?? 0 : 0;
				if ( lights && much > 0 ) for ( let o = 0; o < this.at[ i ].length; o += 12 ) glows.push( ...lights.map( ( l ) => stood( l, this.at[ i ].subarray( o, o + 12 ), much, this.kinds[ material ] ) ) );

			}

		} );
		for ( const { of, lights } of file.carpets ?? [] ) if ( shining[ of ] ) glows.push( ...lights.map( ( l ) => stood( l, HERE, shining[ of ]!, 0, CARPET ) ) );
		this.glowing = { of, glows };
		return glows;

	}

	/** All that glows now. */
	get shown(): readonly SmallLight[] { return this.glowing.glows; }

	/** Whether the camp fire burns at the hour that is shown. */
	get burns(): boolean { return this.file.groups.some( ( g ) => this.file.meshes[ g.meshes[ 0 ] ].name === 'fire/flame' && this.hour !== null && this.stands( g, this.hour ) ); }

	/** The fire's foot, its hot top now, how wide it is, and what its hottest bits send to the eye; null where none burns. */
	embers(): { foot: Vec; at: Vec; wide: number; light: Vec } | null {

		const { file: { fire, meshes, materials, shown = {} }, shining: { fire: much = 0 }, draught } = this;
		if ( ! fire || much === 0 ) return null;
		const mesh = meshes.findIndex( ( m ) => m.name === 'fire/flame' ), flame = this.standing( mesh )[ 0 ], { foot, high, broad } = flame, top: Vec = [ foot[ 0 ], foot[ 1 ] + 0.6 * high, foot[ 2 ] ];
		return { foot, at: draught ? danced( flame, top, draught ) : top, wide: broad, light: materials[ meshes[ mesh ].material ].emit!.map( ( c ) => c * much * ( shown.fire ?? 1 ) * EMBERS ) as unknown as Vec };

	}

	private emits( mesh: number ): Vec | undefined {

		return this.file.materials[ this.file.meshes[ mesh ].material ].emit;

	}

	/** Whether its things wear their real skins, with the holes some leaves have. */
	get real(): boolean { return this.state === 'real'; }

	paint( state: State ): void {

		this.state = state;
		this.bare = undefined;
		this.kit.device.queue.writeBuffer( this.materials, 0, this.colours( state ) );
		this.kit.device.queue.writeBuffer( this.skins, 0, this.painted( state ) );

	}

	get soil(): Vec {

		// (asked in every picture; it is another only when all is painted anew)
		if ( this.bare ) return this.bare;
		const i = this.file.materials.findIndex( ( m ) => m.name === 'soil' );
		// (colour and gloss together, as common.wgsl `turnedBack`)
		const m = this.colours( this.state ).subarray( i * 12, i * 12 + 12 );
		return this.bare = [ 0, 1, 2 ].map( ( c ) => m[ c ] + ( m[ 10 ] - m[ c ] ) * m[ 11 ] ) as unknown as Vec;

	}

	/** What stands inside all the half spaces, as the maps see it or the eye; flames, which stop no light, are left out. `some`: the thick things alone, all but those, or what `fine` does not draw. */
	list( planes: readonly Plane[], which: Which, some?: 'thick' | 'thin' | 'left', sees: Sees = 'maps' ): DrawList {

		// (the same is asked in every picture: which groups those are is found once)
		const key = `${ which.join() } ${ some } ${ sees } ${ this.hour }`, had = this.chosen.get( key ) ?? this.choose( sees, ( mesh, { only, but } ) => {

			const { big, name } = this.file.meshes[ mesh ];
			return ! this.emits( mesh ) && ( some !== 'left' || only !== undefined || but !== undefined ) && which.includes( name === 'ground' ? 'ground' : big ? 'high' : ( this.kinds[ this.file.meshes[ mesh ].material ] & FIRM ) > 0 ? 'firm' : 'low' );

		}, ( mesh ) => ( some !== 'thick' && some !== 'thin' ) || ( some === 'thick' ) === ( this.kinds[ this.file.meshes[ mesh ].material ] & THICK ) > 0 );
		this.chosen.set( key, had );
		return this.inside( had, planes );

	}

	/** The camp fire's flame, played back (packages/render/effects/Played.ts): its file, and how its brightness goes, over what it is on the whole. */
	played: { file: ArrayBuffer; flickers( time: number ): number } | null = null;

	/** The torches' flames, where they burn. (The camp fire's is played back.) */
	flames(): DrawList | null {

		const list = this.inside( this.choose( 'eye', ( mesh ) => this.emits( mesh ) !== undefined && this.file.meshes[ mesh ].name !== 'fire/flame' && ( this.shining[ this.file.materials[ this.file.meshes[ mesh ].material ].name.startsWith( 'torch' ) ? 'torches' : 'fire' ] ?? 0 ) > 0 ), [] );
		return list.draws.length > 0 ? list : null;

	}

	/** Groups that stand there at this hour, and which of their meshes. `wanted`: whether a group is, by its first mesh; `parts`: which of its meshes. */
	private choose( sees: Sees, wanted: ( mesh: number, group: PlaceGroup ) => boolean, parts: ( mesh: number ) => boolean = () => true ): Chosen {

		return this.file.groups.flatMap( ( g, group ) => {

			const meshes = this.stands( g, this.hour ) && ( g.sees ?? sees ) === sees && wanted( g.meshes[ 0 ], g ) ? g.meshes.filter( parts ) : [];
			return meshes.length > 0 ? [ { group, meshes } ] : [];

		} );

	}

	/** Those of them that stand inside all the half spaces. */
	private inside( chosen: Chosen, planes: readonly Plane[] ): DrawList {

		const draws: DrawList[ 'draws' ] = [], flat = Float64Array.from( planes.flat() ), runs: number[] = [];
		let triangles = 0;
		for ( const { group, meshes } of chosen ) {

			runs.length = 0;
			this.copies[ group ].within( flat, runs );
			if ( runs.length > 0 ) for ( const mesh of meshes ) for ( let k = 0; k < runs.length; k += 2 ) {

				draws.push( { mesh, first: this.firstRow[ group ] + runs[ k ], count: runs[ k + 1 ] } );
				triangles += runs[ k + 1 ] * this.file.meshes[ mesh ].index[ 1 ] / 3;

			}

		}
		return { instances: this.rows, draws, triangles };

	}

	strewn( planes: readonly Plane[] ): { instances: GpuBuffer; strewn: Strewn[] } {

		const { meshes } = this.file, { instances, draws } = this.list( planes, [ 'low', 'firm', 'high' ] );
		// (a water lies as flat as the ground: in cells it too would stop rays that only pass over it)
		return { instances, strewn: draws.filter( ( { mesh } ) => meshes[ mesh ].of !== 'water' ).map( ( { mesh, first, count } ) => ( { firstPoint: this.firstPoint[ mesh ], points: meshes[ mesh ].points[ 1 ] / 8, firstRow: first, rows: count, material: meshes[ mesh ].material, finest: meshes[ mesh ].finest ?? 0.1 } ) ) };

	}

	/** `seen`: by the eye, with what each thing gives of its own light (`seenLayout`). */
	draw( pass: RenderPass, list: Pick<DrawList, 'instances' | 'draws'>, seen = false ): void {

		const lies = ( [ at, count ]: Slice ): [ GpuBuffer, number, number ] => {

			const { from, buffer } = this.geometry.filter( ( g ) => g.from <= at ).at( - 1 )!;
			return [ buffer, at - from, count * 4 ];

		};
		let last = - 1;
		pass.setVertexBuffer( 2, list.instances );
		for ( const { mesh, first, count } of list.draws ) {

			const m = this.file.meshes[ mesh ];
			if ( mesh === last ) {

				pass.drawIndexed( m.index[ 1 ], count, 0, 0, first );
				continue;

			}
			last = mesh;
			pass.setVertexBuffer( 0, ...lies( m.position ) );
			pass.setVertexBuffer( 1, ...lies( m.normal ) );
			pass.setVertexBuffer( 3, this.numbers, m.material * 4, 4 );
			if ( seen ) {

				const glow = m.seen ?? m.glow ?? m.burns;
				if ( glow ) pass.setVertexBuffer( 4, ...lies( glow ) );
				else pass.setVertexBuffer( 4, this.dark );
				pass.setVertexBuffer( 5, this.shows, m.material * 12, 12 );
				if ( m.uv && m.tone ) {

					pass.setVertexBuffer( 6, ...lies( [ m.uv[ 0 ], m.uv[ 1 ] / 2 ] ) );
					pass.setVertexBuffer( 7, ...lies( [ m.tone[ 0 ], m.tone[ 1 ] / 4 ] ) );

				} else for ( const slot of [ 6, 7 ] ) pass.setVertexBuffer( slot, this.dark );

			}
			const [ buffer, at, bytes ] = lies( m.index );
			pass.setIndexBuffer( buffer, 'uint32', at, bytes );
			pass.drawIndexed( m.index[ 1 ], count, 0, 0, first );

		}

	}

}

/** Pictures in layers with all their halvings, as wood.py lays them: size by size, in each all the layers. */
function pictures( kit: Kit, label: string, format: 'rgba8unorm' | 'rg16float', of: Pictures | undefined, data: ArrayBuffer | null ): GpuTexture {

	const { size, layers } = of && data ? of : { size: 1, layers: 1 }, levels = Math.log2( size ) + 1, usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST;
	// (two layers at the least: one alone would be bound as a plain picture)
	const texture = kit.texture( label, format, [ size, size, Math.max( 2, layers ) ], usage, '2d', levels );
	let from = 0;
	if ( data ) for ( let level = 0; level < levels; level ++ ) {

		const wide = size >> level;
		kit.device.queue.writeTexture( { texture, mipLevel: level }, new Uint8Array( data, from, wide * wide * 4 * layers ), { bytesPerRow: wide * 4, rowsPerImage: wide }, [ wide, wide, layers ] );
		from += wide * wide * 4 * layers;

	}
	return texture;

}

const HERE = Float32Array.of( 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 );

/** A small light of a thing, where the thing stands by the three rows of `m`, so strong. */
function stood( { at, wide, light, reach, sends: [ even, x, y, z, xy, yz, xz, yy, xxzz ], parts }: PlaceGlow, m: Float32Array, much: number, kind: number, copy = glowingAs( copyAt( m[ 3 ], m[ 11 ] ) ) ): SmallLight {

	const turned = ( v: readonly number[] ) => [ 0, 1, 2 ].map( ( a ) => m[ a * 4 ] * v[ 0 ] + m[ a * 4 + 1 ] * v[ 1 ] + m[ a * 4 + 2 ] * v[ 2 ] ), size = Math.hypot( m[ 0 ], m[ 4 ], m[ 8 ] );
	// (the last five are one symmetric matrix; it is turned from both sides. The thing is larger by `size`, and its skin by the square of it)
	const across = [ [ xxzz - yy / 3, xy / 2, xz / 2 ], [ xy / 2, yy * 2 / 3, yz / 2 ], [ xz / 2, yz / 2, - xxzz - yy / 3 ] ].map( turned ), q = [ 0, 1, 2 ].map( ( a ) => turned( across.map( ( row ) => row[ a ] ) ).map( ( v ) => v / size ** 2 ) );
	return {
		at: turned( at ).map( ( v, a ) => v + m[ a * 4 + 3 ] ) as unknown as Vec, wide: wide * size, light: light.map( ( c ) => c * much * size ** 2 ) as unknown as Vec, reach: reach * size,
		sends: [ even, ...turned( [ x, y, z ] ).map( ( v ) => v / size ), 2 * q[ 0 ][ 1 ], 2 * q[ 1 ][ 2 ], 2 * q[ 0 ][ 2 ], q[ 1 ][ 1 ] * 3 / 2, ( q[ 0 ][ 0 ] - q[ 2 ][ 2 ] ) / 2 ], kind, copy, parts: parts?.map( ( p ) => stood( p, m, much, kind, copy ) ),
	};

}
