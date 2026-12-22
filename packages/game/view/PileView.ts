import * as THREE from 'three/webgpu';
import { pileKind } from '../sim/piles.ts';
import type { PileState } from '../sim/types.ts';
import { inBasket, layHeap, lengthOf, shownOf } from './Pieces.ts';
import { BOX, LOG, PropBuilder, at, buildingMaterial, hashAt } from './Props.ts';
import type { RGB } from './Props.ts';

// Items lying on the ground: a heap of their kind, in a shallow basket where the turf would hide it.
//
// Items lying on the ground (sim/piles.ts) as a heap of their kind (Pieces.ts: a piece for each of
// the pile's items up to the most its kind shows), on the turf, or for a kind the turf would hide
// (one art has not drawn yet, as tied bundles) in a shallow woven basket as wide as the pile's half-metre cell, which holds it clear of
// the grass. A pile holds what its cell holds (sim/piles.ts `PILE_CAPACITY`), so what was dropped
// at once lies in piles side by side: piles of one kind on the turf that touch are drawn as one
// heap (`groupPiles`), laid at their middle for their count together, each pile drawing the pieces
// nearest its own cell, so the heap reads as one and each pile still lights alone when pointed at.
// A heap of long things (logs, culms: Pieces.ts `lengthOf`) lies along a line of the ground grid
// (`gridTurn`): it reaches past its own cells, and slanting it would cross more of the cells round.
// The pieces vary by a hash of where the group's first pile lies, so a loaded game draws it the
// same; the geometry is built again only when its group or a count in it changes. It shares one
// material with every building and site (Props.ts buildingMaterial), with a sample among those the
// game compiles at start (GameView "First draws").

// the basket: a floor, and a wall of staves leaning out between two hoops
const WEAVE: RGB = [ 0.21, 0.15, 0.08 ], FLOOR = 0.13, RIM = 0.22, RADIUS = 0.25, STAVES = 14;
const tint = ( c: RGB, f: number ): RGB => [ c[ 0 ] * f, c[ 1 ] * f, c[ 2 ] * f ];

// piles whose cells touch (centres a cell apart, diagonals too)
const TOUCH = 0.5 * 1.01;
const countOf = ( p: PileState ): number => Object.values( p.items )[ 0 ] ?? 0;

/** The piles drawn as one heap with each pile: those of its kind on the turf whose cells touch it,
 * or touch one that does; by id, each with the group it is in (a basket's kind: itself alone). */
export function groupPiles( piles: readonly PileState[] ): Map<string, PileState[]> {

	const groups = new Map<string, PileState[]>();
	for ( const p of piles ) {

		if ( groups.has( p.id ) ) continue;
		const kind = pileKind( p ), group = [ p ];
		groups.set( p.id, group );
		if ( inBasket( kind ) ) continue;
		for ( let i = 0; i < group.length; i ++ ) for ( const q of piles ) {

			if ( groups.has( q.id ) || pileKind( q ) !== kind || Math.abs( q.x - group[ i ].x ) > TOUCH || Math.abs( q.z - group[ i ].z ) > TOUCH ) continue;
			group.push( q );
			groups.set( q.id, group );

		}
		// (in an order of where they lie, so a loaded game's group lays the same)
		group.sort( ( a, b ) => a.x - b.x || a.z - b.z );

	}
	return groups;

}

// what a pile's drawing depends on: its group, by place and count
const keyOf = ( group: readonly PileState[] ): string => group.map( ( q ) => `${ q.x },${ q.z }:${ countOf( q ) }` ).join( ';' );

// A builder that keeps only the pieces nearest a pile's own cell among its group's.
class ShareBuilder extends PropBuilder {

	private readonly p: PileState;
	private readonly group: readonly PileState[];

	constructor( p: PileState, group: readonly PileState[] ) {

		super();
		this.p = p;
		this.group = group;

	}

	// whether the piece being laid is this pile's: decided by its first part, kept for its others
	private mine: boolean | null = null;

	override piece(): void {

		this.mine = null;

	}

	override add( source: THREE.BufferGeometry, colour: RGB, matrix: THREE.Matrix4, smooth = false, shades = true ): void {

		if ( this.mine === null ) {

			const x = this.p.x + matrix.elements[ 12 ], z = this.p.z + matrix.elements[ 14 ];
			const d = ( q: PileState ) => Math.hypot( q.x - x, q.z - z );
			this.mine = this.group.every( ( q ) => q === this.p || d( this.p ) < d( q ) || ( d( this.p ) === d( q ) && this.p.id < q.id ) );

		}
		if ( this.mine ) super.add( source, colour, matrix, smooth, shades );
		else if ( shades ) this.occlude( source, matrix );

	}

}

// A long thing's heap lies along a line of the ground grid, the way its piles spread further (either
// way where they spread alike, by the hash), so it runs over its own cells and as few others as it
// can instead of slanting across the cells round it, and a turn of a few degrees keeps it from
// reading as ruled.
function gridTurn( group: readonly PileState[], hash: ( k: number ) => number ): number {

	const spread = ( f: ( q: PileState ) => number ) => Math.max( ...group.map( f ) ) - Math.min( ...group.map( f ) );
	const dx = spread( ( q ) => q.x ), dz = spread( ( q ) => q.z );
	const along = dx > dz || ( dx === dz && hash( 2 ) < 0.5 ) ? 0 : Math.PI / 2;
	return along + ( hash( 3 ) - 0.5 ) * 0.08;

}

// its share of its group's heap, in a basket where its kind lies in one
function pileGeometry( p: PileState, group: readonly PileState[] ): THREE.BufferGeometry {

	const first = group[ 0 ], kind = pileKind( p ), hash = ( k: number ) => hashAt( first.x, first.z, k ), basket = inBasket( kind );
	const b = group.length > 1 ? new ShareBuilder( p, group ) : new PropBuilder();
	if ( basket ) {

		b.add( LOG, tint( WEAVE, 0.55 ), at( 0, - 0.04, 0, RADIUS * 0.92, FLOOR + 0.04, RADIUS * 0.92 ) );
		for ( let i = 0; i < STAVES; i ++ ) {

			const a = i / STAVES * 2 * Math.PI, w = 2 * Math.PI * RADIUS / STAVES, tone = 0.78 + 0.44 * hash( 200 + i );
			for ( const [ y, r ] of [ [ 0.03, 0.92 ], [ 0.1, 0.98 ], [ 0.17, 1.03 ] ] as const ) b.add( BOX, tint( WEAVE, tone * ( y === 0.1 ? 1.1 : 0.85 ) ), at( Math.sin( a ) * RADIUS * r, y, Math.cos( a ) * RADIUS * r, w * 1.04, 0.067, 0.022, 0, a ) );
			b.add( BOX, tint( WEAVE, 0.7 * tone ), at( Math.sin( a ) * RADIUS * 1.05, RIM - 0.006, Math.cos( a ) * RADIUS * 1.05, w * 1.12, 0.024, 0.036, 0, a ) );

		}

	}
	const n = group.reduce( ( sum, q ) => sum + countOf( q ), 0 );
	const x = group.reduce( ( sum, q ) => sum + q.x, 0 ) / group.length - p.x, z = group.reduce( ( sum, q ) => sum + q.z, 0 ) / group.length - p.z;
	layHeap( b, kind, shownOf( kind, n ), hash, { x, z, turn: lengthOf( kind ) > 0 ? gridTurn( group, hash ) : hash( 1 ) * 2 * Math.PI, y: basket ? FLOOR : 0 } );
	return b.geometry( `pile of ${ kind }` );

}

export class PileView {

	readonly mesh: THREE.Mesh;
	readonly x: number;
	readonly z: number;
	private readonly kind: string;
	private key: string;

	constructor( p: PileState, ground: number, group: readonly PileState[] = [ p ] ) {

		this.x = p.x;
		this.z = p.z;
		this.kind = pileKind( p );
		this.key = keyOf( group );
		this.mesh = new THREE.Mesh( pileGeometry( p, group ), buildingMaterial() );
		this.mesh.name = 'pile';
		this.mesh.position.set( p.x, ground, p.z );
		this.mesh.castShadow = true;
		this.mesh.receiveShadow = true;
		this.show();

	}

	// a pile whose whole share of its group's heap fell to its neighbours has nothing to draw
	private show(): void {

		this.mesh.visible = this.mesh.geometry.getAttribute( 'position' ).count > 0;

	}

	/** Whether this is the pile drawn (a loaded game may have another under the same id). */
	draws( p: PileState ): boolean {

		return p.x === this.x && p.z === this.z && pileKind( p ) === this.kind;

	}

	/** The pile as it is now, in its group as it is now (groupPiles); true when its shape changed. */
	update( p: PileState, group: readonly PileState[] ): boolean {

		const key = keyOf( group );
		if ( key === this.key ) return false;
		this.key = key;
		this.mesh.geometry.dispose();
		this.mesh.geometry = pileGeometry( p, group );
		this.show();
		return true;

	}

	dispose(): void {

		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();

	}

}
