// needs: common.wgsl ( of the light ), writes.wgsl
// Pieces that fly about, and the wood of a fire ( Pieces.ts ): what each is like follows from its shape's place among all ( Shapes.ts `NAMES` ).
struct At { place: vec3f, what: f32, faces: vec3f, spare: f32 }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> corners: array<At>;
@group( 0 ) @binding( 2 ) var<storage, read> rows: array<vec4f>;          // three to a copy ( render/effects/chips.wgsl )
@group( 0 ) @binding( 3 ) var<uniform> burns: array<vec4f, 3>;            // the light of glowing coal, and the second it is; how wide the picture of the ground is, half of it, metres, and how much of a figure has worn away; and the light its edge gives where it does
@group( 0 ) @binding( 4 ) var soil: texture_2d<f32>;                      // the ground's colour, seen from above
@group( 0 ) @binding( 5 ) var<uniform> toClip: mat4x4f;

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) @interpolate( flat ) what: vec2u, @location( 3 ) on: vec3f, @location( 4 ) @interpolate( flat ) ground: vec3f }

fn standsAt( p: vec3f, copy: u32 ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( rows[ 3 * copy ], q ), dot( rows[ 3 * copy + 1 ], q ), dot( rows[ 3 * copy + 2 ], q ) ); }

/** The ground there, dry: where plants hide it, the earth that they stand in. */
fn earthAt( p: vec3f ) -> vec3f {

	const FINE = 3;
	let side = f32( textureDimensions( soil, FINE ).x );
	let c = textureLoad( soil, vec2i( clamp( ( p.xz / ( 2 * burns[ 1 ].x ) + 0.5 ) * side, vec2f( 0 ), vec2f( side - 1 ) ) ), FINE ).rgb;
	return select( vec3f( 0.175, 0.12, 0.074 ), c, c.r > c.g );

}

@vertex fn vs( @builtin( vertex_index ) k: u32, @builtin( instance_index ) copy: u32 ) -> Corner {

	let c = corners[ k ];
	let p = standsAt( c.place, copy );
	let n = vec3f( dot( rows[ 3 * copy ].xyz, c.faces ), dot( rows[ 3 * copy + 1 ].xyz, c.faces ), dot( rows[ 3 * copy + 2 ].xyz, c.faces ) );
	let clip = eye.toClip * vec4f( p, 1 );
	let what = u32( c.what );
	var ground = vec3f( 0 );
	if ( what < 2 ) { ground = earthAt( standsAt( vec3f( 0 ), copy ) ); }
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), p, n, vec2u( what, copy ), c.place, ground );

}
@vertex fn vs_cast( @builtin( vertex_index ) k: u32, @builtin( instance_index ) copy: u32 ) -> @builtin( position ) vec4f { return toClip * vec4f( standsAt( corners[ k ].place, copy ), 1 ); }

/** An uneven field over a shape, 0 to 1, by what stands in a box without end. */
fn lotAt( q: vec3i ) -> f32 {

	var h = ( bitcast<u32>( q.x ) * 1597334677u ) ^ ( bitcast<u32>( q.y ) * 3812015801u ) ^ ( bitcast<u32>( q.z ) * 2798796415u );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	return f32( ( h ^ ( h >> 13 ) ) & 0xffffff ) / 16777216.0;

}
fn unevenAt( p: vec3f ) -> f32 {

	let i = vec3i( floor( p ) );
	let f = fract( p );
	let t = f * f * ( 3 - 2 * f );
	var sum = 0.0;
	for ( var k = 0; k < 8; k ++ ) { let o = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 ); let w = select( 1 - t, t, o == vec3i( 1 ) ); sum += w.x * w.y * w.z * lotAt( i + o ); }
	return sum;

}

@fragment fn fs( i: Corner ) -> Thing {

	let off = i.at - eye.at.xyz;
	let across = cross( dpdx( i.at ), dpdy( i.at ) );
	let flat_ = normalize( across ) * select( 1.0, - 1.0, dot( across, off ) > 0 );
	var n = normalize( i.faces );
	n *= select( 1.0, - 1.0, dot( n, off ) > 0 );
	let own = f32( ( i.what.y * 2654435769u ) >> 24 ) / 255;
	let q = i.on + 7 * own;
	let coarse = unevenAt( q * 9 );
	let fine = unevenAt( q * 38 );
	var s = Solid( vec3f( 0.2 ), 0.8, vec3f( 0 ), 0.4, n, flat_, FIRM | THICK, 1, vec3f( 0 ) );
	switch ( i.what.x ) {

		case 0: { s.front = i.ground * ( 0.62 + 0.35 * coarse + 0.2 * fine ); s.rough = 0.92; }
		// ( a stone is of the land's own rock: grey, with a breath of the ground on it )
		case 1: { s.front = mix( vec3f( 0.21, 0.2, 0.185 ), i.ground, 0.25 ) * ( 0.7 + 0.4 * coarse + 0.25 * fine ); }
		case 2: { s.front = vec3f( 0.42, 0.3, 0.17 ) * ( 0.7 + 0.45 * unevenAt( q * vec3f( 5, 60, 60 ) ) ); s.rough = 0.75; }
		case 3: { s.front = vec3f( 0.6, 0.44, 0.26 ) * ( 0.75 + 0.4 * unevenAt( q * vec3f( 5, 60, 60 ) ) ); s.rough = 0.7; }
		case 4: {

			let shaft = 1 - smoothstep( 0.006, 0.014, abs( i.on.z ) );
			s.front = vec3f( 0.5, 0.49, 0.47 ) * ( 0.8 + 0.25 * unevenAt( vec3f( ( q.x - abs( i.on.z ) * 0.8 ) * 90, 0, own * 9 ) ) ) * ( 1 - 0.35 * shaft );
			s.through = vec3f( 0.2, 0.19, 0.18 ) * ( 1 - shaft );
			s.kind = FIRM | LEAF | ( 40u << 8 );
			s.rough = 0.6;

		}
		case 5: {

			// ( some are torn off green, most lay there dry )
			let age = smoothstep( 0.25, 0.6, own );
			let rib = 1 - smoothstep( 0.004, 0.012, abs( abs( fract( ( i.on.x + abs( i.on.z ) * 0.9 ) * 7 ) - 0.5 ) - 0.5 ) * 0.14 );
			s.front = mix( vec3f( 0.07, 0.12, 0.025 ), vec3f( 0.3, 0.2, 0.085 ), age ) * ( 0.75 + 0.45 * coarse ) * ( 1 - 0.2 * rib );
			s.through = mix( vec3f( 0.09, 0.15, 0.02 ), vec3f( 0.19, 0.11, 0.03 ), age ) * ( 1 - 0.5 * rib );
			s.kind = FIRM | LEAF | ( 60u << 8 );
			s.rough = 0.55;

		}
		case 6: {

			// ( charred where it lies in the fire, with cracks that glow; past that still bark )
			let burnt = 1 - smoothstep( 0.02, 0.3, i.on.x + 0.5 + 0.2 * ( coarse - 0.5 ) - 0.12 );
			let cracks = smoothstep( 0.1, 0.02, abs( unevenAt( q * vec3f( 26, 20, 20 ) ) - 0.5 ) ) * smoothstep( 0.35, 0.6, coarse );
			let breath = 0.6 + 0.4 * sin( 1.7 * burns[ 0 ].w + 9 * own + 11 * coarse ) * sin( 0.9 * burns[ 0 ].w + 5 * fine );
			s.front = mix( vec3f( 0.1, 0.07, 0.048 ), vec3f( 0.022, 0.02, 0.019 ), burnt ) * ( 0.6 + 0.7 * fine );
			s.front = mix( s.front, vec3f( 0.33, 0.32, 0.3 ), burnt * smoothstep( 0.62, 0.8, fine ) * 0.6 );
			s.glow = burns[ 0 ].rgb * ( burnt * burnt * cracks * breath );
			s.rough = 0.8;

		}
		case 8: {

			let hilt = i.on.y < 0.0005;
			s.front = select( vec3f( 0.62, 0.61, 0.58 ), select( vec3f( 0.055, 0.035, 0.022 ), vec3f( 0.5, 0.36, 0.14 ), i.on.y > -0.0175 || i.on.y < -0.142 ), hilt );
			s.kind = select( FIRM | THICK | METAL, FIRM | THICK, hilt && i.on.y < -0.0175 && i.on.y > -0.142 );
			s.rough = select( 0.24, 0.5, hilt );
			s.shine = 1;
			s.normal = flat_;

		}
		case 9: {

			// ( grey cloth all over. It goes place by place, and where it does its edge glows )
			let holds = 0.7 * unevenAt( i.on * 14 ) + 0.3 * unevenAt( i.on * 43 );
			let left = holds * 0.98 + 0.01 - burns[ 1 ].y;
			if ( burns[ 1 ].y > 0 && left < 0 ) { discard; }
			s.front = vec3f( 0.17, 0.165, 0.155 ) * ( 0.85 + 0.3 * unevenAt( i.on * 60 ) );
			s.glow = burns[ 2 ].rgb * select( 0.0, 1 - smoothstep( 0.0, 0.035, left ), burns[ 1 ].y > 0 );
			s.shine = 0.25;

		}
		default: {

			let breath = 0.55 + 0.45 * sin( 1.3 * burns[ 0 ].w + 19 * own ) * sin( 0.7 * burns[ 0 ].w + 7 * coarse );
			let ash = smoothstep( 0.45, 0.7, fine );
			s.front = mix( vec3f( 0.03 ), vec3f( 0.36, 0.35, 0.33 ), ash );
			s.glow = burns[ 0 ].rgb * ( ( 1 - 0.85 * ash ) * smoothstep( 0.25, 0.7, coarse ) * breath * 1.6 );

		}

	}
	var told = written( s );
	// ( the wood of a fire stays where it is )
	if ( i.what.x == 6 || i.what.x == 7 || i.what.x == 9 ) { told.moves.w = SAYS; }
	return told;

}
