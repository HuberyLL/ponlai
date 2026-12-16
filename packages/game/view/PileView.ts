import * as THREE from 'three/webgpu';
import { pileKind } from '../sim/piles.ts';
import type { PileState } from '../sim/types.ts';
import { BOX, LOG, PropBuilder, at, buildingMaterial, hashAt } from './Props.ts';
import type { RGB } from './Props.ts';

// Items lying on the ground: a stand-in heap of their kind in a shallow basket.
//
// Items lying on the ground (sim/piles.ts) as a stand-in heap, built in code in the props' faceted
// style (Props.ts): a piece for each of the pile's items up to the most its kind shows (PIECES), each
// layer a little smaller and turned, in a shallow woven basket as wide as the pile's half-metre
// cell, which holds it clear of the turf (a fish in the grass is not seen). A kind art has not drawn
// yet lies as tied bundles. The pieces vary by a hash of where the pile lies, so a loaded game
// draws it the same; the geometry is built again only when the number shown changes. It shares
// one material with every building and site (Props.ts buildingMaterial), with a sample among those
// the game compiles at start (GameView "First draws").

interface Piece { most: number; add( b: PropBuilder, x: number, y: number, z: number, turn: number, tone: number ): void; thick: number }

const tint = ( c: RGB, f: number ): RGB => [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];

// linear albedo: a reef fish's back and its pale belly; undyed cloth and its cord
const BACK: RGB = [ 0.07, 0.1, 0.115 ], BELLY: RGB = [ 0.24, 0.25, 0.235 ];
const CLOTH: RGB = [ 0.2, 0.16, 0.1 ], CORD: RGB = [ 0.09, 0.065, 0.04 ];

// a fish along x, 1 long, on its side: a body tapering to both ends, and the tail's fan
const BODY = new THREE.SphereGeometry( 0.5, 7, 5 ).rotateZ( Math.PI / 2 );
const TAIL = new THREE.ConeGeometry( 0.5, 1, 4 ).rotateZ( - Math.PI / 2 );
// the basket: a floor, and a wall of staves leaning out between two hoops
const WEAVE: RGB = [ 0.21, 0.15, 0.08 ], FLOOR = 0.13, RIM = 0.22, RADIUS = 0.25, STAVES = 14;
const SACK = new THREE.IcosahedronGeometry( 0.5, 1 );

const PIECES: Readonly<Record<string, Piece>> = {
	fish: { most: 12, thick: 0.045, add: ( b, x, y, z, turn, tone ) => {

		const c = Math.cos( turn ), s = Math.sin( turn ), along = ( d: number ) => [ x + c * d, z - s * d ] as const;
		b.add( BODY, tint( BACK, tone ), at( x, y + 0.026, z, 0.36, 0.055, 0.13, 0, turn ) );
		b.add( BODY, tint( BELLY, tone ), at( x - s * 0.018, y + 0.027, z - c * 0.018, 0.31, 0.057, 0.09, 0, turn ) );
		const [ tx, tz ] = along( - 0.205 );
		b.add( TAIL, tint( BACK, tone * 0.85 ), at( tx, y + 0.024, tz, 0.11, 0.022, 0.14, 0, turn ) );

	} },
};
const BUNDLE: Piece = { most: 4, thick: 0.14, add: ( b, x, y, z, turn, tone ) => {

	b.add( SACK, tint( CLOTH, tone ), at( x, y + 0.08, z, 0.24, 0.18, 0.2, 0, turn ) );
	b.add( SACK, CORD, at( x, y + 0.165, z, 0.07, 0.06, 0.07, 0, turn ) );

} };

const pieceOf = ( kind: string ): Piece => ( Object.hasOwn( PIECES, kind ) ? PIECES[ kind ] : BUNDLE );

/** How many pieces a pile shows. */
const shownOf = ( p: PileState ): number => Math.min( Object.values( p.items )[ 0 ], pieceOf( pileKind( p ) ).most );

// layers of four, then three, then two, each across the one below
function pileGeometry( p: PileState, shown: number ): THREE.BufferGeometry {

	const b = new PropBuilder(), piece = pieceOf( pileKind( p ) ), hash = ( k: number ) => hashAt( p.x, p.z, k );
	b.add( LOG, tint( WEAVE, 0.55 ), at( 0, - 0.04, 0, RADIUS * 0.92, FLOOR + 0.04, RADIUS * 0.92 ) );
	for ( let i = 0; i < STAVES; i ++ ) {

		const a = i / STAVES * 2 * Math.PI, w = 2 * Math.PI * RADIUS / STAVES, tone = 0.78 + 0.44 * hash( 200 + i );
		for ( const [ y, r ] of [ [ 0.03, 0.92 ], [ 0.1, 0.98 ], [ 0.17, 1.03 ] ] as const ) b.add( BOX, tint( WEAVE, tone * ( y === 0.1 ? 1.1 : 0.85 ) ), at( Math.sin( a ) * RADIUS * r, y, Math.cos( a ) * RADIUS * r, w * 1.04, 0.067, 0.022, 0, a ) );
		b.add( BOX, tint( WEAVE, 0.7 * tone ), at( Math.sin( a ) * RADIUS * 1.05, RIM - 0.006, Math.cos( a ) * RADIUS * 1.05, w * 1.12, 0.024, 0.036, 0, a ) );

	}
	for ( let k = 0, layer = 0; k < shown; layer ++ ) {

		const room = Math.max( 5 - layer, 1 ), n = Math.min( room, shown - k ), across = hash( 90 + layer ) * 0.6 + layer * Math.PI / 2;
		for ( let i = 0; i < n; i ++, k ++ ) {

			const off = ( i - ( n - 1 ) / 2 ) * 0.42 / room + ( hash( k ) - 0.5 ) * 0.03, along = ( hash( k + 30 ) - 0.5 ) * 0.07;
			const x = Math.cos( across ) * along + Math.sin( across ) * off, z = - Math.sin( across ) * along + Math.cos( across ) * off;
			piece.add( b, x, FLOOR + layer * piece.thick, z, across + ( hash( k + 60 ) - 0.5 ) * 0.5 + ( i % 2 ? Math.PI : 0 ), 0.8 + 0.4 * hash( k + 120 ) );

		}

	}
	return b.geometry( `pile of ${ pileKind( p ) }` );

}

export class PileView {

	readonly mesh: THREE.Mesh;
	readonly x: number;
	readonly z: number;
	private readonly kind: string;
	private shown: number;

	constructor( p: PileState, ground: number ) {

		this.x = p.x;
		this.z = p.z;
		this.kind = pileKind( p );
		this.shown = shownOf( p );
		this.mesh = new THREE.Mesh( pileGeometry( p, this.shown ), buildingMaterial() );
		this.mesh.name = 'pile';
		this.mesh.position.set( p.x, ground, p.z );
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;

	}

	/** Whether this is the pile drawn (a loaded game may have another under the same id). */
	draws( p: PileState ): boolean {

		return p.x === this.x && p.z === this.z && pileKind( p ) === this.kind;

	}

	/** The pile as it is now; true when its shape changed. */
	update( p: PileState ): boolean {

		const shown = shownOf( p );
		if ( shown === this.shown ) return false;
		this.shown = shown;
		this.mesh.geometry.dispose();
		this.mesh.geometry = pileGeometry( p, shown );
		return true;

	}

	dispose(): void {

		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();

	}

}
