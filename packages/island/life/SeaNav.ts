import type { Room } from './SwimPath.ts';

// The way through a kind's water from one point to another, for a body that keeps clear of its edge.
//
// A kind's water (SeaLife.ts, a kind's `course.water`) is laid on a lattice once, over the reef's
// box, with each node's distance from the water's edge (SwimPath.ts `Room`, an exact distance
// transform); a node is open to a body that keeps `need` metres clear when its distance is `need`
// or more, so the lattice's clearance is the body's size class: each kind's own (its body's half
// width, a school's too, and a margin: SeaLayout.ts `courseNeed`).
//
// The way (`way`) is A* over the open nodes (Hart, Nilsson and Raphael 1968, "A Formal Basis for
// the Heuristic Determination of Minimum Cost Paths", IEEE Transactions on Systems Science and
// Cybernetics 4(2)): eight neighbours, a diagonal step only where both of its sides are open (no
// corner cut past the edge), the octile distance as the heuristic (admissible and consistent on
// this lattice, so the way is a shortest one). The open set is a binary heap ordered by the
// estimate, then by the node's index, so the way found never depends on anything but the lattice
// and the ends. A search expands at most MOST nodes and gives up past that (none: the caller keeps
// to what it was doing). The way's corners are then pulled taut (each kept only where the straight
// line from the last one kept to the next leaves the open water: post-smoothing by line of sight,
// Botea, Mueller and Schaeffer 2004, and Rabin 2000, "A* Aesthetic Optimizations", Game Programming
// Gems): a few straight legs through the water, which a trip rounds by its body's bend
// (SwimPath.ts `trip`).
//
// An end off the open water (a body pressed to the edge, a goal on it) starts from, or ends at, the
// nearest open node within NEAR metres, the first in the lattice's order among equals.
//
// Everything here is a function of the lattice and the two points: no clock, no state carried
// between searches but the scratch arrays (each search stamps its own nodes).

// the most nodes a search expands before it gives up
const MOST = 30000;
// how far an end looks for open water (m)
const NEAR = 6;
// the line of sight's step (m)
const SIGHT = 0.5;

const SQRT2 = Math.SQRT2;

export class SeaNav {

	readonly room: Room;
	readonly need: number;
	// each node's search: its stamp (the search it was last reached in), its cost so far and the
	// node it came from; a node closed in that search
	private readonly stamp: Int32Array;
	private readonly closed: Int32Array;
	private readonly cost: Float64Array;
	private readonly from: Int32Array;
	private search = 0;
	// the heap: nodes and their estimates
	private heap = new Int32Array( 1024 );
	private keys = new Float64Array( 1024 );
	private size = 0;

	/** The lattice `room` (a kind's water with each node's distance from its edge) for a body that
	 * keeps `need` metres clear. */
	constructor( room: Room, need: number ) {

		this.room = room;
		this.need = need;
		const N = room.n * room.n;
		this.stamp = new Int32Array( N );
		this.closed = new Int32Array( N );
		this.cost = new Float64Array( N );
		this.from = new Int32Array( N );

	}

	/** Whether ( x, z ) lies in the open water (its clearance kept). */
	open( x: number, z: number ): boolean {

		return this.room.at( x, z ) >= this.need;

	}

	/** The nearest open point to ( x, z ) within `within` metres (NEAR), or null. */
	nearest( x: number, z: number, within = NEAR ): { x: number; z: number } | null {

		const k = this.nearestNode( x, z, within );
		return k < 0 ? null : this.place( k );

	}

	/** Whether the straight line from ( x0, z0 ) to ( x1, z1 ) keeps in the open water. */
	sees( x0: number, z0: number, x1: number, z1: number ): boolean {

		const l = Math.hypot( x1 - x0, z1 - z0 ), steps = Math.max( 1, Math.ceil( l / SIGHT ) );
		for ( let k = 0; k <= steps; k ++ ) if ( ! this.open( x0 + ( x1 - x0 ) * k / steps, z0 + ( z1 - z0 ) * k / steps ) ) return false;
		return true;

	}

	/** The way from ( x0, z0 ) to ( x1, z1 ) through the open water, as its corners from the start to
	 * the end (each end moved onto the open water if it lies off it), written into `out`; false if
	 * there is none within the search's reach (`out` then empty). */
	way( x0: number, z0: number, x1: number, z1: number, out: { x: number; z: number }[] ): boolean {

		out.length = 0;
		const a = this.nearestNode( x0, z0, NEAR ), b = this.nearestNode( x1, z1, NEAR );
		if ( a < 0 || b < 0 ) return false;
		const R = this.room, n = R.n, D = R.dist, need = this.need;
		const bi = b % n, bj = ( b - bi ) / n;
		const h = ( k: number ) => {

			const i = k % n, j = ( k - i ) / n, di = Math.abs( i - bi ), dj = Math.abs( j - bj );
			return ( Math.max( di, dj ) + ( SQRT2 - 1 ) * Math.min( di, dj ) ) * R.cell;

		};
		const s = ++ this.search;
		this.size = 0;
		this.stamp[ a ] = s; this.cost[ a ] = 0; this.from[ a ] = - 1;
		this.push( a, h( a ) );
		let expanded = 0, found = false;
		while ( this.size > 0 ) {

			const k = this.pop();
			if ( this.closed[ k ] === s ) continue;
			this.closed[ k ] = s;
			if ( k === b ) { found = true; break; }
			if ( ++ expanded > MOST ) break;
			const i = k % n, j = ( k - i ) / n;
			for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

				if ( di === 0 && dj === 0 ) continue;
				const ii = i + di, jj = j + dj;
				if ( ii < 0 || jj < 0 || ii >= n || jj >= n ) continue;
				const q = jj * n + ii;
				if ( D[ q ] < need || this.closed[ q ] === s ) continue;
				// (a diagonal only past two open sides)
				if ( di !== 0 && dj !== 0 && ( D[ j * n + ii ] < need || D[ jj * n + i ] < need ) ) continue;
				const g = this.cost[ k ] + ( di !== 0 && dj !== 0 ? SQRT2 : 1 ) * R.cell;
				if ( this.stamp[ q ] === s && g >= this.cost[ q ] ) continue;
				this.stamp[ q ] = s; this.cost[ q ] = g; this.from[ q ] = k;
				this.push( q, g + h( q ) );

			}

		}
		if ( ! found ) return false;
		// the nodes from the end back to the start, then pulled taut from the start
		const nodes: number[] = [];
		for ( let k = b; k >= 0; k = this.from[ k ] ) nodes.push( k );
		nodes.reverse();
		const pts = nodes.map( ( k ) => this.place( k ) );
		pts[ 0 ] = this.open( x0, z0 ) ? { x: x0, z: z0 } : pts[ 0 ];
		pts[ pts.length - 1 ] = this.open( x1, z1 ) ? { x: x1, z: z1 } : pts[ pts.length - 1 ];
		out.push( pts[ 0 ] );
		let last = 0;
		while ( last < pts.length - 1 ) {

			// the farthest node seen from the last kept, at least the next
			let next = last + 1;
			for ( let k = pts.length - 1; k > last + 1; k -- ) {

				if ( this.sees( pts[ last ].x, pts[ last ].z, pts[ k ].x, pts[ k ].z ) ) { next = k; break; }

			}
			out.push( pts[ next ] );
			last = next;

		}
		return true;

	}

	// the node's place
	private place( k: number ): { x: number; z: number } {

		const R = this.room, i = k % R.n, j = ( k - i ) / R.n;
		return { x: R.x0 + i * R.cell, z: R.z0 + j * R.cell };

	}

	// the nearest open node to ( x, z ) within `within` metres (rings of nodes outward, the nearest by
	// distance and then the first in the lattice's order), or -1
	private nearestNode( x: number, z: number, within: number ): number {

		const R = this.room, n = R.n, D = R.dist, need = this.need;
		const ci = Math.round( ( x - R.x0 ) / R.cell ), cj = Math.round( ( z - R.z0 ) / R.cell );
		const reach = Math.ceil( within / R.cell );
		let best = - 1, bestD = Infinity;
		for ( let r = 0; r <= reach; r ++ ) {

			for ( let dj = - r; dj <= r; dj ++ ) for ( let di = - r; di <= r; di ++ ) {

				if ( Math.max( Math.abs( di ), Math.abs( dj ) ) !== r ) continue;
				const i = ci + di, j = cj + dj;
				if ( i < 0 || j < 0 || i >= n || j >= n ) continue;
				const k = j * n + i;
				if ( D[ k ] < need ) continue;
				const d = Math.hypot( R.x0 + i * R.cell - x, R.z0 + j * R.cell - z );
				if ( d < bestD - 1e-9 || ( Math.abs( d - bestD ) <= 1e-9 && k < best ) ) { best = k; bestD = d; }

			}
			// (a ring farther out lies at least r cells off: none nearer than what is found)
			if ( best >= 0 && bestD <= r * R.cell ) break;

		}
		return bestD <= within ? best : - 1;

	}

	// the heap, ordered by the estimate and then the node's index
	private push( k: number, key: number ): void {

		if ( this.size === this.heap.length ) {

			const h = new Int32Array( this.size * 2 ); h.set( this.heap ); this.heap = h;
			const e = new Float64Array( this.size * 2 ); e.set( this.keys ); this.keys = e;

		}
		let i = this.size ++;
		while ( i > 0 ) {

			const p = ( i - 1 ) >> 1;
			if ( ! this.before( k, key, this.heap[ p ], this.keys[ p ] ) ) break;
			this.heap[ i ] = this.heap[ p ]; this.keys[ i ] = this.keys[ p ];
			i = p;

		}
		this.heap[ i ] = k; this.keys[ i ] = key;

	}

	private pop(): number {

		const top = this.heap[ 0 ], k = this.heap[ -- this.size ], key = this.keys[ this.size ];
		let i = 0;
		for ( ;; ) {

			const l = 2 * i + 1, r = l + 1;
			if ( l >= this.size ) break;
			const c = r < this.size && this.before( this.heap[ r ], this.keys[ r ], this.heap[ l ], this.keys[ l ] ) ? r : l;
			if ( ! this.before( this.heap[ c ], this.keys[ c ], k, key ) ) break;
			this.heap[ i ] = this.heap[ c ]; this.keys[ i ] = this.keys[ c ];
			i = c;

		}
		this.heap[ i ] = k; this.keys[ i ] = key;
		return top;

	}

	private before( a: number, ka: number, b: number, kb: number ): boolean {

		return ka < kb || ( ka === kb && a < b );

	}

}
