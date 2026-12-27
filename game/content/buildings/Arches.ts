// Mouldings along an arch: the orders of a doorway, the hood over it, the frame of a window, the ribs of a
// vault. One section is drawn along the arch and down both sides of what it spans, in stones of a length
// that can be lifted, whatever the arch's shape. ( the shapes: plan/Arches.ts )
//
// A section is given from the arch's own line: how far toward who looks, and how far away from the opening.
import type { Carved, Placed, Point, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Arc, type Arch, arcsOf } from '../../../packages/render/building.ts';
import { Y, carved, from, jog } from './Laying.ts';

export type Moulding = { stone: Omit<Carved, 'form'>; /** closed, toward who looks and away from the opening */ section: readonly Point[]; /** a stone's length, metres, and the joint between two */ long: number; joint?: number; variants?: number };
/** Where an arch stands: the place under its crown at the height where it springs, the way along the wall, the way toward who looks. */
export interface Stand { at: Vec; way: Vec; out: Vec }

const crossed = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** A box that takes away whatever lies beyond a plane through `at` whose far side is `n`'s. */
const beyond = ( at: Vec, n: Vec, size = 2 ): Placed => ( { form: { kind: 'box', size: [ size, size, size ] }, at: [ at[ 0 ] + n[ 0 ] * size / 2, at[ 1 ] + n[ 1 ] * size / 2, at[ 2 ] + n[ 2 ] * size / 2 ], turn: [ - Math.asin( Math.max( - 1, Math.min( 1, n[ 1 ] ) ) ), Math.atan2( n[ 0 ], n[ 2 ] ), 0 ], less: true, soft: 0.001 } );

/** Lays a moulding over an arch, `out` metres outside its own line. `halves`: which of its halves, the right one ( 1 ) or the left ( - 1 ); `from`: how much of each is left out at its foot, and at its crown, metres. */
export function mouldedArch( s: Structure, name: string, { stone, section, long, joint = 0.004, variants = 3 }: Moulding, { at, way, out: front }: Stand, arcs: readonly Arc[], { out = 0, halves = [ 1, - 1 ], free = [ 0, 0 ], round = false }: { out?: number; halves?: readonly ( 1 | - 1 )[]; free?: readonly [ number, number ]; round?: boolean } = {} ): void {

	const most = Math.max( ...section.map( ( p ) => p[ 1 ] ) );
	arcs.forEach( ( { at: middle, r, from: a0, to: a1, side }, k ) => {

		const last = k === arcs.length - 1, w = Math.sign( a1 - a0 ), pointed = last && side > 0 && Math.abs( middle[ 0 ] ) > 1e-3 && ! free[ 1 ], start = a0 + w * ( k ? 0 : free[ 0 ] / r ), end = a1 - w * ( last ? free[ 1 ] / r : 0 ), whole = Math.abs( end - start ), n = Math.max( 1, Math.round( whole * r / long ) ), each = whole / n;
		const line = section.map( ( [ z, y ] ): Point => [ tidy( z ), tidy( r + side * ( out + y ) ) ] );
		for ( const e of halves ) for ( const down of round ? [ 1, - 1 ] : [ 1 ] ) for ( let i = 0; i < n; i ++ ) {

			// (where two halves meet in a point the last stone goes on to the middle and is cut upright there)
			const tip = pointed && i === n - 1, further = tip ? Math.max( 0, Math.acos( Math.max( - 1, Math.min( 1, - middle[ 0 ] / ( r + out + most ) ) ) ) - a1 ) : 0, angle = start + w * ( ( i + 0.5 ) * each + further / 2 ), arc = Math.round( ( each + further - joint / r ) * 1e4 ) / 1e4;
			let form: Carved[ 'form' ] = { kind: 'turned', straight: true, line, arc };
			// (in the part's own axes: x toward who looks, y from the centre to its middle)
			if ( tip ) { const c = Math.cos( angle ), q = Math.sin( angle ), far = - middle[ 0 ] + joint / 2; form = { kind: 'joined', of: [ { form }, beyond( [ 0, far * c, - far * q ], [ 0, - c, q ] ) ] }; }
			const centre = from( from( at, way, e * middle[ 0 ] ), Y, down * middle[ 1 ] ), y: Vec = [ e * way[ 0 ] * Math.cos( angle ), down * Math.sin( angle ), e * way[ 2 ] * Math.cos( angle ) ];
			// (a mirror image is the same stone seen from its other end, if its section may be turned; it may not, so its x stays)
			const mirrored = e * down < 0 === ( crossed( front, way )[ 1 ] > 0 );
			s.place( carved( s, tip ? `${ name } crown` : name, tip && mirrored ? { ...stone, form: { kind: 'joined', of: [ { form: { kind: 'turned', straight: true, line, arc } }, beyond( [ 0, ( - middle[ 0 ] + joint / 2 ) * Math.cos( angle ), ( - middle[ 0 ] + joint / 2 ) * Math.sin( angle ) ], [ 0, - Math.cos( angle ), - Math.sin( angle ) ] ) ] } } : { ...stone, form }, tip ? 1 : variants ), centre, front, y, { older: jog( s, 0.12 ) } );

		}

	} );

}

/** The same moulding straight down at both sides of an opening, from where its arch springs to its foot. */
export function mouldedJambs( s: Structure, name: string, { stone, section, long, joint = 0.004, variants = 3 }: Moulding, { at, way, out: front }: Stand, half: number, high: number, { out = 0, halves = [ 1, - 1 ] }: { out?: number; halves?: readonly ( 1 | - 1 )[] } = {} ): void {

	const n = Math.max( 1, Math.round( high / long ) ), each = high / n, line = section.map( ( [ z, y ] ): Point => [ tidy( z ), tidy( out + y ) ] );
	for ( const e of halves ) for ( let i = 0; i < n; i ++ ) { const y: Vec = [ e * way[ 0 ], 0, e * way[ 2 ] ], x = crossed( y, front ); s.place( carved( s, `${ name } jamb`, { ...stone, form: { kind: 'run', straight: true, long: tidy( each - joint ), line } }, variants ), from( from( at, way, e * half ), Y, - ( i + 0.5 ) * each ), x, y, { older: jog( s, 0.12 ) } ); }

}

/** A moulding round a whole opening: its arch and, from there down `high` metres, its sides. A round one has no sides. */
export function mouldedRound( s: Structure, name: string, n: Moulding, stand: Stand, arch: Arch, high: number, { out = 0, round = false }: { out?: number; round?: boolean } = {} ): void {

	mouldedArch( s, name, n, stand, arcsOf( arch ), { out, round } );
	if ( high > 0.05 && ! round ) mouldedJambs( s, name, n, stand, arch.wide / 2, high, { out } );

}
