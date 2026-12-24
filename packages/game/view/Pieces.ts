import * as THREE from 'three/webgpu';
import { lieOn } from '../../motion/index.ts';
import { looseStone } from '../../island/index.ts';
import { PropBuilder, at } from './Props.ts';
import type { RGB } from './Props.ts';

// Items as things on the ground: how a heap of each kind of item is laid, piece by piece.
//
// The table (PIECES) is by the simulation's item kind (sim/registry.ts ItemDef): a new item is a
// row, and a kind without one lies as tied cloth bundles. A small thing the turf would hide lies in
// a shallow woven basket that holds it up; a thing that reads on the turf by itself lies on it.
// Long things (a row's `long`) lie as a stack of poles, which the caller lays along the ground grid
// (PileView) or along a site's side (SiteView).
//
// Each piece's parts are one piece to the builder (`piece`), so a heap shared between piles keeps a
// log and its cut ends together. What varies comes from the hash the caller gives, of where the
// heap lies, so a loaded game draws it the same.
//
// Colours are linear albedo near what the things are made of on the island.

/** Its middle, the turn of its main direction, the level it lies on. */
export interface HeapAt { x: number; z: number; turn: number; y: number }

interface PieceKind {
	/** past this the heap stays as large */
	most: number;
	basket: boolean;
	/** m */
	long?: number;
	/** how many pieces its picture shows (ItemThumbs.ts), and whether they lie along the
	 * picture's diagonal, as a long thing does */
	thumb: { n: number; diagonal: boolean };
	/** `hash(k)`: its variation (0..1) */
	lay( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ): void;
}

const tint = ( c: RGB, f: number ): RGB => [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];
// from the heap's own frame (u along its main direction, v across it) to the builder's
const place = ( o: HeapAt, u: number, v: number ): [ number, number ] => {

	const c = Math.cos( o.turn ), s = Math.sin( o.turn );
	return [ o.x + c * u + s * v, o.z - s * u + c * v ];

};

// stones

// the outcrops' rock, between its dark and its pale grey
export const ROCK: RGB = [ 0.085, 0.088, 0.083 ];
// unit sized (centred, a unit across and a unit high): loose pieces of an outcrop
// (island/things/outcrop/Mesh.ts) at a middling piece's size and thickness, meshed as finely, once
// laid at its size, as the smallest pieces by their outcrops (3 cm cells), so a
// stone gathered looks in its heap as it lay by its outcrop
export const ROCKS = [ 1, 2, 3, 4 ].map( ( k ) => {

	const m = looseStone( 7919 * k, 0.36, 0.6, 0.045 );
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.BufferAttribute( m.positions, 3 ) );
	g.setAttribute( 'normal', new THREE.BufferAttribute( m.normals, 3 ) );
	g.setIndex( new THREE.BufferAttribute( m.indices, 1 ) );
	g.computeBoundingBox();
	const size = g.boundingBox!.getSize( new THREE.Vector3() );
	return g.scale( 1 / size.x, 1 / size.y, 1 / size.z );

} );
// as gathered (sim/content/gather.ts), lying on its flat side (m)
const STONE = { w: 0.22, h: 0.13 };
// in the heap's frame (m; the third number is the layer): packed round the first, each layer on the
// gaps of the one below, so any count reads as one heap
const STONE_SPOTS: readonly [ number, number, number ][] = [
	[ 0, 0, 0 ], [ 0.2, 0.02, 0 ], [ 0.09, 0.18, 0 ], [ 0.1, 0.07, 1 ],
	[ - 0.1, 0.17, 0 ], [ - 0.2, - 0.01, 0 ], [ - 0.05, 0.09, 1 ], [ - 0.1, - 0.18, 0 ],
	[ 0.11, - 0.17, 0 ], [ 0.02, - 0.09, 1 ], [ 0.02, 0.03, 1.9 ], [ 0.3, 0.17, 0 ],
];

function layStones( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ): void {

	for ( let k = 0; k < n; k ++ ) {

		const [ u, v, tier ] = STONE_SPOTS[ k ], size = 0.85 + 0.3 * hash( 10 + k );
		const [ x, z ] = place( o, u + ( hash( 20 + k ) - 0.5 ) * 0.04, v + ( hash( 30 + k ) - 0.5 ) * 0.04 );
		// a stone on others sits a little into them
		const y = o.y + tier * STONE.h * 0.62 + STONE.h * size * 0.38;
		b.add( ROCKS[ k % ROCKS.length ], tint( ROCK, 0.8 + 0.4 * hash( 40 + k ) ),
			at( x, y, z, STONE.w * size, STONE.h * size, STONE.w * size * ( 0.75 + 0.2 * hash( 50 + k ) ), ( hash( 60 + k ) - 0.5 ) * 0.5, hash( 70 + k ) * 6.3, ( hash( 80 + k ) - 0.5 ) * 0.5 ), true );

	}

}

// dry branches

// bark, and the paler wood where a branch broke
export const BARK: RGB = [ 0.18, 0.1, 0.045 ], BROKEN: RGB = [ 0.32, 0.22, 0.12 ];
// along +x from 0 to 1, unit radius
const STICK = new THREE.CylinderGeometry( 1, 1, 1, 5, 1 ).translate( 0, 0.5, 0 ).rotateZ( - Math.PI / 2 );
// as gathered (sim/content/gather.ts), m
const BRANCH = { length: 1.5, r: 0.03 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const X = new THREE.Vector3( 1, 0, 0 );

export function stick( b: PropBuilder, colour: RGB, a: THREE.Vector3, z: THREE.Vector3, r: number ): void {

	_d.subVectors( z, a );
	const length = _d.length();
	_q.setFromUnitVectors( X, _d.divideScalar( length ) );
	b.add( STICK, colour, _m.compose( a, _q, _s.set( length, r, r ) ) );

}

// A loose bundle in layers that rest on the one below; each stick bends once where its two halves
// meet, and some carry a twig.
function layBranches( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ): void {

	const per = 5;
	for ( let k = 0; k < n; k ++ ) {

		b.piece();
		const layer = Math.floor( k / per ), i = k % per, m = Math.min( per, n - layer * per );
		const length = BRANCH.length * ( 0.8 + 0.3 * hash( 300 + k ) ), r = BRANCH.r * ( 0.8 + 0.4 * hash( 310 + k ) );
		const turn = o.turn + ( hash( 320 + k ) - 0.5 ) * 0.5 + ( layer % 2 ? 0.18 : - 0.12 );
		const across = ( i - ( m - 1 ) / 2 ) * 0.085 + ( hash( 330 + k ) - 0.5 ) * 0.04, along = ( hash( 340 + k ) - 0.5 ) * 0.3;
		const [ cx, cz ] = place( o, along, across );
		const c = Math.cos( turn ), s = Math.sin( turn ), half = length / 2, y = o.y + r + layer * 1.6 * r;
		// its ends a little lower than its middle where it rests on the layer below, and one bend
		const lift = layer > 0 ? r * 0.8 : 0, bend = ( hash( 350 + k ) - 0.5 ) * 0.16;
		const bark = tint( BARK, 0.75 + 0.5 * hash( 360 + k ) );
		_a.set( cx - c * half, y - lift, cz + s * half );
		_b.set( cx + c * 0.05 * bend - s * bend * 0.4, y, cz - s * 0.05 * bend - c * bend * 0.4 );
		const end = new THREE.Vector3( cx + c * half, y - lift, cz - s * half );
		stick( b, bark, _a.clone(), _b.clone(), r );
		stick( b, bark, _b.clone(), end, r * 0.85 );
		// the broken end, paler
		b.add( STICK, tint( BROKEN, 0.8 + 0.3 * hash( 370 + k ) ), at( end.x, end.y, end.z, 0.012, r * 0.86, r * 0.86, 0, turn ) );
		// a twig off one side, every other branch
		if ( hash( 380 + k ) > 0.5 ) {

			const t = 0.25 + 0.3 * hash( 390 + k ), side = hash( 400 + k ) > 0.5 ? 1 : - 1, tw = turn + side * ( 0.5 + 0.3 * hash( 410 + k ) );
			const from = new THREE.Vector3().lerpVectors( _b, end, t );
			stick( b, bark, from, new THREE.Vector3( from.x + Math.cos( tw ) * 0.28, from.y + 0.01, from.z - Math.sin( tw ) * 0.28 ), r * 0.45 );

		}

	}

}

// logs and culms

// the pine's bark (island/things/pine/Materials.ts) with its plates and fissures about half and half,
// a little less blue: in its own colour a cut log read lilac under the open sky, where the trunk's own
// maps keep it brown; the bamboo's culm, new green and older (island/things/bamboo/Colours.ts CULM)
export const PINE_BARK: RGB = [ 0.11, 0.066, 0.032 ], PINE_CUT: RGB = [ 0.36, 0.25, 0.13 ];
export const CULM_GREEN: RGB = [ 0.068, 0.092, 0.024 ], CULM_OLD: RGB = [ 0.08, 0.088, 0.028 ];
const CULM_NODE: RGB = [ 0.1, 0.115, 0.06 ], CULM_CUT: RGB = [ 0.3, 0.27, 0.15 ];
// m: a log as felled (sim/content/fell.ts); a culm's nodes stand about three times its girth apart
// (island/things/bamboo/Draw.ts)
export const LOG_PIECE = { length: 2, r: 0.06 }, CULM_PIECE = { length: 4, r: 0.05, node: 0.4 };
const ROD = new THREE.CylinderGeometry( 1, 1, 1, 7, 1 ).rotateZ( - Math.PI / 2 );
const _u = new THREE.Vector3( 1, 0, 0 ), _y = new THREE.Vector3( 0, 1, 0 );

/** Centred at (x, y, z) along `turn` (radians about y; 0 along +x), `r` thick; the pale cut faces
 * stand a hair proud of the ends. */
export function laidRod( b: PropBuilder, colour: RGB, cut: RGB, x: number, y: number, z: number, length: number, r: number, turn: number ): void {

	const q = _q.setFromAxisAngle( _y, turn ), c = _u.set( 1, 0, 0 ).applyQuaternion( q );
	b.add( ROD, colour, _m.compose( _a.set( x, y, z ), q, _s.set( length, r, r ) ) );
	for ( const e of [ - 1, 1 ] ) b.add( ROD, cut, _m.compose( _a.set( x + c.x * e * length / 2, y, z + c.z * e * length / 2 ), q, _s.set( 0.008, r * 0.86, r * 0.86 ) ) );

}

/** As laidRod, with a culm's nodes. */
export function laidCulm( b: PropBuilder, colour: RGB, x: number, y: number, z: number, length: number, r: number, turn: number ): void {

	laidRod( b, colour, CULM_CUT, x, y, z, length, r, turn );
	const c = Math.cos( turn ), sn = Math.sin( turn ), nodes = Math.floor( length / CULM_PIECE.node );
	for ( let i = 1; i < nodes; i ++ ) {

		const u = ( i / nodes - 0.5 ) * length;
		b.add( ROD, CULM_NODE, _m.compose( _a.set( x + c * u, y, z - sn * u ), _q.setFromAxisAngle( _y, turn ), _s.set( 0.025, r * 1.07, r * 1.07 ) ), false, false );

	}

}

// Side by side along one way, in layers each on the gaps of the one below, one fewer to a layer.
// The heap's main direction is their length. n in all, `per` at the bottom, r thick.
function layRods( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt, per: number, r: number, one: ( k: number, x: number, y: number, z: number, turn: number ) => void ): void {

	for ( let k = 0, layer = 0; k < n; layer ++ ) {

		const m = Math.min( Math.max( per - layer, 1 ), n - k );
		for ( let i = 0; i < m; i ++, k ++ ) {

			b.piece();
			const across = ( i - ( m - 1 ) / 2 ) * 2.04 * r, along = ( hash( 600 + k ) - 0.5 ) * 0.16;
			const [ x, z ] = place( o, along, across );
			one( k, x, o.y + r + layer * r * Math.sqrt( 3 ), z, o.turn + ( hash( 610 + k ) - 0.5 ) * 0.05 );

		}

	}

}

const layLogs = ( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ) => layRods( b, n, hash, o, 4, LOG_PIECE.r, ( k, x, y, z, turn ) => {

	const r = LOG_PIECE.r * ( 0.9 + 0.2 * hash( 620 + k ) );
	laidRod( b, tint( PINE_BARK, 0.85 + 0.3 * hash( 630 + k ) ), tint( PINE_CUT, 0.9 + 0.2 * hash( 640 + k ) ), x, y - LOG_PIECE.r + r, z, LOG_PIECE.length, r, turn );

} );

const layCulms = ( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ) => layRods( b, n, hash, o, 5, CULM_PIECE.r, ( k, x, y, z, turn ) => {

	const t = hash( 650 + k ), c = CULM_GREEN.map( ( g, i ) => g + ( CULM_OLD[ i ] - g ) * t ) as unknown as RGB;
	laidCulm( b, tint( c, 0.9 + 0.2 * hash( 660 + k ) ), x, y, z, CULM_PIECE.length, CULM_PIECE.r * ( 0.92 + 0.16 * hash( 670 + k ) ), turn );

} );

// the coconut

// the ends of coconutColour (island/things/palm/Materials.ts)
const HUSK_GREEN: RGB = [ 0.141, 0.181, 0.023 ], HUSK_BROWN: RGB = [ 0.107, 0.053, 0.016 ];
// in its husk (m), a little three-sided
const NUT = new THREE.IcosahedronGeometry( 0.5, 0 );
const COCONUT = { l: 0.25, w: 0.2 };

function layCoconuts( b: PropBuilder, n: number, hash: ( k: number ) => number, o: HeapAt ): void {

	for ( let k = 0; k < n; k ++ ) {

		b.piece();
		const [ u, v, tier ] = STONE_SPOTS[ k ], size = 0.9 + 0.2 * hash( 740 + k );
		const [ x, z ] = place( o, u * 1.15, v * 1.15 );
		const husk = hash( 750 + k ) < 0.5 ? HUSK_GREEN : HUSK_BROWN;
		b.add( NUT, tint( husk, 0.85 + 0.3 * hash( 760 + k ) ), at( x, o.y + tier * COCONUT.w * 0.7 + COCONUT.w * size * 0.48, z, COCONUT.l * size, COCONUT.w * size, COCONUT.w * size, hash( 770 + k ) * 6.3, hash( 780 + k ) * 6.3, ( hash( 790 + k ) - 0.5 ) * 0.4 ) );

	}

}

// the table

// undyed cloth and its cord, for a kind art has not drawn yet
const CLOTH: RGB = [ 0.2, 0.16, 0.1 ], CORD: RGB = [ 0.09, 0.065, 0.04 ];
const SACK = new THREE.IcosahedronGeometry( 0.5, 1 );

const PIECES: Readonly<Record<string, PieceKind>> = {
	stone: { most: STONE_SPOTS.length, basket: false, thumb: { n: 3, diagonal: false }, lay: layStones },
	branch: { most: 15, basket: false, thumb: { n: 6, diagonal: true }, lay: layBranches },
	log: { most: 10, basket: false, long: LOG_PIECE.length, thumb: { n: 7, diagonal: true }, lay: layLogs },
	culm: { most: 15, basket: false, long: CULM_PIECE.length, thumb: { n: 9, diagonal: true }, lay: layCulms },
	coconut: { most: STONE_SPOTS.length, basket: false, thumb: { n: 2, diagonal: false }, lay: layCoconuts },
};

const BUNDLE: PieceKind = { most: 4, basket: true, thumb: { n: 1, diagonal: false }, lay: ( b, n, hash, o ) => {

	for ( let k = 0; k < n; k ++ ) {

		const [ x, z ] = place( o, ( k % 2 - 0.5 ) * 0.2, ( Math.floor( k / 2 ) - 0.5 ) * 0.2 ), tone = 0.8 + 0.4 * hash( k );
		b.add( SACK, tint( CLOTH, tone ), at( x, o.y + 0.08, z, 0.24, 0.18, 0.2, 0, o.turn + hash( k + 60 ) ) );
		b.add( SACK, CORD, at( x, o.y + 0.165, z, 0.07, 0.06, 0.07, 0, o.turn ) );

	}

} };

const pieceOf = ( kind: string ): PieceKind => ( Object.hasOwn( PIECES, kind ) ? PIECES[ kind ] : BUNDLE );

/** Else it lies, and its picture shows, as cloth bundles. */
export const hasPiece = ( kind: string ): boolean => Object.hasOwn( PIECES, kind );

export const shownOf = ( kind: string, n: number ): number => Math.min( n, pieceOf( kind ).most );

/** In metres; 0 for a short one. */
export const lengthOf = ( kind: string ): number => pieceOf( kind ).long ?? 0;

export const inBasket = ( kind: string ): boolean => pieceOf( kind ).basket;

const _lies = new Float64Array( 2 );

/** What brings a kind's heap from level ground at height 0 to where it lies on the ground (world). A heap
 * of long things lies along the ground's rise, as one of them does in the hands that lay it there
 * (motion/Hands.ts); any other stands level. */
export function lieHeap( kind: string, { x, z, turn }: HeapAt, ground: ( x: number, z: number ) => number ): THREE.Matrix4 {

	const way = turn + Math.PI / 2;
	lieOn( ground, x, z, way, lengthOf( kind ) / 2, _lies );
	const lies = new THREE.Matrix4().makeRotationAxis( new THREE.Vector3( Math.cos( way ), 0, - Math.sin( way ) ), - _lies[ 1 ] );
	return lies.setPosition( x, _lies[ 0 ], z ).multiply( new THREE.Matrix4().makeTranslation( - x, 0, - z ) );

}

/** `shown` pieces: shownOf. */
export function layHeap( b: PropBuilder, kind: string, shown: number, hash: ( k: number ) => number, o: HeapAt ): void {

	pieceOf( kind ).lay( b, shown, hash, o );

}

// the turn that lays a heap's length along the picture's diagonal, rising to the right
// (ItemThumbs.ts views it from 35° above: tan(turn) = tan(40°) / sin(35°)), and a heap's own turn
// otherwise
const DIAGONAL = Math.atan( Math.tan( 40 * Math.PI / 180 ) / Math.sin( 35 * Math.PI / 180 ) ), ASKEW = 0.6;
// a fixed variation: a kind's picture is the same everywhere
const THUMB_HASH = ( k: number ) => ( k * 0.618034 + 0.31 ) % 1;

/** At the origin, on the ground. */
export function layThumb( b: PropBuilder, kind: string ): void {

	const p = pieceOf( kind );
	p.lay( b, p.thumb.n, THUMB_HASH, { x: 0, z: 0, turn: p.thumb.diagonal ? DIAGONAL : ASKEW, y: 0 } );

}
