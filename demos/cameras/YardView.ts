// What the yard (yard.ts) looks like: its shapes as the world draws them, and the ones that open where a view sees
// through them.
//
// Every surface carries thin lines a metre apart, so how the view moves over it can be read. A wall that
// stands between the camera and its subject fades down to a stub, as a cut-away house in a game does, and
// a roof or a crown fades away; their shadows stay, so the light on the ground does not change with the
// view.
import * as THREE from 'three/webgpu';
import type { Kit } from '../../packages/render/detail/index.ts';
import { Ruled, Shapes, type High, type OpenWorld, type PlainPart, type PlainSolid, type Shape, type Shown } from '../../packages/world/index.ts';
import { BUILT, LEAVES, type Vec3 } from '../../packages/camera/index.ts';
import { shapeOf } from '../stage/seen.ts';
import { CROWNS, LEVEL, REACH, ROCK, SOLIDS, groundHeight, rock, type Solid } from './yard.ts';

type Triple = readonly [ number, number, number ];
/** linear colours */
const COLOURS: Record<string, Triple> = {
	rock: [ 0.2, 0.19, 0.17 ], wall: [ 0.42, 0.36, 0.27 ], roof: [ 0.3, 0.12, 0.07 ], post: [ 0.22, 0.13, 0.07 ], beam: [ 0.22, 0.13, 0.07 ],
	step: [ 0.34, 0.32, 0.29 ], terrace: [ 0.34, 0.32, 0.29 ], trunk: [ 0.13, 0.09, 0.06 ], crown: [ 0.07, 0.15, 0.04 ],
};
const ROUGH = 0.9;
// what is left of a wall that opens (m), and how long it takes to fade (s)
const STUB = 0.5, FADE = 0.12;
/** how strong the lines on the shapes are, and on the ground, and how far from the middle these go (m) */
const LINES = 1, GROUND_LINES = 0.42, RULED = 72;
/** over how much of its edge the yard's ground comes down to the land around it (m) */
const EDGE = 12;

/** The yard's ground, level where the land around it begins. */
export const ground: High = ( x, z ) => { const t = Math.min( 1, Math.max( 0, ( REACH - Math.hypot( x, z ) ) / EDGE ) ); return LEVEL + ( groundHeight( x, z ) - LEVEL ) * t * t * ( 3 - 2 * t ); };

// The rock's surface: one vertex in each cell that it passes through, in the middle of where it crosses
// the cell's edges (surface nets: S. Gibson, 1998).
function rockShape( cell = 0.4 ): Shape {

	const { low, high } = ROCK, nx = Math.ceil( ( high.x - low.x ) / cell ), ny = Math.ceil( ( high.y - low.y ) / cell ), nz = Math.ceil( ( high.z - low.z ) / cell );
	const place = ( i: number, j: number, k: number ): Vec3 => ( { x: low.x + i * cell, y: low.y + j * cell, z: low.z + k * cell } );
	const id = ( i: number, j: number, k: number ) => ( k * ( ny + 1 ) + j ) * ( nx + 1 ) + i, values = new Float32Array( ( nx + 1 ) * ( ny + 1 ) * ( nz + 1 ) ), cells = new Int32Array( values.length ).fill( - 1 );
	for ( let k = 0; k <= nz; k ++ ) for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) values[ id( i, j, k ) ] = rock( place( i, j, k ) );
	const position: number[] = [], normal: number[] = [], index: number[] = [];
	for ( let k = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let count = 0, x = 0, y = 0, z = 0;
		for ( let a = 0; a < 8; a ++ ) for ( const b of [ a | 1, a | 2, a | 4 ] ) {

			if ( b === a ) continue;
			const va = values[ id( i + ( a & 1 ), j + ( a >> 1 & 1 ), k + ( a >> 2 ) ) ], vb = values[ id( i + ( b & 1 ), j + ( b >> 1 & 1 ), k + ( b >> 2 ) ) ];
			if ( va < 0 === vb < 0 ) continue;
			const t = va / ( va - vb );
			x += ( a & 1 ) + ( ( b & 1 ) - ( a & 1 ) ) * t;
			y += ( a >> 1 & 1 ) + ( ( b >> 1 & 1 ) - ( a >> 1 & 1 ) ) * t;
			z += ( a >> 2 ) + ( ( b >> 2 ) - ( a >> 2 ) ) * t;
			count ++;

		}
		if ( ! count ) continue;
		cells[ id( i, j, k ) ] = position.length / 3;
		const p = place( i + x / count, j + y / count, k + z / count ), e = 0.05;
		const v = new THREE.Vector3( rock( { ...p, x: p.x + e } ) - rock( { ...p, x: p.x - e } ), rock( { ...p, y: p.y + e } ) - rock( { ...p, y: p.y - e } ), rock( { ...p, z: p.z + e } ) - rock( { ...p, z: p.z - e } ) ).normalize();
		position.push( p.x, p.y, p.z );
		normal.push( v.x, v.y, v.z );

	}
	// a face for each edge the surface crosses, between the four cells round it
	const quad = ( a: number, b: number, c: number, d: number, flip: boolean ) => {

		if ( Math.min( a, b, c, d ) >= 0 ) index.push( ...( flip ? [ a, c, b, a, d, c ] : [ a, b, c, a, c, d ] ) );

	};
	for ( let k = 1; k < nz; k ++ ) for ( let j = 1; j < ny; j ++ ) for ( let i = 1; i < nx; i ++ ) {

		const v = values[ id( i, j, k ) ] < 0;
		if ( v !== values[ id( i + 1, j, k ) ] < 0 ) quad( cells[ id( i, j - 1, k - 1 ) ], cells[ id( i, j, k - 1 ) ], cells[ id( i, j, k ) ], cells[ id( i, j - 1, k ) ], ! v );
		if ( v !== values[ id( i, j + 1, k ) ] < 0 ) quad( cells[ id( i - 1, j, k - 1 ) ], cells[ id( i - 1, j, k ) ], cells[ id( i, j, k ) ], cells[ id( i, j, k - 1 ) ], ! v );
		if ( v !== values[ id( i, j, k + 1 ) ] < 0 ) quad( cells[ id( i - 1, j - 1, k ) ], cells[ id( i, j - 1, k ) ], cells[ id( i, j, k ) ], cells[ id( i - 1, j, k ) ], ! v );

	}
	return { places: Float32Array.from( position ), faces: Float32Array.from( normal ), index: Uint32Array.from( index ) };

}

/** its shape, turned as it stands, about where it is */
function shaped( s: Solid ): Shape {

	if ( s.kind === 'box' ) return shapeOf( new THREE.BoxGeometry( s.size.x, s.size.y, s.size.z ).rotateY( s.turn ) );
	if ( s.kind === 'post' ) return shapeOf( new THREE.CylinderGeometry( s.radius, s.radius, s.height, 20 ).translate( 0, s.height / 2, 0 ) );
	return shapeOf( new THREE.IcosahedronGeometry( s.radius, 4 ) );

}

const ALL: readonly Solid[] = [ ...SOLIDS, ...CROWNS ], opens = ( { of }: Solid ): boolean => of === 'wall' || of === 'roof' || of === 'beam' || of === 'crown';

/** so far under what is seen of the rock lies what the light knows of it, metres: that has fewer corners from afar, and would else shade the seen one in patches where the sun grazes it */
const UNDER = 0.12;
const under = ( { places, faces, index }: Shape ): Shape => ( { places: places.map( ( v, i ) => v - faces[ i ] * UNDER ), faces, index } );

/** What stands in the yard, for the light to know ( packages/world/plain ), its shade with it. */
export function yardSolids(): PlainSolid[] {

	return [ { shape: under( rockShape() ), at: [ 0, 0, 0 ], colour: COLOURS.rock, rough: ROUGH }, ...ALL.map( ( s ): PlainSolid => ( { shape: shaped( s ), at: [ s.at.x, s.at.y, s.at.z ], colour: COLOURS[ s.of ], rough: ROUGH } ) ) ];

}

// a solid that a view may see through
interface Opening { solid: Solid; kind: number; shown: Shown }

export class YardView {

	private readonly openings: Opening[] = [];

	/** `solids`: what the world was made with. */
	constructor( kit: Kit, world: OpenWorld, solids: readonly PlainSolid[] ) {

		const parts: { part: PlainPart; at: PlainSolid[ 'at' ]; solid?: Solid }[] = solids.map( ( { shape, at, colour, rough }, k ) => ( { part: { shape: k ? shape : rockShape(), colour, rough, lines: LINES }, at, ...( k && opens( ALL[ k - 1 ] ) ? { solid: ALL[ k - 1 ] } : {} ) } ) );
		for ( const s of ALL ) {

			if ( s.kind !== 'box' || s.of !== 'wall' || s.at.y - s.size.y / 2 > LEVEL ) continue;
			// (a hair inside the wall, so the two do not fight for the same pixels)
			const foot = s.at.y - s.size.y / 2, height = Math.min( LEVEL + STUB - foot, s.size.y ) - 0.01;
			parts.push( { part: { shape: shapeOf( new THREE.BoxGeometry( s.size.x - 0.01, height, s.size.z - 0.01 ).rotateY( s.turn ) ), colour: COLOURS.wall, rough: ROUGH, lines: LINES }, at: [ s.at.x, foot + height / 2, s.at.z ] } );

		}
		const shapes = new Shapes( kit, parts.map( ( { part } ) => part ), world.around );
		parts.forEach( ( { at, solid }, k ) => {

			const shown = shapes.shown[ k ];
			shown.matrix.set( at, 12 );
			if ( solid ) this.openings.push( { solid, kind: solid.of === 'crown' ? LEAVES : BUILT, shown } );

		} );
		world.guests.push( new Ruled( kit, ground, { reach: RULED, strong: GROUND_LINES } ), shapes );

	}

	/** Opens what stands between the camera and what it looks at, of the kinds it sees through. */
	open( from: Readonly<Vec3>, to: Readonly<Vec3>, through: number, dt: number ): void {

		for ( const { solid, kind, shown } of this.openings ) {

			const goal = through & kind && between( solid, from, to ) ? 0 : 1, way = goal - shown.whole;
			shown.whole = Math.abs( way ) < 0.01 ? goal : shown.whole + way * ( 1 - Math.exp( - dt / FADE ) );

		}

	}

	/** Has everything as it will be at rest. */
	settle( from: Readonly<Vec3>, to: Readonly<Vec3>, through: number ): void { this.open( from, to, through, 1e3 ); }

}

// how near the line of sight a thing may come before it opens (m)
const CLEAR = 0.7;

function between( s: Solid, from: Readonly<Vec3>, to: Readonly<Vec3> ): boolean {

	// the line in the solid's own axes, against its box grown by CLEAR (the slab test)
	const turn = s.kind === 'box' ? s.turn : 0, c = Math.cos( turn ), i = Math.sin( turn ), own = ( p: Readonly<Vec3> ) => {

		const x = p.x - s.at.x, z = p.z - s.at.z;
		return [ x * c - z * i, p.y - s.at.y - ( s.kind === 'post' ? s.height / 2 : 0 ), x * i + z * c ];

	};
	const half = s.kind === 'box' ? [ s.size.x / 2, s.size.y / 2, s.size.z / 2 ] : s.kind === 'post' ? [ s.radius, s.height / 2, s.radius ] : [ s.radius, s.radius, s.radius ];
	const a = own( from ), b = own( to );
	let enter = 0, leave = 1;
	for ( let k = 0; k < 3; k ++ ) {

		const d = b[ k ] - a[ k ], h = half[ k ] + CLEAR;
		if ( Math.abs( d ) < 1e-9 ) { if ( Math.abs( a[ k ] ) > h ) return false; continue; }
		const t0 = ( - Math.sign( d ) * h - a[ k ] ) / d, t1 = ( Math.sign( d ) * h - a[ k ] ) / d;
		enter = Math.max( enter, t0 );
		leave = Math.min( leave, t1 );

	}
	return enter < leave && enter < 1;

}
