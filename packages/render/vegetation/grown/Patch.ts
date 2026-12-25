// A piece of ground covered by many small things: a sward's tufts, herbs, moss, fallen leaves.
//
// What stands grows from the ground, thinning out to the patch's edge, so patches laid over one
// another close into one cover. What lies has fallen: each piece comes to rest on those already
// there (`Pile`), so a leaf leans on the leaf under it and nothing hovers.
import { fbm2, mulberry32, smoothstep, type Rng } from '../../util/noise.ts';
import { type Vec, along, cross, dot, gauss, mix, squareTo, turn, unit } from './Axis.ts';
import type { Bearing } from './Blade.ts';
import { GrownMesh } from './GrownMesh.ts';
import { type Member, type Span, addAny } from './Ring.ts';

export interface PatchKind {
	/** a square metre */
	density: number;
	member: Member;
	/** standing on the ground, or fallen on it */
	lies?: boolean;
	/** how far one leans from the upright, or from lying flat, radians */
	slant?: number;
	size: Span;
	age: Span;
	/** how the ages fall between the two: above 1, most are near the first */
	aging?: number;
	lightness?: Span;
	warmth?: Span;
	/** where it grows: patches of this many metres across, over this share of the ground */
	stands?: { over: number; share: number };
	/** the share of the fallen that lies on its face */
	turned?: number;
	/** the share of a lying piece that may sink into what lies there already: a runner threads through the others */
	sinks?: number;
}

export interface Patch {
	habit: 'patch';
	radius: number;
	kinds: PatchKind[];
	/** neighbours lean alike: over how many metres, by how much, radians */
	lean?: { over: number; angle: number };
	/** the ground of a cushion: its height in the middle, metres, and its lumps' height and size */
	mound?: { height: number; lumps: number; over: number };
	/** the share of the radius over which it thins out */
	edge?: number;
	/** grown on a bank or a log's side: how steep, radians. Its things hang and turn to the light as they do there; the patch itself comes out level, its way down along +x */
	slope?: number;
	/** how far one patch as a whole differs from the next: in age, lightness and warmth. A carpet of moss is a mosaic of such patches */
	differs?: { age?: number; lightness?: number; warmth?: number };
}

/** The heights of what has fallen on a square of ground, on a fine grid. */
class Pile {

	private readonly n: number;
	private readonly h: Float32Array;
	private readonly half: number;
	private readonly cell: number;

	constructor( half: number, cell: number ) {

		this.half = half;
		this.cell = cell;
		this.n = Math.ceil( 2 * half / cell ) + 1;
		this.h = new Float32Array( this.n * this.n );

	}

	private at( x: number, z: number ): number {

		const i = Math.round( ( x + this.half ) / this.cell ), j = Math.round( ( z + this.half ) / this.cell );
		return i < 0 || j < 0 || i >= this.n || j >= this.n ? - 1 : j * this.n + i;

	}

	height( x: number, z: number ): number {

		const k = this.at( x, z );
		return k < 0 ? 0 : this.h[ k ];

	}

	raise( x: number, y: number, z: number ): void {

		const k = this.at( x, z );
		if ( k < 0 ) return;
		for ( const d of [ 0, 1, - 1, this.n, - this.n ] ) if ( k + d >= 0 && k + d < this.h.length ) this.h[ k + d ] = Math.max( this.h[ k + d ], y );

	}

}

/** the steepest a fallen piece lies: past this it slides flat */
const STEEP = 0.32;

function settle( mesh: GrownMesh, piece: GrownMesh, x: number, z: number, slant: Vec, pile: Pile, soft: number ): void {

	const points: Vec[] = [];
	for ( const s of piece.surfaces.values() ) for ( let i = 0; i < s.count; i ++ ) points.push( [ s.position.get( i * 3 ), s.position.get( i * 3 + 1 ), s.position.get( i * 3 + 2 ) ] );
	if ( points.length === 0 ) return;
	// the plane of what lies under it (least squares over its own points)
	let sx = 0, sz = 0, sh = 0;
	for ( const p of points ) {

		sx += p[ 0 ];
		sz += p[ 2 ];
		sh += pile.height( x + p[ 0 ], z + p[ 2 ] );

	}
	const n = points.length, mx = sx / n, mz = sz / n, mh = sh / n, my = points.reduce( ( sum, p ) => sum + p[ 1 ], 0 ) / n;
	let xx = 1e-9, zz = 1e-9, xz = 0, xh = 0, zh = 0, xy = 0, zy = 0;
	for ( const p of points ) {

		const a = p[ 0 ] - mx, b = p[ 2 ] - mz, h = pile.height( x + p[ 0 ], z + p[ 2 ] ) - mh, y = p[ 1 ] - my;
		xx += a * a;
		zz += b * b;
		xz += a * b;
		xh += a * h;
		zh += b * h;
		xy += a * y;
		zy += b * y;

	}
	const det = xx * zz - xz * xz || 1e-12, gx = Math.max( - STEEP, Math.min( STEEP, ( xh * zz - zh * xz ) / det ) ), gz = Math.max( - STEEP, Math.min( STEEP, ( zh * xx - xh * xz ) / det ) );
	// (its own plane, as it curled, is laid on that one)
	const own = unit( [ - ( xy * zz - zy * xz ) / det, 1, - ( zy * xx - xy * xz ) / det ] ), up = unit( [ - gx + slant[ 0 ], 1, - gz + slant[ 2 ] ] );
	const about = cross( own, up ), s = Math.hypot( ...about ), axis: Vec = s > 1e-6 ? unit( about ) : [ 1, 0, 0 ], angle = Math.atan2( s, dot( own, up ) );
	const spin = ( p: Vec ) => turn( [ p[ 0 ] - mx, p[ 1 ] - my, p[ 2 ] - mz ], axis, angle );
	// it sinks until nearly all of it is clear of what lies there: a leaf gives a little where it touches
	const gaps = points.map( ( p ) => {

		const q = spin( p );
		return pile.height( x + q[ 0 ], z + q[ 2 ] ) - q[ 1 ];

	} ).sort( ( a, b ) => a - b );
	const lift = gaps[ Math.min( gaps.length - 1, Math.floor( gaps.length * soft ) ) ] + 0.0006;
	mesh.take( piece, ( p ) => {

		const q = spin( p ), out: Vec = [ x + q[ 0 ], q[ 1 ] + lift, z + q[ 2 ] ];
		pile.raise( out[ 0 ], out[ 1 ], out[ 2 ] );
		return out;

	}, ( v ) => turn( v, axis, angle ) );

}

export function growPatch( mesh: GrownMesh, patch: Patch, seed: number ): void {

	const area = Math.PI * patch.radius ** 2, edge = patch.edge ?? 0.35, base = mulberry32( seed ), ox = base() * 200, oz = base() * 200;
	const { differs = {} } = patch, older = gauss( base ) * ( differs.age ?? 0 ), lighter = 1 + gauss( base ) * ( differs.lightness ?? 0 ), warmer = gauss( base ) * ( differs.warmth ?? 0 );
	const ground = ( x: number, z: number ) => {

		const m = patch.mound;
		if ( ! m ) return 0;
		const r = Math.min( 1, Math.hypot( x, z ) / patch.radius );
		return m.height * ( 1 - r * r ) ** 0.8 + m.lumps * ( fbm2( x / m.over + ox, z / m.over + oz, 3 ) + 0.3 ) * ( 1 - r );

	};
	// (grown where it stands: the slope is laid under it, then taken away again)
	const { slope = 0 } = patch, tipped = ( v: Readonly<Vec> ) => turn( v, [ 0, 0, 1 ], - slope ), level = ( v: Readonly<Vec> ) => turn( v, [ 0, 0, 1 ], slope );
	const plant = ( into: GrownMesh, member: Member, foot: Vec, toward: Vec, face: Vec, bearing: Bearing, rng: Rng ) => {

		if ( slope === 0 ) return addAny( into, member, foot, toward, face, bearing, rng );
		const piece = new GrownMesh();
		addAny( piece, member, tipped( foot ), tipped( toward ), tipped( face ), bearing, rng );
		into.take( piece, level, level );

	};
	const pile = new Pile( patch.radius * 1.3, Math.max( 0.003, patch.radius / 260 ) );
	patch.kinds.forEach( ( kind, k ) => {

		const rng: Rng = mulberry32( ( Math.imul( seed, 0x9E3779B1 ) ^ Math.imul( k + 1, 0xC2B2AE35 ) ) >>> 0 ), count = Math.round( area * kind.density );
		for ( let i = 0; i < count; i ++ ) {

			// (one stream each: a denser patch keeps the first ones where they were)
			const own = mulberry32( Math.floor( rng() * 4294967296 ) ), r = patch.radius * Math.sqrt( own() ), a = own() * 6.283, x = r * Math.cos( a ), z = r * Math.sin( a );
			if ( own() > 1 - smoothstep( 1 - edge, 1, r / patch.radius ) ) continue;
			if ( kind.stands ) {

				const f = fbm2( x / kind.stands.over + oz + 31 * k, z / kind.stands.over + ox, 2 ) * 0.9 + 0.5;
				if ( f + ( own() - 0.5 ) * 0.25 > kind.stands.share ) continue;

			}
			const bearing: Bearing = {
				age: Math.max( 0, Math.min( 1, mix( kind.age[ 0 ], kind.age[ 1 ], own() ** ( kind.aging ?? 1 ) ) + older ) ),
				lightness: mix( kind.lightness?.[ 0 ] ?? 1, kind.lightness?.[ 1 ] ?? 1, own() ) * lighter, warmth: mix( kind.warmth?.[ 0 ] ?? 0, kind.warmth?.[ 1 ] ?? 0, own() ) + warmer,
				reach: 0, phase: own(), size: mix( kind.size[ 0 ], kind.size[ 1 ], own() ** 1.3 ), broad: 1,
			};
			bearing.broad = bearing.size;
			const yaw = own() * 6.283, flat: Vec = [ Math.cos( yaw ), 0, Math.sin( yaw ) ], slant = kind.slant ?? 0.15;
			if ( kind.lies ) {

				const piece = new GrownMesh(), turned = own() < ( kind.turned ?? 0.4 ) ? - 1 : 1;
				plant( piece, kind.member, [ 0, 0, 0 ], flat, [ 0, turned, 0 ], bearing, own );
				settle( mesh, piece, x, z, [ gauss( own ) * slant, 0, gauss( own ) * slant ], pile, 1 - ( kind.sinks ?? ( kind.member.kind === 'blade' ? 0.14 : 0.03 ) ) );
				continue;

			}
			let up: Vec = [ gauss( own ) * slant, 1, gauss( own ) * slant ];
			if ( patch.lean ) up = along( along( up, [ 1, 0, 0 ], fbm2( x / patch.lean.over + ox, z / patch.lean.over + oz, 2 ) * 2.4 * patch.lean.angle ), [ 0, 0, 1 ], fbm2( x / patch.lean.over + oz, z / patch.lean.over + ox + 50, 2 ) * 2.4 * patch.lean.angle );
			if ( patch.mound ) {

				const e = patch.radius * 0.04, gx = ( ground( x + e, z ) - ground( x - e, z ) ) / ( 2 * e ), gz = ( ground( x, z + e ) - ground( x, z - e ) ) / ( 2 * e );
				up = along( along( up, [ 1, 0, 0 ], - gx ), [ 0, 0, 1 ], - gz );

			}
			up = unit( up );
			plant( mesh, kind.member, [ x, ground( x, z ), z ], up, squareTo( flat, up ), bearing, own );

		}

	} );

}

