// A small piece of wood for judging the light: read from outside the repository, drawn by instances.
//
// The same file is read by the offline renderer whose picture is the standard, so that whatever
// differs between the two pictures is the light. It holds the meshes, where each stands, one plain
// colour for each material, points strewn evenly over every mesh (what the light's volume is made
// from) and the cameras.
import { BUFFER, copyAt, glossShare, type Glow, type GpuBuffer, type Kit, type Lamp, type Plane, type RenderPass, type Strewn, type Stuff, type Sway, type Vec, type Which } from '../../../packages/render/light/index.ts';
import { danced, heightNow, type Draught, type Flame } from './Flames.ts';
import wind from './wind.wgsl?raw';

type Slice = [ offset: number, count: number ];
export interface PlaceMaterial { name: string; front: Vec; through: Vec; gloss: number; matt: number; shine: number; leaf?: boolean; share?: number; metal?: boolean; check?: boolean; /** no wind moves it; nothing is seen through it, however coarse the cells */ firm?: boolean; thick?: boolean; /** what a flame's skin sends to every side */ emit?: Vec }
/** `glow`: the light each of its corners gives of itself, three numbers each; `of`: whose light that is; `lights`: the same as a few small lights;
 * `seen`: what the eye sees of a plant's own light, with what its parts turn back of one another's */
interface PlaceMesh { name: string; material: number; big: boolean; position: Slice; normal: Slice; index: Slice; points: Slice; box: number[]; area: number; glow?: Slice; seen?: Slice; of?: Glowing; lights?: PlaceGlow[] }
type PlaceGlow = Omit<Glow, 'kind' | 'copy' | 'parts'> & { parts?: PlaceGlow[] };
/** `only`: the hours it stands there, always by default; `but`: those at which it does not */
interface PlaceGroup { meshes: number[]; at: Slice; near: boolean; box: number[]; only?: string | string[]; but?: string[] }
/** A flame: places in it, each with its share of the light (Lamps.ts `Lamp`). */
interface PlaceFire { places: [ ...at: Vec, share: number ][]; light: Vec; top: number }
/** What gives light of its own. */
export type Glowing = 'fire' | 'torches' | 'plants' | 'water';
export interface PlaceView { eye: Vec; target: Vec; fov: number }
export interface PlaceFile { stamps: Record<string, unknown>; materials: PlaceMaterial[]; meshes: PlaceMesh[]; groups: PlaceGroup[]; views: Record<string, PlaceView>; /** the camp fire */ fire?: PlaceFire; torches?: PlaceFire[]; /** how strong each light is in the wood that glows at night, over what the file says of it; and what part of that the eye sees, where a mesh does not say it itself */ glows?: Record<Glowing, number>; shown?: Partial<Record<Glowing, number>>; suns: Record<string, { sun: number; way: number; haze: number }> }

export interface DrawList { instances: GpuBuffer; draws: { mesh: number; first: number; count: number }[]; triangles: number }

const ROW = 48;
// (common.wgsl's kinds)
const LEAF = 1, HIGH = 2, METAL = 4, THICK = 8, GROUND = 16, SMALL = 32, FIRM = 64, GLOWS_ALL_OVER = 128;
/** How many of the ground's heights the wind knows, each way (wind.wgsl). */
const ACROSS = 120;

/** The most materials flame.wgsl knows. */
const FLAMES = 64;

/** The hour at which it glows, and the camp fire burns as low as that night asks. */
const GLOWS = 'moon';

/** The vertex buffers a pipeline that draws the place reads: place and normal, the row of its matrix, the material's number. */
const LAYOUT = [
	{ arrayStride: 12, attributes: [ { shaderLocation: 0, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: 12, attributes: [ { shaderLocation: 1, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: ROW, stepMode: 'instance', attributes: [ 0, 1, 2 ].map( ( i ) => ( { shaderLocation: 2 + i, offset: i * 16, format: 'float32x4' } ) ) },
	{ arrayStride: 0, stepMode: 'instance', attributes: [ { shaderLocation: 5, offset: 0, format: 'uint32' } ] },
];
/** And for the eye: the light each corner gives of itself, and how strongly its material shows it. */
const SEEN = [ ...LAYOUT, { arrayStride: 12, attributes: [ { shaderLocation: 6, offset: 0, format: 'float32x3' } ] }, { arrayStride: 0, stepMode: 'instance', attributes: [ { shaderLocation: 7, offset: 0, format: 'float32x3' } ] } ];

/** A wind: where it blows to, degrees from the east by the north; how hard, 1 for a fresh breeze; the second it is; and by how much of itself the light of plants and water comes and goes. */
export interface Wind { way: number; strength: number; time: number; waxes?: number }

/** How the place is painted: one grey for everything and nothing let through, to judge the light alone; its colours; its colours under their gloss. */
export type State = 'grey' | 'colour' | 'gloss';

export class Place implements Stuff<DrawList> {

	readonly layout = LAYOUT;
	readonly seenLayout = SEEN;
	readonly bounds: { lo: Vec; hi: Vec };
	readonly geometry: GpuBuffer;
	readonly materials: GpuBuffer;
	/** the points strewn over the meshes, one mesh after another, without the ground's */
	readonly points: GpuBuffer;
	readonly sway: Sway;
	/** how the flames are torn about now (flame.wgsl) */
	readonly dance: GpuBuffer;
	private readonly air: GpuBuffer;
	private draught: Draught | null = null;
	private readonly firstPoint: number[] = [];
	private state: State = 'gloss';
	private hour: string | null = null;
	/** how much of each light shines now; nothing: none */
	private shining: Partial<Record<Glowing, number>> = {};
	/** the small lights of all that glows now, and what that is */
	private glowing: { of: string; glows: readonly Glow[] } = { of: '', glows: [] };
	/** what each material sends to the eye: a flame's skin all of it, any other over what its corners say */
	private readonly shows: GpuBuffer;
	/** and corners that give none */
	private readonly dark: GpuBuffer;
	/** the materials' numbers in order, read at a stride of 0: one number for a whole draw */
	private readonly numbers: GpuBuffer;
	private readonly kinds: readonly number[];
	private readonly spheres: Float32Array[];
	private readonly at: Float32Array[];

	private constructor( private readonly kit: Kit, readonly file: PlaceFile, readonly data: ArrayBuffer ) {

		this.geometry = kit.buffer( 'place geometry', data.byteLength, BUFFER.VERTEX | BUFFER.INDEX | BUFFER.COPY_DST );
		kit.device.queue.writeBuffer( this.geometry, 0, data );
		this.numbers = kit.filled( 'place material numbers', Uint32Array.from( file.materials, ( _, i ) => i ), BUFFER.VERTEX );
		this.kinds = this.kindsOf();
		this.materials = kit.filled( 'place materials', this.colours( 'gloss' ) );
		this.at = file.groups.map( ( g ) => new Float32Array( data, g.at[ 0 ], g.at[ 1 ] ) );
		this.spheres = file.groups.map( ( g, i ) => {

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
			return out;

		} );
		const strewn: Float32Array[] = [];
		let total = 0;
		for ( const m of file.meshes ) {

			this.firstPoint.push( total );
			if ( m.name === 'ground' ) continue;
			strewn.push( new Float32Array( data, m.points[ 0 ], m.points[ 1 ] ) );
			total += m.points[ 1 ] / 8;

		}
		const points = new Float32Array( total * 8 );
		strewn.forEach( ( s, i, all ) => points.set( s, all.slice( 0, i ).reduce( ( n, a ) => n + a.length, 0 ) ) );
		this.points = kit.filled( 'place points', points );
		const { corner, gap, heights } = this.heights();
		this.air = kit.uniform( 'wind', Float32Array.from( [ 1, 0, 0, 0, corner, corner, gap, 0, ...heights ] ) );
		this.sway = { code: wind, bindings: { wind: this.air } };
		const side = ( pick: ( ...n: number[] ) => number, from: number ) => [ 0, 1, 2 ].map( ( a ) => pick( ...file.groups.map( ( g ) => g.box[ from + a ] ) ) ) as unknown as Vec;
		this.bounds = { lo: side( Math.min, 0 ), hi: side( Math.max, 3 ) };
		this.shows = kit.buffer( 'what materials show of their own light', file.materials.length * 12, BUFFER.VERTEX | BUFFER.COPY_DST );
		this.dance = kit.uniform( 'dance', new Float32Array( 4 + FLAMES * 8 ) );
		this.dark = kit.buffer( 'no light', Math.max( ...file.meshes.map( ( m ) => m.position[ 1 ] ) ) * 4, BUFFER.VERTEX | BUFFER.COPY_DST );

	}

	static async load( kit: Kit, address: string ): Promise<Place> {

		const [ file, data ] = await Promise.all( [ fetch( `${ address }place/place.json` ).then( ( r ) => r.json() as Promise<PlaceFile> ), fetch( `${ address }place/place.bin` ).then( ( r ) => r.arrayBuffer() ) ] );
		return new Place( kit, file, data );

	}

	/** The ground's heights in an even square: its mesh is a square of points too, close together in the middle and wide apart outward. */
	private heights(): { corner: number; gap: number; heights: number[] } {

		const { position: [ offset, count ] } = this.file.meshes.find( ( m ) => m.name === 'ground' )!, p = new Float32Array( this.data, offset, count ), n = Math.round( Math.sqrt( count / 3 ) );
		const at = ( i: number, j: number ) => p[ ( i * n + j ) * 3 + 1 ], lines = Array.from( { length: n }, ( _, j ) => p[ j * 3 + 2 ] );
		const corner = lines[ 0 ], gap = ( lines[ n - 1 ] - corner ) / ( ACROSS - 1 );
		const between = Array.from( { length: ACROSS }, ( _, k ) => {

			const x = corner + k * gap, i = Math.max( 0, Math.min( n - 2, lines.findIndex( ( l ) => l > x ) - 1 ) );
			return { i, f: Math.min( 1, ( x - lines[ i ] ) / ( lines[ i + 1 ] - lines[ i ] ) ) };

		} );
		return { corner, gap, heights: between.flatMap( ( z ) => between.map( ( x ) => ( at( x.i, z.i ) * ( 1 - z.f ) + at( x.i, z.i + 1 ) * z.f ) * ( 1 - x.f ) + ( at( x.i + 1, z.i ) * ( 1 - z.f ) + at( x.i + 1, z.i + 1 ) * z.f ) * x.f ) ) };

	}

	/** Lets the wind blow, or the air be still; flames flicker, and what glows comes and goes, by the same clock. */
	blow( wind: Wind | null ): void {

		const { way, strength, time, waxes = 0 } = wind ?? { way: 0, strength: 0, time: 0 }, a = way * Math.PI / 180, { queue } = this.kit.device;
		queue.writeBuffer( this.air, 0, Float32Array.from( [ Math.cos( a ), - Math.sin( a ), strength, time ] ) );
		queue.writeBuffer( this.air, 28, Float32Array.from( [ waxes ] ) );
		this.draught = wind && { toward: [ Math.cos( a ), - Math.sin( a ) ], strength, time };
		this.flicker( wind );

	}

	/** Draws the flames as they are at a moment; what they light stays as it was at the last `blow`. */
	flicker( wind: Wind | null ): void {

		const { way, strength, time } = wind ?? { way: 0, strength: 0, time: 0 }, a = way * Math.PI / 180, dance = new Float32Array( 4 + FLAMES * 8 );
		dance.set( [ Math.cos( a ), - Math.sin( a ), strength, time ] );
		this.file.meshes.forEach( ( { material }, i ) => {

			if ( ! this.emits( i ) ) return;
			const { foot, high, broad } = this.flameOf( i );
			dance.set( [ ...foot, high, broad, wind ? 1 : 0 ], 4 + material * 8 );

		} );
		this.kit.device.queue.writeBuffer( this.dance, 0, dance );

	}

	/** What each material is (common.wgsl's kinds). */
	private kindsOf(): number[] {

		return this.file.materials.map( ( m, i ) => ( m.leaf ? LEAF : 0 ) | ( m.metal ? METAL : 0 ) | ( this.file.meshes.some( ( k ) => k.material === i && k.big ) ? HIGH : 0 ) | ( m.name === 'soil' ? THICK | GROUND : m.name === 'stone' || m.thick ? THICK : /\/(leaf|twig)$/.test( m.name ) ? SMALL : 0 ) | ( m.check || m.firm || /^(soil|stone|fire\/log)$/.test( m.name ) ? FIRM : 0 ) | ( this.file.meshes.some( ( k ) => k.material === i && k.seen ) ? GLOWS_ALL_OVER : 0 ) );

	}

	/** The materials as the shaders read them. */
	private colours( state: State, grey = 0.3 ): Float32Array {

		const out = new Float32Array( this.file.materials.length * 12 ), kinds = new Uint32Array( out.buffer );
		this.file.materials.forEach( ( m, i ) => {

			const plain = state === 'grey' && ! m.check, shine = state === 'gloss' ? m.shine : 0;
			out.set( [ ...( plain ? [ grey, grey, grey ] : m.front ), m.gloss, ...( plain ? [ 0, 0, 0 ] : m.through ), m.matt, shine, 0, 1 - ( m.share ?? 0 ), ( glossShare( m.gloss, shine ) + glossShare( m.matt, shine ) ) / 2 ], i * 12 );
			kinds[ i * 12 + 9 ] = this.kinds[ i ];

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
	kindle( wanted: ( of: Glowing ) => boolean ): { lamps: readonly Lamp[]; glows: readonly Glow[] } {

		const { file: { fire, torches = [], glows, shown = {}, materials, meshes }, hour } = this, strong = ( of: Glowing ) => wanted( of ) ? ( hour === GLOWS ? glows?.[ of ] ?? 0 : of === 'fire' ? 1 : 0 ) : 0;
		this.shining = { fire: hour ? strong( 'fire' ) : 0, torches: strong( 'torches' ), plants: strong( 'plants' ), water: strong( 'water' ) };
		const shows = new Float32Array( materials.length * 3 );
		materials.forEach( ( { emit, name }, i ) => {

			const mesh = emit ? undefined : meshes.find( ( m ) => m.material === i ), of = emit ? ( name.startsWith( 'torch' ) ? 'torches' : 'fire' ) : mesh?.of;
			if ( of ) shows.set( ( emit ?? [ 1, 1, 1 ] ).map( ( c ) => c * this.shining[ of ]! * ( emit || mesh?.seen ? 1 : shown[ of ] ?? 1 ) ), i * 3 );

		} );
		this.kit.device.queue.writeBuffer( this.shows, 0, shows );
		// (a fire burns among its logs, and each part of it looks out through other gaps; a torch's flame stands free on its pole, and its middle sees what all of it sees)
		const { draught } = this, burning = ( name: string ) => this.standing( meshes.findIndex( ( m ) => m.name === name ) );
		const lamp = ( { places, light, top }: PlaceFire, much: number, flame: Flame, eyes: number, solid = 0 ): Lamp => ( {
			solid, eyes, size: 512, top, light: light.map( ( c ) => c * much * ( draught ? heightNow( flame, draught.time ) : 1 ) ) as unknown as Vec,
			places: places.map( ( [ x, y, z, share ] ) => ( { at: draught ? danced( flame, [ x, y, z ], draught ) : [ x, y, z ], share } ) ),
		} );
		return { lamps: [ ...( fire && this.shining.fire ? [ lamp( fire, this.shining.fire, burning( 'fire/flame' )[ 0 ], 16, 0.07 ) ] : [] ), ...( this.shining.torches ? burning( 'torch/flame' ).map( ( flame, i ) => lamp( torches[ i ], this.shining.torches!, flame, 1 ) ) : [] ) ], glows: this.glows() };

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
	private glows(): readonly Glow[] {

		const { file, hour, shining } = this, of = `${ hour } ${ shining.plants } ${ shining.water }`, glows: Glow[] = [];
		if ( of === this.glowing.of ) return this.glowing.glows;
		file.groups.forEach( ( group, i ) => {

			if ( ! this.stands( group, hour ) ) return;
			for ( const mesh of group.meshes ) {

				const { lights, of, material } = file.meshes[ mesh ], much = of ? shining[ of ] ?? 0 : 0;
				if ( lights && much > 0 ) for ( let o = 0; o < this.at[ i ].length; o += 12 ) glows.push( ...lights.map( ( l ) => stood( l, this.at[ i ].subarray( o, o + 12 ), much, this.kinds[ material ] ) ) );

			}

		} );
		this.glowing = { of, glows };
		return glows;

	}

	private emits( mesh: number ): Vec | undefined {

		return this.file.materials[ this.file.meshes[ mesh ].material ].emit;

	}

	paint( state: State ): void {

		this.state = state;
		this.kit.device.queue.writeBuffer( this.materials, 0, this.colours( state ) );

	}

	get floor(): [ number, number ] {

		const { box } = this.file.meshes.find( ( m ) => m.name === 'ground' )!;
		return [ box[ 1 ], box[ 4 ] ];

	}

	get soil(): Vec {

		const i = this.file.materials.findIndex( ( m ) => m.name === 'soil' );
		// (colour and gloss together, as common.wgsl `turnedBack`)
		const m = this.colours( this.state ).subarray( i * 12, i * 12 + 12 );
		return [ 0, 1, 2 ].map( ( c ) => m[ c ] + ( m[ 10 ] - m[ c ] ) * m[ 11 ] ) as unknown as Vec;

	}

	/** What stands inside all the half spaces; flames, which stop no light, are left out. */
	list( label: string, planes: readonly Plane[], which: Which ): DrawList {

		return this.choose( label, planes, ( mesh ) => {

			const { big, name } = this.file.meshes[ mesh ];
			return ! this.emits( mesh ) && which.includes( name === 'ground' ? 'ground' : big ? 'high' : 'low' );

		} );

	}

	/** The flames that burn. */
	flames(): DrawList | null {

		const list = this.choose( 'flames', [], ( mesh ) => this.emits( mesh ) !== undefined && ( this.shining[ this.file.materials[ this.file.meshes[ mesh ].material ].name.startsWith( 'torch' ) ? 'torches' : 'fire' ] ?? 0 ) > 0 );
		if ( list.draws.length > 0 ) return list;
		list.instances.destroy();
		return null;

	}

	private choose( label: string, planes: readonly Plane[], wanted: ( mesh: number ) => boolean ): DrawList {

		const chosen: { group: number; rows: number[] }[] = [];
		let total = 0;
		this.file.groups.forEach( ( g, i ) => {

			if ( ! this.stands( g, this.hour ) || ! wanted( g.meshes[ 0 ] ) ) return;
			const s = this.spheres[ i ], rows: number[] = [];
			for ( let n = 0; n < s.length / 4; n ++ ) {

				const x = s[ n * 4 ], y = s[ n * 4 + 1 ], z = s[ n * 4 + 2 ], r = s[ n * 4 + 3 ];
				let inside = true;
				for ( const p of planes ) if ( p[ 0 ] * x + p[ 1 ] * y + p[ 2 ] * z + p[ 3 ] < - r ) {

					inside = false;
					break;

				}
				if ( inside ) rows.push( n );

			}
			if ( rows.length > 0 ) chosen.push( { group: i, rows } );
			total += rows.length;

		} );
		const packed = new Float32Array( Math.max( 1, total ) * 12 ), draws: DrawList[ 'draws' ] = [];
		let first = 0, triangles = 0;
		for ( const { group, rows } of chosen ) {

			rows.forEach( ( n, k ) => packed.set( this.at[ group ].subarray( n * 12, n * 12 + 12 ), ( first + k ) * 12 ) );
			for ( const mesh of this.file.groups[ group ].meshes ) {

				draws.push( { mesh, first, count: rows.length } );
				triangles += rows.length * this.file.meshes[ mesh ].index[ 1 ] / 3;

			}
			first += rows.length;

		}
		return { instances: this.kit.filled( label, packed, BUFFER.VERTEX | BUFFER.STORAGE ), draws, triangles };

	}

	strewn( list: DrawList ): Strewn[] {

		const { meshes } = this.file;
		// (a water lies as flat as the ground: in cells it too would stop rays that only pass over it)
		return list.draws.filter( ( { mesh } ) => meshes[ mesh ].of !== 'water' ).map( ( { mesh, first, count } ) => ( { firstPoint: this.firstPoint[ mesh ], points: meshes[ mesh ].points[ 1 ] / 8, firstRow: first, rows: count, material: meshes[ mesh ].material } ) );

	}

	/** `seen`: by the eye, with what each thing gives of its own light (`seenLayout`). */
	draw( pass: RenderPass, list: DrawList, seen = false ): void {

		const { geometry } = this;
		for ( const { mesh, first, count } of list.draws ) {

			const m = this.file.meshes[ mesh ];
			pass.setVertexBuffer( 0, geometry, m.position[ 0 ], m.position[ 1 ] * 4 );
			pass.setVertexBuffer( 1, geometry, m.normal[ 0 ], m.normal[ 1 ] * 4 );
			pass.setVertexBuffer( 2, list.instances, first * ROW, count * ROW );
			pass.setVertexBuffer( 3, this.numbers, m.material * 4, 4 );
			if ( seen ) {

				const glow = m.seen ?? m.glow;
				if ( glow ) pass.setVertexBuffer( 4, geometry, glow[ 0 ], glow[ 1 ] * 4 );
				else pass.setVertexBuffer( 4, this.dark );
				pass.setVertexBuffer( 5, this.shows, m.material * 12, 12 );

			}
			pass.setIndexBuffer( geometry, 'uint32', m.index[ 0 ], m.index[ 1 ] * 4 );
			pass.drawIndexed( m.index[ 1 ], count );

		}

	}

}

/** A small light of a thing, where the thing stands by the three rows of `m`, so strong. */
function stood( { at, wide, light, reach, sends: [ even, x, y, z, xy, yz, xz, yy, xxzz ], parts }: PlaceGlow, m: Float32Array, much: number, kind: number ): Glow {

	const turned = ( v: readonly number[] ) => [ 0, 1, 2 ].map( ( a ) => m[ a * 4 ] * v[ 0 ] + m[ a * 4 + 1 ] * v[ 1 ] + m[ a * 4 + 2 ] * v[ 2 ] ), size = Math.hypot( m[ 0 ], m[ 4 ], m[ 8 ] );
	// (the last five are one symmetric matrix; it is turned from both sides. The thing is larger by `size`, and its skin by the square of it)
	const across = [ [ xxzz - yy / 3, xy / 2, xz / 2 ], [ xy / 2, yy * 2 / 3, yz / 2 ], [ xz / 2, yz / 2, - xxzz - yy / 3 ] ].map( turned ), q = [ 0, 1, 2 ].map( ( a ) => turned( across.map( ( row ) => row[ a ] ) ).map( ( v ) => v / size ** 2 ) );
	return {
		at: turned( at ).map( ( v, a ) => v + m[ a * 4 + 3 ] ) as unknown as Vec, wide: wide * size, light: light.map( ( c ) => c * much * size ** 2 ) as unknown as Vec, reach: reach * size,
		sends: [ even, ...turned( [ x, y, z ] ).map( ( v ) => v / size ), 2 * q[ 0 ][ 1 ], 2 * q[ 1 ][ 2 ], 2 * q[ 0 ][ 2 ], q[ 1 ][ 1 ] * 3 / 2, ( q[ 0 ][ 0 ] - q[ 2 ][ 2 ] ) / 2 ], kind, copy: copyAt( m[ 3 ], m[ 11 ] ), parts: parts?.map( ( p ) => stood( p, m, much, kind ) ),
	};

}
