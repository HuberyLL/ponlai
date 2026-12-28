import * as THREE from 'three/webgpu';
import { abs, atan, attribute, dot, exp, float, floor, mat3, max, min, mix, modelViewMatrix, normalGeometry, positionGeometry, pow, reflect, round, sign, smoothstep, sqrt, step, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SkinLighting } from './PeopleLighting.ts';
import { cloudUniforms, heightOverBody, keyLocal, pastBody, pastHead, throughHair, type HairClouds } from './OwnShade.ts';
import { gradients, lit, own, pushed, ramp, type PersonUniforms } from './PeopleMaterial.ts';
import { OIL, PORE, paintSkin, years } from './Paint.ts';
import { placeBy, type Bones } from './Bones.ts';
import { unfold, type PersonFile, type SharedFile } from './PeopleFile.ts';

// The skin: one material for everybody, over the mesh everybody shares.
//
// What is soft on a skin lies at the points already (Paint.ts). The pixel adds what is sharp, from
// numbers that change evenly over the triangles: the lips from the way to their outline, the line
// the lashes stand in from the way to the lids' edges, moles from the way to their middles, nails
// from their own place on the finger, wrinkles and tattoos from a person's sheet of them. And it adds
// what is finer than the points: pores, the net of lines between them, the specks and freckles of
// three small tiles that repeat over the skin, laid by a map of the body in metres.
//
// Relief is given as slopes. Where a tile's texels are smaller than a pixel its slopes average out,
// and what they lose goes into the roughness (Toksvig 2005, "Mipmapping Normal Maps", in the form of
// Olano and Baker 2010, "LEAN Mapping"), so a face from afar is as dull as its pores make it.

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** The skin's tiles: how broad each is (m). */
const RELIEF = 0.05, SOFT = 0.12, SPOTS = 0.08;
/** how much of what the pores' slopes lose to distance dulls the shine */
const LOST = 0.35;
/** the height on the mean face (cm) below which the head stands over the skin (OwnShade.ts `pastHead`) */
const UNDER_JAW = - 5;
/** the lips' creases run up and down: the soft tile squeezed across (its tiles in a cm, across and along), and
 * how steep that makes them. Without them the sun lies on a lip in one spot, as on lacquer. */
const CREASES = { across: 0.29, along: 0.042, steep: 2.8 };
/** the unrolled sheet of a head's wrinkles (cm, and radians to each side), as its maker laid it */
const FOLDS = { low: - 15, high: 12.5, side: 2.05, radius: 9.2 };
/** the tattoos' sheet: from and to where on the arm, the leg and the breast each part reaches (cm) */
const INK = [ [ 22, 62 ], [ 6, 86 ], [ 0, 14 ] ] as const;
const INK_LOOK = vec3( 0.020, 0.027, 0.034 );

export interface SkinTextures {
	relief: THREE.Texture;
	soft: THREE.Texture;
	spots: THREE.Texture;
	/** a layer for each person who has wrinkles, and for each who has tattoos */
	folds: THREE.DataArrayTexture;
	ink: THREE.DataArrayTexture;
}

/** Which bones the skin's vertices go with: everybody's, so all their geometries hold this one. */
export function skinHolds( shared: SharedFile ): THREE.BufferAttribute {

	const point = shared.array( 'point', 'uint16' ), from = shared.array( 'holds', 'uint16' ), holds = new Uint16Array( point.length * 4 );
	point.forEach( ( i, c ) => holds.set( from.subarray( i * 4, i * 4 + 4 ), c * 4 ) );
	return new THREE.BufferAttribute( holds, 4 );

}

/** What the drawn vertices of a skin hold, beside where they lie. */
export function skinGeometry( shared: SharedFile, person: PersonFile, holds: THREE.BufferAttribute ): THREE.BufferGeometry {

	const { corners, masks: names, child } = shared.numbers, point = shared.array( 'point', 'uint16' ), g = new THREE.BufferGeometry();
	const masks = shared.array( 'masks', 'uint8' ), nail = shared.array( 'nail', 'int8' ), metric = shared.array( 'metric', 'float32' );
	const chart = shared.array( 'chart', 'float32' ), place = shared.array( 'place', 'float32' );
	// two rows of 16 bit, eight numbers, and ten rows of 8 bit
	const wide = new Int16Array( corners * 8 ), bytes = new Uint8Array( corners * 40 ), where = new Float32Array( corners * 8 );
	const mask = [ 'lips', 'lid', 'above', 'below', 'thin', 'deep' ].map( ( name ) => names.indexOf( name ) ), row = names.length;
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40;
		for ( let k = 0; k < 3; k ++ ) where[ c * 8 + k ] = place[ i * 3 + k ];
		where[ c * 8 + 3 ] = metric[ c * 2 ];
		where[ c * 8 + 4 ] = metric[ c * 2 + 1 ];
		// (the way round a limb and along it, for a tattoo's sheet)
		for ( let k = 0; k < 3; k ++ ) where[ c * 8 + 5 + k ] = chart[ i * 4 + k ];
		for ( let k = 0; k < 6; k ++ ) bytes[ b + k ] = masks[ i * row + mask[ k ] ];
		for ( let k = 0; k < 4; k ++ ) bytes[ b + 12 + k ] = nail[ i * 4 + k ] + 128;
		// (in the fourth, which part of the body a tattoo's sheet shows there, 0 none)
		bytes[ b + 15 ] = 128 + chart[ i * 4 + 3 ] * PART;

	}
	g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( corners * 3 ), 3 ) );
	const wideRows = new THREE.InterleavedBuffer( wide, 8 ), byteRows = new THREE.InterleavedBuffer( bytes, 40 );
	const whereRows = new THREE.InterleavedBuffer( where, 8 );
	g.setAttribute( 'normal', new THREE.InterleavedBufferAttribute( wideRows, 4, 0, true ) );
	g.setAttribute( 'skin', new THREE.InterleavedBufferAttribute( wideRows, 4, 4, true ) );
	[ 'edges', 'flesh', 'kind', 'nail', 'mole', 'scar', 'stands0', 'stands1', 'stands2', 'stands3' ].forEach( ( name, k ) => g.setAttribute( name, new THREE.InterleavedBufferAttribute( byteRows, 4, k * 4, true ) ) );
	g.setAttribute( 'spot', new THREE.InterleavedBufferAttribute( whereRows, 4, 0 ) );
	g.setAttribute( 'ways', new THREE.InterleavedBufferAttribute( whereRows, 4, 4 ) );
	g.setAttribute( 'holds', holds );
	const index = shared.array( 'index', 'uint16' );
	g.setIndex( new THREE.BufferAttribute( index, 1 ) );
	// a child's body beneath its dress is never drawn
	g.setDrawRange( 0, person.numbers.child ? child : index.length );
	laySkin( g, shared, person );
	colourSkin( g, shared, person );
	return g;

}

/** Writes where a skin's points lie, which way they face and what stands before them. */
export function laySkin( g: THREE.BufferGeometry, shared: SharedFile, person: PersonFile ): void {

	const { corners } = shared.numbers, { lo, size } = person.numbers.box, point = shared.array( 'point', 'uint16' );
	const from = person.array( 'position', 'uint16' ), normal = person.array( 'normal', 'int16' ), open = person.array( 'open', 'uint8' ), horizon = person.array( 'horizon', 'uint8' );
	const places = g.getAttribute( 'position' ) as THREE.BufferAttribute, position = places.array as Float32Array;
	const wideRows = ( g.getAttribute( 'normal' ) as THREE.InterleavedBufferAttribute ).data, wide = wideRows.array as Int16Array;
	const byteRows = ( g.getAttribute( 'edges' ) as THREE.InterleavedBufferAttribute ).data, bytes = byteRows.array as Uint8Array;
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40, facing = unfold( normal[ i * 2 ] / 32767, normal[ i * 2 + 1 ] / 32767 );
		for ( let k = 0; k < 3; k ++ ) {

			position[ c * 3 + k ] = lo[ k ] + from[ i * 3 + k ] / 65535 * size[ k ];
			wide[ c * 8 + k ] = Math.round( facing[ k ] * 32767 );

		}
		bytes[ b + 6 ] = open[ i * 2 ];
		bytes[ b + 7 ] = open[ i * 2 + 1 ];
		for ( let k = 0; k < 16; k ++ ) bytes[ b + 24 + k ] = horizon[ i * 16 + k ];

	}
	places.needsUpdate = wideRows.needsUpdate = byteRows.needsUpdate = true;
	g.computeBoundingSphere();

}

/** Writes what is painted on a skin: its soft colours, its moles and its scars. */
export function colourSkin( g: THREE.BufferGeometry, shared: SharedFile, person: PersonFile ): void {

	const { corners } = shared.numbers, point = shared.array( 'point', 'uint16' ), mark = person.array( 'mark', 'uint8' );
	const { colour, kind } = paintSkin( shared, person.numbers, mark ), mole = person.array( 'mole', 'int8' ), scar = person.array( 'scar', 'int8' );
	const wideRows = ( g.getAttribute( 'normal' ) as THREE.InterleavedBufferAttribute ).data, wide = wideRows.array as Int16Array;
	const byteRows = ( g.getAttribute( 'edges' ) as THREE.InterleavedBufferAttribute ).data, bytes = byteRows.array as Uint8Array;
	for ( let c = 0; c < corners; c ++ ) {

		const i = point[ c ], b = c * 40;
		for ( let k = 0; k < 4; k ++ ) {

			wide[ c * 8 + 4 + k ] = colour[ i * 4 + k ] >> 1;
			bytes[ b + 8 + k ] = kind[ i * 4 + k ];
			bytes[ b + 16 + k ] = mole[ i * 4 + k ] + 128;
			bytes[ b + 20 + k ] = scar[ i * 4 + k ] + 128;

		}
		// (in the scars' fourth, what of the light comes through the hair that lies on the skin)
		bytes[ b + 23 ] = mark[ i * 4 + 2 ];

	}
	wideRows.needsUpdate = byteRows.needsUpdate = true;

}

/** what the number of a body's part counts in its byte */
const PART = 20;

/** A person's rows for the skin's material. `folds`, `ink`: their layers, -1 for none. */
export function skinRows( person: PersonFile, folds: number, ink: number ): PersonUniforms[ 'rows' ] {

	const n = person.numbers, e = years( n.age ), [ line, over, below, , wet = 1, broad = 0.058 ] = n.margin;
	const shift = ( k: number ): number => ( ( n.seed * 0.7548776662 + k * 0.5698402910 ) % 1 + 1 ) % 1;
	return {
		lips: new THREE.Vector4( ...n.lips, n.lipsoft ),
		lid: new THREE.Vector4( line, over, below, broad ),
		mouth: new THREE.Vector4( n.uplip, n.gloss, 0.45 * e, wet * n.dim ),
		surface: new THREE.Vector4( n.shine, n.relief, n.specks, n.dim ),
		sheets: new THREE.Vector4( folds, ink, shift( 1 ), shift( 2 ) ),
	};

}

/** Signed numbers written as bytes round 128. */
const signed = ( v: V4 ): V4 => v.mul( 255 ).sub( 128 ).div( 127 ) as unknown as V4;

/** The skin's material. */
export function skinMaterial( t: SkinTextures, clouds: HairClouds, bones: Bones ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { metalness: 0 } );
	material.name = 'people skin';
	const row = { lips: own( 'lips' ), lid: own( 'lid' ), mouth: own( 'mouth' ), surface: own( 'surface' ), sheets: own( 'sheets' ) };
	const of = ( name: string ): V4 => attribute<'vec4'>( name, 'vec4' ) as unknown as V4;
	// where the bones have the points; how the key light reaches them, then what they hand to the pixels, packed: WebGPU passes a
	// stage sixteen vectors, and the frame's own take six
	const held = bones.heldBy( attribute<'uvec4'>( 'holds', 'uvec4' ) as unknown as THREE.Node<'uvec4'> ), at = positionGeometry as unknown as V3;
	const key = keyLocal(), l = held.back( key ), n = normalGeometry as unknown as V3, stands = [ 'stands0', 'stands1', 'stands2', 'stands3' ].map( of );
	const attributes = { skin: of( 'skin' ), flesh: of( 'flesh' ), scar: of( 'scar' ) }, cloud = cloudUniforms();
	// (what stands near a point goes with it, and is asked as the point stood; the head is asked where it is)
	const under = of( 'spot' ).y.lessThan( UNDER_JAW ) as unknown as THREE.Node<'bool'>, head = bones.onHead(), there = head.place( held.at( at ) );
	const past = ( stood: V3, way: V3, places?: number ): F =>
		min( heightOverBody( stands, n, stood ), pastHead( clouds, cloud, there, head.turn( way ), under, places ) ) as unknown as F;
	// (what lies on the skin itself is finer than the cloud's cells; the file counts it as black hair, and
	// white hair hands most of the light on to the skin under it)
	const lets = ( black: F ): F => mix( float( 1 ), black, own( 'mass' ).w ) as unknown as F;
	const hair = throughHair( clouds, cloud, at, l, 0.012, 0 ).mul( lets( attributes.scar.w as unknown as F ) );
	// (and what the skin mirrors: under a jaw the way from the eye, thrown back, ends at the neck)
	const eyeward = held.back( modelViewMatrix.mul( vec4( held.at( at ), 1 ) ).xyz.negate().mul( mat3( modelViewMatrix ) ) as unknown as V3 );
	const thrown = reflect( eyeward.negate(), n ).toVar() as unknown as V3, mirrors = smoothstep( - 0.35, 0.05, past( thrown, held.turn( thrown ), 6 ) );
	// (what is thin stands out to its own side of the body: light from the other side ends in the body)
	const thin = attributes.flesh.x.mul( smoothstep( - 0.4, 0.05, l.x.mul( sign( positionGeometry.x ) ) ) ).mul( hair );
	placeBy( material, held, at, n );
	const pass = ( v: V4, name: string ): V4 => varying( v, name ) as unknown as V4;
	const skin = pass( vec4( attributes.skin.rgb, past( l, key ) ), 'vSkin' );
	const flesh = pass( vec4( thin, attributes.flesh.y, attributes.flesh.z.mul( lets( attributes.flesh.w as unknown as F ) ), hair ), 'vFlesh' );
	const edges = of( 'edges' ), kind = of( 'kind' ), nail = signed( of( 'nail' ) ), mole = signed( of( 'mole' ) );
	const scarred = pass( vec4( attributes.scar.xyz, mirrors ), 'vScar' ), scar = signed( scarred ), where = of( 'spot' );
	const ways = of( 'ways' );
	const place = where.xyz as unknown as V3, metric = vec2( where.w, ways.x ) as unknown as V2;

	// --- the tiles
	const relief = texture( t.relief, metric.div( RELIEF ) ), soft = texture( t.soft, metric.div( SOFT ).add( row.sheets.zw ) );
	const spots = texture( t.spots, metric.div( SPOTS ).add( row.sheets.zw ) );
	const broad = texture( t.spots, metric.mul( 0.46 / SPOTS ).add( row.sheets.wz ) );
	const specks = texture( t.spots, metric.mul( 2 / SPOTS ).add( row.sheets.wz.add( 0.37 ) ) );
	const fine = relief.a, blood = soft.b, uneven = soft.a;
	// a spot of a tile: there when its own number is under the share, and the darker the further under, for
	// most of what the sun leaves on a skin is faint; its edge so soft, and ragged
	const ragged = fine.sub( 0.5 ).mul( 0.35 ).add( uneven.sub( 0.5 ).mul( 0.5 ) );
	const spot = ( cone: F, id: F, share: F, edge: number ): F => smoothstep( 0, edge, cone.add( ragged.mul( min( cone.mul( 4 ), 1 ) ) ) )
		.mul( pow( max( id.div( max( share, 1e-3 ) ).oneMinus(), 0 ), 0.6 ) ) as unknown as F;

	// --- the colour
	// (oil is a face's: the skin of the body makes little)
	const ofFace = smoothstep( - 17, - 9, place.y ), oil = kind.x.mul( OIL ).mul( mix( float( 0.4 ), float( 1 ), ofFace ) );
	const pore = kind.y.mul( PORE ), freckled = kind.z, aged = kind.w;
	const lid = edges.y, above = edges.z.mul( 0.5 ), below = edges.w.mul( 0.5 ), deep = flesh.y;
	const toLips = edges.x.sub( 0.5 );
	const front = smoothstep( 8, 9.2, place.z ), lip = float( 1 ).sub( smoothstep( row.lips.w.negate(), float( 0.05 ), toLips ) ).mul( front );
	const mid = uneven.sub( 0.5 ).mul( 2 );
	let c = skin.rgb.mul( skin.rgb ) as unknown as V3;
	const inner = lip.mul( exp( pow( place.y.add( 3.42 ).add( place.x.mul( place.x ).mul( 0.02 ) ).div( 0.30 ), 2 ).negate() ) );
	let mouth = row.lips.rgb.mul( mid.mul( 0.25 ).add( 1 ) ).mul( vec3( 0.10, - 0.18, - 0.12 ).mul( inner ).add( 1 ) )
		.mul( float( 1 ).sub( row.mouth.x.mul( smoothstep( - 3.55, - 3.25, place.y ) ) ) ) as unknown as V3;
	// (lips lose their red with the years)
	mouth = mix( mouth, vec3( 1.32, 0.92, 0.80 ).mul( dot( mouth, vec3( 1 / 3 ) ) ), row.mouth.z ) as unknown as V3;
	c = mix( c, mouth, lip ) as unknown as V3;
	c = c.mul( float( 1 ).sub( exp( pow( toLips.div( 0.09 ), 2 ).negate() ).mul( front ).mul( 0.13 ) ) ) as unknown as V3;
	// pigment and blood a little uneven, then specks, freckles and the larger spots of age
	c = c.mul( mix( vec3( 0.90, 0.87, 0.84 ), vec3( 1.10, 1.13, 1.16 ), ramp( 0.25, 0.75, fine ) ) ) as unknown as V3;
	c = c.mul( mix( vec3( 0.97, 1.04, 1.04 ), vec3( 1.05, 0.93, 0.94 ), ramp( 0.35, 0.7, blood ) ) ) as unknown as V3;
	const bare = lip.oneMinus();
	const tint = ( by: readonly [ number, number, number ], share: F ): void => { c = c.mul( mix( vec3( 1 ), vec3( ...by ), share ) ) as unknown as V3; };
	const dark = max( spot( specks.b, specks.a, float( 0.038 ), 0.45 ).mul( 0.72 ), spot( specks.r, specks.g, float( 0.078 ), 0.5 ).mul( 0.6 ) ).mul( row.surface.z ).mul( bare );
	tint( [ 0.30, 0.20, 0.15 ], dark );
	// (freckles: many small ones among the few that catch the eye, closer together here than there)
	const strewn = freckled.mul( mix( float( 0.55 ), float( 1.45 ), ramp( 0.25, 0.75, blood ) ) ), clear = ( cone: F, id: F, share: number, deepest: number ): F => spot( cone, id, strewn.mul( share ) as unknown as F, 0.9 ).mul( deepest ).oneMinus() as unknown as F;
	tint( [ 0.57, 0.40, 0.30 ], clear( spots.b, spots.a, 1.4, 0.75 ).mul( clear( spots.r, spots.g, 1.6, 0.72 ) ).mul( clear( specks.b, specks.a, 1.5, 0.55 ) ).oneMinus() as unknown as F );
	tint( [ 0.50, 0.355, 0.26 ], max( spot( broad.b, broad.a, aged.mul( 0.60 ), 0.5 ).mul( 0.78 ), spot( broad.r, broad.g, aged.mul( 0.65 ), 0.6 ).mul( 0.68 ) ).mul( mix( float( 0.45 ), float( 1 ), ramp( 0.30, 0.62, uneven ) ) ) as unknown as F );
	// nails: paler and pinker than the skin, a white rim at the free edge, a pale half moon at the root
	const nu = abs( nail.x.mul( 2 ) ), nv = nail.y.mul( 2 );
	const edge = pow( pow( nu, 2.6 ).add( pow( abs( nv.mul( 2 ).sub( 1 ) ), 4.2 ) ).max( 1e-4 ), 0.32 );
	const onNail = step( 0.5, nail.z );
	const plate = float( 1 ).sub( smoothstep( 0.90, 1.02, edge ) ).mul( onNail );
	const moon = smoothstep( 0.80, 0.90, nv.add( nu.mul( nu ).mul( 0.30 ) ) );
	const free = float( 1 ).sub( smoothstep( 0.07, 0.12, nv.sub( nu.mul( nu ).mul( 0.10 ) ) ) );
	let bed = mix( c.mul( vec3( 1.16, 1.05, 1.02 ) ), vec3( 0.60, 0.36, 0.285 ), 0.42 ) as unknown as V3;
	bed = mix( mix( bed, vec3( 0.66, 0.47, 0.39 ), moon.mul( 0.20 ) ), vec3( 0.62, 0.50, 0.39 ), free.mul( 0.48 ) ) as unknown as V3;
	c = mix( c, bed, plate ) as unknown as V3;
	// moles, and scars that healed pale
	const fromMole = sqrt( dot( mole.xyz, mole.xyz ) ).mul( 1.27 ).add( uneven.sub( 0.5 ).mul( 0.03 ) ).div( max( mole.w.mul( 0.25 ), 0.01 ) );
	tint( [ 0.20, 0.125, 0.10 ], float( 1 ).sub( smoothstep( 0.62, 1.10, fromMole ) ).mul( 0.88 ) );
	const alongScar = abs( scar.y.mul( 1.6 ) ), wideScar = float( 1 ).sub( alongScar.mul( alongScar ) ).mul( uneven.mul( 0.06 ).add( 0.055 ) );
	const healed = float( 1 ).sub( smoothstep( 0.55, 1.25, abs( scar.x.mul( 1.2 ) ).div( max( wideScar, 0.004 ) ) ) )
		.mul( float( 1 ).sub( smoothstep( 0.80, 0.98, alongScar ) ) ).mul( step( 0.5, scar.z ) );
	tint( [ 1.34, 1.26, 1.28 ], healed.mul( 0.62 ) );
	// wrinkles: in their depth the light is lost and the colour deeper
	const foldAt = vec2( atan( place.x, place.z ), place.y );
	const unrolled = vec2( foldAt.x.div( 2 * FOLDS.side ).add( 0.5 ), foldAt.y.sub( FOLDS.low ).div( FOLDS.high - FOLDS.low ).oneMinus() );
	const fold = texture( t.folds, unrolled ).depth( max( row.sheets.x, 0 ) );
	const folded = step( 0, row.sheets.x ).mul( smoothstep( - 14.8, - 13.6, place.y ) ).mul( lip.mul( - 0.6 ).add( 1 ) );
	tint( [ 0.66, 0.53, 0.48 ], fold.b.mul( folded ) );
	// tattoos: old soot under the skin, blue-grey, soft at its edges, a little uneven
	const between = nail.w.mul( 127 / PART ), part = round( between ), onPart = step( abs( between.sub( part ) ), 0.02 );
	const kindOf = floor( part.sub( 0.5 ).mul( 0.5 ) ), side = part.sub( 1 ).sub( kindOf.mul( 2 ) );
	const reach = ( k: 0 | 1 ): F => mix( mix( float( INK[ 0 ][ k ] ), float( INK[ 1 ][ k ] ), step( 0.5, kindOf ) ), float( INK[ 2 ][ k ] ), step( 1.5, kindOf ) ) as unknown as F;
	const across = atan( ways.z, ways.y ).div( 2 * Math.PI ).add( 0.5 ), up = ways.w.sub( reach( 0 ) ).div( reach( 1 ).sub( reach( 0 ) ) );
	const drawn = texture( t.ink, vec2( side.add( across ).mul( 0.5 ), kindOf.add( up ).div( 3 ) ) ).depth( max( row.sheets.y, 0 ) ).level( float( 0 ) ).r;
	const inked = smoothstep( 0.12, 0.88, drawn ).mul( step( 0, row.sheets.y ) ).mul( step( 0.5, part ) ).mul( onPart )
		.mul( step( 0.002, up ) ).mul( step( up, 0.998 ) ).mul( mix( float( 0.74 ), float( 0.90 ), ramp( 0.25, 0.72, blood ) ) )
		.mul( mix( float( 0.86 ), float( 1 ), ramp( 0.25, 0.60, fine ) ) );
	c = mix( c, mix( INK_LOOK, c, 0.16 ), inked ) as unknown as V3;
	// the lids' edges: a wet pale rim, the soft shade over the upper one, the dark line the lashes stand in
	const upper = smoothstep( 3.3, 3.75, place.y ), wet = smoothstep( 0.10, 0.55, lid );
	c = mix( c, mix( vec3( 0.27, 0.115, 0.082 ), vec3( 0.040, 0.018, 0.013 ), upper ).mul( row.surface.w ), wet ) as unknown as V3;
	const onLid = ( away: F, reachOf: F | number ): F => exp( pow( away.div( reachOf ), 2 ).negate() ) as unknown as F;
	const line = max( onLid( above, row.lid.w ), smoothstep( 0.03, 0.22, lid ).mul( upper ) ).mul( row.lid.x ).mul( deep.oneMinus() );
	tint( [ 0.45, 0.34, 0.32 ], onLid( above, 0.15 ).mul( row.lid.y ) );
	c = mix( c, vec3( 0.120, 0.050, 0.038 ), onLid( below, 0.05 ).mul( row.lid.z ) ) as unknown as V3;
	c = mix( c, vec3( 0.026, 0.0125, 0.0100 ), line ) as unknown as V3;
	c = mix( c, vec3( 0.10, 0.022, 0.018 ), deep ) as unknown as V3;
	const damp = max( wet.mul( mix( float( 0.25 ), row.mouth.w, upper ) ), deep );

	// --- the relief: slopes over the skin's own map, over the wrinkles' sheet, and what rises by itself
	const even = float( 1 ).sub( damp.mul( 0.9 ) ).mul( float( 1 ).sub( plate.mul( 0.85 ) ) ), onSkin = gradients( metric );
	const deepPore = mix( pore.mul( 0.8 ).add( 0.2 ), float( 0.35 ), lip ).mul( row.surface.y ).mul( even );
	const slope = relief.rg.sub( 0.5 ).mul( 2 ).mul( deepPore ).add( soft.rg.sub( 0.5 ).mul( 0.4 ).mul( even ).mul( bare ) );
	const onFold = gradients( foldAt.mul( vec2( FOLDS.radius * 0.01, 0.01 ) ) as unknown as V2 ), creased = fold.rg.sub( 0.5 ).mul( 2 ).mul( folded );
	const lines = texture( t.soft, place.xy.mul( vec2( CREASES.across, CREASES.along ) ) ).r.sub( 0.5 ).mul( CREASES.steep ).mul( lip ).mul( row.surface.y ).mul( even );
	const push = onSkin.x.mul( slope.x ).add( onSkin.y.mul( slope.y ) ).add( onFold.x.mul( creased.x.add( lines ) ) ).sub( onFold.y.mul( creased.y ) );
	const lost = max( relief.b.sub( dot( relief.rg.sub( 0.5 ), relief.rg.sub( 0.5 ) ).mul( 4 ) ), 0 ).mul( deepPore.mul( deepPore ) ).mul( LOST );

	// --- the shine
	let rough = mix( float( 0.58 ), float( 0.47 ), ofFace ).add( uneven.sub( 0.5 ).mul( 0.22 ) ).sub( oil.mul( row.surface.x ).mul( 0.13 ) )
		.sub( lip.mul( 0.12 ) ) as unknown as F;
	rough = mix( mix( rough, float( 0.18 ), damp ), float( 0.26 ), plate ) as unknown as F;
	const alpha = rough.mul( rough );
	material.colorNode = c;
	material.normalNode = pushed( push as unknown as V3 );
	material.roughnessNode = pow( alpha.mul( alpha ).add( lost ), 0.25 );
	const film = row.surface.x.mul( mix( float( 0.13 ), float( 0.36 ), ofFace ) ).add( oil.mul( row.surface.x ).mul( 0.42 ) )
		.add( lip.mul( row.mouth.y ) ).add( damp.mul( 0.6 ) );
	const coat = mix( mix( float( 0.25 ), float( 0.37 ), ramp( 0.3, 0.7, fine ) ), float( 0.08 ), damp );

	// --- how the light reaches it
	const open = flesh.z;
	material.aoNode = open;
	return lit( material, () => new SkinLighting( {
		own: pastBody( skin.w ).mul( flesh.w ).mul( deep.oneMinus() ), open, mirrors: scarred.w, thin: flesh.x
			.mul( line.mul( 0.92 ).oneMinus() )
			.mul( inked.mul( 0.7 ).oneMinus() ), film, filmAlpha: pow( coat.mul( coat ).mul( coat ).mul( coat ).add( lost ), 0.5 ),
	} ) );

}
