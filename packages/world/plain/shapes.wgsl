// needs: frame.wgsl, guest.wgsl
// Plain shapes ( Shapes.ts ).
struct Part {
	now: array<vec4f, 3>,       // the rows of its matrix
	before: array<vec4f, 3>,    // and those of the last picture
	colour: vec4f,              // the fourth: how rough
	how: vec4f,                 // how strong its lines are, how much of it is there, what it is made of, whether it throws a shade
}
struct Corner { at: vec3f, part: u32, n: vec3f, none: f32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var<storage, read> parts: array<Part>;
@group( 0 ) @binding( 2 ) var<storage, read> corners: array<Corner>;
@group( 0 ) @binding( 3 ) var<uniform> toClip: mat4x4f;

struct Seen { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) n: vec3f, @location( 2 ) moved: vec3f, @location( 3 ) @interpolate( flat ) part: u32 }

fn by( rows: array<vec4f, 3>, v: vec4f ) -> vec3f { return vec3f( dot( rows[ 0 ], v ), dot( rows[ 1 ], v ), dot( rows[ 2 ], v ) ); }

@vertex fn vs( @builtin( vertex_index ) i: u32 ) -> Seen {

	let c = corners[ i ];
	let p = parts[ c.part ];
	let at = by( p.now, vec4f( c.at, 1 ) );
	// ( what is gone has no size )
	return Seen( select( vec4f( 0 ), frame.toClip * vec4f( at, 1 ), p.how.y > 0 ), at, by( p.now, vec4f( c.n, 0 ) ), at - by( p.before, vec4f( c.at, 1 ) ), c.part );

}
@vertex fn vs_cast( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f {

	let c = corners[ i ];
	let p = parts[ c.part ];
	return select( vec4f( 0 ), toClip * vec4f( by( p.now, vec4f( c.at, 1 ) ), 1 ), p.how.w > 0 && p.how.y > 0 );

}

/** how much of a pixel lines take that lie where `v` is whole, `wide` being how much of it a pixel holds: none where they would crowd, or on a face that lies along them */
fn lineAt( v: f32, wide: f32, facing: f32 ) -> f32 {

	let w = max( wide, 1e-5 );
	let off = abs( fract( v - 0.5 ) - 0.5 ) / w;
	return ( 1 - min( off / 1.2, 1 ) ) * ( 1 - smoothstep( 0.6, 0.9, facing ) ) * ( 1 - smoothstep( 0.12, 0.4, w ) );

}

@fragment fn fs( i: Seen ) -> Told {

	let p = parts[ i.part ];
	let wide = fwidth( i.at );
	let way = normalize( i.at - frame.eye.xyz );
	let flat_ = normalize( cross( dpdx( i.at ), dpdy( i.at ) ) );
	let n = normalize( i.n );
	if ( woven( floor( i.clip.xy ), frame.lens.z ) >= p.how.y ) { discard; }
	let f = abs( n );
	let lines = max( max( lineAt( i.at.x, wide.x, f.x ), lineAt( i.at.y, wide.y, f.y ) ), lineAt( i.at.z, wide.z, f.z ) ) * p.how.x;
	// ( toward the eye, seen from inside too )
	return tells( p.colour.rgb * mix( 1.0, 0.45, lines ), p.colour.a, n * select( 1.0, -1.0, dot( n, way ) > 0.05 ), flat_ * select( 1.0, -1.0, dot( flat_, way ) > 0 ), 1, 0, i.moved, p.how.z );

}
