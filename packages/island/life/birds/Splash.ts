/*!
 * Adapted from tidewater by Daniel Greenheck (https://github.com/dgreenheck/tidewater), src/world/wildlife/Birds.js.
 * SPDX-FileCopyrightText: Copyright (c) 2026 DRG Software Solutions LLC
 * SPDX-License-Identifier: MIT
 */

import * as THREE from 'three/webgpu';
import { instancedArray, uniform } from 'three/tsl';
import { hash3i } from '../../../render/data.ts';
import { SPRAY_KIND, sprayMesh, type SprayLight } from '../../../render/index.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';

// The splashes of the seabirds' plunges, drawn as the storm's spray is drawn.
//
// A tern's plunge, its burst out of the water, a pelican's dive and the beats of its feet running
// off the water each make a splash (BirdsMotion.ts keeps them: scene time, place, size k from 0 to 1), as
// tidewater's birds make theirs: a burst of clear drops, a white cloud of spray, and for a big one
// a little mist, each more for a bigger splash. Its particles are the storm spray's sprites
// (render/ocean/Spray.ts `sprayMesh`: their look and light), but nothing integrates them: each
// particle's place is a closed form of the time since its splash, launched from the still sea's
// level with a velocity hashed from the splash and its number, falling under its kind's gravity
// and gone when it falls back into the water or its life ends. So a paused frame is the same every
// time, a scene jump shows only the splashes its own start made, and there is no history. The
// buffers are written from the CPU each frame; their count is fixed (SPLASHES of the birds, PER
// particles each), so the draw never changes. The splashes stand on the still sea, not on its
// waves: they are small and short.

// a splash's particles by kind: the most of them, how many a splash of size k makes (at + per k),
// their radius (m), their speed up and out (m/s, times the root of k for up), their life (s)
const PARTS = [
	{ kind: SPRAY_KIND.DROPLET, most: 36, at: 6, per: 30, radius: [ 0.003, 0.007 ], up: 3.5, out: [ 1.6, 1.5 ], life: 1.3 },
	{ kind: SPRAY_KIND.SPRAY, most: 16, at: 3, per: 13, radius: [ 0.1, 0.25 ], up: 2.2, out: [ 0.9, 1 ], life: 1.1 },
	{ kind: SPRAY_KIND.MIST, most: 4, at: - 4, per: 8, radius: [ 0.3, 0.35 ], up: 0.8, out: [ 0.6, 0 ], life: 2.2 },
] as const;
const PER = PARTS.reduce( ( n, p ) => n + p.most, 0 );
// longer than any particle's life (s)
const LONGEST = 4;
// each kind's gravity (m/s^2: render/ocean/Spray.ts KIND.grav), by its kind's number
const GRAVITY = [ 9.81, 0.3, 9.81, 8.5 ];
// the distance the splashes fade out by (m)
const FAR = 300;
const SALT = 0x5b1a;

export class BirdSplash {

	readonly mesh: THREE.Mesh;
	private readonly pos: THREE.StorageBufferNode<'vec4'>;
	private readonly vel: THREE.StorageBufferNode<'vec4'>;
	private readonly info: THREE.StorageBufferNode<'vec4'>;

	/** `splashes`: how many the birds keep; `light`, the spray's light (RenderStages.ts). */
	constructor( splashes: number, light: SprayLight ) {

		const N = splashes * PER;
		this.pos = instancedArray( N, 'vec4' ).setName( 'birdSplashPos' ) as unknown as THREE.StorageBufferNode<'vec4'>;
		this.vel = instancedArray( N, 'vec4' ).setName( 'birdSplashVel' ) as unknown as THREE.StorageBufferNode<'vec4'>;
		this.info = instancedArray( N, 'vec4' ).setName( 'birdSplashInfo' ) as unknown as THREE.StorageBufferNode<'vec4'>;
		this.mesh = sprayMesh( { pos: this.pos, vel: this.vel, info: this.info, count: N }, { intensity: uniform( 1 ), gate: uniform( 1 ), maxDistance: uniform( FAR ) }, light, 'birdSplash' );

	}

	/** Writes the particles of `splashes` (BirdsMotion.ts: scene time, x, z, size each) at scene time `time`. */
	update( splashes: Float64Array, time: number ): void {

		const P = this.array( this.pos ), V = this.array( this.vel ), I = this.array( this.info );
		const n = splashes.length / 4;
		for ( let e = 0; e < n; e ++ ) {

			const t0 = splashes[ e * 4 ], x = splashes[ e * 4 + 1 ], z = splashes[ e * 4 + 2 ], k = splashes[ e * 4 + 3 ];
			// (none made, or every particle's life over: LONGEST)
			const age = time - t0, live = age >= 0 && age < LONGEST, key = live ? Math.floor( t0 * 1000 ) : 0;
			let i = e * PER;
			for ( const part of PARTS ) {

				const made = live ? Math.min( part.most, Math.max( 0, Math.round( part.at + part.per * k ) ) ) : 0;
				for ( let j = 0; j < part.most; j ++, i ++ ) {

					const o = i * 4;
					I[ o + 1 ] = 0;
					if ( j >= made ) continue;
					const h = ( salt: number ) => hash3i( key + e, j * 8 + salt, SALT + part.kind );
					const g = GRAVITY[ part.kind ];
					const a = h( 0 ) * Math.PI * 2, r = Math.sqrt( h( 1 ) ) * ( part.out[ 0 ] + part.out[ 1 ] * k );
					const vx = Math.cos( a ) * r, vz = Math.sin( a ) * r, vy = part.up * Math.sqrt( k ) * ( 0.6 + 0.8 * h( 2 ) );
					// (a drop or a cloud of spray is gone once it falls back into the water)
					const fall = part.kind === SPRAY_KIND.MIST ? Infinity : ( vy + Math.sqrt( vy * vy + 2 * g * 0.05 ) ) / g;
					const life = Math.min( part.life * ( 0.8 + 0.4 * h( 3 ) ), fall );
					if ( age >= life ) continue;
					const spread = 0.2 * ( 0.5 + k );
					P[ o ] = x + ( h( 4 ) - 0.5 ) * spread + vx * age;
					P[ o + 1 ] = SEA_LEVEL + 0.05 + vy * age - 0.5 * g * age * age;
					P[ o + 2 ] = z + ( h( 5 ) - 0.5 ) * spread + vz * age;
					P[ o + 3 ] = age;
					V[ o ] = vx; V[ o + 1 ] = vy - g * age; V[ o + 2 ] = vz;
					V[ o + 3 ] = part.radius[ 0 ] + ( part.radius[ 1 ] - part.radius[ 0 ] ) * h( 6 );
					I[ o ] = part.kind; I[ o + 1 ] = life; I[ o + 2 ] = SEA_LEVEL; I[ o + 3 ] = h( 7 );

				}

			}

		}
		for ( const b of [ this.pos, this.vel, this.info ] ) ( b.value as THREE.BufferAttribute ).needsUpdate = true;

	}

	private array( b: THREE.StorageBufferNode<'vec4'> ): Float32Array {

		return ( b.value as THREE.BufferAttribute ).array as Float32Array;

	}

}
