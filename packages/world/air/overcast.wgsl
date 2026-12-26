// needs: frame.wgsl
// Where the shadows of the clouds are kept: a square round the eye that moves by steps ( clouds.wgsl `shade` ).
const SHADED = 14000.0;       // how wide it is, metres
fn shadeFrom( uv: vec2f ) -> vec2f { return floor( frame.eye.xz / 200 ) * 200 + ( uv - 0.5 ) * SHADED; }
fn shadeAt( at: vec3f ) -> vec2f { let s = frame.sun.xz / max( frame.sun.y, 0.08 ); return ( at.xz - s * at.y - floor( frame.eye.xz / 200 ) * 200 ) / SHADED + 0.5; }
