import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, asin, atan, bool, clamp, dot, exp, float, fract, max, mat3, min, modelWorldMatrix, normalize, select, smoothstep, step, texture3D, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { liftKeyWorld } from '../lighting/KeyLift.ts';
import { shared } from '../shared.ts';
import type { PersonFile, Triple } from './PeopleFile.ts';
import type { PersonUniforms } from './PeopleMaterial.ts';

// What of the key light reaches a point past its own body and through its hair.
//
// No shadow map of a scene has texels fine enough for a nose, a lip or the fingers. A body's shade on
// itself depends only on how it stands and on where the light is, so its file holds, for each point
// and each of a number of directions round its normal, how high the body stands there (a horizon map:
// Max 1988, "Horizon Mapping: Shadows for Bump-Mapped Surfaces"), and the vertex stage compares the
// light's height with it. The difference is a varying, so the shade's edge runs through the
// triangles as sharply as the pixels draw it.
//
// The hair is to the light a cloud: the file holds how much of a ray its strands take in each cell
// of a grid round the head, and how far the cell lies from the skin. The vertex stage walks from the
// point toward the light through it, for the hair's own shade and for its shade on the brow and the
// neck. A second grid of the same cells holds from where the light round the head comes to each, which
// is the way the hair faces there. All people's clouds lie in one volume texture, each in a slot of its
// own.
//
// The head stands far over the shoulders, and the light comes in under a chin and round a jaw: one
// height in each direction cannot tell that. Its shade is asked of the distances in the grid instead,
// by how near the light's way comes to the skin (`pastHead`).

type F = THREE.Node<'float'>;
type B = THREE.Node<'bool'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** how soft the edge of a body's own shade is (radians) */
const SOFT = 0.09;
/** how far (m) a ray is walked through the hair, and in how many steps */
const REACH = 0.21, STEPS = 9;
/** how far from the skin (m), either way, the distances to it reach that a cell can hold; and how much too far
 * a chin or a jaw seems to lie, read between cells that are as broad as it is round (m) */
const HOLDS = 0.06, ROUNDED = 0.0012;
/** from how far off (m) the head is asked for by those distances: what is nearer, the heights in the file
 * tell */
const APART = 0.05;

/** The key's direction in the drawn object's own space. */
export const keyLocal = (): V3 => normalize( liftKeyWorld( shared.sunDir as unknown as V3 ).mul( mat3( modelWorldMatrix ) ) );

/** The height (radians) of the light over what the body holds up against it round the point, 0 at the
 * edge of its shade, for the vertex stage. `rows` are the directions' heights, four to a row; `n`
 * and `l` are the normal and the light in the object's own space. */
export function heightOverBody( rows: V4[], n: V3, l: V3 ): F {

	const ways = rows.length * 4;
	return Fn( () => {

		// two directions along the skin, as the file's maker took them
		const k = float( 1 ).div( max( n.y.add( 1 ), 1e-4 ) ).toVar(), m = n.x.mul( n.z ).mul( k ).negate().toVar();
		const T = vec3( n.x.mul( n.x ).mul( k ).oneMinus(), n.x.negate(), m ), B = vec3( m, n.z.negate(), n.z.mul( n.z ).mul( k ).oneMinus() );
		const at = fract( atan( dot( l, B ), dot( l, T ) ).div( 2 * Math.PI ).add( 1 ) ).mul( ways ).toVar();
		const stands = float( 0 ).toVar();
		rows.forEach( ( row, r ) => {

			// (each direction's share: a tent of one step round the circle)
			const away = abs( fract( vec4( 0, 1, 2, 3 ).add( r * 4 + ways / 2 ).sub( at ).div( ways ).add( 1 ) ).mul( ways ).sub( ways / 2 ) );
			stands.addAssign( dot( row, max( away.oneMinus(), 0 ) ) );

		} );
		// (as angles: their sines hardly differ near the normal, where a closed fold would let half the light
		// in; what is closed all round stays so even for a light straight along it)
		return asin( clamp( dot( l, n ), 0, 1 ) ).sub( asin( clamp( stands, 0, 1 ) ) ).sub( smoothstep( 0.985, 1, stands ).mul( 0.3 ) );

	} )() as unknown as F;

}

/** The share of the key that passes, from the varying of `heightOverBody`. */
export const pastBody = ( height: F ): F => smoothstep( - SOFT, SOFT * 0.15, height );

/** The slot a person's cloud has in the volume, its cells there and the size of one (m). */
export interface HairCloud { lo: THREE.Vector3; cells: THREE.Vector3; at: THREE.Vector3; inverseCell: number; thick: number }

export class HairClouds {

	readonly texture: THREE.Data3DTexture;
	/** from where the light round it comes to each cell (a direction, the longer the more it comes from
	 * one side, as rgb), and how open the cell lies */
	readonly around: THREE.Data3DTexture;
	readonly slots: HairCloud[];

	/** `room`: the cells the largest cloud has that one of them may be given later (`set`). */
	constructor( people: PersonFile[], room: Triple = [ 0, 0, 0 ] ) {

		// side by side along x, each with an empty cell round it
		const shapes = people.map( ( p ) => p.numbers.hair.cells.map( ( c, k ) => Math.max( c, room[ k ] ) ) ), width = shapes.reduce( ( w, s ) => w + s[ 0 ] + 1, 0 );
		const height = Math.max( ...shapes.map( ( s ) => s[ 1 ] ) ), depth = Math.max( ...shapes.map( ( s ) => s[ 2 ] ) );
		const volume = ( name: string, channels: number ): THREE.Data3DTexture => {

			const t = new THREE.Data3DTexture( new Uint8Array( width * height * depth * channels ), width, height, depth );
			t.format = channels === 2 ? THREE.RGFormat : THREE.RGBAFormat;
			t.minFilter = t.magFilter = THREE.LinearFilter;
			t.unpackAlignment = 1;
			t.name = `the hair as clouds: ${ name }`;
			return t;

		};
		this.texture = volume( 'cloud', 2 );
		this.around = volume( 'around', 4 );
		let x0 = 0;
		this.slots = shapes.map( ( [ w ] ) => {

			const slot = { lo: new THREE.Vector3(), cells: new THREE.Vector3(), at: new THREE.Vector3( x0, 0, 0 ), inverseCell: 1, thick: 0 };
			x0 += w + 1;
			return slot;

		} );
		people.forEach( ( p, i ) => this.set( i, p ) );

	}

	/** Gives the i-th slot a person's cloud. */
	set( i: number, person: PersonFile ): void {

		const [ w, h, d ] = person.numbers.hair.cells, x0 = this.slots[ i ].at.x;
		for ( const [ name, texture, channels ] of [ [ 'cloud', this.texture, 2 ], [ 'around', this.around, 4 ] ] as const ) {

			const own = person.array( name, 'uint8' ), { data, width, height } = texture.image as { data: Uint8Array; width: number; height: number };
			// (the file's cells run along the breadth first, then the height, then the depth)
			for ( let z = 0; z < d; z ++ ) for ( let y = 0; y < h; y ++ ) {

				const from = ( z * h + y ) * w * channels;
				data.set( own.subarray( from, from + w * channels ), ( ( z * height + y ) * width + x0 ) * channels );

			}
			texture.needsUpdate = true;

		}
		this.place( i, person );

	}

	/** Puts the i-th cloud where the person's head is. */
	place( i: number, { numbers: { hair } }: PersonFile ): void {

		const slot = this.slots[ i ];
		slot.lo.set( ...hair.lo );
		slot.cells.set( ...hair.cells );
		slot.inverseCell = 1 / hair.cell;
		slot.thick = hair.thick;

	}

}

type CloudUniforms = { lo: V4; cells: V4; at: V4 };

/** The drawn person's cloud, as uniforms set for each draw. */
export function cloudUniforms(): CloudUniforms {

	const own = ( set: ( v: THREE.Vector4, c: HairCloud, rows: PersonUniforms[ 'rows' ] ) => THREE.Vector4 ): V4 => {

		const value = new THREE.Vector4();
		return uniform( value ).onObjectUpdate( ( { object }, self ) => {

			const person = object?.userData.person as PersonUniforms | undefined;
			return person ? set( ( self as unknown as { value: THREE.Vector4 } ).value, person.cloud, person.rows ) : undefined;

		} ) as unknown as V4;

	};
	return {
		lo: own( ( v, c ) => v.set( c.lo.x, c.lo.y, c.lo.z, c.inverseCell ) ),
		cells: own( ( v, c ) => v.set( c.cells.x, c.cells.y, c.cells.z, c.thick ) ),
		// (and what its strands keep of the light they take out of its way)
		at: own( ( v, c, rows ) => v.set( c.at.x, c.at.y, c.at.z, rows.mass.w ) ),
	};

}

/** From where the light round the head comes to a strand at `p` (the object's own space; the longer the
 * more it comes from one side) and how open it lies there, for the vertex stage. */
export function aroundHair( clouds: HairClouds, u: CloudUniforms, p: V3 ): V4 {

	const { width, height, depth } = clouds.around.image as { width: number; height: number; depth: number };
	const near = clamp( p.sub( u.lo.xyz ).mul( u.lo.w ), vec3( 0.5 ), u.cells.xyz.sub( 0.5 ) );
	const read = texture3D( clouds.around, near.add( u.at.xyz ).div( vec3( width, height, depth ) ) ).level( float( 0 ) ) as unknown as V4;
	return vec4( read.xyz.mul( 2 ).sub( 1 ), read.w ) as unknown as V4;

}

/** What lies on the key's way to a point `p` (the object's own space), as depths of which the light keeps
 * exp( - depth ): the hair, and the head. For the vertex stage. `first`: how far (m) from the point the
 * walk begins. */
export function takenByHair( clouds: HairClouds, u: CloudUniforms, p: V3, l: V3, first: number ): V2 {

	const { width, height, depth } = clouds.texture.image as { width: number; height: number; depth: number };
	return Fn( () => {

		const from = p.sub( u.lo.xyz ).mul( u.lo.w ).toVar(), way = l.mul( u.lo.w ).toVar(), taken = vec2( 0 ).toVar();
		const step_ = ( REACH - first ) / STEPS;
		Loop( { start: 0, end: STEPS, type: 'int', condition: '<' }, ( { i } ) => {

			const q = from.add( way.mul( float( i ).add( 0.5 ).mul( step_ ).add( first ) ) );
			const near = clamp( q, vec3( 0.5 ), u.cells.xyz.sub( 0.5 ) ).toVar();
			const inside = step( dot( abs( q.sub( near ) ), vec3( 1 ) ), 0.75 );
			const cell = ( texture3D( clouds.texture, near.add( u.at.xyz ).div( vec3( width, height, depth ) ) ).level( float( 0 ) ) as unknown as V4 ).toVar();
			taken.addAssign( vec2( cell.r.mul( cell.r ).mul( u.cells.w ), smoothstep( 0.483, 0.517, cell.g ).mul( 400 ) ).mul( inside ) );

		} );
		return taken.mul( step_ );

	} )() as unknown as V2;

}

/** The share of the key that comes through the hair to a point under it, straight or handed on. `head`: how
 * much the head itself stands in the way (0 for the skin, whose own shade is `heightOverBody`'s). */
export function throughHair( clouds: HairClouds, u: CloudUniforms, p: V3, l: V3, first: number, head: number | F ): F {

	const taken = takenByHair( clouds, u, p, l, first ).toVar();
	return exp( taken.x.mul( u.at.w ).add( taken.y.mul( head as number ) ).negate() ) as unknown as F;

}

/** By how much (radians) a way `l` from a point `p` (the object's own space) keeps clear of the head and the
 * neck: 0 at the edge of their shade as `heightOverBody` counts it, so that the lesser of the two tells.
 * For the vertex stage. `asks`: whether the point does so at all; `places`: at how many places of the way
 * the distance is read. */
export function pastHead( clouds: HairClouds, u: CloudUniforms, p: V3, l: V3, asks: B = bool( true ) as unknown as B, places = 15 ): F {

	const { width, height, depth } = clouds.texture.image as { width: number; height: number; depth: number };
	return Fn( () => {

		// (how far off the way comes into the grid and leaves it)
		const from = p.sub( u.lo.xyz ).mul( u.lo.w ).toVar(), way = l.mul( u.lo.w ).add( 1e-4 ).toVar();
		const one = vec3( 0.5 ).sub( from ).div( way ).toVar(), other = u.cells.xyz.sub( 0.5 ).sub( from ).div( way ).toVar();
		const comes = min( one, other ).toVar(), goes = max( one, other ).toVar();
		const first = max( max( comes.x, comes.y ), max( comes.z, APART ) ).toVar(), last = min( min( goes.x, goes.y ), goes.z ).toVar();
		const least = float( 1 ).toVar();
		If( asks.and( last.greaterThan( first ) ), () => {

			// (the distances at the last two places; so set that the first two never seem to pass by a thing)
			const pace = last.sub( first ).div( places - 1 ).toVar(), before = vec2( - 4, - 1 ).toVar();
			Loop( { start: 0, end: places, type: 'int', condition: '<' }, ( { i } ) => {

				const off = float( i ).mul( pace ).add( first ).toVar();
				const cell = texture3D( clouds.texture, way.mul( off ).add( from ).add( u.at.xyz ).div( vec3( width, height, depth ) ) ).level( float( 0 ) ) as unknown as V4;
				const far = float( 0.5 ).sub( cell.g ).mul( 2 * HOLDS ).sub( ROUNDED ).toVar();
				// between two places the way may have come nearer still: it passes a round thing along a parabola
				const bend = before.x.sub( before.y.mul( 2 ) ).add( far ).toVar(), slope = before.x.sub( far ).mul( 0.5 ).toVar();
				const at = slope.div( max( bend, 1e-6 ) ).toVar();
				const nearest = before.y.sub( slope.mul( at ).mul( 0.5 ) ).div( at.sub( 1 ).mul( pace ).add( off ) ).toVar();
				const passes = bend.greaterThan( 1e-6 ).and( abs( at ).lessThan( 1 ) );
				least.assign( min( least, min( far.div( off ), select( passes, nearest, float( 1 ) ) ) ) );
				before.assign( vec2( before.y, far ) );

			} );

		} );
		// (what passes through a chin ends there, however thin it is at that place)
		return min( least, least.mul( 1.7 ) ).sub( SOFT * 0.42 );

	} )() as unknown as F;

}
