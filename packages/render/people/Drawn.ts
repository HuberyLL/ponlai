import * as THREE from 'three/webgpu';
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type RenderPass } from '../detail/index.ts';
import type { RenderState } from '../detail/Gpu.ts';
import bodies from '../light/bodies.wgsl?raw';
import eyes from './eyes.wgsl?raw';
import { HIGH, JOINT, OVER, PARTS, REACH, ROUND, SHEETS, SHIN, SIDE, THIGHS, layBelow } from './LowerBody.ts';
import { strandPoints, type PersonFile, type SharedFile, type Triple } from './PeopleFile.ts';
import type { Drawing, Unfinished } from './Maker.ts';
import person from './person.wgsl?raw';
import { CloudRoom, FEW, FOLLOWERS, POINTS, ROW, ballsOf, colourSkinRows, eyeRows, hairRows, holdsOf, laySkinRows, layWornRows, lidsOf, piecesOf, skinOf, skinRows, strandsAt, wornOf, type SkinRows, type WornRows } from './Rows.ts';
import type { Changes } from './Shaping.ts';
import { PersonSkeleton } from './Skeleton.ts';
import skin from './skin.wgsl?raw';
import strands from './strands.wgsl?raw';
import worn from './worn.wgsl?raw';

// People on the graphics card: a set of persons, drawn from the one mesh they all share, into whatever picture its owner draws.
//
// Four draws make everybody: skin, eyes, hair, and what they wear. What differs from one to the next is in the person's vertices, in numbers that lie in one
// buffer with everybody's (`Person` in the shaders), and in sheets that are layers of shared textures (wrinkles, tattoos, the hair as a cloud). So one more
// person costs their own vertices and no shader.
//
// The lengths are metres in the person's own space: x to their left, y up from the ground they stand on, z ahead. A person's group holds their bones, named as
// the VRM humanoid names them (Skeleton.ts). Whoever turns those poses the person; the first of them, `hips`, stays within a pace of where the group stands.
// The group's own place in the world is where the person stands.
//
// How a picture keeps what a pixel tells of itself is its owner's to say (`Host`): the shaders hand that to `bodyTells` and `strandTells`, and ask it
// by `wetAt` how wet the weather has left a place.

/** What the picture that people are drawn into is like. */
export interface Host {
	/** code with `struct Told`, `bodyTells`, `strandTells` and `wetAt` ( packages/world/guests/body.wgsl ), and what that binds */
	tells: string;
	binds(): Bindings;
	/** how skin, eyes, hair and what is worn are called in it */
	whats: readonly [ number, number, number, number ];
	targets: object[];
	depth: object;
	/** and the depth of the maps that they cast their shade by */
	castDepth: object;
}
/** As the eye sees in one picture. `clip`: the world into the picture, column by column; `focal`: how many pixels a metre is at a metre's distance; `turn`: which picture it is. */
export interface Seeing { eye: Readonly<Triple>; clip: ArrayLike<number>; near: number; focal: number; toward: Readonly<Triple>; turn: number }

/** the rows of a person's numbers, in the order of the shaders' `Person`, and how many draws of the hair take shares of their own: the eye's and the two maps' */
const NAMES = [ 'now0', 'now1', 'now2', 'was0', 'was1', 'was2', 'bones', 'thighs', 'lo', 'cells', 'at', 'lips', 'lid', 'mouth', 'surface', 'sheets', 'eye0', 'eye1', 'look0', 'look1', 'corner0', 'corner1', 'flesh', 'top', 'face', 'iris', 'core', 'sclera', 'hairBox', 'hairSize', 'hairDrawn', 'pigment', 'mass', 'melanin', 'brow', 'short' ] as const;
const MAPS = 3, WIDE = ( NAMES.length + MAPS ) * 4, DRAWN = NAMES.length * 4;
const PERSON = `struct Person { ${ NAMES.map( ( n ) => `${ n }: vec4f` ).join( ', ' ) }, drawn: array<vec4f, ${ MAPS }> }\n`;
/** the bones that hair goes with on its way from the head down the back */
const CHAIN = [ 'head', 'neck', 'chest', 'spine' ];

/** A draw's vertex buffer: how far apart its rows lie, and for each attribute where it is found, where in the row it begins and how it is written. */
const rows = ( arrayStride: number, ...attributes: [ number, number, string ][] ): object => ( { arrayStride, attributes: attributes.map( ( [ shaderLocation, offset, format ] ) => ( { shaderLocation, offset, format } ) ) } );
const bytesFrom = ( first: number, count: number ): [ number, number, string ][] => Array.from( { length: count }, ( _, k ) => [ first + k, k * 4, 'unorm8x4' ] );
const SKIN_LAYOUT = [ rows( 12, [ 0, 0, 'float32x3' ] ), rows( 8, [ 15, 0, 'uint16x4' ] ), rows( 16, [ 1, 0, 'snorm16x4' ], [ 2, 8, 'snorm16x4' ] ), rows( 40, ...bytesFrom( 3, 10 ) ), rows( 32, [ 13, 0, 'float32x4' ], [ 14, 16, 'float32x4' ] ) ];
const EYE_LAYOUT = [ rows( 16, [ 0, 0, 'float32x3' ], [ 1, 12, 'float32' ] ), rows( 28, ...bytesFrom( 2, 7 ) ) ];
const WORN_LAYOUT = [ rows( 12, [ 0, 0, 'float32x3' ] ), rows( 8, [ 1, 0, 'snorm16x4' ] ), rows( 20, ...bytesFrom( 2, 5 ) ), rows( 20, [ 7, 0, 'float32x3' ], [ 8, 12, 'float32x2' ] ), rows( 16, [ 9, 0, 'uint32x4' ] ), rows( 8, [ 10, 0, 'uint16x4' ] ), rows( 8, [ 11, 0, 'snorm16x4' ] ) ];

const VERTICES = BUFFER.VERTEX | BUFFER.COPY_DST, INDICES = BUFFER.INDEX | BUFFER.COPY_DST;
/** (what goes to the card goes in fours of bytes) */
const evened = ( data: ArrayBufferView ): ArrayBufferView => {

	if ( data.byteLength % 4 === 0 ) return data;
	const out = new Uint8Array( Math.ceil( data.byteLength / 4 ) * 4 );
	out.set( new Uint8Array( data.buffer, data.byteOffset, data.byteLength ) );
	return out;

};

/** A sheet of bytes and all its smaller ones, each texel the mean of four, down to one. */
function smaller( data: Uint8Array, width: number, height: number, channels: number ): Uint8Array[] {

	const levels = [ data ];
	for ( let w = width, h = height, from = data; w > 1 || h > 1; ) {

		const W = Math.max( w >> 1, 1 ), H = Math.max( h >> 1, 1 ), to = new Uint8Array( W * H * channels ), across = w > 1 ? channels : 0, down = h > 1 ? w * channels : 0;
		for ( let y = 0, o = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) for ( let c = 0; c < channels; c ++, o ++ ) {

			const i = ( y * ( h > 1 ? 2 : 1 ) * w + x * ( w > 1 ? 2 : 1 ) ) * channels + c;
			to[ o ] = ( from[ i ] + from[ i + across ] + from[ i + down ] + from[ i + across + down ] + 2 ) >> 2;

		}
		levels.push( from = to );
		w = W;
		h = H;

	}
	return levels;

}

/** What of one person lies on the card for them alone. */
interface Body {
	group: THREE.Group;
	skeleton: PersonSkeleton;
	/** their numbers, as they lie in everybody's buffer */
	own: Record<string, THREE.Vector4>;
	/** where they stood in the last picture; null: nowhere yet */
	was: THREE.Matrix4 | null;
	skin: SkinRows;
	skins: { position: GpuBuffer; wide: GpuBuffer; bytes: GpuBuffer; where: GpuBuffer };
	lids: Uint8Array;
	eyes: GpuBuffer;
	worn: { rows: WornRows; buffers: GpuBuffer[]; index: GpuBuffer; format: string; count: number } | null;
	/** the first of their strands' pieces, and how the eye's draw takes them */
	first: number;
	strands: Taken;
}
type Taken = { pieces: number; from: number; count: number };

export class DrawnPeople implements Drawing {

	private readonly bodies: ( Body | null )[];
	private readonly clouds: CloudRoom;
	private readonly numbers: SharedFile[ 'numbers' ][ 'bones' ];
	/** the numbers of one person's bones for one picture, and everybody's for two */
	private readonly size: number;
	private readonly bones: Float32Array;
	private readonly persons: Float32Array;
	private readonly told = new Float32Array( 40 );
	private readonly buffers: { sees: GpuBuffer; persons: GpuBuffer; bones: GpuBuffer; holds: GpuBuffer; skinIndex: GpuBuffer; balls: GpuBuffer; ballIndex: GpuBuffer; strandIndex: GpuBuffer };
	private readonly ballCount: number;
	private points: GpuBuffer | null = null;
	private pieces: GpuBuffer | null = null;
	private readonly textures: { belows: GpuTexture; hairClouds: GpuTexture; hairAround: GpuTexture; reliefTile: GpuTexture; softTile: GpuTexture; spotsTile: GpuTexture; weaveTile: GpuTexture; foldSheets: GpuTexture; inkSheets: GpuTexture; figureTiles: GpuTexture; hungGrid: GpuTexture };
	private readonly samplers: { softly: GpuSampler; repeating: GpuSampler };
	private readonly folded: PersonFile[];
	private readonly inked: PersonFile[];
	private readonly states: Record<'skin' | 'eyes' | 'hair' | 'worn', { state: RenderState; code: string[] }>;
	private readonly set: number;
	/** the picture the bones were last taken in, and the seconds that have passed since */
	private turn = NaN;
	private seconds = 0;
	private static sets = 0;

	/** `files`: everybody there is, known before anything is made, since each has a place in the shared textures. `making`: they are being made and will change (`change`): the cells of
	 * the largest cloud their hair may have, and the grid it hangs in. */
	constructor( private readonly kit: Kit, private readonly host: Host, private readonly shared: SharedFile, private readonly files: readonly PersonFile[], making?: Unfinished ) {

		const { bones } = shared.numbers, parts = bones.names.length + bones.helpers.length + bones.knots, many = Math.max( files.length, 1 );
		if ( many > 255 ) throw new Error( `people: more of them than one set holds (${ many })` );
		this.set = DrawnPeople.sets ++ & 255;
		this.numbers = bones;
		this.size = ( parts + PARTS.length ) * 12;
		this.bodies = files.map( () => null );
		this.bones = new Float32Array( many * 2 * this.size );
		this.persons = new Float32Array( many * WIDE );
		this.folded = files.filter( ( f ) => f.has( 'folds' ) );
		this.inked = files.filter( ( f ) => f.has( 'ink' ) );
		this.clouds = new CloudRoom( [ ...files ], making?.room );
		const { position, side, index } = ballsOf(), balls = Float32Array.from( side.flatMap( ( s, k ) => [ position[ k * 3 ], position[ k * 3 + 1 ], position[ k * 3 + 2 ], s ] ) );
		this.ballCount = index.length;
		this.buffers = {
			sees: kit.buffer( 'people, sees', this.told.byteLength, BUFFER.UNIFORM | BUFFER.COPY_DST ), persons: kit.buffer( 'people, persons', this.persons.byteLength ), bones: kit.buffer( 'people, bones', this.bones.byteLength ),
			holds: kit.filled( 'people, holds', holdsOf( shared ), VERTICES ), skinIndex: kit.filled( 'people, skin index', evened( shared.array( 'index', 'uint16' ) ), INDICES ),
			balls: kit.filled( 'people, balls', balls, VERTICES ), ballIndex: kit.filled( 'people, ball index', evened( Uint16Array.from( index ) ), INDICES ), strandIndex: kit.filled( 'people, strand index', evened( strandIndices() ), INDICES ),
		};
		const square = ( name: string ): GpuTexture => {

			const [ height, width ] = shared.shape( name );
			return this.layers( name, [ shared.array( name, 'uint8' ) ], width, height, 4 );

		}, sheet = ( name: 'folds' | 'ink', of: PersonFile[], channels: 1 | 4 ): GpuTexture => {

			const [ height, width ] = of.length > 0 ? of[ 0 ].shape( name ) : [ 1, 1 ];
			return this.layers( name, of.length > 0 ? of.map( ( f ) => f.array( name, 'uint8' ) ) : [ Uint8Array.of( 128, 128, 0, 128 ).subarray( 0, channels ) ], width, height, channels );

		};
		const [ figures, high, wide ] = shared.shape( 'figures' ), figured = shared.array( 'figures', 'uint8' ), usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST;
		this.textures = {
			belows: kit.texture( 'people, hips and legs', 'r8unorm', [ SHEETS, HIGH * many ], usage ),
			hairClouds: kit.texture( 'people, hair as clouds', 'rg8unorm', this.clouds.size, usage, '3d' ), hairAround: kit.texture( 'people, light round the hair', 'rgba8unorm', this.clouds.size, usage, '3d' ),
			reliefTile: square( 'relief' ), softTile: square( 'soft' ), spotsTile: square( 'spots' ), weaveTile: square( 'weave' ), foldSheets: sheet( 'folds', this.folded, 4 ), inkSheets: sheet( 'ink', this.inked, 1 ),
			figureTiles: this.layers( 'figures', Array.from( { length: figures }, ( _, k ) => figured.subarray( k * high * wide, ( k + 1 ) * high * wide ) ), wide, high, 1 ),
			hungGrid: kit.texture( 'people, the grid the hair hangs in', 'rgba16float', making?.hung.cells ?? [ 1, 1, 1 ], usage, '3d' ),
		};
		this.samplers = { softly: kit.sampler( 'people, softly', true, 'clamp-to-edge', 'clamp-to-edge', 4 ), repeating: kit.sampler( 'people, repeating', true, 'repeat', 'repeat', 8 ) };
		const belows = new Uint8Array( SHEETS * HIGH * many );
		files.forEach( ( f, k ) => { if ( f.has( 'below' ) && f.numbers.hangs ) layBelow( f, belows, k ); } );
		kit.device.queue.writeTexture( { texture: this.textures.belows }, belows, { bytesPerRow: SHEETS }, [ SHEETS, HIGH * many, 1 ] );
		this.cloud();
		const { tells, targets, depth } = host, common = [ this.constants(), PERSON, person, bodies, tells ], as = ( name: string, code: string, buffers: object[], cullMode: 'back' | 'none' ) => ( { code: [ ...common, code ], state: { vertex: `vs_${ name }`, fragment: `fs_${ name }`, buffers, targets, depth, primitive: { cullMode } } } );
		this.states = { skin: as( 'skin', skin, SKIN_LAYOUT, 'back' ), eyes: as( 'eyes', eyes, EYE_LAYOUT, 'back' ), hair: as( 'strands', strands, [], 'none' ), worn: as( 'worn', worn, WORN_LAYOUT, 'none' ) };
		const chain = CHAIN.map( ( name ) => bones.names.indexOf( name ) );
		this.told.set( [ ...host.whats, ...chain, 0, 0, this.set, 0, ...( making ? [ ...making.hung.lo, 1 / making.hung.cell ] : [ 0, 0, 0, 0 ] ) ], 24 );

	}

	/** What the shaders share with LowerBody.ts. */
	private constants(): string {

		const { names, helpers, knots } = this.numbers;
		if ( SHIN.join() !== 'false,false,false,true,false,true' || THIGHS.join() !== '2,4' || JOINT.length !== 6 ) throw new Error( 'people: the hips and legs lie otherwise than person.wgsl has them' );
		return `const PARTS_FROM = ${ names.length + helpers.length + knots }u;\nconst BELOW_OVER = ${ OVER };\nconst BELOW_HIGH = ${ HIGH }.0;\nconst BELOW_ROUND = ${ ROUND }.0;\nconst BELOW_REACH = ${ REACH };\nconst BELOW_SIDE = ${ SIDE };\n`;

	}

	/** Sheets of one size, a layer each, with all their smaller ones. */
	private layers( name: string, sheets: Uint8Array[], width: number, height: number, channels: 1 | 4 ): GpuTexture {

		const levels = Math.floor( Math.log2( Math.max( width, height ) ) ) + 1, texture = this.kit.texture( `people, ${ name }`, channels === 4 ? 'rgba8unorm' : 'r8unorm', [ width, height, sheets.length ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels );
		sheets.forEach( ( sheet, k ) => this.layer( texture, k, sheet, channels ) );
		return texture;

	}

	private layer( texture: GpuTexture, k: number, sheet: Uint8Array, channels: 1 | 4 ): void {

		smaller( sheet, texture.width, texture.height, channels ).forEach( ( data, mipLevel ) => {

			const w = Math.max( texture.width >> mipLevel, 1 ), h = Math.max( texture.height >> mipLevel, 1 );
			this.kit.device.queue.writeTexture( { texture, mipLevel, origin: [ 0, 0, k ] }, data, { bytesPerRow: w * channels, rowsPerImage: h }, [ w, h, 1 ] );

		} );

	}

	/** Everybody's hair as clouds, as it is now. */
	private cloud(): void {

		const { size, clouds, arounds } = this.clouds, { queue } = this.kit.device;
		queue.writeTexture( { texture: this.textures.hairClouds }, clouds, { bytesPerRow: size[ 0 ] * 2, rowsPerImage: size[ 1 ] }, size );
		queue.writeTexture( { texture: this.textures.hairAround }, arounds, { bytesPerRow: size[ 0 ] * 4, rowsPerImage: size[ 1 ] }, size );

	}

	/** One of them, standing at the origin and looking along z. `gaze`: where their eyes look, a direction in their own space; ahead when none. Once each. */
	person( index: number, gaze?: Triple ): THREE.Group {

		const { kit, shared } = this, file = this.files[ index ], { name } = file.numbers;
		if ( this.bodies[ index ] ) throw new Error( `people: ${ name } is there already` );
		if ( file.numbers.child && file.numbers.worn === null ) throw new Error( `${ name }: a child without its dress` );
		const group = new THREE.Group(), skeleton = new PersonSkeleton( this.numbers, file ), rows = skinOf( shared, file ), vertices = ( what: string, data: ArrayBufferView ): GpuBuffer => kit.filled( `${ name }, ${ what }`, evened( data ), VERTICES ), lids = lidsOf( file );
		group.name = name;
		group.add( skeleton.root );
		this.bodies[ index ] = {
			group, skeleton, was: null, own: this.rows( index, gaze ), skin: rows, lids, eyes: vertices( 'eyes', lids ), worn: this.dressed( file ), first: 0, strands: { pieces: 0, from: 0, count: 0 },
			skins: { position: vertices( 'places', rows.position ), wide: vertices( 'ways', rows.wide ), bytes: vertices( 'bytes', rows.bytes ), where: vertices( 'where', rows.where ) },
		};
		this.combed();
		return group;

	}

	private dressed( file: PersonFile ): Body[ 'worn' ] {

		const rows = wornOf( file ), { name } = file.numbers;
		if ( rows === null ) return null;
		const { position, normal, bytes, place, holds, below, over, index } = rows;
		return { rows, buffers: [ position, normal, bytes, place, holds, below, over ].map( ( data, k ) => this.kit.filled( `${ name }, worn ${ k }`, evened( data ), VERTICES ) ), index: this.kit.filled( `${ name }, worn index`, evened( index ), INDICES ), format: index instanceof Uint32Array ? 'uint32' : 'uint16', count: index.length };

	}

	/** Lays the strands of all who are there into two buffers, one person's after the other's. */
	private combed(): void {

		const { kit, files, bodies } = this, there = bodies.flatMap( ( b, k ) => b ? [ k ] : [] ), all = there.reduce( ( n, k ) => n + files[ k ].numbers.hair.pieces, 0 );
		this.points?.destroy();
		this.pieces?.destroy();
		this.points = kit.buffer( 'people, strands', Math.max( all, 1 ) * POINTS * 8 );
		this.pieces = kit.buffer( 'people, pieces', Math.max( all, 1 ) * ROW );
		let first = 0;
		for ( const k of there ) {

			const row = piecesOf( files[ k ] );
			// (the last byte says whose it is)
			for ( let i = ROW - 1; i < row.length; i += ROW ) row[ i ] = k;
			kit.device.queue.writeBuffer( this.points, first * POINTS * 8, strandPoints( files[ k ] ), 0, files[ k ].numbers.hair.pieces * POINTS * 4 );
			kit.device.queue.writeBuffer( this.pieces, first * ROW, row );
			bodies[ k ]!.first = first;
			first += files[ k ].numbers.hair.pieces;

		}

	}

	private rows( index: number, gaze?: Triple ): Body[ 'own' ] {

		const file = this.files[ index ], hangs = file.has( 'below' ) ? file.numbers.hangs : undefined, cloud = this.clouds.slots[ index ], hair = hairRows( file ), first = index * 2 * this.size / 4;
		return {
			...skinRows( file, this.folded.indexOf( file ), this.inked.indexOf( file ) ), ...eyeRows( file, gaze ), ...hair,
			bones: new THREE.Vector4( first, first + this.size / 4, 0, index ), thighs: new THREE.Vector4( hangs?.begins[ THIGHS[ 0 ] ] ?? 0, hangs?.begins[ THIGHS[ 1 ] ] ?? 0, 0, 0 ),
			lo: new THREE.Vector4( cloud.lo.x, cloud.lo.y, cloud.lo.z, cloud.inverseCell ), cells: new THREE.Vector4( cloud.cells.x, cloud.cells.y, cloud.cells.z, cloud.thick ), at: new THREE.Vector4( cloud.at.x, cloud.at.y, cloud.at.z, 0 ),
		};

	}

	/** Brings a person up to what their file, which is being made, now holds. `bends`: how far each place of the grid that the hair hangs in has gone, rows of four. */
	change( index: number, what: Changes, gaze?: Triple, bends?: Float32Array ): void {

		const file = this.files[ index ], body = this.bodies[ index ]!, { shared } = this, { queue } = this.kit.device, write = ( buffer: GpuBuffer, data: ArrayBufferView ): void => queue.writeBuffer( buffer, 0, evened( data ) );
		if ( what.skin ) laySkinRows( body.skin, shared, file );
		if ( what.colours ) colourSkinRows( body.skin, shared, file );
		if ( what.skin ) write( body.skins.position, body.skin.position );
		if ( what.skin || what.colours ) {

			write( body.skins.wide, body.skin.wide );
			write( body.skins.bytes, body.skin.bytes );

		}
		if ( what.eyes ) write( body.eyes, lidsOf( file, body.lids ) );
		if ( what.cloud ) {

			this.clouds.set( index, file );
			this.cloud();

		} else this.clouds.place( index, file );
		if ( what.hair === 'new' ) this.combed();
		else if ( what.hair === 'moved' ) queue.writeBuffer( this.points!, body.first * POINTS * 8, strandPoints( file ), 0, file.numbers.hair.first * POINTS * 4 );
		if ( what.worn === 'new' ) {

			if ( body.worn ) for ( const b of [ ...body.worn.buffers, body.worn.index ] ) b.destroy();
			body.worn = this.dressed( file );

		} else if ( what.worn === 'moved' && body.worn ) {

			layWornRows( body.worn.rows, file );
			write( body.worn.buffers[ 0 ], body.worn.rows.position );
			write( body.worn.buffers[ 1 ], body.worn.rows.normal );

		}
		if ( what.folds ) this.layer( this.textures.foldSheets, this.folded.indexOf( file ), file.array( 'folds', 'uint8' ), 4 );
		if ( what.ink ) this.layer( this.textures.inkSheets, this.inked.indexOf( file ), file.array( 'ink', 'uint8' ), 1 );
		if ( bends ) {

			const { hungGrid: texture } = this.textures;
			queue.writeTexture( { texture }, Uint16Array.from( bends, ( v ) => THREE.DataUtils.toHalfFloat( v ) ), { bytesPerRow: texture.width * 8, rowsPerImage: texture.height }, [ texture.width, texture.height, texture.depthOrArrayLayers ] );

		}
		body.own = this.rows( index, gaze );

	}

	/** Lets time pass for what falls by its own weight. Without it their clothes lie at rest wherever they are posed. */
	pass( seconds: number ): void { this.seconds += seconds; }

	/** Takes where everybody is and how they stand, for the picture that comes now. */
	find( { eye, clip, near, focal, toward, turn }: Seeing ): void {

		const { kit, bones, persons, size, told } = this, on = this.turn === turn - 1;
		told.set( clip, 0 );
		// (places are counted from the eye, where a view's own shift of the world comes to nothing but its near plane)
		told.set( [ 0, 0, near, 0, ...eye, 1 / focal, ...toward, turn ], 12 );
		this.bodies.forEach( ( body, k ) => {

			if ( ! body ) return;
			const { group, skeleton, own } = body, now = k * 2 * size, before = now + size;
			group.updateWorldMatrix( true, false );
			bones.copyWithin( before, now, before );
			skeleton.write( bones, now, this.seconds );
			const moves = on && body.was !== null;
			// (nothing moves across a cut, nor since a picture that was not drawn)
			if ( ! moves ) bones.copyWithin( before, now, before );
			const { elements: e } = group.matrixWorld, stood = moves ? body.was!.elements : e, at = k * WIDE;
			for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 4; c ++ ) {

				persons[ at + r * 4 + c ] = e[ c * 4 + r ] - ( c === 3 ? eye[ r ] : 0 );
				persons[ at + 12 + r * 4 + c ] = stood[ c * 4 + r ] - ( c === 3 ? eye[ r ] : 0 );

			}
			( body.was ??= new THREE.Matrix4() ).copy( group.matrixWorld );
			NAMES.forEach( ( name, n ) => { if ( n > 5 ) own[ name ].toArray( persons, at + n * 4 ); } );
			const head = this.headOf( k );
			body.strands = this.taken( k, 0, Math.max( Math.hypot( head[ 0 ] - eye[ 0 ], head[ 1 ] - eye[ 1 ], head[ 2 ] - eye[ 2 ] ), 0.05 ) / focal );

		} );
		this.turn = turn;
		this.seconds = 0;
		const { queue } = kit.device;
		queue.writeBuffer( this.buffers.bones, 0, bones );
		queue.writeBuffer( this.buffers.persons, 0, persons );
		queue.writeBuffer( this.buffers.sees, 0, told );

	}

	/** The middle of a person's hair in the world. */
	private headOf( k: number ): Triple {

		const { group, skeleton } = this.bodies[ k ]!, { box } = this.files[ k ].numbers.hair, p = _p.set( ...box.lo ).addScaledVector( _q.set( ...box.size ), 0.5 );
		return skeleton.carry( p, this.numbers.names.indexOf( 'head' ), _q ).applyMatrix4( group.matrixWorld ).toArray();

	}

	/** How a draw takes a person's strands where a pixel on them is so large (m), and writes into their numbers what those then stand for. */
	private taken( k: number, map: number, pixel: number ): Taken {

		const file = this.files[ k ], { pieces, copies, bends, drawn } = strandsAt( file, pixel ), whole = ( POINTS - 1 ) * 6, few = ( FEW.length - 1 ) * 6;
		this.persons.set( drawn, k * WIDE + DRAWN + map * 4 );
		return { pieces, ...( bends === 'few' ? { from: FOLLOWERS * whole, count: few } : bends === 'once' ? { from: 0, count: copies * whole } : { from: FOLLOWERS * whole + few, count: copies * whole * 2 } ) };

	}

	private get bindings(): Bindings {

		// ( a map of the light has its own `mapClip`; to the eye it is nothing, and any numbers do )
		return { ...this.host.binds(), ...this.textures, ...this.samplers, sees: this.buffers.sees, mapClip: this.buffers.sees, persons: this.buffers.persons, peopleBones: this.buffers.bones, ...( this.points ? { strandPoints: this.points, strandRows: this.pieces! } : {} ) };

	}

	/** Draws them into the picture. */
	stand( pass: RenderPass ): void {

		const { kit, states, bindings, buffers } = this, begin = ( what: keyof typeof states ): void => kit.render( `people, ${ what }`, states[ what ].code, states[ what ].state ).set( pass, bindings );
		if ( ! this.points ) return;
		begin( 'skin' );
		pass.setVertexBuffer( 1, buffers.holds );
		pass.setIndexBuffer( buffers.skinIndex, 'uint16' );
		this.each( ( body, k ) => {

			[ body.skins.position, null, body.skins.wide, body.skins.bytes, body.skins.where ].forEach( ( b, slot ) => { if ( b ) pass.setVertexBuffer( slot, b ); } );
			pass.drawIndexed( this.skinCount( k ), 1, 0, 0, k );

		} );
		this.clothes( pass, bindings, 'people, worn', states.worn.state );
		begin( 'eyes' );
		pass.setVertexBuffer( 0, buffers.balls );
		pass.setIndexBuffer( buffers.ballIndex, 'uint16' );
		this.each( ( body, k ) => {

			pass.setVertexBuffer( 1, body.eyes );
			pass.drawIndexed( this.ballCount, 1, 0, 0, k );

		} );
		begin( 'hair' );
		pass.setIndexBuffer( buffers.strandIndex, 'uint16' );
		this.each( ( { strands: { pieces, from, count }, first } ) => pass.drawIndexed( count, pieces, from, 0, first ) );

	}

	/** Draws them into a map of the light: `k`, the first or the second of two; `flat`: how wide its texels are, metres. */
	cast( pass: RenderPass, { toClip, flat, k: map }: { toClip: GpuBuffer; flat: number; k: number } ): void {

		const { kit, states, buffers, persons } = this, { queue } = kit.device, bindings = { ...this.bindings, mapClip: toClip }, constants = { MAP: map + 1 }, depth = this.host.castDepth;
		if ( ! this.points ) return;
		queue.writeBuffer( buffers.sees, ( 32 + map ) * 4, Float32Array.of( flat ) );
		const only = ( { code, state }: typeof states.skin, vertex: string, more: RenderState = {} ): { code: string[]; state: RenderState } => ( { code, state: { ...state, vertex, fragment: null, targets: undefined, depth, constants, ...more } } );
		const bare = only( states.skin, 'vs_skin_cast', { buffers: SKIN_LAYOUT.slice( 0, 2 ) } ), dress = only( states.worn, 'vs_worn_cast' ), strands_ = only( states.hair, 'vs_strands', { fragment: 'fs_strands_cast' } );
		kit.render( 'people, skin, cast', bare.code, bare.state ).set( pass, bindings );
		pass.setVertexBuffer( 1, buffers.holds );
		pass.setIndexBuffer( buffers.skinIndex, 'uint16' );
		this.each( ( body, k ) => {

			pass.setVertexBuffer( 0, body.skins.position );
			pass.drawIndexed( this.skinCount( k ), 1, 0, 0, k );

		} );
		this.clothes( pass, bindings, 'people, worn, cast', dress.state );
		kit.render( 'people, hair, cast', strands_.code, strands_.state ).set( pass, bindings );
		pass.setIndexBuffer( buffers.strandIndex, 'uint16' );
		this.each( ( { first }, k ) => {

			const { pieces, from, count } = this.taken( k, map + 1, flat ), at = k * WIDE + DRAWN + ( map + 1 ) * 4;
			queue.writeBuffer( buffers.persons, at * 4, persons, at, 4 );
			pass.drawIndexed( count, pieces, from, 0, first );

		} );

	}

	private clothes( pass: RenderPass, bindings: Bindings, label: string, state: RenderState ): void {

		if ( ! this.bodies.some( ( b ) => b?.worn ) ) return;
		this.kit.render( label, this.states.worn.code, state ).set( pass, bindings );
		this.each( ( { worn: own }, k ) => {

			if ( ! own ) return;
			own.buffers.forEach( ( b, slot ) => pass.setVertexBuffer( slot, b ) );
			pass.setIndexBuffer( own.index, own.format );
			pass.drawIndexed( own.count, 1, 0, 0, k );

		} );

	}

	/** Works out what the strands look like that a picture shows: `code`, a kernel of its owner's that asks `strandLooks` for each pixel, eight by eight at once. */
	comb( pass: ComputePass, code: string, bindings: Bindings, width: number, height: number ): void {

		if ( this.points ) this.kit.compute( 'people, comb', [ ...this.states.hair.code, code ], 'comb' ).run( pass, { ...this.bindings, ...bindings }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );

	}

	/** Where in the world the joints of one of them are, as the last picture had them: of all, by their number. */
	joints( k: number ): THREE.Vector3[] {

		const body = this.bodies[ k ];
		return body ? body.skeleton.places().map( ( p ) => p.applyMatrix4( body.group.matrixWorld ) ) : [];

	}

	/** The names of their joints in that order, and how tall they are, metres. */
	body( k: number ): { names: readonly string[]; height: number } { return { names: this.numbers.names, height: this.files[ k ].numbers.height }; }

	/** The people who are there, by their number. */
	get there(): number[] { return this.bodies.flatMap( ( b, k ) => b?.group.visible ? [ k ] : [] ); }

	private each( run: ( body: Body, k: number ) => void ): void { this.bodies.forEach( ( body, k ) => { if ( body && body.group.visible ) run( body, k ); } ); }

	/** (a child's body beneath its dress is never drawn) */
	private skinCount( k: number ): number { return this.files[ k ].numbers.child ? this.shared.numbers.child : this.shared.shape( 'index' ).reduce( ( a, b ) => a * b, 1 ); }

	destroy(): void {

		for ( const one of [ ...Object.values( this.buffers ), ...Object.values( this.textures ), this.points, this.pieces ] ) one?.destroy();
		for ( const body of this.bodies ) for ( const one of [ ...Object.values( body?.skins ?? {} ), body?.eyes, ...( body?.worn?.buffers ?? [] ), body?.worn?.index ] ) one?.destroy();

	}

}

const _p = new THREE.Vector3(), _q = new THREE.Vector3();

/** The corners of all the ribbons a strand's piece may be drawn as (strands.wgsl `vs_strands`): those of a strand and its followers one after the other, then one with few points, then all of them
 * again, bent once more between the points. */
function strandIndices(): Uint16Array {

	const index: number[] = [], ribbon = ( halves: number[], follower: number ): void => {

		for ( let k = 0; k < halves.length - 1; k ++ ) {

			const a = halves[ k ] << 4 | follower << 1, b = halves[ k + 1 ] << 4 | follower << 1;
			index.push( a, a + 1, b + 1, a, b + 1, b );

		}

	};
	for ( let f = 0; f < FOLLOWERS; f ++ ) ribbon( Array.from( { length: POINTS }, ( _, k ) => k * 2 ), f );
	ribbon( FEW.map( ( k ) => k * 2 ), 0 );
	for ( let f = 0; f < FOLLOWERS; f ++ ) ribbon( Array.from( { length: POINTS * 2 - 1 }, ( _, k ) => k ), f );
	return Uint16Array.from( index );

}
