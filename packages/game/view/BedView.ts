import * as THREE from 'three/webgpu';
import type { BuildingState } from '../sim/types.ts';
import { CULM_GREEN, CULM_OLD, LOG_PIECE, PINE_BARK, PINE_CUT, laidRod } from './Pieces.ts';
import { BOX, PropBuilder, at, buildingMaterial, hashAt } from './Props.ts';
import type { RGB } from './Props.ts';

// The bed once built: a low frame of the logs and culms it is made of, in the props' faceted style.
//
// The bed (sim/content/bed.ts) once built: what it is made of, put together plainly, in the props'
// faceted style (Props.ts), one family with the chest (ChestView.ts): two logs lie on the ground
// along its long sides as its sills, three shorter lengths of log lie across them as bearers, and a
// deck of split culms runs along its length on those, convex side up, bound to the bearers with
// dark cord as the chest's bands bind its planks. Two metres by 0.9 (BED.length, BED.width), so the
// disc it blocks (its kind's radius, 1.1 m) is its half diagonal, and its deck stands about a
// quarter of a metre above the ground (DECK). Its long side faces the island's middle (the world
// origin), so a loaded game draws it the same; its pieces vary by a hash of where it stands. It
// shares the buildings' one material (Props.ts buildingMaterial), so it builds no pipeline of its
// own when it first shows (GameView "First draws").
//
// Someone asleep in it steps up onto its deck and lies down along it (`sleeperAt`, Drawn.ts), not
// where the rules stand them beside it; a figure over its deck stands on it (`deckAbove`).

// linear albedo: the dark cord of the lashings (the chest's bands)
const CORD: RGB = [ 0.045, 0.04, 0.035 ];

const BED = { length: 2, width: 0.9 };
// the sills' and the bearers' radii (m): logs as felled, the bearers a little thinner (the log's top end)
const SILL = LOG_PIECE.r, BEARER = 0.05;
// a split culm of the deck: its radius (a culm 10 cm across, Pieces.ts) and how many lie across
const SPLIT = 0.05, STRIPS = 9;
// how far each lies down into the one below (m), so they rest on it rather than touch at a line
const SEAT = 0.015;
// the bearers' middle and the deck's foot above the ground (m), and the deck's top
const BEARER_Y = 2 * SILL + BEARER - SEAT, DECK_FOOT = BEARER_Y + BEARER - SEAT;
export const DECK = DECK_FOOT + SPLIT;
/** how far a figure lying on its back has its root (its feet's point as it stands) toward its feet
 * from the middle of its length (m): the islanders lie down to their right (the clip LieDown's end
 * lies across where they stood, the soles some 0.25 m to the root's left and the crown some 1.55 m
 * to its right) */
export const LYING_AHEAD = 0.65;
// half a culm, convex side up, along x (unit length and radius, centred, its flat side at y = 0)
const HALF = new THREE.CylinderGeometry( 1, 1, 1, 6, 1, false, 0, Math.PI ).rotateZ( Math.PI / 2 );

function bedGeometry( bed: BuildingState ): THREE.BufferGeometry {

	const b = new PropBuilder();
	const hash = ( k: number ) => hashAt( bed.x, bed.z, k );
	const tint = ( c: RGB, k: number ): RGB => {

		const f = 0.88 + 0.24 * hash( k );
		return [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];

	};

	// the sills, along the long sides, a little in from the deck's edge
	const sz = BED.width / 2 - SILL - 0.02;
	for ( const side of [ - 1, 1 ] ) laidRod( b, tint( PINE_BARK, 10 + side ), tint( PINE_CUT, 12 + side ), ( hash( 14 + side ) - 0.5 ) * 0.06, SILL, side * sz, BED.length + 0.04, SILL, 0 );
	// the bearers across them, at the ends and the middle, a little past the sills
	const by = BEARER_Y, bx = BED.length / 2 - 0.12;
	for ( const [ i, x ] of [ - bx, 0, bx ].entries() ) laidRod( b, tint( PINE_BARK, 20 + i ), tint( PINE_CUT, 25 + i ), x, by, ( hash( 30 + i ) - 0.5 ) * 0.04, BED.width + 0.1, BEARER, Math.PI / 2 + ( hash( 35 + i ) - 0.5 ) * 0.04 );
	// the deck: split culms side by side along the length, each its own green
	const dy = DECK_FOOT, pitch = BED.width / STRIPS;
	for ( let i = 0; i < STRIPS; i ++ ) {

		const t = hash( 40 + i ), c: RGB = [ CULM_GREEN[ 0 ] + ( CULM_OLD[ 0 ] - CULM_GREEN[ 0 ] ) * t, CULM_GREEN[ 1 ] + ( CULM_OLD[ 1 ] - CULM_GREEN[ 1 ] ) * t, CULM_GREEN[ 2 ] + ( CULM_OLD[ 2 ] - CULM_GREEN[ 2 ] ) * t ];
		b.add( HALF, tint( c, 50 + i ), at( ( hash( 60 + i ) - 0.5 ) * 0.05, dy, - BED.width / 2 + ( i + 0.5 ) * pitch, BED.length, SPLIT * ( 0.85 + 0.15 * hash( 70 + i ) ), pitch * 0.52 ) );

	}
	// the lashings over the deck at each bearer
	for ( const x of [ - bx, 0, bx ] ) b.add( BOX, CORD, at( x, dy + SPLIT * 0.9, 0, 0.035, 0.012, BED.width + 0.02 ) );
	return b.geometry( 'bed' );

}

/** Where a sleeper lies on a bed: the root of their lying pose on the deck, their length's middle
 * at the bed's, and the turn that lays it along the bed, the head toward the bed's -x end: they
 * stand facing across the bed and lie down to their right (Drawn.ts). */
export function sleeperAt( bed: BuildingState ): { x: number; z: number; turn: number } {

	const yaw = bedYaw( bed ), c = Math.cos( yaw ), s = Math.sin( yaw );
	// the bed's +x end in the world, toward which the feet lie
	return { x: bed.x + c * LYING_AHEAD, z: bed.z - s * LYING_AHEAD, turn: yaw };

}

/** How high above the ground a point stands on the bed: the deck's top over its deck, else 0. */
export function deckAbove( bed: BuildingState, x: number, z: number ): number {

	const yaw = bedYaw( bed ), c = Math.cos( yaw ), s = Math.sin( yaw ), dx = x - bed.x, dz = z - bed.z;
	// along the bed (its +x end at ( c, -s )) and across it
	const along = dx * c - dz * s, across = dx * s + dz * c;
	return Math.abs( along ) <= BED.length / 2 && Math.abs( across ) <= BED.width / 2 ? DECK : 0;

}

// its long side faces the island's middle, as the chest's front does
const bedYaw = ( bed: BuildingState ) => Math.atan2( - bed.x, - bed.z );

export class BedView {

	readonly mesh: THREE.Mesh;
	readonly x: number;
	readonly z: number;

	constructor( bed: BuildingState, ground: number ) {

		this.x = bed.x;
		this.z = bed.z;
		this.mesh = new THREE.Mesh( bedGeometry( bed ), buildingMaterial() );
		this.mesh.name = 'bed';
		this.mesh.position.set( bed.x, ground, bed.z );
		this.mesh.rotation.y = bedYaw( bed );
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;

	}

	dispose(): void {

		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();

	}

}
