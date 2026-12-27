// sea.wgsl: the round sea, for whatever has to know where it is met. The eye's own level is z 0 where it stands.

const BEND = 6.7270e-8;		// 1 / ( 2 earth radii ), 1/m; light bends a little with the earth, as if it were a sixth wider

// How far a line goes till it meets the round sea; 1e9 if it does not.
fn meets_sea( o: vec3f, d: vec3f ) -> f32 {

	let a = dot( d.xy, d.xy ) * BEND;
	let b = d.z + 2.0 * dot( o.xy, d.xy ) * BEND;
	let c = o.z + dot( o.xy, o.xy ) * BEND;
	let q = b * b - 4.0 * a * c;
	if ( q < 0.0 || b >= 0.0 ) { return 1e9; }
	return 2.0 * c / ( - b + sqrt( q ) );

}
