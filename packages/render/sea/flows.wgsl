// flows.wgsl: how the water's velocity and the boils' are kept in a field of foam, in numbers of half the length: they are made anew in every step, so nothing of what that loses adds up, and it is
// the fetching of these fields that the foam's steps take their time for.

// velocity, air ( below nothing: the ground is bare ), stirring
fn flow_of( f: vec2u ) -> vec4f { return vec4f( unpack2x16float( f.x ), unpack2x16float( f.y ) ); }
fn as_flow( f: vec4f ) -> vec2u { return vec2u( pack2x16float( f.xy ), pack2x16float( f.zw ) ); }

// what crosses a cell's right and upper sides
fn sides_of( s: u32 ) -> vec2f { return unpack2x16float( s ); }
fn as_sides( s: vec2f ) -> u32 { return pack2x16float( s ); }

// The stirring that carry.wgsl hands on is below nothing where the water is another, a river's beside the sea, whose foam has numbers of its own ( foam.wgsl ).
fn as_other( stir: f32, other: bool ) -> f32 { return select( stir, - stir - 1e-4, other ); }
fn is_other( w: f32 ) -> bool { return w < 0.0; }
fn stir_of( w: f32 ) -> f32 { return select( w, max( - w - 1.01e-4, 0.0 ), w < 0.0 ); }
