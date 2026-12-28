import * as THREE from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, cameraViewMatrix, clamp, cross, diffuseColor, dot, float, fwidth, length, log2, mat3, max, mix, modelWorldMatrix, normalView, normalize, positionGeometry, positionLocal, positionViewDirection, reflect, refract, smoothstep, sqrt, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { PersonLighting } from './PeopleLighting.ts';
import { placeBy, type Bones } from './Bones.ts';
import { cloudUniforms, heightOverBody, keyLocal, pastBody, throughHair, type HairClouds } from './OwnShade.ts';
import { lit, own, ramp, type PersonUniforms } from './PeopleMaterial.ts';
import { diffuseFresnel } from '../lighting/SurfaceLighting.ts';
import { useSpecular } from '../vegetation/Material.ts';
import type { PersonFile, Triple } from './PeopleFile.ts';

// The eyes: one pair of balls for everybody, set in each head from its numbers.
//
// The balls lie still in the head, and their points hold what the lids, the lashes, the brow and the
// nose leave them of the light: the lashes over an open eye take as much of a high sun as the lid
// does, and an eye without their shade stares. The iris and the cornea, a second, smaller dome that
// stands out of the ball, move over it with the gaze. Nothing is painted on it: the pixel bends the
// line of sight where it enters the cornea and follows it to the iris, a dished ring behind it, so the
// iris lies deep in the eye and moves as one looks round it. The film of tears is the ball's own shine,
// as smooth as water. Toward the nose the white passes into the wet flesh that fills the corner; the small
// round piece that stands out of it there is among what is worn (Worn.ts), and lit as the ball beneath.

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** the ball's radius is 1: the edge the cornea rises from, how far its top stands, and how far behind
 * that edge the plane of the iris lies */
const LIMB = 0.50, APEX = 1.10, BEHIND = 0.071;
/** the cornea's own radius, and how far before the ball's middle its middle lies */
const RISE = APEX - Math.sqrt( 1 - LIMB * LIMB ), DOME = ( LIMB * LIMB + RISE * RISE ) / ( 2 * RISE ), MIDDLE = APEX - DOME;
/** the rings of the mesh round what lies ahead, how many points each has, and how far round the last lies (radians) */
const RINGS = 30, SECTORS = 48, REACH = 1.75;
/** how far (radians) round the lashes' edge their shade grows to its full depth */
const FAN = 0.12;
/** how far (radians) behind the lid's edge the key may stand before its glint is gone */
const GLINT = 0.55;
/** how far (radians) round its middle the flesh in an eye's corner is all flesh, and where the white begins */
const CORNER = [ 0.13, 0.25 ] as const;

/** The mesh of both eyes that everybody shares: directions from a ball's middle in the head's axes (x
 * to the person's left, y up, z ahead), and the eye's number. */
export function eyeballs(): { position: THREE.BufferAttribute; side: THREE.BufferAttribute; index: THREE.BufferAttribute } {

	const at: number[] = [], sides: number[] = [], index: number[] = [], row = SECTORS + 1;
	for ( let e = 0; e < 2; e ++ ) for ( let r = 0; r <= RINGS; r ++ ) for ( let s = 0; s <= SECTORS; s ++ ) {

		// (closer rings where the iris is)
		const t = r / RINGS, a = REACH * ( 0.55 * t + 0.45 * t * t ), b = s / SECTORS * 2 * Math.PI;
		at.push( Math.sin( a ) * Math.cos( b ), Math.sin( a ) * Math.sin( b ), Math.cos( a ) );
		sides.push( e );
		if ( r === RINGS || s === SECTORS ) continue;
		const i = ( e * ( RINGS + 1 ) + r ) * row + s;
		index.push( i, i + row, i + row + 1, i, i + row + 1, i + 1 );

	}
	return { position: new THREE.Float32BufferAttribute( at, 3 ), side: new THREE.Float32BufferAttribute( sides, 1 ), index: new THREE.Uint16BufferAttribute( index, 1 ) };

}

/** One person's eyes: the shared balls with what the head round them leaves each point of the light
 * (the file's `eyeHorizon`, `eyeFan` and `eyeOpen`). */
export function eyesGeometry( balls: ReturnType<typeof eyeballs>, person: PersonFile ): THREE.BufferGeometry {

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', balls.position );
	g.setAttribute( 'side', balls.side );
	g.setIndex( balls.index );
	const rows = new THREE.InterleavedBuffer( new Uint8Array( balls.position.count * 28 ), 28 );
	[ 'stands0', 'stands1', 'stands2', 'stands3', 'fan0', 'fan1', 'open' ].forEach( ( name, k ) => g.setAttribute( name, new THREE.InterleavedBufferAttribute( rows, 4, k * 4, true ) ) );
	layEyes( g, person );
	return g;

}

/** Writes what the head leaves each point of the eyes of the light. */
export function layEyes( g: THREE.BufferGeometry, person: PersonFile ): void {

	const { centre, radius } = person.numbers.eye, rows = ( g.getAttribute( 'open' ) as THREE.InterleavedBufferAttribute ).data, row = rows.array as Uint8Array;
	const horizon = person.array( 'eyeHorizon', 'uint8' ), fan = person.array( 'eyeFan', 'uint8' ), open = person.array( 'eyeOpen', 'uint8' );
	for ( let i = 0; i < open.length; i ++ ) {

		row.set( horizon.subarray( i * 16, i * 16 + 16 ), i * 28 );
		row.set( fan.subarray( i * 8, i * 8 + 8 ), i * 28 + 16 );
		row[ i * 28 + 24 ] = open[ i ];

	}
	rows.needsUpdate = true;
	// (the vertex stage sets the pair in the head)
	g.boundingBox = new THREE.Box3().setFromPoints( centre.map( ( c ) => new THREE.Vector3( ...c ) ) ).expandByScalar( radius[ 0 ] * APEX );
	g.boundingSphere = g.boundingBox.getBoundingSphere( new THREE.Sphere() );

}

/** A person's rows for the eyes. `gaze`: where they look, a direction in the body's space; the head's own when none. */
export function eyeRows( person: PersonFile, gaze?: Triple ): PersonUniforms[ 'rows' ] {

	const { eye, ahead, up } = person.numbers, look = new THREE.Vector3( ...( gaze ?? ahead ) ).normalize();
	const top = new THREE.Vector3( ...up ).normalize();
	// (the axis of a real eye lies some degrees outward of the line it sees along)
	const axis = ( side: 1 | - 1 ): THREE.Vector3 => look.clone().applyAxisAngle( top, THREE.MathUtils.degToRad( eye.kappa * side ) );
	const row = ( v: THREE.Vector3, w: number ): THREE.Vector4 => new THREE.Vector4( v.x, v.y, v.z, w );
	return {
		eye0: row( new THREE.Vector3( ...eye.centre[ 0 ] ), eye.radius[ 0 ] * 0.995 ),
		eye1: row( new THREE.Vector3( ...eye.centre[ 1 ] ), eye.radius[ 1 ] * 0.995 ),
		look0: row( axis( 1 ), eye.lets ), look1: row( axis( - 1 ), eye.lets ),
		top: row( top, eye.lidtop ), face: row( new THREE.Vector3( ...ahead ).normalize(), eye.limb ),
		iris: new THREE.Vector4( eye.iris[ 0 ], eye.iris[ 1 ], eye.iris[ 2 ], eye.pupil ),
		core: new THREE.Vector4( eye.iris[ 3 ], eye.iris[ 4 ], eye.iris[ 5 ], person.numbers.seed % 17 ),
		sclera: new THREE.Vector4( ...eye.sclera, 0 ), flesh: new THREE.Vector4( ...eye.flesh, 0 ),
		corner0: new THREE.Vector4( ...eye.corner[ 0 ], 0 ), corner1: new THREE.Vector4( ...eye.corner[ 1 ], 0 ),
	};

}

class EyeLighting extends PersonLighting {

	private readonly shade: F;
	private readonly dish: V3;

	/** `glint`: what of the key's reflection is left it, `shade`: what of the key lights its colour; `dish`: the normal
	 * that colour is lit by: the ball's own, or the dished iris's */
	constructor( glint: F, shade: F, dish: V3 ) {

		super( glint );
		this.shade = shade;
		this.dish = dish;

	}

	override diffuseResponse( L: V3, key: V3 ): { reflected: V3; meter: V3 } {

		const light = key.mul( this.shade ) as unknown as V3;
		const r = diffuseFresnel( normalView, positionViewDirection, L, vec3( 0.025 ), float( 1 ) ).toVar();
		// (a little of the light runs round the white as it does in flesh)
		const lambert = clamp( dot( this.dish, L ).add( 0.12 ).div( 1.12 ), 0, 1 );
		return { reflected: light.mul( diffuseColor.rgb ).mul( lambert.mul( r.y ) ), meter: light.mul( r.x ) };

	}

}

/** The eyes' material. `noise`: a tile whose blue is even, cloudy noise (the skin's soft one). */
export function eyeMaterial( noise: THREE.Texture, clouds: HairClouds, bones: Bones ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { metalness: 0 } );
	material.name = 'people eyes';
	const side = attribute<'float'>( 'side', 'float' ) as unknown as F;
	const pick = ( a: string, b = a.replace( '0', '1' ) ): V4 => mix( own( a ), own( b ), side ) as unknown as V4;
	const eye = pick( 'eye0' ), look = pick( 'look0' ), top = own( 'top' ), face = own( 'face' ), iris = own( 'iris' );
	const core = own( 'core' ), sclera = own( 'sclera' );
	// --- set in the head: a point's direction from the ball's middle, in the body's space, and how far the
	// ball or the cornea lies that way, by where the eye looks
	const across_ = normalize( cross( top.xyz, face.xyz ) ), d = positionGeometry as unknown as V3;
	const out = across_.mul( d.x ).add( cross( face.xyz, across_ ).mul( d.y ) ).add( face.xyz.mul( d.z ) ).toVar() as unknown as V3;
	const along = dot( out, look.xyz ).toVar(), beside = along.mul( along ).oneMinus(), through = beside.mul( - MIDDLE * MIDDLE ).add( DOME * DOME );
	const dome = max( along.mul( MIDDLE ).add( sqrt( max( through, 0 ) ) ), 0 ).toVar(), far = max( dome, 1 );
	const at = eye.xyz.add( out.mul( far.mul( eye.w ) ) ).toVar() as unknown as V3, held = bones.held( [ float( bones.head ) as unknown as F ], [ float( 1 ) as unknown as F ] );
	placeBy( material, held, at, null );
	// the pixel's place on the ball and its line of sight, in the eye's own axes: z where it looks, y up
	// (all of them as the head has turned)
	const X = normalize( cross( top.xyz, look.xyz ) ) as unknown as V3, Y = cross( look.xyz, X ) as unknown as V3, body = mat3( modelWorldMatrix );
	const on = varying( held.turn( out ).mul( far ), 'vOnBall' ) as unknown as V3;
	const from = varying( cameraPosition.sub( modelWorldMatrix.mul( vec4( positionLocal, 1 ) ).xyz ).mul( body ), 'vToEye' ) as unknown as V3;
	const ax = varying( held.turn( X ), 'vEyeX' ) as unknown as V3, ay = varying( held.turn( Y ), 'vEyeY' ) as unknown as V3;
	const az = varying( held.turn( look.xyz as unknown as V3 ), 'vEyeZ' ) as unknown as V3;
	const inEye = ( v: V3 ): V3 => vec3( dot( v, ax ), dot( v, ay ), dot( v, az ) ) as unknown as V3;
	const toView = ( v: V3 ): V3 => normalize( cameraViewMatrix.mul( vec4( body.mul( ax.mul( v.x ).add( ay.mul( v.y ) ).add( az.mul( v.z ) ) ), 0 ) ).xyz ) as unknown as V3;
	const p = inEye( on ).toVar(), V = normalize( inEye( from ) );
	const cornea = float( 1 ).sub( smoothstep( LIMB - 0.05, LIMB + 0.03, length( p.xy ) ) );
	const N = normalize( mix( normalize( p ), normalize( p.sub( vec3( 0, 0, MIDDLE ) ) ), cornea ) ).toVar();
	material.normalNode = toView( N as unknown as V3 );
	// --- to the iris
	const limb = face.w, plane = sqrt( limb.mul( limb ).oneMinus() ).sub( BEHIND ), T = refract( V.negate(), N, float( 1 / 1.376 ) );
	const k = p.z.sub( plane ).div( max( T.z.negate(), 0.05 ) ), h = p.xy.add( T.xy.mul( k ) ) as unknown as V2;
	const u = length( h ).div( limb ), across = length( p.xy ), round = atan( h.y, h.x ).div( 2 * Math.PI );
	// (its fibres: noise laid round the pupil, read at the level its pixels ask for, which the seam behind the
	// ball must not see)
	const pixel = max( length( fwidth( h ) ), 1e-6 );
	const level = ( times: number ): F => clamp( log2( pixel.mul( times * 512 / ( 2 * Math.PI * 0.3 ) ) ), 0, 9 ) as unknown as F;
	const fibre = ( times: number, along: number, shift: number ): F => {

		const at = vec2( round.mul( times ), u.mul( along ).add( core.w.mul( 0.137 ) ).add( shift ) );
		return ( texture( noise, at ).level( level( times ) ) as unknown as V4 ).b as unknown as F;

	};
	const f1 = fibre( 2, 0.05, 0 ), f2 = fibre( 6, 0.08, 0.31 ), fibres = f1.mul( 0.55 ).add( f2.mul( 0.75 ) ).sub( 0.15 );
	const edge = u.add( f1.sub( 0.5 ).mul( 0.30 ) );
	let c = mix( core.rgb, iris.rgb, ramp( 0.36, 0.62, edge ) ) as unknown as V3;
	c = c.mul( mix( float( 0.28 ), float( 1.85 ), ramp( 0.2, 0.85, fibres ) ) ) as unknown as V3;
	c = mix( c, vec3( 0.018, 0.013, 0.010 ), smoothstep( 0.70, 1.0, u ).mul( 0.93 ) ) as unknown as V3;
	c = mix( c, vec3( 0.05, 0.025, 0.010 ), float( 1 ).sub( smoothstep( 0.30, 0.40, edge ) ).mul( 0.35 ) ) as unknown as V3;
	const pupil = float( 1 ).sub( smoothstep( iris.w.sub( 0.025 ), iris.w.add( 0.035 ), u ) );
	c = mix( c, vec3( 0.0015 ), pupil ) as unknown as V3;
	// --- the white: redder toward its corners, with fine veins, darker where it goes under the iris
	const cloud = ( texture( noise, p.xy.mul( 5.5 / 20 ).add( core.w.mul( 0.071 ) ) ) as unknown as V4 ).b as unknown as F;
	const vein = float( 1 ).sub( smoothstep( 0, 0.022, abs( cloud.sub( 0.5 ) ) ) );
	let s = mix( sclera.rgb, vec3( 0.44, 0.25, 0.19 ), smoothstep( 0.58, 0.95, across ).mul( 0.75 ) ) as unknown as V3;
	s = mix( s, vec3( 0.42, 0.12, 0.09 ), vein.mul( mix( float( 0.10 ), float( 0.45 ), ramp( 0.52, 0.85, across ) ) ) ) as unknown as V3;
	s = mix( s, vec3( 0.16, 0.12, 0.10 ), float( 1 ).sub( smoothstep( limb.sub( 0.02 ), limb.add( 0.10 ), across ) ).mul( 0.55 ) ) as unknown as V3;
	const within = float( 1 ).sub( smoothstep( limb.sub( 0.025 ), limb.add( 0.012 ), across ) );
	// (the angle to the corner's middle, as its chord)
	const fromCorner = varying( dot( out, pick( 'corner0' ).xyz ), 'vFromCorner' ) as unknown as F, chord = sqrt( max( fromCorner.oneMinus().mul( 2 ), 0 ) );
	s = mix( s, own( 'flesh' ).rgb, float( 1 ).sub( smoothstep( CORNER[ 0 ], CORNER[ 1 ], chord ) ) ) as unknown as V3;
	material.colorNode = mix( s, c, within );
	material.roughnessNode = float( 0.10 );
	useSpecular( material, float( 0.025 ) );
	// the sky it mirrors ends at the lashes and the brow
	const mirror = reflect( V.negate(), N ), high = smoothstep( top.w.sub( 0.36 ), top.w.add( 0.03 ), p.y.add( abs( p.x ).mul( 0.16 ) ) );
	const seen = float( 1 ).sub( smoothstep( 0.25, 0.75, mirror.y ) ).mul( high.oneMinus() );
	const of = ( name: string ): V4 => attribute<'vec4'>( name, 'vec4' ) as unknown as V4;
	material.aoNode = ( varying( of( 'open' ).x, 'vEyeOpen' ) as unknown as F ).mul( mix( float( 0.35 ), float( 1 ), seen ) );
	// --- how the key reaches it: past the lids, the brow and the nose; through the lashes; through the hair
	const l = held.back( keyLocal() ), over = ( rows: string[] ): F => heightOverBody( rows.map( of ), out, l );
	const overLid = over( [ 'stands0', 'stands1', 'stands2', 'stands3' ] ), overFan = over( [ 'fan0', 'fan1' ] );
	const past = varying( vec4( overLid, overFan, throughHair( clouds, cloudUniforms(), at, l, 0.01, 0 ), look.w ), 'vPastLids' ) as unknown as V4;
	const shade = pastBody( past.x ).mul( mix( past.w, float( 1 ), smoothstep( - FAN, FAN, past.y ) ) ).mul( past.z ) as unknown as F;
	// (an eye without the sun's glint is dead: the lid's edge takes it later than it takes the light)
	const glint = smoothstep( - GLINT, - 0.2, past.x ).mul( past.z ) as unknown as F;
	const bowl = normalize( vec3( h.mul( - 1.15 ), 1 ) );
	return lit( material, () => new EyeLighting( glint, shade, toView( normalize( mix( N, bowl, within ) ) as unknown as V3 ) ) );

}
