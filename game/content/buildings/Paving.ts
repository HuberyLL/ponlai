// Floors of stones that were never squared: each has as many corners as the stone gave it and is fitted to its
// neighbours, as the hard dark stone of a road is. And floors of so small stones that they make a drawing.
//
// The stones are the cells about points strewn evenly over the floor; what comes to its edge is cut there.
import type { MasonryBlock as Block, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import type { Floor } from '../../../packages/render/building.ts';
import { block, cutBlock, from, jog } from './Laying.ts';

/** `size`: how far from the middle of one stone to the next, metres; `strays`: how unevenly they lie; `worn`: how much a stone's edges lie under its middle, so that each is a low cushion. */
export interface CellKit { as: 'cells'; name: string; stone: Block; bed: Block; size: number; strays: number; joint: number; back: number; thick: number; variants?: number }
const clip = ( line: readonly Point[], n: Point, far: number ): Point[] => line.flatMap( ( p, i ): Point[] => { const q = line[ ( i + 1 ) % line.length ], a = p[ 0 ] * n[ 0 ] + p[ 1 ] * n[ 1 ] - far, b = q[ 0 ] * n[ 0 ] + q[ 1 ] * n[ 1 ] - far, out: Point[] = a <= 0 ? [ p ] : []; if ( a < 0 !== b < 0 && Math.abs( a - b ) > 1e-9 ) { const t = a / ( a - b ); out.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ] ); } return out; } );

/** Paves an outline that turns by itself; its first side is the way the rows of points run. */
export function celled( s: Structure, { corners, top }: Pick<Floor, 'corners' | 'top'>, { name, stone, bed, size, strays, joint, back, thick }: CellKit ): void {

	const xs = corners.map( ( c ) => c[ 0 ] ), zs = corners.map( ( c ) => c[ 1 ] ), x0 = Math.min( ...xs ), z0 = Math.min( ...zs ), nx = Math.ceil( ( Math.max( ...xs ) - x0 ) / size ) + 2, nz = Math.ceil( ( Math.max( ...zs ) - z0 ) / size / 0.87 ) + 2, at: Point[] = [], area = corners.reduce( ( t, p, i ) => { const q = corners[ ( i + 1 ) % corners.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ), hand = Math.sign( area );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) at.push( [ x0 + ( i - 0.5 + ( j % 2 ) / 2 ) * size + jog( s, strays * size ), z0 + ( j - 0.5 ) * 0.87 * size + jog( s, strays * size ) ] );
	for ( let k = 0; k < at.length; k ++ ) {

		const [ x, z ] = at[ k ], row = Math.floor( k / nx ), col = k % nx;
		let line: Point[] = [ [ - size, - size ], [ size, - size ], [ size, size ], [ - size, size ] ];
		for ( let j = Math.max( 0, row - 2 ); j <= Math.min( nz - 1, row + 2 ); j ++ ) for ( let i = Math.max( 0, col - 2 ); i <= Math.min( nx - 1, col + 2 ); i ++ ) { const q = at[ j * nx + i ], dx = q[ 0 ] - x, dz = q[ 1 ] - z, l = Math.hypot( dx, dz ); if ( l > 1e-6 ) line = clip( line, [ dx / l, dz / l ], l / 2 - joint / 2 ); }
		corners.forEach( ( p, i ) => { const q = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, n: Point = [ hand * ( q[ 1 ] - p[ 1 ] ) / l, - hand * ( q[ 0 ] - p[ 0 ] ) / l ]; line = clip( line, n, ( p[ 0 ] - x ) * n[ 0 ] + ( p[ 1 ] - z ) * n[ 1 ] - joint / 2 ); } );
		// ( corners that nearly meet are one )
		line = line.filter( ( p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 0.12 * size; } );
		if ( line.length < 3 ) continue;
		const wide = Math.max( ...line.map( ( p ) => p[ 0 ] ) ) - Math.min( ...line.map( ( p ) => p[ 0 ] ) ), deep = Math.max( ...line.map( ( p ) => p[ 1 ] ) ) - Math.min( ...line.map( ( p ) => p[ 1 ] ) );
		if ( wide < 0.25 * size || deep < 0.25 * size ) continue;
		const turned = line.map( ( [ a, b ] ): Point => [ Math.round( 100 * a ) / 100, - Math.round( 100 * b ) / 100 ] ).reverse();
		s.place( cutBlock( s, name, { ...stone, size: [ size, thick, size ] }, turned, thick, 1 ), [ x, top - thick / 2 + jog( s, 0.004 ), z ], [ 1, 0, 0 ], [ 0, 0, - 1 ], { older: jog( s, 0.2 ) } );

	}
	// ( what lies between them )
	const ring = corners.map( ( [ a, b ] ): Point => [ a, - b ] ), line = hand > 0 ? [ ...ring ].reverse() : ring, mid: Vec = [ 0, top - back - 0.03, 0 ];
	s.place( cutBlock( s, `${ name } bed`, bed, line, 0.06, 1 ), from( mid, [ 0, 1, 0 ], 0 ), [ 1, 0, 0 ], [ 0, 0, - 1 ] );

}

/** Lays cubes no larger than a finger's end over a floor `wide` along x and `deep`, each of the stone the drawing says for its place, in rows that are never quite straight. */
export function tessellated( s: Structure, [ wide, deep ]: readonly [ number, number ], top: number, { stones, bed, size, joint, of }: { stones: readonly Block[]; bed: Block; size: number; joint: number; of: ( x: number, z: number ) => number } ): void {

	const pitch = size + joint, nx = Math.floor( wide / pitch ), nz = Math.floor( deep / pitch ), high = stones[ 0 ].size[ 1 ];
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = ( i - ( nx - 1 ) / 2 ) * pitch, z = ( j - ( nz - 1 ) / 2 ) * pitch, k = of( x, z ), waves = 0.0012 * Math.sin( 9 * x + 1.7 * j ) + 0.001 * Math.sin( 4 * x );
		s.place( block( s, `cube ${ k }`, { ...stones[ k ], size: [ size, high, size ] }, 9 ), [ x + jog( s, 0.0007 ), top - high / 2 + jog( s, 0.0005 ), z + waves ], [ 1, jog( s, 0.02 ), jog( s, 0.07 ) ], [ jog( s, 0.02 ), 1, 0 ], { older: jog( s, 0.3 ) } );

	}
	s.place( cutBlock( s, 'cube bed', bed, [ [ - wide / 2, - deep / 2 ], [ wide / 2, - deep / 2 ], [ wide / 2, deep / 2 ], [ - wide / 2, deep / 2 ] ], 0.03, 1 ), [ 0, top - 0.0022 - 0.015, 0 ], [ 1, 0, 0 ], [ 0, 0, - 1 ] );

}
