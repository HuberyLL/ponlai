// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl
// The leaves that the wind carries: blades that are hollow along their rib and bent from end to end, thin enough for the light to come through.
struct Leaf { x: vec4f, y: vec4f, z: vec4f, spare: vec4f }
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> leaves: array<Leaf>;

const UP = 8u;
const ASIDE = 4u;

/** A place on a leaf that is 1 long, from its stalk to its tip, and which way it faces there. */
struct Blade { at: vec3f, faces: vec3f, own: vec2f }
fn bladeAt( v: u32, bent: f32, broad: f32 ) -> Blade {

	let k = v % 6;
	let square = v / 6;
	let u = f32( square % ASIDE + select( 0u, 1u, k == 1 || k == 2 || k == 4 ) ) / f32( ASIDE ) * 2 - 1;
	let t = f32( square / ASIDE + select( 0u, 1u, k == 2 || k == 4 || k == 5 ) ) / f32( UP );
	let wide = 0.3 * broad * pow( sin( PI * pow( t, 0.8 ) ), 0.8 ) + 0.012 * ( 1 - t );
	let bow = mix( 0.2, 1.1, bent );
	let y = t - 0.5;
	let deep = 0.35 * wide * abs( u );
	return Blade( vec3f( u * wide, y, deep - bow * y * y ), normalize( vec3f( - 0.35 * sign( u ) * min( abs( u ) * 4, 1 ), 2 * bow * y, 1 ) ), vec2f( u, t ) );

}

struct Corner { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) faces: vec3f, @location( 2 ) own: vec2f, @location( 3 ) @interpolate( flat ) which: u32 }

fn stood( l: Leaf, p: vec3f ) -> vec3f { let q = vec4f( p, 1 ); return vec3f( dot( l.x, q ), dot( l.y, q ), dot( l.z, q ) ); }

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	let l = leaves[ which ];
	if ( l.spare.y <= 0 ) { return Corner( vec4f( 0, 0, 2, 1 ), vec3f( 0 ), vec3f( 0 ), vec2f( 0 ), 0 ); }
	let b = bladeAt( v, l.spare.x, l.spare.z );
	let at = stood( l, b.at );
	let clip = eye.toClip * vec4f( at, 1 );
	return Corner( clip + vec4f( eye.jitter.xy * clip.w, 0, 0 ), at, vec3f( dot( l.x.xyz, b.faces ), dot( l.y.xyz, b.faces ), dot( l.z.xyz, b.faces ) ), b.own, which );

}

@fragment fn fs( i: Corner, @builtin( front_facing ) front: bool ) -> Thing {

	let l = leaves[ i.which ];
	let toEye = eye.at.xyz - i.at;
	var n = normalize( i.faces );
	if ( dot( n, toEye ) < 0 ) { n = - n; }
	var flat_ = normalize( cross( dpdx( i.at ), dpdy( i.at ) ) );
	if ( dot( flat_, toEye ) < 0 ) { flat_ = - flat_; }
	// (veins run aslant from the rib to the edge)
	let rib = exp( - abs( i.own.x ) * 14 );
	let vein = smoothstep( 0.75, 1.0, cos( 2 * PI * ( i.own.y * 7 - abs( i.own.x ) * 1.6 ) ) ) * 0.35;
	let old = l.spare.x;
	let colour = mix( mix( vec3f( 0.13, 0.2, 0.05 ), vec3f( 0.36, 0.28, 0.13 ), smoothstep( 0.25, 0.6, old ) ), vec3f( 0.2, 0.11, 0.045 ), smoothstep( 0.7, 0.9, old ) ) * mix( 1.0, 1.5, max( rib, vein ) );
	return written( Solid( colour, 0.5, colour * vec3f( 1.25, 1.2, 0.7 ) * ( 1 - 0.6 * rib ), 0.5, n, flat_, LEAF | FIRM, 0.6, vec3f( 0 ) ) );

}

@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	let l = leaves[ which ];
	if ( l.spare.y <= 0 ) { return vec4f( 0, 0, 2, 1 ); }
	return castAt( stood( l, bladeAt( v, l.spare.x, l.spare.z ).at ) );

}
