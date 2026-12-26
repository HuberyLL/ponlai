// needs: common.wgsl, format.wgsl
// Where the corners of what the detail system draws go in a map of what casts shade: as it rests, and as depth.wgsl
// has it for what is drawn copy by copy. (Stands in for the detail system's still.wgsl.)
@group( 0 ) @binding( 20 ) var<uniform> map: Map;
@group( 0 ) @binding( 21 ) var<storage, read> kinds: array<u32>;      // of each of its materials: common.wgsl's

fn moved( rest: vec3f, sway: vec3f ) -> vec3f { return rest; }

fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f {

	let kind = kinds[ material ];
	let thick = ( kind & THICK ) > 0;
	let at = mapped( map, place - select( vec3f( 0 ), normal / max( length( normal ), 1e-6 ) * ( map.slope.w / length( map.d.xyz ) ), thick ) );
	return vec4f( at.xy, max( at.z + select( map.slope.w, select( map.light.w, 0, thick ), thick || ( kind & ( LEAF | SMALL ) ) > 0 ), 0 ), 1 );

}

fn covers( uv: vec2f, material: u32, across: vec2f, up: vec2f ) -> bool { return true; }
