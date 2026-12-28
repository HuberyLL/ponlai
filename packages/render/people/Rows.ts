import * as THREE from 'three/webgpu';
import { paintSkin, years } from './Paint.ts';
import { unfold, type PersonFile, type SharedFile, type Triple } from './PeopleFile.ts';

// What a person's file and its numbers become for the graphics card: the rows of each vertex and each strand, and the
// person's own numbers in rows of four, by name. How they are drawn is not said here.

/** A person's own numbers, by name. */
export type PersonRows = Record<string, THREE.Vector4>;

// --- the skin

/** What each corner of a skin holds: where it lies; `wide`, its normal and the roots of its colour with how much hair stands
 * there, eight numbers of 16 bits; `bytes`, ten rows of four; `where`, its place on the mean body and on the skin's maps. */
export interface SkinRows { position: Float32Array; wide: Int16Array; bytes: Uint8Array; where: Float32Array }
/** where in `bytes` each row begins, over four */
export const SKIN_BYTES = [ 'edges', 'flesh', 'kind', 'nail', 'mole', 'scar', 'stands0', 'stands1', 'stands2', 'stands3' ] as const;

/** what the number of a body's part counts in its byte */
export const PART = 20;

/** Which bones each corner goes with: everybody's. */
export function holdsOf( shared: SharedFile ): Uint16Array {

	const point = shared.array( 'point', 'uint16' ), from = shared.array( 'holds', 'uint16' ), holds = new Uint16Array( point.length * 4 );
	point.forEach( ( i, c ) => holds.set( from.subarray( i * 4, i * 4 + 4 ), c * 4 ) );
	return holds;

}

export function skinOf( shared: SharedFile, person: PersonFile ): SkinRows {

	const { corners, masks: names } = shared.numbers, point = shared.array( 'point', 'uint16' );
	const masks = shared.array( 'masks', 'uint8' ), nail = shared.array( 'nail', 'int8' ), metric = shared.array( 'metric', 'float32' );
	const chart = shared.array( 'chart', 'float32' ), place = shared.array( 'place', 'float32' );
	const rows: SkinRows = { position: new Float32Array( corners * 3 ), wide: new Int16Array( corners * 8 ), bytes: new Uint8Array( corners * 40 ), where: new Float32Array( corners * 8 ) }, { where, bytes } = rows;
	const mask = [ 'lips', 'lid', 'above', 'below', 'thin', 'deep' ].map( ( name ) => names.indexOf( name ) ), row = names.length;
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40;
		for ( let k = 0; k < 3; k ++ ) where[ c * 8 + k ] = place[ i * 3 + k ];
		where[ c * 8 + 3 ] = metric[ c * 2 ];
		where[ c * 8 + 4 ] = metric[ c * 2 + 1 ];
		// (the way round a limb and along it, for a tattoo's sheet)
		for ( let k = 0; k < 3; k ++ ) where[ c * 8 + 5 + k ] = chart[ i * 4 + k ];
		for ( let k = 0; k < 6; k ++ ) bytes[ b + k ] = masks[ i * row + mask[ k ] ];
		for ( let k = 0; k < 4; k ++ ) bytes[ b + 12 + k ] = nail[ i * 4 + k ] + 128;
		// (in the fourth, which part of the body a tattoo's sheet shows there, 0 none)
		bytes[ b + 15 ] = 128 + chart[ i * 4 + 3 ] * PART;

	}
	laySkinRows( rows, shared, person );
	colourSkinRows( rows, shared, person );
	return rows;

}

/** Writes where a skin's points lie, which way they face and what stands before them. */
export function laySkinRows( { position, wide, bytes }: SkinRows, shared: SharedFile, person: PersonFile ): void {

	const { corners } = shared.numbers, { lo, size } = person.numbers.box, point = shared.array( 'point', 'uint16' );
	const from = person.array( 'position', 'uint16' ), normal = person.array( 'normal', 'int16' ), open = person.array( 'open', 'uint8' ), horizon = person.array( 'horizon', 'uint8' );
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40, facing = unfold( normal[ i * 2 ] / 32767, normal[ i * 2 + 1 ] / 32767 );
		for ( let k = 0; k < 3; k ++ ) {

			position[ c * 3 + k ] = lo[ k ] + from[ i * 3 + k ] / 65535 * size[ k ];
			wide[ c * 8 + k ] = Math.round( facing[ k ] * 32767 );

		}
		bytes[ b + 6 ] = open[ i * 2 ];
		bytes[ b + 7 ] = open[ i * 2 + 1 ];
		for ( let k = 0; k < 16; k ++ ) bytes[ b + 24 + k ] = horizon[ i * 16 + k ];

	}

}

/** Writes what is painted on a skin: its soft colours, its moles and its scars. */
export function colourSkinRows( { wide, bytes }: SkinRows, shared: SharedFile, person: PersonFile ): void {

	const { corners } = shared.numbers, point = shared.array( 'point', 'uint16' ), mark = person.array( 'mark', 'uint8' );
	const { colour, kind } = paintSkin( shared, person.numbers, mark ), mole = person.array( 'mole', 'int8' ), scar = person.array( 'scar', 'int8' );
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40;
		for ( let k = 0; k < 4; k ++ ) {

			wide[ c * 8 + 4 + k ] = colour[ i * 4 + k ] >> 1;
			bytes[ b + 8 + k ] = kind[ i * 4 + k ];
			bytes[ b + 16 + k ] = mole[ i * 4 + k ] + 128;
			bytes[ b + 20 + k ] = scar[ i * 4 + k ] + 128;

		}
		// (in the scars' fourth, what of the light comes through the hair that lies on the skin)
		bytes[ b + 23 ] = mark[ i * 4 + 2 ];

	}

}

/** A person's rows for the skin's material. `folds`, `ink`: their layers, -1 for none. */
export function skinRows( person: PersonFile, folds: number, ink: number ): PersonRows {

	const n = person.numbers, e = years( n.age ), [ line, over, below, , wet = 1, broad = 0.058 ] = n.margin;
	const shift = ( k: number ): number => ( ( n.seed * 0.7548776662 + k * 0.5698402910 ) % 1 + 1 ) % 1;
	return {
		lips: new THREE.Vector4( ...n.lips, n.lipsoft ),
		lid: new THREE.Vector4( line, over, below, broad ),
		mouth: new THREE.Vector4( n.uplip, n.gloss, 0.45 * e, wet * n.dim ),
		surface: new THREE.Vector4( n.shine, n.relief, n.specks, n.dim ),
		sheets: new THREE.Vector4( folds, ink, shift( 1 ), shift( 2 ) ),
	};

}

// --- the eyes

/** the rings of the mesh round what lies ahead, how many points each has, and how far round the last lies (radians) */
const RINGS = 30, SECTORS = 48, REACH = 1.75;

/** The mesh of both eyes that everybody shares: directions from a ball's middle in the head's axes (x
 * to the person's left, y up, z ahead), and the eye's number. */
export function ballsOf(): { position: number[]; side: number[]; index: number[] } {

	const position: number[] = [], side: number[] = [], index: number[] = [], row = SECTORS + 1;
	for ( let e = 0; e < 2; e ++ ) for ( let r = 0; r <= RINGS; r ++ ) for ( let s = 0; s <= SECTORS; s ++ ) {

		// (closer rings where the iris is)
		const t = r / RINGS, a = REACH * ( 0.55 * t + 0.45 * t * t ), b = s / SECTORS * 2 * Math.PI;
		position.push( Math.sin( a ) * Math.cos( b ), Math.sin( a ) * Math.sin( b ), Math.cos( a ) );
		side.push( e );
		if ( r === RINGS || s === SECTORS ) continue;
		const i = ( e * ( RINGS + 1 ) + r ) * row + s;
		index.push( i, i + row, i + row + 1, i, i + row + 1, i + 1 );

	}
	return { position, side, index };

}

/** What the head leaves each point of the eyes of the light, seven rows of four bytes: the file's `eyeHorizon`, `eyeFan` and `eyeOpen`. */
export function lidsOf( person: PersonFile, row: Uint8Array = new Uint8Array( person.shape( 'eyeOpen' )[ 0 ] * 28 ) ): Uint8Array {

	const horizon = person.array( 'eyeHorizon', 'uint8' ), fan = person.array( 'eyeFan', 'uint8' ), open = person.array( 'eyeOpen', 'uint8' );
	for ( let i = 0; i < open.length; i ++ ) {

		row.set( horizon.subarray( i * 16, i * 16 + 16 ), i * 28 );
		row.set( fan.subarray( i * 8, i * 8 + 8 ), i * 28 + 16 );
		row[ i * 28 + 24 ] = open[ i ];

	}
	return row;

}

/** A person's rows for the eyes. `gaze`: where they look, a direction in the body's space; the head's own when none. */
export function eyeRows( person: PersonFile, gaze?: Triple ): PersonRows {

	const { eye, ahead, up } = person.numbers, look = new THREE.Vector3( ...( gaze ?? ahead ) ).normalize();
	const top = new THREE.Vector3( ...up ).normalize();
	// (the axis of a real eye lies some degrees outward of the line it sees along)
	const axis = ( side: 1 | - 1 ): THREE.Vector3 => look.clone().applyAxisAngle( top, THREE.MathUtils.degToRad( eye.kappa * side ) );
	const row = ( v: THREE.Vector3, w: number ): THREE.Vector4 => new THREE.Vector4( v.x, v.y, v.z, w );
	return {
		eye0: row( new THREE.Vector3( ...eye.centre[ 0 ] ), eye.radius[ 0 ] * 0.995 ),
		eye1: row( new THREE.Vector3( ...eye.centre[ 1 ] ), eye.radius[ 1 ] * 0.995 ),
		look0: row( axis( 1 ), eye.lets ), look1: row( axis( - 1 ), eye.lets ),
		top: row( top, eye.lidtop ), face: row( new THREE.Vector3( ...ahead ).normalize(), eye.limb ),
		iris: new THREE.Vector4( eye.iris[ 0 ], eye.iris[ 1 ], eye.iris[ 2 ], eye.pupil ),
		core: new THREE.Vector4( eye.iris[ 3 ], eye.iris[ 4 ], eye.iris[ 5 ], person.numbers.seed % 17 ),
		sclera: new THREE.Vector4( ...eye.sclera, 0 ), flesh: new THREE.Vector4( ...eye.flesh, 0 ),
		corner0: new THREE.Vector4( ...eye.corner[ 0 ], 0 ), corner1: new THREE.Vector4( ...eye.corner[ 1 ], 0 ),
	};

}

// --- the hair

/** the points of a strand's piece */
export const POINTS = 8;
/** the kinds of strands in a file */
export const HAIR = 0, BROW = 1, LASH = 2, BODY = 3, BEARD = 4;
/** strands are left out until those that stay are this broad (pixels), and at least so many stay; in
 * a portrait each hair counts, and few broad ones would look like wires */
const BREADTH = 0.6, FINE = 0.25, LEAST_SHARE = 0.03;
/** the most strands one kept strand is drawn as */
export const FOLLOWERS = 8;
/** the points of a piece that are left when its pixels are larger than its bends */
export const FEW = [ 0, 2, 5, 7 ];
/** pixels smaller than this (m) see the corners between a piece's points: its ribbon then bends once
 * more between them */
export const CORNERS = 0.0005;
/** a piece's row of bytes: kind, thickness, two numbers of its strand's own; from where to where along
 * the strand it runs, and how deep both ends lie in the hair; then, for the head's hair, how dense it is
 * there, for the rest the way the skin faces there, how open it lies and what stands before it; at last
 * what it goes with: the head's hair with the head, the neck and the back, as far down that chain as the
 * two numbers of its ends say; the rest with two bones of the skin it grows on, by the second's share */
export const ROW = 24;
/** how broad (the standard deviation, radians) a fibre so rough (0..1) spreads the light off its surface
 * along its way: Chiang et al. 2016's fit; through it half, round inside it twice as much. */
export const hairLobe = ( rough: number ): number => 0.726 * rough + 0.812 * rough * rough + 3.7 * rough ** 20;
/** the logarithm of the colour of a mass of hair over this is the root of what its fibres' pigment takes
 * (per radius; Chiang et al. 2016, "A Practical and Controllable Hair and Fur Model for Production Path
 * Tracing", its fit at a radial roughness of 0.36) */
export const TO_COLOUR = 5.815;
/** No two hairs of a head hold as much pigment: each has its own share of the head's melanin, from so much
 * to so much more, and is paler or darker by as much as another place along the strand (`along`) would be. The
 * palest let the most light through, and hair against the sun glows golden brown by them: strands all alike
 * glow a dull red. */
export const PIGMENT = { least: 0.8, more: 0.4, along: 0.55 };


/** how many strands of the head each kept one stands for */
export const followers = ( person: PersonFile ): number => THREE.MathUtils.clamp( Math.round( person.numbers.hair.wide ), 1, FOLLOWERS );

/** The rows of bytes of a person's pieces. */
export function piecesOf( person: PersonFile ): Uint8Array {

	const { pieces } = person.numbers.hair, piece = person.array( 'piece', 'uint8' ), stand = person.array( 'stand', 'uint8' ), depth = person.array( 'depth', 'uint8' );
	const holds = person.has( 'hairHolds' ) ? person.array( 'hairHolds', 'uint8' ) : new Uint8Array( pieces * 3 ), row = new Uint8Array( pieces * ROW );
	for ( let i = 0, k = 0; i < pieces; i ++ ) {

		row.set( piece.subarray( i * 6, i * 6 + 6 ), i * ROW );
		row.set( depth.subarray( i * 3, i * 3 + 3 ), i * ROW + 6 );
		row.set( holds.subarray( i * 3, i * 3 + 3 ), i * ROW + 20 );
		if ( piece[ i * 6 ] !== HAIR ) row.set( stand.subarray( k, k += 12 ), i * ROW + 8 );

	}
	return row;

}

/** How many of a person's strands are drawn where a pixel on them is so large (m), and each as what: the pieces; the copies of each, and
 * whether with a few of its points or bent once more between them; and what the strands that stay are told (`hairDrawn`): how many each kept
 * one stands for on the body and on the head, and how much of what a hair has of its own such a strand still shows, on the head and elsewhere. */
export function strandsAt( person: PersonFile, pixel: number ): { pieces: number; copies: number; bends: 'few' | 'once' | 'twice'; drawn: [ number, number, number, number ] } {

	const { hair } = person.numbers, breadth = THREE.MathUtils.lerp( FINE, BREADTH, THREE.MathUtils.smoothstep( pixel, CORNERS, 3 * CORNERS ) );
	const needed = 1.05 * hair.radius / ( breadth * pixel ) * hair.wide;
	const share = THREE.MathUtils.clamp( needed, LEAST_SHARE, 1 ), drawn = THREE.MathUtils.clamp( Math.ceil( needed ), 1, followers( person ) );
	// (the strands left out have the ground they covered given to those that stay; and the mean of so many hairs varies less
	// than one of them by the root of their number)
	const wide = hair.wide / share / drawn;
	return {
		pieces: hair.first + Math.round( ( hair.pieces - hair.first ) * share ), copies: needed < 0.5 ? 1 : drawn, bends: needed < 0.5 ? 'few' : pixel > CORNERS ? 'once' : 'twice',
		drawn: [ 1 / share, wide, 1 / Math.sqrt( Math.max( wide, 1 ) ), Math.sqrt( share ) ],
	};

}

// What a fibre of so much melanin keeps of the light that passes it, by colour (Chiang et al. 2016, "A
// Practical and Controllable Hair and Fur Model for Production Path Tracing": the pigments' absorption,
// and its fit from absorption to the colour of a mass of hair, at a radial roughness of 0.36).
const EUMELANIN: Triple = [ 0.506, 0.841, 1.653 ], PHEOMELANIN: Triple = [ 0.343, 0.733, 1.924 ];
/** a hair that lost its colour: its melanin, and how much of that is red. A few thousandths: ten times
 * as much is straw */
export const PALE = [ 0.005, 0 ] as const;
/** what one unit of pigment takes (per radius), by how much of it is red; and the units that so much melanin is */
const pigment = ( red: number, k: number ): number => ( 1 - red ) * EUMELANIN[ k ] + red * PHEOMELANIN[ k ];
export const LEAST = 1e-4;
const absorbs = ( melanin: number, red: number, k: number ): number => - Math.log( Math.max( 1 - melanin, LEAST ) ) * pigment( red, k );
export const takesOf = ( melanin: number, red: number ): Triple => [ 0, 1, 2 ].map( ( k ) => absorbs( melanin, red, k ) ) as Triple;
const massOf = ( absorption: number ): number => Math.exp( - TO_COLOUR * Math.sqrt( absorption ) );

/** The colour of a mass of hair of which a share is white: light meets both kinds in turn, so what
 * mixes is what is lost at each fibre, and a few black ones darken white hair a lot. */
function mixedColour( melanin: number, red: number, white: number ): Triple {

	const lost = ( a: number ): number => 0.9 * ( 1 - Math.exp( - 1.6 * a ) );
	return [ 0, 1, 2 ].map( ( k ) => {

		const mean = ( 1 - white ) * lost( absorbs( melanin, red, k ) ) + white * lost( absorbs( ...PALE, k ) );
		return massOf( - Math.log( Math.max( 1 - mean / 0.9, 1e-4 ) ) / 1.6 );

	} ) as Triple;

}

/** What the hair on a scalp hands back, where a mass without end would hand back `deep`: some light gets
 * through it to the scalp (Kubelka and Munk 1931's layer over a ground). Only white hair lets enough
 * through for it to show. LAYER is how thick the hair lies, by path-traced heads. */
const LAYER = 0.32, SCALP: Triple = [ 0.3, 0.21, 0.13 ];
const overScalp = ( deep: Triple ): Triple => deep.map( ( r, k ) => {

	const a = ( 1 / r + r ) / 2, b = ( 1 / r - r ) / 2, back = b / Math.tanh( b * LAYER );
	return ( 1 - SCALP[ k ] * ( a - back ) ) / ( a - SCALP[ k ] + back );

} ) as Triple;
/** What the strands of such a mass keep of the light they take out of its way: the more they hand on, the
 * deeper it gets (diffusion). */
const keeps = ( deep: number ): number => ( 1 - deep ) / ( 1 + 1.3 * deep );
/** Which hair of a head, by its own share of the pigment (0..1), lets as much light through as all of them do
 * on average: one of the paler ones, for what a hair keeps falls off steeply with its pigment. */
function typical( root: number, tip: number, red: number ): number {

	const THROUGH = 2, STEPS = 64;
	const kept = ( share: number ): number => {

		const at = THREE.MathUtils.clamp( ( 0.5 + ( share - 0.5 ) * PIGMENT.along - 0.25 ) / 0.8, 0, 1 );
		return Math.exp( - THROUGH * absorbs( THREE.MathUtils.lerp( root, tip, at ) * ( PIGMENT.least + PIGMENT.more * share ), red, 1 ) );

	};
	let sum = 0, share = 0;
	for ( let k = 0; k < STEPS; k ++ ) sum += kept( ( k + 0.5 ) / STEPS );
	while ( share < 1 && kept( share ) > sum / STEPS ) share += 1 / STEPS;
	return share;

}

/** A person's rows for their strands. */
export function hairRows( person: PersonFile ): PersonRows {

	const { hair, hue, browhue, white } = person.numbers, deep = mixedColour( hue[ 0 ], hue[ 1 ], white );
	const colour = ( c: Triple, w: number ): THREE.Vector4 => new THREE.Vector4( ...c, w );
	return {
		hairBox: new THREE.Vector4( ...hair.box.lo, hair.radius ), hairSize: new THREE.Vector4( ...hair.box.size, 1 ),
		hairDrawn: new THREE.Vector4( 1, hair.spread, 1, 1 ),
		pigment: colour( [ 0, 1, 2 ].map( ( k ) => pigment( hue[ 1 ], k ) ) as Triple, hairLobe( hue[ 3 ] ?? 0.28 ) ),
		mass: colour( overScalp( deep ), keeps( deep[ 1 ] ) ),
		// (how dark the strands are at the root and at their ends, which of them stands for all, and how many have
		// lost their colour)
		melanin: colour( [ hue[ 0 ], hue[ 2 ] || hue[ 0 ], typical( hue[ 0 ], hue[ 2 ] || hue[ 0 ], hue[ 1 ] ) ], white ),
		brow: colour( takesOf( browhue[ 0 ], browhue[ 1 ] ), 0.75 * white ),
		short: colour( takesOf( 0.84, 0.35 ), Math.min( 1.15 * white, 1 ) ),
	};

}

/** The slot a person's cloud has in the volume, its cells there and the size of one (m). */
export interface HairCloud { lo: THREE.Vector3; cells: THREE.Vector3; at: THREE.Vector3; inverseCell: number; thick: number }

/** Everybody's hair as the light sees it, a grid of cells each, side by side in one volume with an empty cell round each. */
export class CloudRoom {

	/** the cells of the volume; and in it for each how much of a ray the hair takes there and how far off the skin lies (two bytes), and from
	 * where the light round it comes to it (a direction, the longer the more it comes from one side) with how open it lies (four) */
	readonly size: Triple;
	readonly clouds: Uint8Array;
	readonly arounds: Uint8Array;
	readonly slots: HairCloud[];

	/** `room`: the cells the largest cloud has that one of them may be given later (`set`). */
	constructor( people: PersonFile[], room: Triple = [ 0, 0, 0 ] ) {

		const shapes = people.map( ( p ) => p.numbers.hair.cells.map( ( c, k ) => Math.max( c, room[ k ] ) ) ), width = shapes.reduce( ( w, s ) => w + s[ 0 ] + 1, 0 );
		this.size = [ width, Math.max( ...shapes.map( ( s ) => s[ 1 ] ) ), Math.max( ...shapes.map( ( s ) => s[ 2 ] ) ) ];
		const all = this.size.reduce( ( a, b ) => a * b );
		this.clouds = new Uint8Array( all * 2 );
		this.arounds = new Uint8Array( all * 4 );
		let x0 = 0;
		this.slots = shapes.map( ( [ w ] ) => {

			const slot = { lo: new THREE.Vector3(), cells: new THREE.Vector3(), at: new THREE.Vector3( x0, 0, 0 ), inverseCell: 1, thick: 0 };
			x0 += w + 1;
			return slot;

		} );
		people.forEach( ( p, i ) => this.set( i, p ) );

	}

	/** Gives the i-th slot a person's cloud. */
	set( i: number, person: PersonFile ): void {

		const [ w, h, d ] = person.numbers.hair.cells, x0 = this.slots[ i ].at.x, [ width, height ] = this.size;
		for ( const [ name, data, channels ] of [ [ 'cloud', this.clouds, 2 ], [ 'around', this.arounds, 4 ] ] as const ) {

			const own = person.array( name, 'uint8' );
			// (the file's cells run along the breadth first, then the height, then the depth)
			for ( let z = 0; z < d; z ++ ) for ( let y = 0; y < h; y ++ ) {

				const from = ( z * h + y ) * w * channels;
				data.set( own.subarray( from, from + w * channels ), ( ( z * height + y ) * width + x0 ) * channels );

			}

		}
		this.place( i, person );

	}

	/** Puts the i-th cloud where the person's head is. */
	place( i: number, { numbers: { hair } }: PersonFile ): void {

		const slot = this.slots[ i ];
		slot.lo.set( ...hair.lo );
		slot.cells.set( ...hair.cells );
		slot.inverseCell = 1 / hair.cell;
		slot.thick = hair.thick;

	}

}

// --- what they wear

/** the kinds of things, by the number their points hold */
export const CLOTH = 0, CORD = 1, JADE = 2, SHELL = 3, BONE = 4, WOOD = 5, FLESH = 6, PETAL = 7, KINDS = 8;

/** What each point of what is worn holds: where it lies and which way it faces; its dyes, what stands before it and how open it lies, five rows of
 * four bytes; its place on its thing (x, y, z) and on the figure (x, y); the bones it goes with, those of the skin below it, and the way out of that. */
export interface WornRows { position: Float32Array; normal: Int16Array; bytes: Uint8Array; place: Float32Array; holds: Uint32Array; below: Uint16Array; over: Int16Array; index: Uint16Array | Uint32Array }

export function wornOf( person: PersonFile ): WornRows | null {

	const { worn } = person.numbers;
	if ( worn === null ) return null;
	const style = person.array( 'wornStyle', 'uint8' ), n = style.length / 4, open = person.array( 'wornOpen', 'uint8' );
	const horizon = person.array( 'wornHorizon', 'uint8' ), low = person.has( 'wornLow' ) ? person.array( 'wornLow', 'uint8' ) : new Uint8Array( n );
	const bytes = new Uint8Array( n * 20 );
	for ( let i = 0; i < n; i ++ ) {

		const first = worn.dyes[ style[ i * 4 + 2 ] ], second = worn.dyes[ style[ i * 4 + 3 ] ], b = i * 20;
		for ( let k = 0; k < 3; k ++ ) {

			bytes[ b + k ] = Math.round( Math.sqrt( first[ k ] ) * 255 );
			bytes[ b + 4 + k ] = Math.round( Math.sqrt( second[ k ] ) * 255 );

		}
		bytes[ b + 3 ] = Math.round( style[ i * 4 ] / KINDS * 255 );
		bytes[ b + 7 ] = Math.round( style[ i * 4 + 1 ] / KINDS * 255 );
		for ( let k = 0; k < 8; k ++ ) bytes[ b + 8 + k ] = horizon[ i * 8 + k ];
		bytes[ b + 16 ] = open[ i * 2 ];
		bytes[ b + 17 ] = open[ i * 2 + 1 ];
		bytes[ b + 18 ] = low[ i ];

	}
	// (what somebody in the making wears goes whole with the first bone, and is kept off nothing: they only stand)
	const bound = person.has( 'wornHolds' ), whole = ( _: number, k: number ): number => k % 4 === 0 ? 1023 : 0;
	const rows: WornRows = {
		position: new Float32Array( n * 3 ), normal: new Int16Array( n * 4 ), bytes, place: person.array( 'wornPlace', 'float32' ),
		holds: bound ? person.array( 'wornHolds', 'uint32' ) : new Uint32Array( n * 4 ).map( whole ), below: bound ? person.array( 'wornSkin', 'uint16' ) : new Uint16Array( n * 4 ).map( whole ),
		over: bound ? person.array( 'wornOut', 'int16' ) : new Int16Array( n * 4 ).map( ( _, k ) => k % 4 < 2 ? 0 : 32767 ), index: person.array( 'wornIndex', n < 65536 ? 'uint16' : 'uint32' ),
	};
	layWornRows( rows, person );
	return rows;

}

/** Writes where the points of what is worn lie and which way they face. */
export function layWornRows( { position, normal: facing }: Pick<WornRows, 'position' | 'normal'>, person: PersonFile ): void {

	const { lo, size } = person.numbers.worn!.box, from = person.array( 'wornPosition', 'uint16' ), normal = person.array( 'wornNormal', 'int16' );
	for ( let i = 0; i < position.length / 3; i ++ ) {

		const way = unfold( normal[ i * 2 ] / 32767, normal[ i * 2 + 1 ] / 32767 );
		for ( let k = 0; k < 3; k ++ ) {

			position[ i * 3 + k ] = lo[ k ] + from[ i * 3 + k ] / 65535 * size[ k ];
			facing[ i * 4 + k ] = Math.round( way[ k ] * 32767 );

		}

	}

}
