// The skin over a creature's flesh: the surface where the body's distance is nought, as triangles, fine
// where the eye looks ( lids, nose, toes ) and coarse on the flank, and how each point follows the bones.
//
// The surface is found on an octree whose cells are as small as the kind asks for there ( `fine` ), by
// dual contouring ( Ju et al. 2002 ): one point in every cell the surface passes, joined round every
// edge it crosses, which leaves no crack between cells of different sizes. The points are then spread
// evenly along the surface and set back on it.
import type { Skeleton } from './Bones.ts';
import { bodyAt, type Solid } from './Flesh.ts';
import type { Vec } from './Vec.ts';

/** Cells of `cell` within `reach` of a place, growing beyond it. */
export interface Fine { at: Vec; reach: number; cell: number }

export interface Skin {
	position: Float32Array;
	normal: Float32Array;
	index: Uint32Array;
	/** the points round each point: those of `i` from `start[ i ]` to `start[ i + 1 ]` */
	start: Uint32Array;
	round: Uint32Array;
}

const STEEP = 1.3;

export function skinOf( solids: readonly Solid[], cell: number, fine: readonly Fine[], box: { low: Vec; high: Vec } ): Skin {

	const least = Math.min( cell, ...fine.map( ( f ) => f.cell ) );
	const span = Math.max( ...[ 0, 1, 2 ].map( ( i ) => box.high[ i ] - box.low[ i ] ) );
	const levels = Math.ceil( Math.log2( span / least ) ), side = least * 2 ** levels, o: Vec = [ - side / 2 - least * 0.37, box.low[ 1 ] - least * 0.41, ( box.low[ 2 ] + box.high[ 2 ] - side ) / 2 - least * 0.29 ];
	const wanted = ( x: number, y: number, z: number, half: number ) => {

		let c = cell;
		for ( const f of fine ) {

			const d = Math.hypot( Math.abs( x ) - f.at[ 0 ], y - f.at[ 1 ], z - f.at[ 2 ] ) - f.reach - half;
			c = Math.min( c, d <= 0 ? f.cell : f.cell + d * 0.25 );

		}
		return c;

	};

	// the tree: a node's first child, or - 1 for a leaf; a leaf's corners' distances and the pieces near it
	let room = 1 << 20, count = 1;
	let child = new Int32Array( room ).fill( - 1 ), corners = new Float32Array( room * 8 ), org = new Float64Array( room * 3 ), wide = new Float32Array( room ), nearOf = new Int32Array( room ), depth = new Uint8Array( room );
	const lists: Int32Array[] = [];
	const more = () => {

		const grown = <A extends Int32Array | Float32Array | Float64Array | Uint8Array>( a: A, b: A ) => { b.set( a as never ); return b; };
		const from = room;
		room *= 2;
		child = grown( child, new Int32Array( room ) ).fill( - 1, from );
		corners = grown( corners, new Float32Array( room * 8 ) ); org = grown( org, new Float64Array( room * 3 ) ); wide = grown( wide, new Float32Array( room ) ); nearOf = grown( nearOf, new Int32Array( room ) ); depth = grown( depth, new Uint8Array( room ) );

	};
	const lattice = new Float64Array( 27 ), swell = 0.5 * Math.max( ...solids.map( ( s ) => s.blend ) );
	const grow = ( n: number, x: number, y: number, z: number, w: number, near: Int32Array, known: Float64Array | null ) => {

		org[ n * 3 ] = x; org[ n * 3 + 1 ] = y; org[ n * 3 + 2 ] = z; wide[ n ] = w;
		const h = w / 2, D = h * Math.sqrt( 3 ) * STEEP, cx = x + h, cy = y + h, cz = z + h, ax = Math.abs( cx );
		// the pieces that can shape the surface in here
		const f = new Float64Array( near.length );
		let low = Infinity;
		for ( let i = 0; i < near.length; i ++ ) {

			const s = solids[ near[ i ] ], far = Math.hypot( ax - s.middle[ 0 ], cy - s.middle[ 1 ], cz - s.middle[ 2 ] ) - s.reach;
			// (far off, the ball round a piece says enough)
			f[ i ] = far > 4 * D + s.blend ? far : s.at( ax, cy, cz );
			if ( ! s.cut && f[ i ] < low ) low = f[ i ];

		}
		// (a soft join stands out from its pieces, by at most a sixth of its width a piece)
		if ( low > D + swell ) return;
		const kept = near.filter( ( i, k ) => solids[ i ].cut ? f[ k ] - D <= solids[ i ].blend : f[ k ] - D - solids[ i ].blend <= low + D );
		if ( Math.abs( bodyAt( solids, cx, cy, cz, kept ) ) > D ) return;
		if ( w <= wanted( cx, cy, cz, h ) * 1.01 ) {

			for ( let c = 0; c < 8; c ++ ) corners[ n * 8 + c ] = known ? known[ c ] : bodyAt( solids, x + ( c & 1 ) * w, y + ( c >> 1 & 1 ) * w, z + ( c >> 2 ) * w, kept );
			nearOf[ n ] = lists.length;
			lists.push( kept );
			return;

		}
		// (only the last split asks for the lattice between the corners: higher up its cells are mostly empty)
		const last = h <= wanted( cx, cy, cz, h ) * 1.01;
		if ( last ) for ( let k = 0; k < 27; k ++ ) lattice[ k ] = bodyAt( solids, x + k % 3 * h, y + Math.floor( k / 3 ) % 3 * h, z + Math.floor( k / 9 ) * h, kept );
		const mine = last ? Float64Array.from( lattice ) : null;
		if ( count + 8 > room ) more();
		const first = count;
		count += 8;
		child[ n ] = first;
		for ( let c = 0; c < 8; c ++ ) {

			const i = c & 1, j = c >> 1 & 1, k = c >> 2;
			depth[ first + c ] = depth[ n ] + 1;
			grow( first + c, x + i * h, y + j * h, z + k * h, h, kept, mine && Float64Array.from( { length: 8 }, ( _, q ) => mine[ ( i + ( q & 1 ) ) + 3 * ( j + ( q >> 1 & 1 ) ) + 9 * ( k + ( q >> 2 ) ) ] ) );

		}

	};
	nearOf.fill( - 1 );
	grow( 0, o[ 0 ], o[ 1 ], o[ 2 ], side, Int32Array.from( solids.keys() ), null );

	// the surface: round every smallest edge it crosses, the points of the four cells there
	const sum = new Float64Array( count * 3 ), hits = new Uint32Array( count ), quads: number[] = [];
	const at = ( n: number, a: number, i: number, b: number, j: number, k: number ) => child[ n ] < 0 ? n : child[ n ] + ( i << a ) + ( j << b ) + ( k << ( 3 - a - b ) );
	const edge = ( n00: number, n10: number, n01: number, n11: number, d: number ) => {

		const u = ( d + 1 ) % 3, v = ( d + 2 ) % 3;
		if ( child[ n00 ] < 0 && child[ n10 ] < 0 && child[ n01 ] < 0 && child[ n11 ] < 0 ) {

			const four = [ n00, n10, n01, n11 ];
			let s = 0;
			for ( let i = 1; i < 4; i ++ ) if ( depth[ four[ i ] ] > depth[ four[ s ] ] ) s = i;
			const n = four[ s ];
			if ( nearOf[ n ] < 0 ) return;
			const c = ( ( 1 - ( s & 1 ) ) << u ) + ( ( 1 - ( s >> 1 ) ) << v ), a = corners[ n * 8 + c ], b = corners[ n * 8 + c + ( 1 << d ) ];
			if ( a < 0 === b < 0 ) return;
			const p = [ 0, 1, 2 ].map( ( i ) => org[ n * 3 + i ] + ( c >> i & 1 ) * wide[ n ] );
			p[ d ] += wide[ n ] * a / ( a - b );
			for ( const q of new Set( four ) ) { sum[ q * 3 ] += p[ 0 ]; sum[ q * 3 + 1 ] += p[ 1 ]; sum[ q * 3 + 2 ] += p[ 2 ]; hits[ q ] ++; }
			if ( a < 0 ) quads.push( n00, n10, n11, n01 ); else quads.push( n00, n01, n11, n10 );
			return;

		}
		for ( let h = 0; h < 2; h ++ ) edge( at( n00, d, h, u, 1, 1 ), at( n10, d, h, u, 0, 1 ), at( n01, d, h, u, 1, 0 ), at( n11, d, h, u, 0, 0 ), d );

	};
	const face = ( n0: number, n1: number, a: number ) => {

		if ( child[ n0 ] < 0 && child[ n1 ] < 0 ) return;
		const b = ( a + 1 ) % 3, c = ( a + 2 ) % 3;
		for ( let i = 0; i < 4; i ++ ) face( at( n0, a, 1, b, i & 1, i >> 1 ), at( n1, a, 0, b, i & 1, i >> 1 ), a );
		// (edges along b: its two other axes in turn are c, a; along c: a, b)
		for ( let h = 0; h < 2; h ++ ) {

			edge( at( n0, a, 1, b, h, 0 ), at( n0, a, 1, b, h, 1 ), at( n1, a, 0, b, h, 0 ), at( n1, a, 0, b, h, 1 ), b );
			edge( at( n0, a, 1, b, 0, h ), at( n1, a, 0, b, 0, h ), at( n0, a, 1, b, 1, h ), at( n1, a, 0, b, 1, h ), c );

		}

	};
	const cellIn = ( n: number ) => {

		if ( child[ n ] < 0 ) return;
		for ( let c = 0; c < 8; c ++ ) cellIn( child[ n ] + c );
		for ( let a = 0; a < 3; a ++ ) {

			const b = ( a + 1 ) % 3;
			for ( let i = 0; i < 4; i ++ ) face( at( n, a, 0, b, i & 1, i >> 1 ), at( n, a, 1, b, i & 1, i >> 1 ), a );
			for ( let h = 0; h < 2; h ++ ) edge( at( n, a, h, b, 0, 0 ), at( n, a, h, b, 1, 0 ), at( n, a, h, b, 0, 1 ), at( n, a, h, b, 1, 1 ), a );

		}

	};
	cellIn( 0 );

	// the points, only those of the largest piece ( a cut may leave crumbs )
	const join = new Int32Array( count ).map( ( _, i ) => i );
	const root = ( i: number ) => { while ( join[ i ] !== i ) i = join[ i ] = join[ join[ i ] ]; return i; };
	for ( let i = 0; i < quads.length; i += 4 ) for ( let k = 1; k < 4; k ++ ) join[ root( quads[ i + k ] ) ] = root( quads[ i ] );
	const many = new Map<number, number>();
	for ( let i = 0; i < count; i ++ ) if ( hits[ i ] ) many.set( root( i ), ( many.get( root( i ) ) ?? 0 ) + 1 );
	const body = [ ...many ].reduce( ( a, b ) => b[ 1 ] > a[ 1 ] ? b : a )[ 0 ];
	const id = new Int32Array( count ).fill( - 1 ), cells: number[] = [];
	for ( let i = 0; i < count; i ++ ) if ( hits[ i ] && root( i ) === body ) { id[ i ] = cells.length; cells.push( i ); }
	const n = cells.length, position = new Float32Array( n * 3 ), normal = new Float32Array( n * 3 );
	cells.forEach( ( q, i ) => { for ( let k = 0; k < 3; k ++ ) position[ i * 3 + k ] = sum[ q * 3 + k ] / hits[ q ]; } );
	const tri: number[] = [], far = ( a: number, b: number ) => ( position[ a * 3 ] - position[ b * 3 ] ) ** 2 + ( position[ a * 3 + 1 ] - position[ b * 3 + 1 ] ) ** 2 + ( position[ a * 3 + 2 ] - position[ b * 3 + 2 ] ) ** 2;
	for ( let i = 0; i < quads.length; i += 4 ) {

		const q = [ ...new Set( [ id[ quads[ i ] ], id[ quads[ i + 1 ] ], id[ quads[ i + 2 ] ], id[ quads[ i + 3 ] ] ] ) ];
		if ( q[ 0 ] < 0 || q.length < 3 ) continue;
		if ( q.length === 3 ) tri.push( ...q ); else if ( far( q[ 0 ], q[ 2 ] ) < far( q[ 1 ], q[ 3 ] ) ) tri.push( q[ 0 ], q[ 1 ], q[ 2 ], q[ 0 ], q[ 2 ], q[ 3 ] ); else tri.push( q[ 0 ], q[ 1 ], q[ 3 ], q[ 1 ], q[ 2 ], q[ 3 ] );

	}
	const index = Uint32Array.from( tri ), { start, round } = roundEach( index, n );

	// set on the surface, then spread evenly along it and set back
	const settle = ( steps: number ) => {

		for ( let i = 0; i < n; i ++ ) {

			const near = lists[ nearOf[ cells[ i ] ] < 0 ? 0 : nearOf[ cells[ i ] ] ], use = nearOf[ cells[ i ] ] < 0 ? undefined : near, w = wide[ cells[ i ] ], e = w * 0.2, j = i * 3;
			for ( let s = 0; s < steps; s ++ ) {

				const x = position[ j ], y = position[ j + 1 ], z = position[ j + 2 ], d = bodyAt( solids, x, y, z, use );
				const gx = ( bodyAt( solids, x + e, y, z, use ) - bodyAt( solids, x - e, y, z, use ) ) / ( 2 * e ), gy = ( bodyAt( solids, x, y + e, z, use ) - bodyAt( solids, x, y - e, z, use ) ) / ( 2 * e ), gz = ( bodyAt( solids, x, y, z + e, use ) - bodyAt( solids, x, y, z - e, use ) ) / ( 2 * e );
				const g = gx * gx + gy * gy + gz * gz || 1, k = Math.max( - w, Math.min( w, d / Math.sqrt( g ) ) ) / Math.sqrt( g );
				position[ j ] -= gx * k; position[ j + 1 ] -= gy * k; position[ j + 2 ] -= gz * k;
				const l = Math.sqrt( g );
				normal[ j ] = gx / l; normal[ j + 1 ] = gy / l; normal[ j + 2 ] = gz / l;

			}

		}

	};
	settle( 2 );
	for ( let turn = 0; turn < 3; turn ++ ) {

		const next = position.slice();
		for ( let i = 0; i < n; i ++ ) {

			const a = start[ i ], b = start[ i + 1 ], j = i * 3;
			let x = 0, y = 0, z = 0;
			for ( let k = a; k < b; k ++ ) { const q = round[ k ] * 3; x += position[ q ]; y += position[ q + 1 ]; z += position[ q + 2 ]; }
			x = x / ( b - a ) - position[ j ]; y = y / ( b - a ) - position[ j + 1 ]; z = z / ( b - a ) - position[ j + 2 ];
			const s = x * normal[ j ] + y * normal[ j + 1 ] + z * normal[ j + 2 ];
			next[ j ] += 0.6 * ( x - s * normal[ j ] ); next[ j + 1 ] += 0.6 * ( y - s * normal[ j + 1 ] ); next[ j + 2 ] += 0.6 * ( z - s * normal[ j + 2 ] );

		}
		position.set( next );
		settle( 1 );

	}
	return { position, normal, index, start, round };

}

function roundEach( index: Uint32Array, n: number ) {

	const many = new Uint32Array( n + 1 );
	for ( let i = 0; i < index.length; i ++ ) many[ index[ i ] + 1 ] += 2;
	for ( let i = 0; i < n; i ++ ) many[ i + 1 ] += many[ i ];
	const all = new Uint32Array( index.length * 2 ), at = many.slice();
	for ( let i = 0; i < index.length; i += 3 ) for ( let k = 0; k < 3; k ++ ) { all[ at[ index[ i + k ] ] ++ ] = index[ i + ( k + 1 ) % 3 ]; all[ at[ index[ i + k ] ] ++ ] = index[ i + ( k + 2 ) % 3 ]; }
	const start = new Uint32Array( n + 1 ), round: number[] = [];
	for ( let i = 0; i < n; i ++ ) {

		for ( const q of new Set( all.subarray( many[ i ], many[ i + 1 ] ) ) ) round.push( q );
		start[ i + 1 ] = round.length;

	}
	return { start, round: Uint32Array.from( round ) };

}

/** `values` ( `wide` to a point ) evened out along the skin, `turns` times. */
export function spread( skin: Skin, values: Float32Array, wide: number, turns: number, share = 0.6 ) {

	const n = skin.start.length - 1;
	let a = values, b: Float32Array = new Float32Array( values.length );
	for ( let t = 0; t < turns; t ++ ) {

		for ( let i = 0; i < n; i ++ ) {

			const s = skin.start[ i ], e = skin.start[ i + 1 ];
			for ( let k = 0; k < wide; k ++ ) {

				let m = 0;
				for ( let j = s; j < e; j ++ ) m += a[ skin.round[ j ] * wide + k ];
				b[ i * wide + k ] = a[ i * wide + k ] * ( 1 - share ) + share * m / ( e - s );

			}

		}
		[ a, b ] = [ b, a ];

	}
	return a;

}

/** How much each point of the skin follows each bone: the bones of the pieces it lies on, evened out along the skin. */
export function weightsOf( skin: Skin, solids: readonly Solid[], bones: Skeleton, soft: number, turns: number ) {

	const n = skin.position.length / 3, m = bones.names.length, w = new Float32Array( n * m ), grown = solids.filter( ( s ) => ! s.cut );
	for ( let i = 0; i < n; i ++ ) {

		const px = skin.position[ i * 3 ], x = Math.abs( px ), y = skin.position[ i * 3 + 1 ], z = skin.position[ i * 3 + 2 ];
		let sum = 0;
		for ( const s of grown ) {

			if ( Math.hypot( x - s.middle[ 0 ], y - s.middle[ 1 ], z - s.middle[ 2 ] ) > s.reach + 5 * soft ) continue;
			const k = Math.exp( - Math.max( 0, s.at( x, y, z ) ) / soft );
			if ( k < 0.01 ) continue;
			for ( const [ name, share ] of s.bones( x, y, z ) ) { w[ i * m + bones.find( name, px ) ] += k * share; sum += k * share; }

		}
		if ( sum > 0 ) for ( let k = 0; k < m; k ++ ) w[ i * m + k ] /= sum;

	}
	return spread( skin, w, m, turns );

}

/** The `keep` bones each point follows most, and by how much. */
export function strongest( w: Float32Array, m: number, keep: number ) {

	const n = w.length / m, bone = new Uint16Array( n * keep ), share = new Float32Array( n * keep );
	for ( let i = 0; i < n; i ++ ) {

		let sum = 0;
		for ( let k = 0; k < keep; k ++ ) {

			let best = - 1, most = 0;
			for ( let b = 0; b < m; b ++ ) {

				let taken = false;
				for ( let q = 0; q < k; q ++ ) taken ||= share[ i * keep + q ] > 0 && bone[ i * keep + q ] === b;
				if ( ! taken && w[ i * m + b ] > most ) { most = w[ i * m + b ]; best = b; }

			}
			if ( best < 0 ) break;
			bone[ i * keep + k ] = best;
			share[ i * keep + k ] = most;
			sum += most;

		}
		for ( let k = 0; k < keep; k ++ ) share[ i * keep + k ] /= sum || 1;

	}
	return { bone, share };

}
