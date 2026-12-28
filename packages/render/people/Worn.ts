import * as THREE from 'three/webgpu';
import { abs, attribute, clamp, cos, diffuseColor, dot, faceDirection, float, max, min, mix, normalGeometry, normalView, positionGeometry, pow, sin, smoothstep, step, texture, varying, vec3 } from 'three/tsl';
import { useSpecular } from '../vegetation/Material.ts';
import { PersonLighting } from './PeopleLighting.ts';
import { keptOver, placeBy, type Bones, type Held } from './Bones.ts';
import { cloudUniforms, heightOverBody, keyLocal, pastBody, pastHead, throughHair, type HairClouds } from './OwnShade.ts';
import { gradients, lit, pushed, ramp } from './PeopleMaterial.ts';
import { unfold, type PersonFile } from './PeopleFile.ts';

// What people wear: cloth of bast thread with figures woven in, twisted cords, jade, shell, bone and
// wood, flowers, and the flesh in the corners of the eyes, which is as small a thing as they are.
//
// One material draws them all; each point says of what kind its thing is and by what dyes. The cloth's
// threads and its figures are tiles laid by the place on the cloth, so they fade evenly with distance;
// the cloth is one layer seen from both sides, its inner side darker by what it lies against.

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** The kinds of things, by the number their points hold. */
const CLOTH = 0, CORD = 1, JADE = 2, SHELL = 3, BONE = 4, WOOD = 5, FLESH = 6, PETAL = 7, KINDS = 8;
/** two of the cloths' figures, by their number: waves, which have lines along both edges, and a border,
 * which is woven once, along the hem */
const WAVES = 3, BORDER = 5;
/** how broad the weave's tile is (m): its threads times the way between two */
const WEAVE = 64 * 0.00115;
/** how far over the hips and legs what hangs stays at least, by the third of its numbers `open` (m): some of it lies a
 * little under what LowerBody.ts holds of them, and 0 is for what does not hang */
const LOW = 0.0255, LOWEST = - 0.0051;

export function wornGeometry( person: PersonFile ): THREE.BufferGeometry | null {

	const { worn } = person.numbers;
	if ( worn === null ) return null;
	const style = person.array( 'wornStyle', 'uint8' ), n = style.length / 4, open = person.array( 'wornOpen', 'uint8' );
	const horizon = person.array( 'wornHorizon', 'uint8' ), low = person.has( 'wornLow' ) ? person.array( 'wornLow', 'uint8' ) : new Uint8Array( n );
	const bytes = new Uint8Array( n * 20 );
	for ( let i = 0; i < n; i ++ ) {

		const first = worn.dyes[ style[ i * 4 + 2 ] ], second = worn.dyes[ style[ i * 4 + 3 ] ], b = i * 20;
		for ( let k = 0; k < 3; k ++ ) {

			bytes[ b + k ] = Math.round( Math.sqrt( first[ k ] ) * 255 );
			bytes[ b + 4 + k ] = Math.round( Math.sqrt( second[ k ] ) * 255 );

		}
		bytes[ b + 3 ] = Math.round( style[ i * 4 ] / KINDS * 255 );
		bytes[ b + 7 ] = Math.round( style[ i * 4 + 1 ] / KINDS * 255 );
		for ( let k = 0; k < 8; k ++ ) bytes[ b + 8 + k ] = horizon[ i * 8 + k ];
		bytes[ b + 16 ] = open[ i * 2 ];
		bytes[ b + 17 ] = open[ i * 2 + 1 ];
		bytes[ b + 18 ] = low[ i ];

	}
	const g = new THREE.BufferGeometry(), rows = new THREE.InterleavedBuffer( bytes, 20 );
	const places = new THREE.InterleavedBuffer( person.array( 'wornPlace', 'float32' ), 5 );
	g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( n * 3 ), 3 ) );
	g.setAttribute( 'normal', new THREE.BufferAttribute( new Int16Array( n * 4 ), 4, true ) );
	[ 'dye', 'second', 'stands0', 'stands1', 'open' ].forEach( ( name, k ) => g.setAttribute( name, new THREE.InterleavedBufferAttribute( rows, 4, k * 4, true ) ) );
	g.setAttribute( 'place', new THREE.InterleavedBufferAttribute( places, 3, 0 ) );
	g.setAttribute( 'figure', new THREE.InterleavedBufferAttribute( places, 2, 3 ) );
	// (what somebody in the making wears goes whole with the first bone, and is kept off nothing: they only stand)
	const bound = person.has( 'wornHolds' ), whole = ( _: number, k: number ): number => k % 4 === 0 ? 1023 : 0;
	g.setAttribute( 'holds', new THREE.BufferAttribute( bound ? person.array( 'wornHolds', 'uint32' ) : new Uint32Array( n * 4 ).map( whole ), 4 ) );
	g.setAttribute( 'below', new THREE.BufferAttribute( bound ? person.array( 'wornSkin', 'uint16' ) : new Uint16Array( n * 4 ).map( whole ), 4 ) );
	g.setAttribute( 'over', new THREE.BufferAttribute( bound ? person.array( 'wornOut', 'int16' ) : new Int16Array( n * 4 ).map( ( _, k ) => k % 4 < 2 ? 0 : 32767 ), 4, true ) );
	g.setIndex( new THREE.BufferAttribute( person.array( 'wornIndex', n < 65536 ? 'uint16' : 'uint32' ), 1 ) );
	layWorn( g, person );
	return g;

}

/** Writes where the points of what is worn lie and which way they face. */
export function layWorn( g: THREE.BufferGeometry, person: PersonFile ): void {

	const { lo, size } = person.numbers.worn!.box, from = person.array( 'wornPosition', 'uint16' ), normal = person.array( 'wornNormal', 'int16' );
	const places = g.getAttribute( 'position' ) as THREE.BufferAttribute, normals = g.getAttribute( 'normal' ) as THREE.BufferAttribute;
	const position = places.array as Float32Array, facing = normals.array as Int16Array;
	for ( let i = 0; i < places.count; i ++ ) {

		const way = unfold( normal[ i * 2 ] / 32767, normal[ i * 2 + 1 ] / 32767 );
		for ( let k = 0; k < 3; k ++ ) {

			position[ i * 3 + k ] = lo[ k ] + from[ i * 3 + k ] / 65535 * size[ k ];
			facing[ i * 4 + k ] = Math.round( way[ k ] * 32767 );

		}

	}
	places.needsUpdate = normals.needsUpdate = true;
	g.computeBoundingSphere();

}

/** Jade, shell, bone, flesh and petals let light in, and it comes out again round their edges; a ring of
 * jade or shell is so thin that it comes out on every side, with the sun behind it as with the sun before
 * it, and half of it does from a petal. */
class WornLighting extends PersonLighting {

	private readonly milky: F;
	private readonly clear: F;

	/** how much of the thing is such, and how much of it is that thin */
	constructor( ownShade: F, milky: F, clear: F ) {

		super( ownShade );
		this.milky = milky;
		this.clear = clear;

	}

	override diffuseResponse( L: V3, light: V3 ): { reflected: V3; meter: V3 } {

		const { reflected, meter } = super.diffuseResponse( L, light ), round = clamp( dot( normalView, L ).add( 0.6 ).div( 1.6 ), 0, 1 ).mul( 0.8 );
		return { reflected: mix( reflected, light.mul( diffuseColor.rgb ).mul( mix( round, float( 0.5 ), this.clear ) ), this.milky ) as unknown as V3, meter };

	}

}

export interface WornTextures { weave: THREE.Texture; figures: THREE.DataArrayTexture; soft: THREE.Texture }

export function wornMaterial( t: WornTextures, clouds: HairClouds, bones: Bones ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { metalness: 0, side: THREE.DoubleSide } );
	material.name = 'people worn';
	const of = ( name: string ): V4 => attribute<'vec4'>( name, 'vec4' ) as unknown as V4;
	const dye = of( 'dye' ), second = of( 'second' ), open = of( 'open' );
	const place = attribute<'vec3'>( 'place', 'vec3' ) as unknown as V3;
	const figure = attribute<'vec2'>( 'figure', 'vec2' ) as unknown as V2;
	const kind = dye.w.mul( KINDS ), is = ( k: number ): F => step( abs( kind.sub( k ) ), 0.5 ) as unknown as F, pattern = second.w.mul( KINDS );
	const cloth = is( CLOTH ), cord = is( CORD ), jade = is( JADE ), shell = is( SHELL ), bone = is( BONE ), wood = is( WOOD ), flesh = is( FLESH ), petal = is( PETAL );
	const first = dye.rgb.mul( dye.rgb ) as unknown as V3, other = second.rgb.mul( second.rgb ) as unknown as V3;

	// --- cloth
	const weave = texture( t.weave, place.xy.div( WEAVE ) ), large = texture( t.soft, place.xy.mul( 0.55 ).add( 0.21 ) );
	const woven = texture( t.figures, figure ).depth( pattern.add( 0.5 ).floor() ).r;
	const lines = float( 1 ).sub( smoothstep( 0.0011, 0.0017, abs( place.z ) ) ).mul( step( abs( pattern.sub( WAVES ) ), 0.5 ) );
	const inFigure = max( woven.mul( step( 1, figure.y ).mul( step( abs( pattern.sub( BORDER ) ), 0.5 ) ).oneMinus() ), lines );
	const uneven = mix( vec3( 0.93, 0.91, 0.87 ), vec3( 1.07, 1.09, 1.13 ), ramp( 0.3, 0.7, large.b as unknown as F ) );
	const fabric = mix( first, other, inFigure ).mul( weave.b.mul( 1.3 ) ).mul( uneven );
	// --- cords: strands laid round each other, dark where they meet
	const lay = abs( sin( figure.x.sub( figure.y ).mul( Math.PI ) ) ), strand = smoothstep( 0, 0.75, lay );
	const hair = ( texture( t.soft, place.xy.mul( 14 ) ) as unknown as V4 ).a;
	const twine = first.mul( mix( float( 0.42 ), float( 1.18 ), strand ) )
		.mul( mix( float( 0.78 ), float( 1.22 ), ramp( 0.25, 0.75, hair as unknown as F ) ) );
	// --- jade, shell, bone, wood: what grew in them, by their own place (cm)
	const inside = texture( t.soft, place.xy.mul( 0.05 ).add( place.z.mul( 0.031 ) ) );
	const clouded = ramp( 0.35, 0.68, inside.b as unknown as F );
	const grain = texture( t.soft, place.xy.mul( 0.21 ).add( place.z.mul( 0.37 ) ) );
	const nephrite = mix( mix( vec3( 0.40, 0.54, 0.40 ), vec3( 0.70, 0.74, 0.61 ), clouded ), vec3( 0.30, 0.17, 0.07 ), ramp( 0.60, 0.74, grain.b as unknown as F ).mul( 0.5 ) );
	const rings = sin( place.x.mul( 46 ).add( ( grain.b as unknown as F ).mul( 9 ) ) );
	const nacre = mix( vec3( 0.60, 0.47, 0.35 ), vec3( 0.30, 0.135, 0.070 ), ramp( - 0.2, 1, rings ).mul( ramp( 0.35, 0.65, grain.b as unknown as F ) ).mul( 0.75 ) );
	const old = mix( mix( vec3( 0.60, 0.48, 0.32 ), vec3( 0.25, 0.135, 0.060 ), ramp( 0.42, 0.66, grain.b as unknown as F ) ), vec3( 0.16, 0.080, 0.036 ), ramp( 0.55, 0.75, grain.a as unknown as F ).mul( 0.6 ) );
	const timber = vec3( 0.075, 0.034, 0.016 ).mul( mix( float( 0.7 ), float( 1.4 ), grain.a as unknown as F ) );
	// --- a flower: of one dye at its foot and of the other at its edge, as its threads are at their tips
	const flower = mix( other, first, smoothstep( 0.03, 0.4, place.x ) );
	// (a point is of one kind, so the kinds' parts add up to a choice)
	const smooth = jade.add( shell ).add( bone ).add( wood ).add( flesh );
	material.colorNode = fabric.mul( cloth ).add( twine.mul( cord ) ).add( nephrite.mul( jade ) ).add( nacre.mul( shell ) )
		.add( old.mul( bone ) ).add( timber.mul( wood ) ).add( first.mul( flesh ) ).add( flower.mul( petal ) );

	// --- relief: the threads', and the strands' of a cord
	const onCloth = gradients( place.xy as unknown as V2 ), slope = weave.rg.sub( 0.5 ).mul( 2 ).mul( cloth );
	const swell = cos( figure.x.sub( figure.y ).mul( Math.PI ) ).mul( sin( figure.x.sub( figure.y ).mul( Math.PI ) ).sign() ).mul( 0.75 ).mul( cord );
	const push = onCloth.x.mul( slope.x.add( swell.mul( 0.8 ) ) ).add( onCloth.y.mul( slope.y.sub( swell.mul( 0.6 ) ) ) );
	material.normalNode = pushed( push as unknown as V3 ).mul( faceDirection );
	const lost = max( weave.a.sub( dot( weave.rg.sub( 0.5 ), weave.rg.sub( 0.5 ) ).mul( 4 ) ), 0 ).mul( cloth ).mul( 0.5 );
	const rough = float( 0.86 ).mul( cloth ).add( cord.mul( 0.62 ) ).add( jade.mul( 0.20 ) ).add( shell.mul( 0.26 ) )
		.add( bone.mul( 0.42 ) ).add( wood.mul( 0.40 ) ).add( flesh.mul( 0.22 ) ).add( petal.mul( 0.48 ) );
	const alpha = rough.mul( rough );
	material.roughnessNode = pow( alpha.mul( alpha ).add( lost ).min( 1 ), 0.25 );
	useSpecular( material, float( 0.022 ).add( smooth.mul( 0.02 ) ).add( jade.mul( 0.014 ) ) as unknown as F );

	// --- how the light reaches it: the side that looks at the eye, and what it lies against
	const by = ( name: string ): Held => bones.heldBy( attribute<'uvec4'>( name, 'uvec4' ) as unknown as THREE.Node<'uvec4'> );
	// (cloth that hangs goes with knots of its own, between which it would pass through a knee)
	const over = of( 'over' ), held = keptOver( by( 'holds' ), by( 'below' ), over );
	const key = keyLocal(), outside = step( 0, faceDirection ), l = held.back( key ), n = normalGeometry as unknown as V3, at = positionGeometry as unknown as V3;
	placeBy( material, bones.offBody( held, over.xyz as unknown as V3, open.z.mul( LOW ).add( LOWEST ) as unknown as F, open.z.greaterThan( 0 ) as unknown as THREE.Node<'bool'> ), at, n );
	// (light that comes through a thing from behind has to pass what stands there: the head, of which the
	// hair's cloud knows; its own heights are those over the side it looks to)
	const clear = jade.add( shell ).add( petal.mul( 0.5 ) ), behind = clamp( dot( l, n ).mul( - 5 ).add( 0.5 ), 0, 1 ).mul( clear );
	const cloud = cloudUniforms(), head = bones.onHead();
	const past = min( heightOverBody( [ of( 'stands0' ), of( 'stands1' ) ], n, l ), pastHead( clouds, cloud, head.place( held.at( at ) ), head.turn( key ) ) );
	const height = varying( mix( past, float( 1 ), behind ), 'vOverBody' ) as unknown as F;
	const curls = varying( throughHair( clouds, cloud, at, l, 0.012, clear ), 'vThroughHair' ) as unknown as F;
	material.aoNode = mix( open.y, open.x, outside );
	// (its points were asked what stands before their outer side: the inner one lies in the shade of it)
	const own = pastBody( height ).mul( curls ).mul( mix( open.y.mul( open.y ), float( 1 ), outside ) );
	return lit( material, () => new WornLighting( own, smooth.sub( wood ).add( petal ), clear ) );

}
