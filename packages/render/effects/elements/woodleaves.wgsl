// needs: common.wgsl, volume.wgsl, writes.wgsl, castmap.wgsl, castown.wgsl, lumps.wgsl, power.wgsl, wood.wgsl
// The leaves and the flowers of the wood. A leaf is one sheet, folded along its midrib and rolled up from its end as long as
// it is young; it opens, bends back, and rolls up again once it is dry. A flower has five petals, each turned a little like a vane.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read> leaves_: array<Leaf>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;

/** Rows along a leaf, the first of them its stalk, and squares across: fewer from afar, and for the sun; so much of its length is stalk. */
override ROWS: u32 = 13u;
override STALKS: u32 = 2u;
override ACROSS: u32 = 4u;
const STALK = 0.16;

struct Corner {
	@builtin( position ) clip: vec4f,
	@location( 0 ) at: vec3f,
	@location( 1 ) off: vec3f,       // the way its upper face looks
	@location( 2 ) goes: vec3f,
	@location( 3 ) on: vec3f,        // how far along its blade, 0 to 1; how far aside, over its length; and over its half width there
	@location( 4 ) @interpolate( flat ) which: u32,
}

/** Half how wide a leaf is, over how long its blade is, where it is widest being 1. */
fn outline( t: f32 ) -> f32 {

	let drawn = 1 - 0.55 * smoothstep( 0.6, 0.92, t ) * smoothstep( 1.02, 0.9, t );
	return 1.9 * pow( max( t, 0 ), 0.55 ) * pow( max( 1 - t, 0 ), 1.1 ) * drawn;

}

/** A leaf, and which energy it is of (woodgrows.wgsl puts the two into one number). */
fn leafOf( which: u32 ) -> Leaf { var l = leaves_[ which ]; l.lot = fract( l.lot ); return l; }
fn sapOf( which: u32 ) -> vec3f { return powers[ u32( leaves_[ which ].lot ) ].hot; }

struct Sheet { at: vec3f, faces: vec3f, goes: vec3f, on: vec3f }
fn onLeaf( l: Leaf, row: u32, x: f32 ) -> Sheet {

	let side = cross( l.goes, l.face );
	let part = f32( row ) / f32( ROWS );
	let open = l.open * ( 1 - 0.75 * l.dry );
	// rolled toward its face as long as it is closed, and hanging back over itself a little once it is open
	let rolls = mix( 5.2, - 0.55 - 0.75 * l.lot, open ) + 1.5 * l.dry * ( l.lot - 0.3 );
	var middle = vec3f( 0 );
	let steps = f32( ROWS );
	var a = 0.0;
	for ( var k = 0u; k < row; k ++ ) {

		a = rolls * pow( ( f32( k ) + 0.5 ) / steps, 1.5 );
		middle += ( l.goes * cos( a ) + l.face * sin( a ) ) / steps;

	}
	a = rolls * pow( part, 1.5 );
	let goes = l.goes * cos( a ) + l.face * sin( a );
	let up = l.face * cos( a ) - l.goes * sin( a );
	let t = clamp( ( part - STALK ) / ( 1 - STALK ), 0, 1 );
	let stalk = 0.0065;
	let half = select( stalk, max( l.broad * outline( t ), stalk * ( 1 - t ) ), row > STALKS );
	let fold = mix( 1.42, 0.24 + 0.2 * l.lot, open );
	// its margin goes up and down, and no two do so alike
	let waves = open * 0.035 * x * x * sin( 13 * t + 9 * l.lot + select( 0.0, 1.7, x > 0 ) ) * smoothstep( 0.0, 0.2, t );
	let aside = side * ( x * half * cos( fold ) );
	let rise = up * ( abs( x ) * half * sin( fold ) + waves );
	let across = side * cos( fold ) + up * ( sign( x ) * sin( fold ) );
	let faces = normalize( mix( cross( across, goes ), up, 0.35 * ( 1 - abs( x ) ) ) );
	return Sheet( l.at + l.long * ( middle + aside + rise ), faces, goes, vec3f( t, x * half, x ) );

}

fn cornerOf( v: u32 ) -> vec2u { let c = v % 6; return vec2u( select( 0u, 1u, c == 1 || c == 2 || c == 4 ), select( 0u, 1u, c == 2 || c == 4 || c == 5 ) ); }

fn leafy( v: u32, which: u32 ) -> Corner {

	let l = leafOf( which );
	let c = cornerOf( v ) + vec2u( v / 6 % ACROSS, v / 6 / ACROSS );
	let p = onLeaf( l, c.y, f32( c.x ) / f32( ACROSS / 2 ) - 1 );
	return Corner( vec4f( 0 ), p.at, p.faces, p.goes, p.on, which );

}

fn shifted( at: vec3f ) -> vec4f {

	let clip = eye.toClip * vec4f( at, 1 );
	return clip + vec4f( eye.jitter.xy * clip.w, 0, 0 );

}

@vertex fn vs( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Corner {

	var c = leafy( v, which );
	c.clip = select( shifted( c.at ), vec4f( 0, 0, 2, 1 ), leaves_[ which ].long < 1e-4 );
	return c;

}
@vertex fn sunward( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> @builtin( position ) vec4f {

	return select( castAt( leafy( v, which ).at ), vec4f( 0, 0, 2, 1 ), leaves_[ which ].long < 1e-4 );

}

/** A line so wide, seen by a pixel so wide: it fades instead of breaking up. */
fn line_( d: f32, wide: f32, pixel: f32 ) -> f32 { return ( 1 - smoothstep( 0.5 * wide, 0.5 * wide + max( pixel, 0.4 * wide ), d ) ) * min( 1, wide / max( pixel, 1e-6 ) + 0.15 ); }

@fragment fn fs( i: Corner ) -> Thing {

	let l = leafOf( i.which );
	let v = normalize( eye.at.xyz - i.at );
	let up = normalize( i.off );
	let upper = dot( up, v ) > 0;
	let side = cross( normalize( i.goes ), up );
	let t = i.on.x;
	let x = abs( i.on.y );
	let pixel = length( fwidth( i.on.xy ) );
	let uneven = lumpsAt( vec3f( i.on.xy * 0.9, l.lot * 7 + 0.3 ) );
	// veins: the midrib; seven or eight to each side that run out and bend toward the tip; between those rungs, and a fine net
	let lags = t - 0.62 * x - 3.2 * x * x * x / max( l.broad * l.broad, 1e-3 ) * 0.35 + 0.012 * uneven.x;
	let q = lags * 8.5 + select( 0.0, 0.45, i.on.y > 0 );
	let d = abs( q - round( q ) ) / 8.5;
	let rung = ( x + 0.35 * lags + 0.02 * uneven.y ) * 26 + 7 * round( q - 0.5 );
	let net = lumpsAt( vec3f( i.on.xy * 3.1, l.lot * 3 ) );
	let main = line_( x, 0.017 * ( 1.1 - t ), pixel );
	let sides = line_( d, 0.0065 * ( 1.2 - abs( i.on.z ) ), pixel ) * step( 0.0, lags + 0.05 );
	let rungs = line_( abs( rung - round( rung ) ) / 26, 0.0028, pixel );
	let veins = max( main, max( 0.8 * sides, max( 0.3 * rungs, 0.22 * ( 1 - smoothstep( 0.0, 0.09, abs( net.x ) ) ) ) ) );
	// between its veins the sheet stands up a little
	let swell = ( q - round( q ) ) * 2;
	let n0 = normalize( up - normalize( i.goes ) * ( 0.22 * swell * ( 1 - abs( swell ) ) * 2 ) + side * ( 0.18 * sign( i.on.y ) * sides ) + 0.05 * ( side * net.y + i.goes * net.z ) );
	// new leaves are bright, and some of them red as they come; old ones deep; none is one colour all over
	let shoot = l.age <= - 1;
	let young = select( 1 - smoothstep( 0.4, 1.8, l.age ), 1.0, shoot );
	let deep = mix( vec3f( 0.026, 0.066, 0.014 ), vec3f( 0.062, 0.115, 0.02 ), clamp( l.lot + 0.5 * uneven.z, 0, 1 ) );
	var front = mix( deep, vec3f( 0.2, 0.235, 0.04 ), 0.85 * young );
	front = mix( front, vec3f( 0.23, 0.085, 0.035 ), young * smoothstep( 0.45, 0.95, l.lot ) * 0.6 );
	// (a shoot out of the ground is pale and yellowish: it has not been in the light yet)
	if ( shoot ) { front = mix( vec3f( 0.36, 0.42, 0.11 ), vec3f( 0.42, 0.4, 0.13 ), l.lot ); }
	var through = mix( vec3f( 0.05, 0.115, 0.01 ), vec3f( 0.27, 0.31, 0.035 ), 0.8 * young );
	through = mix( through, vec3f( 0.42, 0.17, 0.03 ), young * smoothstep( 0.45, 0.95, l.lot ) * 0.5 * select( 1.0, 0.0, shoot ) );
	let edge = smoothstep( 0.75, 1.0, abs( i.on.z ) );
	let dries = clamp( 1.5 * l.dry + 0.35 * l.dry * uneven.w + 0.4 * l.dry * edge, 0, 1 );
	let dead = mix( vec3f( 0.42, 0.3, 0.05 ), vec3f( 0.24, 0.13, 0.055 ), clamp( 1.6 * dries - 0.6 + 0.3 * uneven.x, 0, 1 ) );
	front = mix( front, dead, dries );
	through = mix( through, dead * vec3f( 0.9, 0.7, 0.4 ), dries );
	front = mix( front, front * 1.5 + vec3f( 0.05, 0.06, 0.02 ), 0.7 * veins );
	if ( ! upper ) { front = mix( front, vec3f( 0.16, 0.2, 0.09 ), 0.5 ); }
	through *= 1 - 0.55 * max( main, 0.8 * sides ) - 0.15 * rungs;
	let sap = l.sap * smoothstep( 1.0, 0.0, t ) * max( main, 0.6 * sides );
	let glow = sapOf( i.which ) * sap;
	let faces = select( - 1.0, 1.0, upper );
	return written( Solid( front, select( 0.6, mix( 0.36, 0.5, veins ), upper ) + 0.3 * dries, through, select( 0.25, 0.55, upper ) * ( 1 - 0.6 * dries ), n0 * faces, up * faces, LEAF | FIRM | ( 60u << 8 ), 1, glow ) );

}

/** Rows along a petal, and squares across it. */
const LONG = 8u;
const PETAL = LONG * 2 * 6;

struct Bloom { @builtin( position ) clip: vec4f, @location( 0 ) at: vec3f, @location( 1 ) off: vec3f, @location( 2 ) on: vec2f, @location( 3 ) @interpolate( flat ) which: u32 }
fn blooming( v: u32, which: u32 ) -> Bloom {

	let l = leafOf( which );
	let k = v % PETAL;
	let c = cornerOf( k ) + vec2u( k / 6 % 2, k / 12 );
	let part = f32( c.y ) / f32( LONG );
	let x = f32( c.x ) - 1;
	let turn = ( f32( v / PETAL ) + 0.12 * sin( 9 * l.lot + 5 * f32( v / PETAL ) ) ) * 2 * PI / 5 + 6 * l.lot;
	let out0 = l.face * cos( turn ) + cross( l.goes, l.face ) * sin( turn );
	let side = cross( l.goes, out0 );
	// closed the petals stand up side by side, wound into one another; open they lie flat, and their ends bend back
	let leans = mix( 0.12, 1.32, l.open );
	let wound = 0.9 * ( 1 - l.open ) * part;
	let out = out0 * cos( wound ) + side * sin( wound );
	let across = cross( l.goes, out );
	var middle = vec3f( 0 );
	var a = 0.0;
	for ( var j = 0u; j < c.y; j ++ ) {

		a = leans * smoothstep( 0.0, 0.45, ( f32( j ) + 0.5 ) / f32( LONG ) ) + 0.5 * l.open * pow( ( f32( j ) + 0.5 ) / f32( LONG ), 3.0 );
		middle += ( l.goes * cos( a ) + out * sin( a ) ) / f32( LONG );

	}
	a = leans * smoothstep( 0.0, 0.45, part ) + 0.5 * l.open * part * part * part;
	let up = l.goes * sin( a ) - out * cos( a );
	// (narrow at its foot and blunt at its end, where one side reaches further than the other, as on a vane)
	let half = 0.29 * mix( 0.24, 1, smoothstep( 0.12, 0.8, part ) ) * mix( 1, 0.62, smoothstep( 0.8, 1.0, part ) ) * mix( 0.45, 1, l.open );
	let waves = 0.035 * part * part * sin( 7 * x + 11 * part + 5 * turn );
	let at = middle + ( out * ( 0.1 * x * part * part ) + across * ( half * ( x + 0.3 * part ) ) ) + up * ( 0.2 * x * half + waves );
	return Bloom( vec4f( 0 ), l.at + ( l.goes * 0.12 + at ) * l.long, normalize( up - across * ( 0.25 * x ) ), vec2f( part, x ), which );

}
@vertex fn blooms( @builtin( vertex_index ) v: u32, @builtin( instance_index ) which: u32 ) -> Bloom {

	var c = blooming( v, which );
	c.clip = select( shifted( c.at ), vec4f( 0, 0, 2, 1 ), leaves_[ which ].long < 1e-4 );
	return c;

}
@fragment fn petals( i: Bloom ) -> Thing {

	let l = leafOf( i.which );
	let v = normalize( eye.at.xyz - i.at );
	let up = normalize( i.off );
	let upper = select( - 1.0, 1.0, dot( up, v ) > 0 );
	let throat = 1 - smoothstep( 0.05, 0.42, i.on.x );
	let lines = 0.9 + 0.1 * cos( i.on.y * 22 );
	let front = mix( mix( vec3f( 0.8, 0.79, 0.7 ) * lines, vec3f( 0.75, 0.6, 0.12 ), throat ), vec3f( 0.4, 0.28, 0.14 ), l.dry );
	let glow = sapOf( i.which ) * ( 0.025 * l.open * ( 1 - l.dry ) * throat * throat );
	return written( Solid( front, 0.55, vec3f( 0.42, 0.42, 0.3 ) * ( 1 - 0.7 * l.dry ), 0.3, up * upper, up * upper, LEAF | FIRM | ( 40u << 8 ), 1, glow ) );

}
