// A small piece of wood for judging the light: read from outside the repository, drawn by instances.
//
// The same file is read by the offline renderer whose picture is the standard, so that whatever
// differs between the two pictures is the light. It holds the meshes, where each stands, one plain
// colour for each material, points strewn evenly over every mesh (what the light's volume is made
// from) and the cameras.
import { BUFFER, glossShare, type GpuBuffer, type Kit, type Lamp, type Plane, type RenderPass, type Strewn, type Stuff, type Sway, type Vec, type Which } from '../../../packages/render/light/index.ts';
import wind from './wind.wgsl?raw';

type Slice = [ offset: number, count: number ];
export interface PlaceMaterial { name: string; front: Vec; through: Vec; gloss: number; matt: number; shine: number; leaf?: boolean; share?: number; metal?: boolean; check?: boolean; /** what a flame's skin sends to every side */ emit?: Vec }
interface PlaceMesh { name: string; material: number; big: boolean; position: Slice; normal: Slice; index: Slice; points: Slice; box: number[]; area: number }
/** `only`: the hour it stands there, always by default */
interface PlaceGroup { meshes: number[]; at: Slice; near: boolean; box: number[]; only?: string }
export interface PlaceView { eye: Vec; target: Vec; fov: number }
export interface PlaceFile { stamps: Record<string, unknown>; materials: PlaceMaterial[]; meshes: PlaceMesh[]; groups: PlaceGroup[]; views: Record<string, PlaceView>; /** the night's: places in its flame, each with its share of the light */ fire?: { places: [ ...at: Vec, share: number ][]; light: Vec; top: number }; suns: Record<string, { sun: number; way: number; haze: number }> }

export interface DrawList { instances: GpuBuffer; draws: { mesh: number; first: number; count: number }[]; triangles: number }

const ROW = 48;
// (common.wgsl's kinds)
const LEAF = 1, HIGH = 2, METAL = 4, THICK = 8, GROUND = 16, SMALL = 32, FIRM = 64;
/** How many of the ground's heights the wind knows, each way (wind.wgsl). */
const ACROSS = 120;

/** The vertex buffers a pipeline that draws the place reads: place and normal, the row of its matrix, the material's number. */
const LAYOUT = [
	{ arrayStride: 12, attributes: [ { shaderLocation: 0, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: 12, attributes: [ { shaderLocation: 1, offset: 0, format: 'float32x3' } ] },
	{ arrayStride: ROW, stepMode: 'instance', attributes: [ 0, 1, 2 ].map( ( i ) => ( { shaderLocation: 2 + i, offset: i * 16, format: 'float32x4' } ) ) },
	{ arrayStride: 0, stepMode: 'instance', attributes: [ { shaderLocation: 5, offset: 0, format: 'uint32' } ] },
];

/** A wind: where it blows to, degrees from the east by the north; how hard, 1 for a fresh breeze; and the second it is. */
export interface Wind { way: number; strength: number; time: number }

/** How the place is painted: one grey for everything and nothing let through, to judge the light alone; its colours; its colours under their gloss. */
export type State = 'grey' | 'colour' | 'gloss';

export class Place implements Stuff<DrawList> {

	readonly layout = LAYOUT;
	readonly bounds: { lo: Vec; hi: Vec };
	readonly geometry: GpuBuffer;
	readonly materials: GpuBuffer;
	/** the points strewn over the meshes, one mesh after another, without the ground's */
	readonly points: GpuBuffer;
	readonly sway: Sway;
	private readonly air: GpuBuffer;
	private readonly firstPoint: number[] = [];
	private state: State = 'gloss';
	private hour: string | null = null;
	private readonly burning: readonly Lamp[];
	/** the materials' numbers in order, read at a stride of 0: one number for a whole draw */
	private readonly numbers: GpuBuffer;
	private readonly spheres: Float32Array[];
	private readonly at: Float32Array[];

	private constructor( private readonly kit: Kit, readonly file: PlaceFile, readonly data: ArrayBuffer ) {

		this.geometry = kit.buffer( 'place geometry', data.byteLength, BUFFER.VERTEX | BUFFER.INDEX | BUFFER.COPY_DST );
		kit.device.queue.writeBuffer( this.geometry, 0, data );
		this.numbers = kit.filled( 'place material numbers', Uint32Array.from( file.materials, ( _, i ) => i ), BUFFER.VERTEX );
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
		const { fire } = file;
		this.burning = fire ? [ { places: fire.places.map( ( [ x, y, z, share ] ) => ( { at: [ x, y, z ], share } ) ), light: fire.light, top: fire.top } ] : [];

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

	/** Lets the wind blow, or the air be still. */
	blow( wind: Wind | null ): void {

		const { way, strength, time } = wind ?? { way: 0, strength: 0, time: 0 }, a = way * Math.PI / 180;
		this.kit.device.queue.writeBuffer( this.air, 0, Float32Array.from( [ Math.cos( a ), - Math.sin( a ), strength, time ] ) );

	}

	/** The materials as the shaders read them. */
	private colours( state: State, grey = 0.3 ): Float32Array {

		const out = new Float32Array( this.file.materials.length * 12 ), kinds = new Uint32Array( out.buffer );
		this.file.materials.forEach( ( m, i ) => {

			const plain = state === 'grey' && ! m.check, shine = state === 'gloss' ? m.shine : 0;
			out.set( [ ...( plain ? [ grey, grey, grey ] : m.front ), m.gloss, ...( plain ? [ 0, 0, 0 ] : m.through ), m.matt, shine, 0, 1 - ( m.share ?? 0 ), ( glossShare( m.gloss, shine ) + glossShare( m.matt, shine ) ) / 2 ], i * 12 );
			kinds[ i * 12 + 9 ] = ( m.leaf ? LEAF : 0 ) | ( m.metal ? METAL : 0 ) | ( this.file.meshes.some( ( k ) => k.material === i && k.big ) ? HIGH : 0 ) | ( m.name === 'soil' ? THICK | GROUND : m.name === 'stone' ? THICK : /\/(leaf|twig)$/.test( m.name ) ? SMALL : 0 ) | ( m.check || /^(soil|stone|fire\/log)$/.test( m.name ) ? FIRM : 0 );

		} );
		return out;

	}

	/** Lets stand what stands at an hour; hands back a name for all of it. */
	show( hour: string ): string {

		this.hour = this.file.groups.some( ( g ) => g.only === hour ) ? hour : null;
		return this.hour ?? 'as ever';

	}

	/** What burns there at an hour. */
	fires( hour: string ): readonly Lamp[] {

		return this.file.groups.some( ( g ) => g.only === hour ) ? this.burning : [];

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

	/** The flames, and what each skin of theirs sends. */
	flames(): { list: DrawList; sends: Vec } | null {

		const list = this.choose( 'flames', [], ( mesh ) => this.emits( mesh ) !== undefined );
		if ( list.draws.length > 0 ) return { list, sends: this.emits( list.draws[ 0 ].mesh )! };
		list.instances.destroy();
		return null;

	}

	private choose( label: string, planes: readonly Plane[], wanted: ( mesh: number ) => boolean ): DrawList {

		const chosen: { group: number; rows: number[] }[] = [];
		let total = 0;
		this.file.groups.forEach( ( g, i ) => {

			if ( ( g.only && g.only !== this.hour ) || ! wanted( g.meshes[ 0 ] ) ) return;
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

		return list.draws.map( ( { mesh, first, count } ) => {

			const m = this.file.meshes[ mesh ];
			return { firstPoint: this.firstPoint[ mesh ], points: m.points[ 1 ] / 8, firstRow: first, rows: count, material: m.material };

		} );

	}

	draw( pass: RenderPass, list: DrawList ): void {

		const { geometry } = this;
		for ( const { mesh, first, count } of list.draws ) {

			const m = this.file.meshes[ mesh ];
			pass.setVertexBuffer( 0, geometry, m.position[ 0 ], m.position[ 1 ] * 4 );
			pass.setVertexBuffer( 1, geometry, m.normal[ 0 ], m.normal[ 1 ] * 4 );
			pass.setVertexBuffer( 2, list.instances, first * ROW, count * ROW );
			pass.setVertexBuffer( 3, this.numbers, m.material * 4, 4 );
			pass.setIndexBuffer( geometry, 'uint32', m.index[ 0 ], m.index[ 1 ] * 4 );
			pass.drawIndexed( m.index[ 1 ], count );

		}

	}

}
