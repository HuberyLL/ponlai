// A person made to somebody's choices: whose face, how broad a jaw, how tall, which hair, what clothes.
//
// Everybody has the same points, and what a choice does to them can be added up: a sum of finished
// people lies half a millimetre from the person truly made. So the tools make each choice once, as
// carefully as any person (tools/people/creator.py), and keep it as its difference from one plain person
// of the sex; here the differences are weighed and added. Nothing of a person is worked out a second
// way, and what comes out has the form of a person's file, which the rest of this folder draws.
//
// - A face is a mix of the library's faces, part by part: how much a part counts at a point falls off
//   evenly around it. A slider goes from -1 to 1, to one of two ends that were made apart.
// - The hair on the skin goes with the point it grows by, clothes with some points of the skin about them,
//   and no nearer to it than they were.
//   The long hair hangs in a coarse grid of places, each of which goes with the skin nearest to it: the
//   strands are bent by that grid as they are drawn (strands.wgsl), for there are too many to move here.
// - A lid never lies in its eye: where a sum brings it closer to the ball than it was, it is put back.
//
// It knows nothing of three.js, so a choice can be worked out anywhere.
import { MELANIN, BLOOD, skinTone, years } from './Paint.ts';
import { strandPoints, unfold, type Box, type Kind, type Kinds, type PeopleFile, type PersonFile, type PersonNumbers, type SharedFile, type Triple } from './PeopleFile.ts';

export type Sex = 'woman' | 'man';
export type Part = 'brow' | 'eyes' | 'nose' | 'mouth' | 'jaw' | 'cheeks' | 'ears' | 'skull';
/** a lid with a fold that opens outward, one that begins within, or none */
export type Fold = 'fan' | 'inner' | 'none';

/** What somebody chose: names and small numbers, all that has to be kept of a person. */
export interface Look {
	sex: Sex;
	/** the library's face it starts from, and one mixed into it by so much (0 to 1) */
	face: string;
	other: string;
	much: number;
	/** parts taken from other faces */
	parts: Partial<Record<Part, string>>;
	fold: Fold;
	/** by name (`ShapeNumbers.slides`), -1 to 1 */
	slides: Record<string, number>;
	age: number;
	/** each from 0 to 1 (PeopleFile.ts `Life`) */
	skin: { mel: number; blood: number; tan: number; freckles: number; rough: number; oily: number };
	moles: boolean;
	/** lip colour (a name) and how much of it; red on the cheeks, shade on the lids, the line of the lashes, 0 to 1 */
	paint: { lips: string; lipsMuch: number; cheeks: number; lids: number; line: number };
	/** the names of the iris's and the hair's colour; how much of the hair is white, by the years without it */
	eyes: string;
	hair: string;
	hue: string;
	grey: number | null;
	beard: string | null;
	wear: string;
	/** the cloth's and its figures' dyes, in place of its own */
	dyes: [ string, string ] | null;
	ink: string[];
}

/** The colours a choice names (linear, or a fibre's numbers: PeopleFile.ts). */
export interface Palette {
	lips: Record<string, Triple>;
	eyes: Record<string, number[]>;
	hues: Record<string, number[]>;
	/** the dyes each cloth was made in, its own and its figures' */
	worn: Record<Sex, Record<string, [ string, string ]>>;
}

interface EyeMove { centre: [ Triple, Triple ]; radius: [ number, number ]; lidtop?: number; corner?: [ Triple, Triple ]; ahead?: Triple; up?: Triple }

/** The numbers of a sex's file: the plain person's, and what lies in the arrays. */
export interface ShapeNumbers extends PersonNumbers {
	/** what a step of a difference and of a hair's way from its root is (m) */
	unit: number;
	fine: number;
	grid: { lo: Triple; cell: number; cells: Triple };
	parts: Part[];
	faces: { name: string; eye: EyeMove }[];
	/** where each face's brows and lashes begin among them all, the plain one's first */
	browBegins: number[];
	lashBegins: number[];
	ages: { age: number; eye: EyeMove }[];
	slides: { name: string; end: 1 | - 1; begin: number; count: number; eye: EyeMove }[];
	/** the colours of the dyes, linear */
	dyes: Record<string, Triple>;
	/** the most cells the cloud of any hair has */
	room: Triple;
	worn: { box: Box; dyes: Triple[] };
}

export type ShapeFile = PeopleFile<ShapeNumbers>;
export type HairFile = PeopleFile<Pick<PersonNumbers, 'hair' | 'part' | 'parting'> & { worn: { box: Box; dyes: Triple[] } }>;
/** A beard: its hairs, the skin under it, and what it is to the light, in cells of its own. */
export type BeardFile = PeopleFile<CloudBox>;
export type WearFile = PeopleFile<{ worn: { box: Box; dyes: Triple[] } }>;
export type InkFile = PeopleFile<{ names: string[] }>;
/** What a look is put together from beside the sex's own file. */
/** The cells of a cloud of hair (PeopleFile.ts `hair`). */
type CloudBox = Pick<PersonNumbers[ 'hair' ], 'lo' | 'cell' | 'cells' | 'thick'>;

export interface Parts { hair: HairFile; beard: BeardFile | null; wear: WearFile; ink: InkFile }

/** Which of what is drawn a new look changed: what is new altogether, and what only moved. */
export interface Changes { skin: boolean; colours: boolean; eyes: boolean; hair: 'no' | 'moved' | 'new'; worn: 'no' | 'moved' | 'new'; cloud: boolean; folds: boolean; ink: boolean }

/** the boxes a person's strands and clothes are told in: room for the tallest (m) */
const HAIR_BOX: Box = { lo: [ - 0.55, 0.5, - 0.55 ], size: [ 1.1, 1.75, 1.1 ] }, BODY_BOX: Box = { lo: [ - 0.85, - 0.05, - 0.85 ], size: [ 1.7, 2.4, 1.7 ] };
/** the plain person's own pigments and oil, which their colours were made for, and years */
const PLAIN = { mel: 0.4, blood: 0.5, oily: 0.4, age: 25 };
/** how far round an eye (in its radii) its lids are looked after, and how much of their way off the ball stays */
const LIDS = { within: 1.3, keep: 0.7 };
const SHORT = [ 'root', 'way', 'piece', 'depth', 'stand' ] as const;

type Short = { root: Uint16Array; way: Int16Array; piece: Uint8Array; depth: Uint8Array; stand: Uint8Array; unit: number; radius: number };
type Drawn = Kinds[ Kind ];

/** A person's file that is held in memory and changes. */
class Held {

	numbers: PersonNumbers;
	private readonly held = new Map<string, { data: Drawn; shape: number[] }>();

	constructor( numbers: PersonNumbers ) {

		this.numbers = numbers;

	}

	put( name: string, data: Drawn, shape: number[] = [ data.length ] ): void {

		this.held.set( name, { data, shape } );

	}

	has( name: string ): boolean {

		return this.held.has( name );

	}

	shape( name: string ): number[] {

		return this.one( name ).shape;

	}

	array<K extends Kind>( name: string, _type: K ): Kinds[ K ] {

		return this.one( name ).data as Kinds[ K ];

	}

	private one( name: string ): { data: Drawn; shape: number[] } {

		const one = this.held.get( name );
		if ( one === undefined ) throw new Error( `a person in the making has no array ${ name }` );
		return one;

	}

}

const clamp = ( x: number, a: number, b: number ): number => Math.min( Math.max( x, a ), b );
const byte = ( x: number ): number => x < 0 ? 0 : x > 255 ? 255 : Math.round( x );

/** Places out of a box. */
function placed( from: Uint16Array, { lo, size }: Box, wide = 3 ): Float32Array {

	const n = from.length / wide, out = new Float32Array( n * 3 );
	for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < 3; k ++ ) out[ i * 3 + k ] = lo[ k ] + from[ i * wide + k ] / 65535 * size[ k ];
	return out;

}

/** Places into a box. */
function boxed( from: Float32Array, { lo, size }: Box, out: Uint16Array ): void {

	const s = size.map( ( v ) => 65535 / v );
	for ( let i = 0; i < from.length; i += 3 ) for ( let k = 0; k < 3; k ++ ) out[ i + k ] = clamp( Math.round( ( from[ i + k ] - lo[ k ] ) * s[ k ] ), 0, 65535 );

}

/** The normals of a surface at its points, as long as the surface about each is large. */
function normalsOf( at: Float32Array, index: Uint16Array | Uint32Array, out: Float32Array ): void {

	out.fill( 0 );
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = index[ t ] * 3, b = index[ t + 1 ] * 3, c = index[ t + 2 ] * 3;
		const ux = at[ b ] - at[ a ], uy = at[ b + 1 ] - at[ a + 1 ], uz = at[ b + 2 ] - at[ a + 2 ];
		const vx = at[ c ] - at[ a ], vy = at[ c + 1 ] - at[ a + 1 ], vz = at[ c + 2 ] - at[ a + 2 ];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		out[ a ] += x; out[ a + 1 ] += y; out[ a + 2 ] += z;
		out[ b ] += x; out[ b + 1 ] += y; out[ b + 2 ] += z;
		out[ c ] += x; out[ c + 1 ] += y; out[ c + 2 ] += z;

	}
	for ( let i = 0; i < out.length; i += 3 ) {

		const l = 1 / Math.max( Math.hypot( out[ i ], out[ i + 1 ], out[ i + 2 ] ), 1e-20 );
		out[ i ] *= l; out[ i + 1 ] *= l; out[ i + 2 ] *= l;

	}

}

/** A surface whose normals follow it: those of its file, which hold more than its points tell, turned by as
 * much as the points' own have turned. */
class Surface {

	readonly rest: Float32Array;
	readonly at: Float32Array;
	readonly normal: Int16Array;
	/** the normals its points tell, at rest and where they are */
	readonly first: Float32Array;
	readonly now: Float32Array;
	private readonly index: Uint16Array | Uint32Array;
	private readonly own: Float32Array;

	constructor( rest: Float32Array, normal: Int16Array, index: Uint16Array | Uint32Array ) {

		this.rest = rest;
		this.at = rest.slice();
		this.index = index;
		this.normal = normal.slice();
		this.own = new Float32Array( rest.length );
		for ( let i = 0; i < rest.length / 3; i ++ ) this.own.set( unfold( normal[ i * 2 ] / 32767, normal[ i * 2 + 1 ] / 32767 ), i * 3 );
		this.first = new Float32Array( rest.length );
		this.now = new Float32Array( rest.length );
		normalsOf( rest, index, this.first );

	}

	/** Works the normals out again from where the points are (`at`). */
	turn(): void {

		const { own, first, now, normal } = this;
		normalsOf( this.at, this.index, now );
		for ( let i = 0, j = 0; i < now.length; i += 3, j += 2 ) {

			const x = own[ i ] + now[ i ] - first[ i ], y = own[ i + 1 ] + now[ i + 1 ] - first[ i + 1 ], z = own[ i + 2 ] + now[ i + 2 ] - first[ i + 2 ];
			const s = 32767 / Math.max( Math.abs( x ) + Math.abs( y ) + Math.abs( z ), 1e-9 ), u = x * s, v = y * s;
			if ( z >= 0 ) { normal[ j ] = Math.round( u ); normal[ j + 1 ] = Math.round( v ); continue; }
			normal[ j ] = Math.round( ( 32767 - Math.abs( v ) ) * ( u >= 0 ? 1 : - 1 ) );
			normal[ j + 1 ] = Math.round( ( 32767 - Math.abs( u ) ) * ( v >= 0 ? 1 : - 1 ) );

		}

	}

}

/** How much of somebody's hair is white at an age, where nobody chose. */
export function greyAt( age: number ): number { return clamp( ( age - 38 ) / 38, 0, 1 ) ** 1.25; }

/** how far off the skin a cloth stays that was at least that far off, m */
const CLEAR = 0.004;

/** One sex's people in the making: a look goes in, a person comes out (`person`). */
export class Shaper {

	readonly person: PersonFile;
	/** how far each place of the grid the long hair hangs in goes (m), x first, then y, then z: rows of four */
	readonly bends: Float32Array;
	private readonly held: Held;
	private readonly file: ShapeFile;
	private readonly palette: Palette;
	private readonly body: Surface;
	/** how far each point goes, without what lies under a cloth */
	private readonly moves: Float32Array;
	private readonly lids: { point: number; eye: number; off: number }[] = [];
	private readonly a: Record<'headPoints' | 'slideAt' | 'gridAt', Uint16Array> & Record<'headParts' | 'gridBy' | 'faceHorizon' | 'faceOpen' | 'faceShade' | 'faceEyeHorizon' | 'faceEyeFan' | 'faceEyeOpen' | 'ageHorizon' | 'ageOpen' | 'ageFolds' | 'horizon' | 'open' | 'mark' | 'eyeHorizon' | 'eyeFan' | 'eyeOpen' | 'mole', Uint8Array> & Record<'faceMoves' | 'slideMoves' | 'ageMoves', Int16Array>;
	private readonly growing: Record<'brow' | 'lash', Short>;
	private short: Short[] = [];
	private cloud: CloudBox | null = null;
	private worn: { body: Surface; at: Uint16Array; by: Uint8Array } | null = null;
	private readonly known: Record<string, string> = {};

	constructor( shared: SharedFile, file: ShapeFile, palette: Palette ) {

		this.file = file;
		this.palette = palette;
		const n = file.numbers, u16 = ( name: string ): Uint16Array => file.array( name, 'uint16' ), u8 = ( name: string ): Uint8Array => file.array( name, 'uint8' ), i16 = ( name: string ): Int16Array => file.array( name, 'int16' );
		this.a = {
			headPoints: u16( 'headPoints' ), slideAt: u16( 'slideAt' ), gridAt: u16( 'gridAt' ), headParts: u8( 'headParts' ), gridBy: u8( 'gridBy' ),
			faceHorizon: u8( 'faceHorizon' ), faceOpen: u8( 'faceOpen' ), faceShade: u8( 'faceShade' ), faceEyeHorizon: u8( 'faceEyeHorizon' ), faceEyeFan: u8( 'faceEyeFan' ),
			faceEyeOpen: u8( 'faceEyeOpen' ), ageHorizon: u8( 'ageHorizon' ), ageOpen: u8( 'ageOpen' ), ageFolds: u8( 'ageFolds' ), horizon: u8( 'horizon' ), open: u8( 'open' ), mark: u8( 'mark' ),
			eyeHorizon: u8( 'eyeHorizon' ), eyeFan: u8( 'eyeFan' ), eyeOpen: u8( 'eyeOpen' ), mole: file.array( 'mole', 'int8' ) as unknown as Uint8Array,
			faceMoves: i16( 'faceMoves' ), slideMoves: i16( 'slideMoves' ), ageMoves: i16( 'ageMoves' ),
		};
		const short = ( name: string ): Short => ( {
			root: u16( `${ name }Root` ), way: i16( `${ name }Way` ), piece: u8( `${ name }Piece` ), depth: u8( `${ name }Depth` ), stand: u8( `${ name }Stand` ), unit: n.fine, radius: n.hair.radius,
		} );
		this.growing = { brow: short( 'brow' ), lash: short( 'lash' ) };
		const point = shared.array( 'point', 'uint16' ), index = shared.array( 'index', 'uint16' ).map( ( c ) => point[ c ] );
		this.body = new Surface( placed( u16( 'position' ), n.box ), i16( 'normal' ), index );
		this.moves = new Float32Array( this.body.rest.length );
		this.bends = new Float32Array( n.grid.cells[ 0 ] * n.grid.cells[ 1 ] * n.grid.cells[ 2 ] * 4 );
		for ( const i of this.a.headPoints ) for ( let e = 0; e < 2; e ++ ) {

			const c = n.eye.centre[ e ], p = this.body.rest, off = Math.hypot( p[ i * 3 ] - c[ 0 ], p[ i * 3 + 1 ] - c[ 1 ], p[ i * 3 + 2 ] - c[ 2 ] ) / n.eye.radius[ e ];
			if ( off > 0.995 && off < LIDS.within ) this.lids.push( { point: i, eye: e, off } );

		}
		const held = this.held = new Held( structuredClone( n ) ), points = this.body.rest.length / 3;
		held.numbers.box = BODY_BOX;
		held.put( 'position', new Uint16Array( points * 3 ) );
		held.put( 'normal', this.body.normal );
		held.put( 'scar', file.array( 'scar', 'int8' ) );
		for ( const name of [ 'horizon', 'open', 'mark', 'eyeHorizon', 'eyeFan', 'eyeOpen' ] as const ) held.put( name, this.a[ name ].slice() );
		const [ , high, wide ] = file.shape( 'ageFolds' );
		held.put( 'folds', new Uint8Array( high * wide * 4 ), [ high, wide, 4 ] );
		this.person = held;

	}

	/** The names of the sliders there are. */
	get slides(): string[] {

		return [ ...new Set( this.file.numbers.slides.map( ( s ) => s.name ) ) ];

	}

	/** Makes the person of a look. */
	set( look: Look, parts: Parts ): Changes {

		const mix = this.mixed( look ), brow = this.leading( mix, 'brow' ), fold = this.foldOf( look.fold ), lash = fold < 0 ? this.leading( mix, 'eyes' ) : fold;
		const face = [ look.face, look.other, look.much, look.parts, look.fold ], body = [ face, look.slides, look.age, look.wear ];
		const is = ( name: string, ...of: unknown[] ): boolean => {

			const now = JSON.stringify( of ), other = this.known[ name ] !== now;
			this.known[ name ] = now;
			return other;

		};
		const hair = is( 'hair', look.hair, look.beard, brow, lash ), worn = is( 'worn', look.hair, look.wear, look.dyes, look.skin.mel ), moved = is( 'body', body );
		const cloud = is( 'cloud', look.hair, look.beard ), lit = is( 'light', face, look.age, look.wear, look.hair, look.beard );
		const colours = is( 'colours', face, look.age, look.skin, look.paint, look.hair, look.hue, look.grey, look.eyes, look.moles );
		const folds = is( 'folds', look.age ), ink = is( 'ink', look.ink );
		if ( moved ) this.shape( look, mix, parts.wear );
		if ( lit ) this.shade( look, mix, parts );
		if ( hair ) this.grow( parts, brow, lash );
		if ( worn ) this.dress( look, parts );
		if ( moved || hair ) this.follow();
		if ( moved || worn ) this.wornFollows();
		if ( folds ) this.fold( look.age );
		if ( ink ) this.draw( look.ink, parts.ink );
		if ( cloud ) this.gather( parts );
		if ( colours ) this.colour( look, parts.hair );
		if ( moved || cloud || hair ) this.cloudFollows();
		return { skin: moved || lit, colours: colours || lit, eyes: moved || lit, hair: hair ? 'new' : moved ? 'moved' : 'no', worn: worn ? 'new' : moved ? 'moved' : 'no', cloud, folds, ink };

	}

	private faceOf( name: string ): number {

		const at = this.foldOf( name );
		if ( at < 0 ) throw new RangeError( `no face ${ name } among those of a ${ this.file.numbers.sex }` );
		return at;

	}

	/** Where a lid's fold stands: after the faces, under its own name; below 0 the one every face of the sex was made with. */
	private foldOf( name: string ): number {

		return this.file.numbers.faces.findIndex( ( f ) => f.name === name );

	}

	/** How much of each face is in each part. */
	private mixed( look: Look ): Map<number, number[]> {

		const { parts } = this.file.numbers, mix = new Map<number, number[]>();
		const add = ( face: string, part: number, share: number ): void => {

			if ( share <= 0 ) return;
			const at = this.faceOf( face );
			if ( ! mix.has( at ) ) mix.set( at, new Array<number>( parts.length ).fill( 0 ) );
			mix.get( at )![ part ] += share;

		};
		parts.forEach( ( part, k ) => {

			const own = look.parts[ part ];
			if ( own !== undefined ) return add( own, k, 1 );
			add( look.face, k, 1 - look.much );
			add( look.other, k, look.much );

		} );
		return mix;

	}

	/** Which face a part is mostly of. */
	private leading( mix: Map<number, number[]>, part: Part ): number {

		const k = this.file.numbers.parts.indexOf( part );
		return [ ...mix ].reduce( ( a, b ) => b[ 1 ][ k ] > a[ 1 ][ k ] ? b : a )[ 0 ];

	}

	/** The faces in a mix with how much each counts at each point of the head, the fold among them. */
	private shares( look: Look, mix: Map<number, number[]> ): { face: number; at: Float32Array; eyes: number }[] {

		const { headParts, headPoints } = this.a, { parts } = this.file.numbers, wide = parts.length, eyes = parts.indexOf( 'eyes' );
		const out = [ ...mix ].map( ( [ face, share ] ) => {

			const at = new Float32Array( headPoints.length );
			for ( let i = 0; i < at.length; i ++ ) {

				let w = 0;
				for ( let k = 0; k < wide; k ++ ) w += headParts[ i * wide + k ] * share[ k ];
				at[ i ] = w / 255;

			}
			return { face, at, eyes: share[ eyes ] };

		} );
		const fold = this.foldOf( look.fold );
		if ( fold >= 0 ) out.push( { face: fold, at: new Float32Array( headPoints.length ).fill( 1 ), eyes: 1 } );
		return out;

	}

	/** The two of the years' people somebody's age lies between, and how much of each. */
	private aged( age: number ): { at: number; share: number }[] {

		const { ages } = this.file.numbers, k = ages.findIndex( ( a ) => a.age >= age );
		if ( age <= PLAIN.age ) return [];
		if ( k < 0 ) return [ { at: ages.length - 1, share: 1 } ];
		const before = k > 0 ? ages[ k - 1 ].age : PLAIN.age, t = ( age - before ) / ( ages[ k ].age - before );
		return k > 0 ? [ { at: k - 1, share: 1 - t }, { at: k, share: t } ] : [ { at: k, share: t } ];

	}

	/** Where the points and the eyes are. */
	private shape( look: Look, mix: Map<number, number[]>, wear: WearFile ): void {

		const { moves, body, a, file } = this, n = file.numbers, { unit } = n, { headPoints } = a, heads = headPoints.length;
		moves.fill( 0 );
		const { eye } = this.held.numbers = Object.assign( this.held.numbers, { eye: { ...this.held.numbers.eye, centre: structuredClone( n.eye.centre ), radius: [ ...n.eye.radius ], lidtop: n.eye.lidtop, corner: structuredClone( n.eye.corner ) }, ahead: [ ...n.ahead ], up: [ ...n.up ] } );
		const { ahead, up } = this.held.numbers, sum = ( to: number[], by: readonly number[] | undefined, w: number ): void => by?.forEach( ( v, k ) => to[ k ] += v * w );
		const see = ( m: EyeMove, w: number ): void => {

			for ( let e = 0; e < 2; e ++ ) { sum( eye.centre[ e ], m.centre[ e ], w ); sum( eye.corner[ e ], m.corner?.[ e ], w ); }
			sum( eye.radius, m.radius, w );
			eye.lidtop += ( m.lidtop ?? 0 ) * w;
			sum( ahead, m.ahead, w );
			sum( up, m.up, w );

		};
		for ( const { face, at, eyes } of this.shares( look, mix ) ) {

			see( n.faces[ face ].eye, eyes );
			for ( let i = 0, f = face * heads * 3; i < heads; i ++, f += 3 ) {

				const p = headPoints[ i ] * 3, w = at[ i ] * unit;
				moves[ p ] += a.faceMoves[ f ] * w; moves[ p + 1 ] += a.faceMoves[ f + 1 ] * w; moves[ p + 2 ] += a.faceMoves[ f + 2 ] * w;

			}

		}
		for ( const { name, end, begin, count, eye: m } of n.slides ) {

			const by = clamp( ( look.slides[ name ] ?? 0 ) * end, 0, 1 );
			if ( by === 0 ) continue;
			see( m, by );
			for ( let i = begin; i < begin + count; i ++ ) for ( let k = 0, p = a.slideAt[ i ] * 3; k < 3; k ++ ) moves[ p + k ] += a.slideMoves[ i * 3 + k ] * by * unit;

		}
		for ( const { at, share } of this.aged( look.age ) ) {

			see( n.ages[ at ].eye, share );
			for ( let i = 0, f = at * moves.length; i < moves.length; i ++ ) moves[ i ] += a.ageMoves[ f + i ] * share * unit;

		}
		const under = wear.array( 'moves', 'int16' ), { rest, at } = body;
		for ( let i = 0; i < at.length; i ++ ) at[ i ] = rest[ i ] + moves[ i ];
		for ( const { point, eye: e, off } of this.lids ) {

			const c = eye.centre[ e ], p = point * 3, x = at[ p ] - c[ 0 ], y = at[ p + 1 ] - c[ 1 ], z = at[ p + 2 ] - c[ 2 ];
			const least = eye.radius[ e ] * ( 1 + LIDS.keep * ( off - 1 ) ), far = Math.hypot( x, y, z );
			if ( far >= least ) continue;
			at[ p ] = c[ 0 ] + x * least / far; at[ p + 1 ] = c[ 1 ] + y * least / far; at[ p + 2 ] = c[ 2 ] + z * least / far;
			for ( let k = 0; k < 3; k ++ ) moves[ p + k ] = at[ p + k ] - rest[ p + k ];

		}
		body.turn();
		let height = 0;
		const drawn = this.held.array( 'position', 'uint16' ), { lo, size } = BODY_BOX;
		for ( let i = 0; i < at.length; i += 3 ) {

			height = Math.max( height, at[ i + 1 ] );
			for ( let k = 0; k < 3; k ++ ) drawn[ i + k ] = clamp( Math.round( ( at[ i + k ] + under[ i + k ] * unit - lo[ k ] ) / size[ k ] * 65535 ), 0, 65535 );

		}
		this.held.numbers.height = height;
		// the grid the long hair hangs in
		const { bends } = this, { gridAt, gridBy } = a, per = gridAt.length / ( bends.length / 4 );
		for ( let i = 0, j = 0; i < bends.length; i += 4 ) {

			let x = 0, y = 0, z = 0;
			for ( let k = 0; k < per; k ++, j ++ ) {

				const p = gridAt[ j ] * 3, w = gridBy[ j ];
				x += moves[ p ] * w; y += moves[ p + 1 ] * w; z += moves[ p + 2 ] * w;

			}
			bends[ i ] = x / 255; bends[ i + 1 ] = y / 255; bends[ i + 2 ] = z / 255;

		}

	}

	/** What stands before each point: the sum of what the face, the years, the clothes and the hair change. */
	private shade( look: Look, mix: Map<number, number[]>, { hair, beard, wear }: Parts ): void {

		const { a, held } = this, { headPoints } = a, heads = headPoints.length;
		const horizon = Float32Array.from( a.horizon ), open = Float32Array.from( a.open ), shade = new Float32Array( a.mark.length / 4 ), first = ( name: string ): Uint8Array => hair.array( name, 'uint8' );
		const wearHorizon = wear.array( 'horizon', 'uint8' ), wearOpen = wear.array( 'open', 'uint8' ), hairOpen = first( 'open' ), hairMark = first( 'mark' );
		for ( let i = 0; i < horizon.length; i ++ ) horizon[ i ] = wearHorizon[ i ];
		for ( let i = 0; i < open.length; i ++ ) open[ i ] = hairOpen[ i ] + wearOpen[ i ] - a.open[ i ];
		const ball = { eyeHorizon: Float32Array.from( a.eyeHorizon ), eyeFan: Float32Array.from( a.eyeFan ), eyeOpen: Float32Array.from( a.eyeOpen ) };
		for ( const { face, at, eyes } of this.shares( look, mix ) ) {

			for ( let i = 0, f = face * heads; i < heads; i ++, f ++ ) {

				const p = headPoints[ i ], w = at[ i ];
				if ( w === 0 ) continue;
				for ( let k = 0; k < 16; k ++ ) horizon[ p * 16 + k ] += w * ( a.faceHorizon[ f * 16 + k ] - a.horizon[ p * 16 + k ] );
				open[ p * 2 ] += w * ( a.faceOpen[ f ] - a.open[ p * 2 ] );
				shade[ p ] += w * ( a.faceShade[ f ] - a.mark[ p * 4 + 1 ] );

			}
			if ( eyes > 0 ) for ( const [ name, of ] of [ [ 'eyeHorizon', a.faceEyeHorizon ], [ 'eyeFan', a.faceEyeFan ], [ 'eyeOpen', a.faceEyeOpen ] ] as const ) {

				const to = ball[ name ], plain = a[ name ], from = face * to.length;
				for ( let i = 0; i < to.length; i ++ ) to[ i ] += eyes * ( of[ from + i ] - plain[ i ] );

			}

		}
		for ( const { at, share } of this.aged( look.age ) ) {

			for ( let i = 0, f = at * horizon.length; i < horizon.length; i ++ ) horizon[ i ] += share * ( a.ageHorizon[ f + i ] - a.horizon[ i ] );
			for ( let i = 0, f = at * shade.length; i < shade.length; i ++ ) open[ i * 2 ] += share * ( a.ageOpen[ f + i ] - a.open[ i * 2 ] );

		}
		// (the skin under a beard: its roots, and the light it takes)
		const under = beard?.array( 'under', 'uint16' ) ?? [], roots = beard?.array( 'underMark', 'int16' ), covered = beard?.array( 'underOpen', 'int16' );
		under.forEach( ( p, i ) => open[ p * 2 + 1 ] += covered![ i ] );
		const to = ( name: string, from: Float32Array ): void => {

			const out = held.array( name, 'uint8' );
			for ( let i = 0; i < out.length; i ++ ) out[ i ] = byte( from[ i ] );

		};
		to( 'horizon', horizon );
		to( 'open', open );
		for ( const name of [ 'eyeHorizon', 'eyeFan', 'eyeOpen' ] as const ) to( name, ball[ name ] );
		const mark = held.array( 'mark', 'uint8' );
		mark.set( hairMark );
		for ( let i = 0; i < shade.length; i ++ ) mark[ i * 4 + 1 ] = byte( hairMark[ i * 4 + 1 ] + shade[ i ] );
		under.forEach( ( p, i ) => mark[ p * 4 + 2 ] = byte( mark[ p * 4 + 2 ] + roots![ i ] ) );

	}

	/** The strands: lashes, brows and a beard first, then the head's. */
	private grow( { hair, beard }: Parts, brow: number, lash: number ): void {

		const n = this.file.numbers, of = ( from: Short, begins: number[], face: number ): Short => {

			const a = begins[ face + 1 ], b = begins[ face + 2 ];
			return { ...from, root: from.root.subarray( a, b ), way: from.way.subarray( a * 24, b * 24 ), piece: from.piece.subarray( a * 6, b * 6 ), depth: from.depth.subarray( a * 3, b * 3 ), stand: from.stand.subarray( a * 12, b * 12 ) };

		};
		this.short = [ of( this.growing.lash, n.lashBegins, lash ), of( this.growing.brow, n.browBegins, brow ) ];
		if ( beard !== null ) {

			const [ root, way, piece, depth, stand ] = SHORT.map( ( name ) => beard.array( name, name === 'root' ? 'uint16' : name === 'way' ? 'int16' : 'uint8' ) ) as [ Uint16Array, Int16Array, Uint8Array, Uint8Array, Uint8Array ];
			this.short.push( { root, way, piece, depth, stand, unit: n.unit, radius: n.hair.radius } );

		}
		const head = hair.numbers.hair, first = this.short.reduce( ( s, one ) => s + one.root.length, 0 ), pieces = first + head.pieces, radius = Math.max( n.hair.radius, head.radius );
		const strand = new Uint16Array( pieces * 32 ), piece = new Uint8Array( pieces * 6 ), depth = new Uint8Array( pieces * 3 ), stand = new Uint8Array( first * 12 );
		let at = 0;
		for ( const one of this.short ) {

			piece.set( one.piece, at * 6 );
			depth.set( one.depth, at * 3 );
			stand.set( one.stand, at * 12 );
			at += one.root.length;

		}
		piece.set( hair.array( 'piece', 'uint8' ), first * 6 );
		depth.set( hair.array( 'depth', 'uint8' ), first * 3 );
		// (a strand's radius is told as a share of the broadest one's)
		for ( let i = 0; i < pieces; i ++ ) piece[ i * 6 + 1 ] = Math.max( 1, Math.round( piece[ i * 6 + 1 ] * ( i < first ? n.hair.radius : head.radius ) / radius ) );
		const points = strandPoints( hair ), { box } = head;
		for ( let k = 0; k < 3; k ++ ) {

			const s = box.size[ k ] / HAIR_BOX.size[ k ], from = ( box.lo[ k ] - HAIR_BOX.lo[ k ] ) / HAIR_BOX.size[ k ] * 65535;
			for ( let i = k, j = first * 32 + k; i < points.length; i += 4, j += 4 ) strand[ j ] = clamp( Math.round( from + points[ i ] * s ), 0, 65535 );

		}
		for ( let i = 3, j = first * 32 + 3; i < points.length; i += 4, j += 4 ) strand[ j ] = points[ i ];
		this.held.put( 'strand', strand );
		this.held.put( 'piece', piece );
		this.held.put( 'depth', depth );
		this.held.put( 'stand', stand );
		this.held.numbers.hair = { ...head, box: HAIR_BOX, first, pieces, radius };

	}

	/** The hair that grows on the skin goes with it. */
	private follow(): void {

		const strand = this.held.array( 'strand', 'uint16' ), { at } = this.body, { lo, size } = HAIR_BOX, s = size.map( ( v ) => 65535 / v );
		let to = 0;
		for ( const { root, way, unit } of this.short ) for ( let i = 0; i < root.length; i ++ ) for ( let k = 0, w = i * 24; k < 8; k ++, to += 4, w += 3 ) {

			for ( let c = 0; c < 3; c ++ ) strand[ to + c ] = ( at[ root[ i ] * 3 + c ] + way[ w + c ] * unit - lo[ c ] ) * s[ c ] + 0.5;

		}

	}

	/** All that is worn, as one surface: the clothes, what holds the hair, the flesh in the corners of the eyes. */
	private dress( look: Look, { hair, wear }: Parts ): void {

		const n = this.file.numbers, chosen = look.dyes?.map( ( name ) => n.dyes[ name ] ), made = this.palette.worn[ look.sex ][ look.wear ].map( ( name ) => n.dyes[ name ] );
		const same = ( a: Triple, b: Triple ): boolean => a.every( ( v, k ) => Math.abs( v - b[ k ] ) < 0.004 );
		const dim = ( mel: number ): number => Math.min( 1, skinTone( mel, PLAIN.blood )[ 0 ] / 0.33 ) ** 0.7, darker = dim( look.skin.mel ) / dim( PLAIN.mel );
		const things: { file: Pick<PeopleFile<unknown>, 'array'>; box: Box; dyes: Triple[]; prefix: string }[] = [
			{ file: wear, box: wear.numbers.worn.box, dyes: wear.numbers.worn.dyes.map( ( d ) => chosen ? same( d, made[ 0 ] ) ? chosen[ 0 ] : same( d, made[ 1 ] ) ? chosen[ 1 ] : d : d ), prefix: 'worn' },
			{ file: hair, box: hair.numbers.worn.box, dyes: hair.numbers.worn.dyes, prefix: 'worn' },
			// (flesh is as dark as the skin it is of)
			{ file: this.file, box: n.worn.box, dyes: n.worn.dyes.map( ( d ) => d.map( ( v ) => v * darker ) as Triple ), prefix: 'flesh' },
		];
		const read = things.map( ( { file, prefix, box } ) => {

			const style = file.array( `${ prefix }Style`, 'uint8' ), count = style.length / 4;
			return {
				count, style, at: placed( file.array( `${ prefix }Position`, 'uint16' ), box ), normal: file.array( `${ prefix }Normal`, 'int16' ), place: file.array( `${ prefix }Place`, 'float32' ),
				open: file.array( `${ prefix }Open`, 'uint8' ), horizon: file.array( `${ prefix }Horizon`, 'uint8' ), index: file.array( `${ prefix }Index`, count < 65536 ? 'uint16' : 'uint32' ),
				skin: file.array( `${ prefix }At`, 'uint16' ), by: file.array( `${ prefix }By`, 'uint8' ),
			};

		} );
		const count = read.reduce( ( s, r ) => s + r.count, 0 ), all = <T extends Drawn>( make: ( n: number ) => T, of: ( r: typeof read[ number ] ) => ArrayLike<number> ): T => {

			const out = make( read.reduce( ( s, r ) => s + of( r ).length, 0 ) );
			let at = 0;
			for ( const r of read ) { ( out as { set( a: ArrayLike<number>, at: number ): void } ).set( of( r ), at ); at += of( r ).length; }
			return out;

		};
		const u8 = ( length: number ): Uint8Array => new Uint8Array( length ), style = all( u8, ( r ) => r.style ), index = all( ( length ) => count < 65536 ? new Uint16Array( length ) : new Uint32Array( length ), ( r ) => r.index );
		for ( let k = 0, points = 0, corners = 0, dyes = 0; k < read.length; k ++ ) {

			const r = read[ k ];
			for ( let i = points; i < points + r.count; i ++ ) { style[ i * 4 + 2 ] += dyes; style[ i * 4 + 3 ] += dyes; }
			for ( let i = corners; i < corners + r.index.length; i ++ ) index[ i ] += points;
			points += r.count; corners += r.index.length; dyes += things[ k ].dyes.length;

		}
		const body = new Surface( all( ( length ) => new Float32Array( length ), ( r ) => r.at ), all( ( length ) => new Int16Array( length ), ( r ) => r.normal ), index );
		this.worn = { body, at: all( ( length ) => new Uint16Array( length ), ( r ) => r.skin ), by: all( u8, ( r ) => r.by ) };
		const { held } = this;
		held.put( 'wornPosition', new Uint16Array( count * 3 ) );
		held.put( 'wornNormal', body.normal );
		held.put( 'wornStyle', style );
		held.put( 'wornIndex', index );
		held.put( 'wornPlace', all( ( length ) => new Float32Array( length ), ( r ) => r.place ) );
		held.put( 'wornOpen', all( u8, ( r ) => r.open ) );
		held.put( 'wornHorizon', all( u8, ( r ) => r.horizon ) );
		held.numbers.worn = { box: BODY_BOX, dyes: things.flatMap( ( t ) => t.dyes ) };

	}

	/** What is worn goes with the skin about it. */
	private wornFollows(): void {

		const { body, at, by } = this.worn!, { moves, body: { rest, first, now } } = this, count = body.at.length / 3, per = at.length / count;
		for ( let i = 0, j = 0; i < count; i ++ ) {

			const near = at[ j ] * 3, o = i * 3;
			let x = 0, y = 0, z = 0;
			for ( let k = 0; k < per; k ++, j ++ ) {

				const p = at[ j ] * 3, w = by[ j ];
				x += moves[ p ] * w; y += moves[ p + 1 ] * w; z += moves[ p + 2 ] * w;

			}
			x = x / 255 - moves[ near ]; y = y / 255 - moves[ near + 1 ]; z = z / 255 - moves[ near + 2 ];
			// (from the nearest point of the skin: no nearer to it than it was, or it would come through)
			const X = body.rest[ o ] - rest[ near ], Y = body.rest[ o + 1 ] - rest[ near + 1 ], Z = body.rest[ o + 2 ] - rest[ near + 2 ];
			const was = Math.min( X * first[ near ] + Y * first[ near + 1 ] + Z * first[ near + 2 ], CLEAR );
			const out = Math.max( was - ( X + x ) * now[ near ] - ( Y + y ) * now[ near + 1 ] - ( Z + z ) * now[ near + 2 ], 0 );
			body.at[ o ] = body.rest[ o ] + moves[ near ] + x + out * now[ near ];
			body.at[ o + 1 ] = body.rest[ o + 1 ] + moves[ near + 1 ] + y + out * now[ near + 1 ];
			body.at[ o + 2 ] = body.rest[ o + 2 ] + moves[ near + 2 ] + z + out * now[ near + 2 ];

		}
		body.turn();
		boxed( body.at, BODY_BOX, this.held.array( 'wornPosition', 'uint16' ) );

	}

	/** The cloud the hair is to the light, and the beard's in it: the hair's cells, and more where the beard hangs out of those. */
	private gather( { hair, beard }: Parts ): void {

		const h = hair.numbers.hair, own = { cloud: hair.array( 'cloud', 'uint8' ), around: hair.array( 'around', 'uint8' ) };
		let { lo, cells, thick } = h, { cloud, around } = own;
		if ( beard !== null ) {

			const b = beard.numbers, { room } = this.file.numbers, scale = h.cell / b.cell, wide = b.cells[ 0 ], slice = wide * b.cells[ 1 ];
			const its = { cloud: beard.array( 'cloud', 'uint8' ), around: beard.array( 'around', 'uint8' ), more: beard.array( 'aroundMore', 'int16' ) };
			const before = lo.map( ( v, k ) => clamp( Math.ceil( ( v - b.lo[ k ] ) / h.cell ), 0, room[ k ] - h.cells[ k ] ) );
			const beyond = lo.map( ( v, k ) => clamp( Math.ceil( ( b.lo[ k ] + b.cells[ k ] * b.cell - v ) / h.cell ) - h.cells[ k ], 0, room[ k ] - h.cells[ k ] - before[ k ] ) );
			cells = h.cells.map( ( c, k ) => c + before[ k ] + beyond[ k ] ) as Triple;
			lo = lo.map( ( v, k ) => v - before[ k ] * h.cell ) as Triple;
			thick = Math.max( h.thick, b.thick );
			cloud = new Uint8Array( cells[ 0 ] * cells[ 1 ] * cells[ 2 ] * 2 );
			around = new Uint8Array( cloud.length * 2 );
			const at = [ 0, 0, 0 ], q = [ 0, 0, 0 ], whole = [ 0, 0, 0 ], corner = new Array<number>( 8 ).fill( 0 ), share = new Array<number>( 8 ).fill( 0 );
			const read = ( from: Uint8Array | Int16Array, channels: number, channel: number ): number => {

				let sum = 0;
				for ( let k = 0; k < 8; k ++ ) sum += share[ k ] * from[ corner[ k ] * channels + channel ];
				return sum;

			};
			for ( let i = 0; i < cloud.length / 2; i ++ ) {

				at[ 0 ] = i % cells[ 0 ]; at[ 1 ] = Math.floor( i / cells[ 0 ] ) % cells[ 1 ]; at[ 2 ] = Math.floor( i / cells[ 0 ] / cells[ 1 ] );
				let hairs = true, beards = true;
				for ( let k = 0; k < 3; k ++ ) {

					const in_ = at[ k ] - before[ k ], place_ = ( lo[ k ] - b.lo[ k ] ) / b.cell + ( at[ k ] + 0.5 ) * scale - 0.5, near = clamp( place_, 0, b.cells[ k ] - 1.001 );
					hairs &&= in_ >= 0 && in_ < h.cells[ k ];
					beards &&= Math.abs( place_ - near ) < 0.51;
					whole[ k ] = Math.floor( near );
					q[ k ] = near - whole[ k ];

				}
				const mine = ( ( at[ 2 ] - before[ 2 ] ) * h.cells[ 1 ] + at[ 1 ] - before[ 1 ] ) * h.cells[ 0 ] + at[ 0 ] - before[ 0 ];
				for ( let k = 0; k < 8; k ++ ) {

					const x = k & 1, y = k >> 1 & 1, z = k >> 2;
					corner[ k ] = ( whole[ 2 ] + z ) * slice + ( whole[ 1 ] + y ) * wide + whole[ 0 ] + x;
					share[ k ] = ( x ? q[ 0 ] : 1 - q[ 0 ] ) * ( y ? q[ 1 ] : 1 - q[ 1 ] ) * ( z ? q[ 2 ] : 1 - q[ 2 ] );

				}
				// (the bytes are the roots of how dense it is)
				const dense = ( hairs ? ( own.cloud[ mine * 2 ] / 255 ) ** 2 * h.thick : 0 ) + ( beards ? ( read( its.cloud, 2, 0 ) / 255 ) ** 2 * b.thick : 0 );
				cloud[ i * 2 ] = byte( Math.sqrt( dense / thick ) * 255 );
				cloud[ i * 2 + 1 ] = hairs ? own.cloud[ mine * 2 + 1 ] : byte( read( its.cloud, 2, 1 ) );
				for ( let c = 0; c < 4; c ++ ) around[ i * 4 + c ] = byte( hairs ? own.around[ mine * 4 + c ] + ( beards ? read( its.more, 4, c ) : 0 ) : read( its.around, 4, c ) );

			}

		}
		this.cloud = { lo, cells, cell: h.cell, thick };
		const shape = [ cells[ 2 ], cells[ 1 ], cells[ 0 ] ];
		this.held.put( 'cloud', cloud, [ ...shape, 2 ] );
		this.held.put( 'around', around, [ ...shape, 4 ] );

	}

	/** The cloud goes with the head as a whole. */
	private cloudFollows(): void {

		const { eye: { centre }, grid: { lo, cell, cells } } = this.file.numbers, { bends } = this;
		// (the middle of the skull: behind the eyes, and higher)
		const middle = [ 0, centre[ 0 ][ 1 ] + 0.04, centre[ 0 ][ 2 ] - 0.09 ].map( ( v, k ) => clamp( Math.round( ( v - lo[ k ] ) / cell ), 0, cells[ k ] - 1 ) );
		const at = ( ( middle[ 2 ] * cells[ 1 ] + middle[ 1 ] ) * cells[ 0 ] + middle[ 0 ] ) * 4;
		Object.assign( this.held.numbers.hair, this.cloud, { lo: this.cloud!.lo.map( ( v, k ) => v + bends[ at + k ] ) } );

	}

	/** The sheet of somebody's wrinkles. */
	private fold( age: number ): void {

		const out = this.held.array( 'folds', 'uint8' ), { ageFolds } = this.a, shares = this.aged( age ), flat = 1 - shares.reduce( ( s, a ) => s + a.share, 0 );
		for ( let i = 0; i < out.length; i ++ ) {

			let v = i % 4 < 2 ? flat * 128 : 0;
			for ( const { at, share } of shares ) v += share * ageFolds[ at * out.length + i ];
			out[ i ] = v + 0.5;

		}

	}

	/** The sheet of somebody's tattoos: several lie on one. */
	private draw( names: string[], file: InkFile ): void {

		const [ , high, wide ] = file.shape( 'ink' ), all = file.array( 'ink', 'uint8' ), out = new Uint8Array( high * wide );
		for ( const name of names ) {

			const at = file.numbers.names.indexOf( name ) * out.length;
			if ( at >= 0 ) for ( let i = 0; i < out.length; i ++ ) out[ i ] = Math.max( out[ i ], all[ at + i ] );

		}
		this.held.put( 'ink', out, [ high, wide ] );

	}

	/** The colours, out of the skin's two pigments and what was chosen. */
	private colour( look: Look, { numbers: { part, parting } }: HairFile ): void {

		const n = this.held.numbers, plain = this.file.numbers, { mel, blood, oily } = look.skin, { palette } = this, tone = skinTone( mel, blood ), woman = look.sex === 'woman';
		const less = Math.min( 1, tone[ 0 ] / 0.33 ) ** 0.7, own = plain.lips.map( ( v, k ) => v * Math.exp( - MELANIN[ k ] * ( mel - PLAIN.mel ) * 0.55 - BLOOD[ k ] * ( blood - PLAIN.blood ) ) );
		const { lips, lipsMuch, cheeks, lids, line } = look.paint, colour = palette.lips[ lips ] ?? own, hue = palette.hues[ look.hue ], old = years( look.age );
		Object.assign( n, {
			age: look.age, tone, life: { ...plain.life, ...look.skin }, part, parting,
			lips: own.map( ( v, k ) => v + ( colour[ k ] - v ) * lipsMuch ), blush: plain.blush + cheeks, lids: plain.lids + 1.6 * lids,
			margin: plain.margin.map( ( v, k ) => k === 0 || k === 1 ? v + ( 1 - v ) * line : k === 5 ? v * ( 1 + 0.5 * line ) : v ),
			dim: less, shine: plain.shine * ( 0.72 + 0.5 * oily ) / ( 0.72 + 0.5 * PLAIN.oily ),
			hue, browhue: [ Math.min( plain.browhue[ 0 ], hue[ 0 ] ), Math.max( plain.browhue[ 1 ], hue[ 1 ] ) ], white: look.grey ?? greyAt( look.age ),
			eye: {
				...n.eye, iris: palette.eyes[ look.eyes ], flesh: plain.eye.flesh.map( ( v ) => v * less / plain.dim ),
				sclera: plain.eye.sclera.map( ( v, k ) => woman ? v * ( 1 - 0.12 * old * [ 0.6, 1.1, 1.9 ][ k ] ) : v ),
			},
		} );
		const mole = this.a.mole;
		// (nowhere near: skin.wgsl draws a mole where the way to its middle is short)
		this.held.put( 'mole', look.moles ? mole : new Int8Array( mole.length ).map( ( _, k ) => k % 4 < 3 ? 127 : 0 ) );

	}

}
