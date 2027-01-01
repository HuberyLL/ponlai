// As much of a beast's coat on the graphics card as pictures show of it.
//
// A coat is some twenty megabytes, and from afar all but a few of its hairs are left out ( fur.wgsl `keptAt` ). They lie in the file in a
// random order, so that any first part of them is the same coat, only thinner. So only so many are read and kept as are drawn from where the
// eye is, and some more: the next come before anybody is near enough to miss them, and once a picture shows less than a quarter of them the rest are let go.
import type { GpuBuffer, Kit } from '../detail/index.ts';
import { ABOUT_ROW, POINT_ROW, type CoatSource } from './CoatFile.ts';

/** how many times as many as a picture shows are to be there; and how many are read at once: what the card can take beside a frame */
const SPARE = 1.6, CHUNK = 24576;
/** the smallest part of a coat that is there, one over so many; each larger one is twice the one before */
const SMALLEST = 32;
const POINTS = POINT_ROW * 2;

export class Grown {

	points: GpuBuffer;
	about: GpuBuffer;
	/** how many pieces are there, and how many there is room for */
	has = 0;
	private room: number;

	constructor( private readonly kit: Kit, private readonly source: CoatSource ) {

		this.room = this.least;
		[ this.points, this.about ] = this.buffers();

	}

	/** the fewest that are ever there */
	private get least(): number { return Math.ceil( this.source.head.pieces / SMALLEST ); }

	/** the share of the hairs that is there, of those that may be left out ( half a one less, so that no rounding asks for one behind the last ) */
	get share(): number { const { pieces, first } = this.source.head; return pieces > first ? Math.max( 0, this.has - first - 0.5 ) / ( pieces - first ) : 1; }

	/** How many pieces there are to be where a picture shows this share of them; as many as there are now where that will do. */
	wants( share: number ): number {

		const { room, source: { head: { pieces } } } = this;
		let want = SMALLEST;
		while ( want > 1 && 1 / want < share * SPARE ) want /= 2;
		// ( not to and fro at the edge between two )
		if ( 4 / want <= room / pieces * 1.001 ) want /= 2; else if ( Math.ceil( pieces / want ) < room ) return room;
		return Math.ceil( pieces / want );

	}

	/** Reads more of them until there are so many, or lets go of all but so many. Each part is seen as soon as it is there. */
	async to( pieces: number ): Promise<void> {

		const { kit, source } = this, { queue } = kit.device;
		if ( pieces !== this.room ) {

			const old = [ this.points, this.about ], stay = Math.min( this.has, pieces );
			this.room = pieces;
			[ this.points, this.about ] = this.buffers();
			if ( stay ) kit.submit( 'beasts, a coat grows', ( encoder ) => { [ [ this.points, POINTS ] as const, [ this.about, ABOUT_ROW ] as const ].forEach( ( [ to, row ], k ) => encoder.copyBufferToBuffer( old[ k ], 0, to, 0, stay * row ) ); } );
			for ( const one of old ) one.destroy();
			this.has = stay;

		}
		while ( this.has < this.room ) {

			const from = this.has, to = Math.min( from + CHUNK, this.room ), { points, about } = await source.pieces( from, to );
			if ( this.gone ) return;
			queue.writeBuffer( this.points, from * POINTS, points );
			queue.writeBuffer( this.about, from * ABOUT_ROW, about );
			this.has = to;

		}

	}

	private buffers(): [ GpuBuffer, GpuBuffer ] {

		const { kit, room, source: { head: { name } } } = this;
		return [ kit.buffer( `${ name }, hair`, room * POINTS ), kit.buffer( `${ name }, about its hair`, room * ABOUT_ROW ) ];

	}

	private gone = false;
	destroy(): void { this.gone = true; this.points.destroy(); this.about.destroy(); }

}
