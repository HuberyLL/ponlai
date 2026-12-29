// needs: person.wgsl, render/light/bodies.wgsl, what the host makes of a pixel ( `bodyTells` ) and of the weather ( `wetAt` )
// The skin: one mesh and one shader for everybody.
//
// What is soft on a skin lies at the points already ( Paint.ts ). The pixel adds what is sharp, from numbers that change evenly over the triangles: the lips from the way
// to their outline, the line the lashes stand in from the way to the lids' edges, moles from the way to their middles, nails from their own place on the finger, wrinkles and
// tattoos from a person's sheet of them. And it adds what is finer than the points: pores, the net of lines between them, the specks and freckles of three small tiles that repeat
// over the skin, laid by a map of the body in metres.
//
// Relief is given as slopes. Where a tile's texels are smaller than a pixel its slopes average out, and what they lose goes into the roughness ( Toksvig 2005, "Mipmapping Normal Maps", in
// the form of Olano and Baker 2010, "LEAN Mapping" ), so a face from afar is as dull as its pores make it.
@group( 0 ) @binding( 10 ) var repeating: sampler;
@group( 0 ) @binding( 11 ) var reliefTile: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var softTile: texture_2d<f32>;
@group( 0 ) @binding( 13 ) var spotsTile: texture_2d<f32>;
@group( 0 ) @binding( 14 ) var foldSheets: texture_2d_array<f32>;       // a layer for each person who has wrinkles, and for each who has tattoos
@group( 0 ) @binding( 15 ) var inkSheets: texture_2d_array<f32>;

/** how broad each tile is, metres; how much of what the pores' slopes lose to distance dulls the shine */
const RELIEF_WIDE = 0.05;
const SOFT_WIDE = 0.12;
const SPOTS_WIDE = 0.08;
const SLOPES_LOST = 0.35;
/** the height on the mean face ( cm ) below which the head stands over the skin ( person.wgsl `pastHead` ) */
const UNDER_JAW = -5.0;
/** the lips' creases run up and down: the soft tile squeezed across ( its tiles in a cm, across and along ), and how steep that makes them. Without them the sun lies on a lip in one spot, as on lacquer */
const CREASES = vec3f( 0.29, 0.042, 2.8 );
/** the unrolled sheet of a head's wrinkles, as its maker laid it: from and to which height ( cm ), how far to each side ( radians ), and on how round a head ( cm ) */
const FOLDS_AT = vec4f( -15, 12.5, 2.05, 9.2 );
/** the tattoos' sheet: from and to where on the arm, the leg and the breast each part reaches ( cm ); the soot's colour under a skin */
const INK_FROM = vec3f( 22, 6, 0 );
const INK_TO = vec3f( 62, 86, 14 );
const INK_LOOK = vec3f( 0.020, 0.027, 0.034 );
/** what the number of a body's part counts in its byte; what a full number of oil and of pores stands for ( Paint.ts ) */
const PART_COUNTS = 20.0;
const OIL_FULL = 1.3;
const PORE_FULL = 1.6;

struct SkinPoint {
	@location( 0 ) position: vec3f,
	@location( 1 ) normal: vec4f,
	@location( 2 ) skin: vec4f,
	@location( 3 ) edges: vec4f,
	@location( 4 ) flesh: vec4f,
	@location( 5 ) kind: vec4f,
	@location( 6 ) nail: vec4f,
	@location( 7 ) mole: vec4f,
	@location( 8 ) scar: vec4f,
	@location( 9 ) stands0: vec4f,
	@location( 10 ) stands1: vec4f,
	@location( 11 ) stands2: vec4f,
	@location( 12 ) stands3: vec4f,
	@location( 13 ) spot: vec4f,
	@location( 14 ) ways: vec4f,
	@location( 15 ) holds: vec4u,
}
struct SkinPixel {
	@builtin( position ) clip: vec4f,
	@location( 0 ) skin: vec4f,          // the roots of its colour, and how high the light stands over what the body holds up against it
	@location( 1 ) flesh: vec4f,         // how thin it is, how deep in the mouth or the nose, how open it lies, and what comes through the hair
	@location( 2 ) edges: vec4f,
	@location( 3 ) kind: vec4f,
	@location( 4 ) nail: vec4f,
	@location( 5 ) mole: vec4f,
	@location( 6 ) scar: vec4f,          // the fourth: how much of what it mirrors lies clear of its own body
	@location( 7 ) spot: vec4f,
	@location( 8 ) ways: vec4f,
	@location( 9 ) n: vec3f,
	@location( 10 ) at: vec3f,
	@location( 11 ) moved: vec3f,
	@location( 12 ) @interpolate( flat ) who: u32,
}

@vertex fn vs_skin( p: SkinPoint, @builtin( instance_index ) i: u32 ) -> SkinPixel {

	var o: SkinPixel;
	let person = persons[ i ].bones;
	let held = heldBy( person.x, p.holds );
	let stands = standsOf( i );
	let here = carried( held, p.position );
	o.at = carried( stands, here );
	o.moved = o.at - carried( stoodOf( i ), carried( heldBy( person.y, p.holds ), p.position ) );
	o.clip = clipOf( o.at );
	let n = p.normal.xyz;
	o.n = turnedWith( stands, turnedWith( held, n ) );
	let lamp = lampFor( i );
	let l = turnedFrom( held, lamp );
	let heights = array<vec4f, 4>( p.stands0, p.stands1, p.stands2, p.stands3 );
	// ( what lies on the skin itself is finer than the cloud's cells; the file counts it as black hair, and white hair hands most of the light on to the skin under it )
	let black = persons[ i ].mass.w;
	let hair = throughHair( i, p.position, l, 0.012, 0 ) * mix( 1, p.scar.w, black );
	// ( what is thin stands out to its own side of the body: light from the other side ends in the body )
	let thin = p.flesh.x * smoothstep( -0.4, 0.05, l.x * sign( p.position.x ) ) * hair;
	// ( and what the skin mirrors: under a jaw the way from the eye, thrown back, ends at the neck )
	let thrown = reflect( - turnedFrom( held, turnedFrom( stands, - o.at ) ), n );
	var past = heightOverBody( heights, 4, n, l );
	var clear = heightOverBody( heights, 4, n, thrown );
	if ( p.spot.y < UNDER_JAW ) {

		past = min( past, pastHeadNow( i, here, lamp, 15 ) );
		clear = min( clear, pastHeadNow( i, here, turnedWith( held, thrown ), 6 ) );

	}
	o.skin = vec4f( p.skin.xyz, past );
	o.flesh = vec4f( thin, p.flesh.y, p.flesh.z * mix( 1, p.flesh.w, black ), hair );
	o.edges = p.edges;
	o.kind = p.kind;
	o.nail = p.nail;
	o.mole = p.mole;
	o.scar = vec4f( p.scar.xyz, smoothstep( -0.35, 0.05, clear ) );
	o.spot = p.spot;
	o.ways = p.ways;
	o.who = i;
	return o;

}
@vertex fn vs_skin_cast( @location( 0 ) position: vec3f, @location( 15 ) holds: vec4u, @builtin( instance_index ) i: u32 ) -> @builtin( position ) vec4f {

	return clipOf( carried( standsOf( i ), carried( heldBy( persons[ i ].bones.x, holds ), position ) ) );

}

/** Signed numbers written as bytes round 128. */
fn signedOf( v: vec4f ) -> vec4f { return ( v * 255 - 128 ) / 127; }

/** A spot of a tile: there when its own number is under the share, and the darker the further under, for most of what the sun leaves on a skin is faint; its edge so soft, and ragged. */
fn spotOf( cone: f32, id: f32, share: f32, edge: f32, ragged: f32 ) -> f32 {

	return smoothstep( 0, edge, cone + ragged * min( cone * 4, 1 ) ) * pow( max( 1 - id / max( share, 1e-3 ), 0 ), 0.6 );

}
/** what is left of a colour where a share of it is dimmed so */
fn tinted( by: vec3f, share: f32 ) -> vec3f { return mix( vec3f( 1 ), by, share ); }
fn bell( x: f32 ) -> f32 { return exp( - x * x ); }

@fragment fn fs_skin( i: SkinPixel ) -> Told {

	let lips = persons[ i.who ].lips;
	let lids = persons[ i.who ].lid;
	let mouths = persons[ i.who ].mouth;
	let surface = persons[ i.who ].surface;
	let sheets = persons[ i.who ].sheets;
	let nail = signedOf( i.nail );
	let mole = signedOf( i.mole );
	let scar = signedOf( i.scar );
	let place = i.spot.xyz;
	let metric = vec2f( i.spot.w, i.ways.x );

	// --- the tiles
	let relief = textureSample( reliefTile, repeating, metric / RELIEF_WIDE );
	let soft = textureSample( softTile, repeating, metric / SOFT_WIDE + sheets.zw );
	let spots = textureSample( spotsTile, repeating, metric / SPOTS_WIDE + sheets.zw );
	let broad = textureSample( spotsTile, repeating, metric * ( 0.46 / SPOTS_WIDE ) + sheets.wz );
	let specks = textureSample( spotsTile, repeating, metric * ( 2 / SPOTS_WIDE ) + sheets.wz + 0.37 );
	let fine = relief.a;
	let blood = soft.b;
	let uneven = soft.a;
	let ragged = ( fine - 0.5 ) * 0.35 + ( uneven - 0.5 ) * 0.5;

	// --- the colour
	// ( oil is a face's: the skin of the body makes little )
	let of_face = smoothstep( -17, -9, place.y );
	let oil = i.kind.x * OIL_FULL * mix( 0.4, 1, of_face );
	let pore = i.kind.y * PORE_FULL;
	let freckled = i.kind.z;
	let aged = i.kind.w;
	let lid = i.edges.y;
	let above = i.edges.z * 0.5;
	let below = i.edges.w * 0.5;
	let deep = i.flesh.y;
	let to_lips = i.edges.x - 0.5;
	let front = smoothstep( 8, 9.2, place.z );
	let lip = ( 1 - smoothstep( - lips.w, 0.05, to_lips ) ) * front;
	let mid = ( uneven - 0.5 ) * 2;
	var c = i.skin.rgb * i.skin.rgb;
	let inner = lip * bell( ( place.y + 3.42 + place.x * place.x * 0.02 ) / 0.30 );
	var mouth = lips.rgb * ( mid * 0.25 + 1 ) * ( vec3f( 0.10, -0.18, -0.12 ) * inner + 1 ) * ( 1 - mouths.x * smoothstep( -3.55, -3.25, place.y ) );
	// ( lips lose their red with the years )
	mouth = mix( mouth, vec3f( 1.32, 0.92, 0.80 ) * dot( mouth, vec3f( 1.0 / 3 ) ), mouths.z );
	c = mix( c, mouth, lip );
	c *= 1 - bell( to_lips / 0.09 ) * front * 0.13;
	// pigment and blood a little uneven, then specks, freckles and the larger spots of age
	c *= mix( vec3f( 0.90, 0.87, 0.84 ), vec3f( 1.10, 1.13, 1.16 ), ramp( 0.25, 0.75, fine ) );
	c *= mix( vec3f( 0.97, 1.04, 1.04 ), vec3f( 1.05, 0.93, 0.94 ), ramp( 0.35, 0.7, blood ) );
	let bare = 1 - lip;
	c *= tinted( vec3f( 0.30, 0.20, 0.15 ), max( spotOf( specks.b, specks.a, 0.038, 0.45, ragged ) * 0.72, spotOf( specks.r, specks.g, 0.078, 0.5, ragged ) * 0.6 ) * surface.z * bare );
	// ( freckles: many small ones among the few that catch the eye, closer together here than there )
	let strewn = freckled * mix( 0.55, 1.45, ramp( 0.25, 0.75, blood ) );
	let clear = ( 1 - spotOf( spots.b, spots.a, strewn * 1.4, 0.9, ragged ) * 0.75 ) * ( 1 - spotOf( spots.r, spots.g, strewn * 1.6, 0.9, ragged ) * 0.72 ) * ( 1 - spotOf( specks.b, specks.a, strewn * 1.5, 0.9, ragged ) * 0.55 );
	c *= tinted( vec3f( 0.57, 0.40, 0.30 ), 1 - clear );
	c *= tinted( vec3f( 0.50, 0.355, 0.26 ), max( spotOf( broad.b, broad.a, aged * 0.60, 0.5, ragged ) * 0.78, spotOf( broad.r, broad.g, aged * 0.65, 0.6, ragged ) * 0.68 ) * mix( 0.45, 1, ramp( 0.30, 0.62, uneven ) ) );
	// nails: paler and pinker than the skin, a white rim at the free edge, a pale half moon at the root
	let nu = abs( nail.x * 2 );
	let nv = nail.y * 2;
	let edge = pow( max( pow( nu, 2.6 ) + pow( abs( nv * 2 - 1 ), 4.2 ), 1e-4 ), 0.32 );
	let plate = ( 1 - smoothstep( 0.90, 1.02, edge ) ) * step( 0.5, nail.z );
	let moon = smoothstep( 0.80, 0.90, nv + nu * nu * 0.30 );
	let free = 1 - smoothstep( 0.07, 0.12, nv - nu * nu * 0.10 );
	var bed = mix( c * vec3f( 1.16, 1.05, 1.02 ), vec3f( 0.60, 0.36, 0.285 ), 0.42 );
	bed = mix( mix( bed, vec3f( 0.66, 0.47, 0.39 ), moon * 0.20 ), vec3f( 0.62, 0.50, 0.39 ), free * 0.48 );
	c = mix( c, bed, plate );
	// moles, and scars that healed pale
	let from_mole = ( length( mole.xyz ) * 1.27 + ( uneven - 0.5 ) * 0.03 ) / max( mole.w * 0.25, 0.01 );
	c *= tinted( vec3f( 0.20, 0.125, 0.10 ), ( 1 - smoothstep( 0.62, 1.10, from_mole ) ) * 0.88 );
	let along_scar = abs( scar.y * 1.6 );
	let wide_scar = ( 1 - along_scar * along_scar ) * ( uneven * 0.06 + 0.055 );
	let healed = ( 1 - smoothstep( 0.55, 1.25, abs( scar.x * 1.2 ) / max( wide_scar, 0.004 ) ) ) * ( 1 - smoothstep( 0.80, 0.98, along_scar ) ) * step( 0.5, scar.z );
	c *= tinted( vec3f( 1.34, 1.26, 1.28 ), healed * 0.62 );
	// wrinkles: in their depth the light is lost and the colour deeper
	let fold_at = vec2f( atan2( place.x, place.z ), place.y );
	let fold = textureSample( foldSheets, softly, vec2f( fold_at.x / ( 2 * FOLDS_AT.z ) + 0.5, 1 - ( fold_at.y - FOLDS_AT.x ) / ( FOLDS_AT.y - FOLDS_AT.x ) ), u32( max( sheets.x, 0 ) ) );
	let folded = step( 0, sheets.x ) * smoothstep( -14.8, -13.6, place.y ) * ( 1 - lip * 0.6 );
	c *= tinted( vec3f( 0.66, 0.53, 0.48 ), fold.b * folded );
	// tattoos: old soot under the skin, blue-grey, soft at its edges, a little uneven
	let between_ = nail.w * ( 127 / PART_COUNTS );
	let part = round( between_ );
	let kind_of = floor( ( part - 0.5 ) * 0.5 );
	let limb = u32( clamp( kind_of, 0, 2 ) );
	let across = atan2( i.ways.z, i.ways.y ) / FULL_TURN + 0.5;
	let up = ( i.ways.w - INK_FROM[ limb ] ) / ( INK_TO[ limb ] - INK_FROM[ limb ] );
	let drawn = textureSampleLevel( inkSheets, softly, vec2f( ( part - 1 - kind_of * 2 + across ) * 0.5, ( kind_of + up ) / 3 ), u32( max( sheets.y, 0 ) ), 0 ).r;
	let inked = smoothstep( 0.12, 0.88, drawn ) * step( 0, sheets.y ) * step( 0.5, part ) * step( abs( between_ - part ), 0.02 ) * step( 0.002, up ) * step( up, 0.998 )
		* mix( 0.74, 0.90, ramp( 0.25, 0.72, blood ) ) * mix( 0.86, 1, ramp( 0.25, 0.60, fine ) );
	c = mix( c, mix( INK_LOOK, c, 0.16 ), inked );
	// the lids' edges: a wet pale rim, the soft shade over the upper one, the dark line the lashes stand in
	let upper = smoothstep( 3.3, 3.75, place.y );
	let wet = smoothstep( 0.10, 0.55, lid );
	c = mix( c, mix( vec3f( 0.27, 0.115, 0.082 ), vec3f( 0.040, 0.018, 0.013 ), upper ) * surface.w, wet );
	let line = max( bell( above / lids.w ), smoothstep( 0.03, 0.22, lid ) * upper ) * lids.x * ( 1 - deep );
	c *= tinted( vec3f( 0.45, 0.34, 0.32 ), bell( above / 0.15 ) * lids.y );
	c = mix( c, vec3f( 0.120, 0.050, 0.038 ), bell( below / 0.05 ) * lids.z );
	c = mix( c, vec3f( 0.026, 0.0125, 0.0100 ), line );
	c = mix( c, vec3f( 0.10, 0.022, 0.018 ), deep );
	let damp = max( max( wet * mix( 0.25, mouths.w, upper ), deep ), 0.75 * wetAt( i.at, normalize( i.n ), i.clip.xy ).y );

	// --- the relief: slopes over the skin's own map, over the wrinkles' sheet, and what rises by itself
	let smooth_ = normalize( i.n );
	let px = dpdx( i.at );
	let py = dpdy( i.at );
	let even = ( 1 - damp * 0.9 ) * ( 1 - plate * 0.85 );
	let on_skin = gradientsOf( smooth_, px, py, dpdx( metric ), dpdy( metric ) );
	let deep_pore = mix( pore * 0.8 + 0.2, 0.35, lip ) * surface.y * even;
	let slope = ( relief.rg - 0.5 ) * 2 * deep_pore + ( soft.rg - 0.5 ) * ( 0.4 * even * bare );
	let on_sheet = fold_at * vec2f( FOLDS_AT.w * 0.01, 0.01 );
	let on_fold = gradientsOf( smooth_, px, py, dpdx( on_sheet ), dpdy( on_sheet ) );
	let creased = ( fold.rg - 0.5 ) * 2 * folded;
	let lines = ( textureSample( softTile, repeating, place.xy * CREASES.xy ).r - 0.5 ) * CREASES.z * lip * surface.y * even;
	let push = on_skin.x * slope.x + on_skin.y * slope.y + on_fold.x * ( creased.x + lines ) - on_fold.y * creased.y;
	let lost = max( relief.b - dot( relief.rg - 0.5, relief.rg - 0.5 ) * 4, 0 ) * deep_pore * deep_pore * SLOPES_LOST;

	// --- the shine
	var rough = mix( 0.58, 0.47, of_face ) + ( uneven - 0.5 ) * 0.22 - oil * surface.x * 0.13 - lip * 0.12;
	rough = mix( mix( rough, 0.18, damp ), 0.26, plate );
	let film = surface.x * mix( 0.13, 0.36, of_face ) + oil * surface.x * 0.42 + lip * mouths.y + damp * 0.6;
	let coat = mix( mix( 0.25, 0.37, ramp( 0.3, 0.7, fine ) ), 0.08, damp );

	// --- how the light reaches it ( what the light makes of these numbers: render/light/bodies.wgsl )
	let own = pastBody( i.skin.w ) * i.flesh.w * ( 1 - deep );
	let thin = i.flesh.x * ( 1 - line * 0.92 ) * ( 1 - inked * 0.7 );
	return bodyTells( c, pow( pow( rough, 4 ) + lost, 0.25 ), normalize( smooth_ - push ), smooth_, i.flesh.z, i.moved, sees.whats.x, skinWords( own, i.scar.w, thin, film, pow( pow( coat, 4 ) + lost, 0.25 ), smooth_ ) );

}
