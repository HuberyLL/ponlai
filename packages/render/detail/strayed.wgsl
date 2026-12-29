// Where a ball is with all that lies in it when it moves, for things of which only is known how far any may stray from where it rests: anywhere so near ( walk.wgsl ).
fn carried( rest: vec3f, reach: f32, sways: vec2f ) -> vec4f { return vec4f( rest, reach + walk.strays ); }
