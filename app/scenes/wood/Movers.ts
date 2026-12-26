// What of the place moves as it is told, picture by picture: a tree that falls. The light in the wood does not know
// of it yet (its maps and its cells hold what stands still); what comes straight from the sun is kept off by it as
// by the pieces that fly about (packages/render/effects/).
import { BUFFER, type GpuBuffer, type Kit } from '../../../packages/render/detail/index.ts';
import type { Vec } from '../../../packages/render/light/index.ts';
import type { Beside } from '../../../packages/render/effects/index.ts';
import type { Place } from './Place.ts';

/** `what`: its name in the file; `at`: the rows of where it stands and how it is turned. */
export interface Moved { what: string; at: readonly number[] }

export class Movers {

	private readonly parts: { mesh: number; rows: Float32Array; first: number; count: number }[] = [];
	private readonly instances: GpuBuffer;
	private readonly whole: number;
	private beside: Beside | undefined;

	constructor( private readonly kit: Kit, private readonly place: Place, names: readonly string[] ) {

		let first = 0;
		for ( const name of names ) for ( const { mesh, rows } of place.moving[ name ] ?? [] ) {

			this.parts.push( { mesh, rows, first, count: rows.length / 12 } );
			first += rows.length / 12;

		}
		this.whole = first;
		this.instances = kit.buffer( 'what moves', Math.max( first, 1 ) * 48, BUFFER.VERTEX | BUFFER.COPY_DST );

	}

	/** Puts each where it is now. */
	move( moved: readonly Moved[] ): void {

		const packed = new Float32Array( this.whole * 12 ), draws: Beside[ 'copies' ][ 'draws' ] = [], round: Beside[ 'round' ] = [];
		let part = 0;
		for ( const { what, at: m } of moved ) for ( const { mesh } of this.place.moving[ what ] ?? [] ) {

			const { rows, first, count } = this.parts[ part ++ ];
			for ( let n = 0; n < count; n ++ ) for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 4; c ++ ) {

				const o = n * 12;
				packed[ first * 12 + o + r * 4 + c ] = m[ r * 4 ] * rows[ o + c ] + m[ r * 4 + 1 ] * rows[ o + 4 + c ] + m[ r * 4 + 2 ] * rows[ o + 8 + c ] + ( c === 3 ? m[ r * 4 + 3 ] : 0 );

			}
			draws.push( { mesh, first, count } );
			if ( count > 1 ) continue;
			// (what is there once is its stem, which tells how far it reaches)
			const { box } = this.place.file.meshes[ mesh ], own = packed.subarray( first * 12, first * 12 + 12 ), half = [ 0, 1, 2 ].map( ( a ) => ( box[ a + 3 ] - box[ a ] ) / 2 * Math.hypot( own[ a ], own[ a + 4 ], own[ a + 8 ] ) ), middle = [ 0, 1, 2 ].map( ( a ) => ( box[ a + 3 ] + box[ a ] ) / 2 );
			round.push( { at: [ 0, 4, 8 ].map( ( r ) => own[ r ] * middle[ 0 ] + own[ r + 1 ] * middle[ 1 ] + own[ r + 2 ] * middle[ 2 ] + own[ r + 3 ] ) as unknown as Vec, far: Math.hypot( ...half ) + 0.4 } );

		}
		this.kit.device.queue.writeBuffer( this.instances, 0, packed );
		this.beside = { copies: { instances: this.instances, draws }, round };

	}

	get now(): Beside | undefined { return this.beside; }

	destroy(): void { this.instances.destroy(); }

}
