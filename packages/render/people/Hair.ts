import * as THREE from 'three/webgpu';
import { array, attribute, cameraProjectionMatrix, clamp, cos, cross, dot, exp, float, floor, fract, log, mat3, max, min, mix, modelViewMatrix, normalize, positionGeometry, pow, select, sin, smoothstep, sqrt, texture3D, varying, vec3, vec4, viewport } from 'three/tsl';
import { HairLighting, TO_COLOUR, hairLobe, handedOn, insideFibre, peopleLook, type Fibres } from './PeopleLighting.ts';
import { stippleThreshold } from '../vegetation/Coverage.ts';
import { aroundHair, cloudUniforms, heightOverBody, keyLocal, pastBody, takenByHair, type HairClouds } from './OwnShade.ts';
import { lit, own, type PersonUniforms } from './PeopleMaterial.ts';
import { placeBy, type Bones } from './Bones.ts';
import { useSpecular } from '../vegetation/Material.ts';
import { strandPoints, type PersonFile, type Triple } from './PeopleFile.ts';

// Hair, brows, lashes and beards: strands, drawn as narrow ribbons that face the eye.
//
// A strand comes as pieces of eight points, as many pieces as its bends ask for, and a piece is an
// instance: its points are in the instance's own row, and the vertex stage lays a ribbon over a smooth
// curve through them (Catmull and Rom 1974, "A Class of Local Interpolating Splines").
// A head has some hundred thousand hairs, of which the file keeps a part. From near each kept strand is
// drawn several times, moved aside by about as far as those lie that it stands for, which the file
// notes at each of its points: a guide and its followers, as film and games draw hair (AMD's TressFX).
// The strands lie in the file in a random order, so any first part of them is the same hair, only
// thinner: from farther away fewer are drawn, each broader by what is left out (`draws`). Such a strand
// stands for many hairs and looks like all of them together: what each has of its own, whether it is white,
// how much pigment it holds, how deep it lies by chance, counts the less, the more there are (`single`),
// or a few white hairs would lie on a dark head as broad white streaks.
//
// A strand is mostly narrower than a pixel. It is drawn a pixel broad, and a pixel keeps it by chance,
// as often as the strand would cover it, each strand by a number of its own, so that several over a
// pixel add up as they do in truth (Enderton et al. 2010, "Stochastic Transparency"). The chances
// change from frame to frame and the picture's own history averages them (vegetation/Coverage.ts).
//
// Its light is a fibre's (PeopleLighting.ts `HairLighting`); how much light comes to a point through
// the rest of the hair is worked out from the cloud the hair is to the light (OwnShade.ts). The
// numbers of both, how deep the strands lie that an eye sees and what they mirror of the light round
// them, are set by path-traced hair under an even light and under the sun alone.

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

const POINTS = 8;
/** the kinds of strands in a file */
const HAIR = 0, BROW = 1, LASH = 2, BODY = 3, BEARD = 4;
/** strands are left out until those that stay are this broad (pixels), and at least so many stay; in
 * a portrait each hair counts, and few broad ones would look like wires */
const BREADTH = 0.6, FINE = 0.25, LEAST_SHARE = 0.03;
/** the hair of the body goes as its pixels grow from the first size to the second (m): it lies so thinly
 * that from farther away the few left to stand for all would show one by one, as dark dots */
const SPARSE = [ 0.0006, 0.0018 ] as const;
/** the most strands one kept strand is drawn as */
const FOLLOWERS = 8;
/** the points of a piece that are left when its pixels are larger than its bends */
const FEW = [ 0, 2, 5, 7 ];
/** pixels smaller than this (m) see the corners between a piece's points: its ribbon then bends once
 * more between them */
const CORNERS = 0.0005;
/** a piece's row of bytes: kind, thickness, two numbers of its strand's own; from where to where along
 * the strand it runs, and how deep both ends lie in the hair; then, for the head's hair, how dense it is
 * there, for the rest the way the skin faces there, how open it lies and what stands before it; at last
 * what it goes with: the head's hair with the head, the neck and the back, as far down that chain as the
 * two numbers of its ends say; the rest with two bones of the skin it grows on, by the second's share */
const ROW = 24;
/** what the file's bytes for how deep a strand lies and for how dense the hair is there stand for */
const DEPTH_UNIT = 0.35, DENSEST = 6400;

/** how far out of its own layer of hair a strand's way to the light begins (cells of the cloud) */
const LIFT = 1.5;
/** how far apart about a strand the light and the eye may lie and still share their way through the hair
 * (the tangent of half the angle: a strand's breadth over how far one sees into the hair) */
const SAME_WAY = 0.3;
/** How much of the hair that the file says lies over a strand counts (`over`), and how much more lies over it
 * by chance, closer about it than the file tells (`chance`, over what an eye sees). The more by chance, the
 * more alike all places are; the roots in a whorl or a parting are dark by the other. */
const DEEP = { over: 0.5, chance: 0.4 };
/** What of the light the strands' surfaces get where the hair is dense: `most` at the most, and less the
 * farther the hair turns from the light (`round` of it still comes past the bend) and the deeper they lie
 * (`into`). Fitted to path-traced heads of black hair, long and short, in the sun from the
 * front, from above and from behind. */
const SHINE = { most: 0.75, into: 2.2, round: 0.35 };
/** what a lash and a hair of a beard mirror, as a share of what any other hair does: they stand side by side in
 * one line, and with a hair's shine the sun turns them all grey at once, a pale rim round the eye or a white
 * upper lip */
const DULL = 0.25;
/** black hair lets so much more light through than one strand does by itself: some of it comes through
 * several (path-traced heads with the sun behind) */
const ONWARD = 1.9;
/** No two hairs of a head hold as much pigment: each has its own share of the head's melanin, from so much
 * to so much more, and is paler or darker by as much as another place along the strand (`along`) would be. The
 * palest let the most light through, and hair against the sun glows golden brown by them: strands all alike
 * glow a dull red. */
const PIGMENT = { least: 0.8, more: 0.4, along: 0.55 };

/** how many strands of the head each kept one stands for */
const followers = ( person: PersonFile ): number => THREE.MathUtils.clamp( Math.round( person.numbers.hair.wide ), 1, FOLLOWERS );

/** The strands of one person. */
export function hairGeometry( person: PersonFile ): THREE.InstancedBufferGeometry {

	// the ribbons of a strand and its followers one after the other, then one with few points, then all of
	// them again, bent once more between the points (`draws`)
	const g = new THREE.InstancedBufferGeometry(), at: number[] = [], index: number[] = [], copies = followers( person );
	const ribbon = ( points: number[], from: number ): void => {

		for ( let k = 0; k < points.length - 1; k ++ ) {

			const a = from + 2 * points[ k ], b = from + 2 * points[ k + 1 ];
			index.push( a, a + 1, b + 1, a, b + 1, b );

		}

	};
	const bent = ( steps: number ): void => {

		for ( let c = 0; c < copies; c ++ ) {

			const from = at.length / 3, points = ( POINTS - 1 ) * steps + 1;
			for ( let k = 0; k < points; k ++ ) at.push( k / steps, - 1, c, k / steps, 1, c );
			ribbon( Array.from( { length: points }, ( _, k ) => k ), from );

		}

	};
	bent( 1 );
	ribbon( FEW, 0 );
	bent( 2 );
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( at, 3 ) );
	g.setIndex( index );
	const rows = new THREE.InstancedInterleavedBuffer( strandPoints( person ), POINTS * 4, 1 );
	for ( let k = 0; k < POINTS; k ++ ) g.setAttribute( `p${ k }`, new THREE.InterleavedBufferAttribute( rows, 4, k * 4, true ) );
	const { box, pieces } = person.numbers.hair, piece = person.array( 'piece', 'uint8' );
	const stand = person.array( 'stand', 'uint8' ), depth = person.array( 'depth', 'uint8' ), holds = person.has( 'hairHolds' ) ? person.array( 'hairHolds', 'uint8' ) : new Uint8Array( pieces * 3 ), row = new Uint8Array( pieces * ROW );
	for ( let i = 0, k = 0; i < pieces; i ++ ) {

		row.set( piece.subarray( i * 6, i * 6 + 6 ), i * ROW );
		row.set( depth.subarray( i * 3, i * 3 + 3 ), i * ROW + 6 );
		row.set( holds.subarray( i * 3, i * 3 + 3 ), i * ROW + 20 );
		if ( piece[ i * 6 ] !== HAIR ) row.set( stand.subarray( k, k += 12 ), i * ROW + 8 );

	}
	const about = new THREE.InstancedInterleavedBuffer( row, ROW, 1 );
	[ 'piece', 'part', 'faces', 'stands0', 'stands1', 'holds' ].forEach( ( name, k ) => g.setAttribute( name, new THREE.InterleavedBufferAttribute( about, 4, k * 4, true ) ) );
	const half = new THREE.Vector3( ...box.size ).multiplyScalar( 0.5 );
	g.instanceCount = pieces;
	g.boundingSphere = new THREE.Sphere( new THREE.Vector3( ...box.lo ).add( half ), half.length() );
	g.boundingBox = new THREE.Box3( new THREE.Vector3( ...box.lo ), new THREE.Vector3( ...box.lo ).addScaledVector( half, 2 ) );
	return g;

}

// What a fibre of so much melanin keeps of the light that passes it, by colour (Chiang et al. 2016, "A
// Practical and Controllable Hair and Fur Model for Production Path Tracing": the pigments' absorption,
// and its fit from absorption to the colour of a mass of hair, at a radial roughness of 0.36).
const EUMELANIN: Triple = [ 0.506, 0.841, 1.653 ], PHEOMELANIN: Triple = [ 0.343, 0.733, 1.924 ];
/** a hair that lost its colour: its melanin, and how much of that is red. A few thousandths: ten times
 * as much is straw */
const PALE = [ 0.005, 0 ] as const;
/** what one unit of pigment takes (per radius), by how much of it is red; and the units that so much melanin is */
const pigment = ( red: number, k: number ): number => ( 1 - red ) * EUMELANIN[ k ] + red * PHEOMELANIN[ k ];
const LEAST = 1e-4;
const absorbs = ( melanin: number, red: number, k: number ): number => - Math.log( Math.max( 1 - melanin, LEAST ) ) * pigment( red, k );
const takesOf = ( melanin: number, red: number ): Triple => [ 0, 1, 2 ].map( ( k ) => absorbs( melanin, red, k ) ) as Triple;
const massOf = ( absorption: number ): number => Math.exp( - TO_COLOUR * Math.sqrt( absorption ) );

/** The colour of a mass of hair of which a share is white: light meets both kinds in turn, so what
 * mixes is what is lost at each fibre, and a few black ones darken white hair a lot. */
function mixedColour( melanin: number, red: number, white: number ): Triple {

	const lost = ( a: number ): number => 0.9 * ( 1 - Math.exp( - 1.6 * a ) );
	return [ 0, 1, 2 ].map( ( k ) => {

		const mean = ( 1 - white ) * lost( absorbs( melanin, red, k ) ) + white * lost( absorbs( ...PALE, k ) );
		return massOf( - Math.log( Math.max( 1 - mean / 0.9, 1e-4 ) ) / 1.6 );

	} ) as Triple;

}

/** What the hair on a scalp hands back, where a mass without end would hand back `deep`: some light gets
 * through it to the scalp (Kubelka and Munk 1931's layer over a ground). Only white hair lets enough
 * through for it to show. LAYER is how thick the hair lies, by path-traced heads. */
const LAYER = 0.32, SCALP: Triple = [ 0.3, 0.21, 0.13 ];
const overScalp = ( deep: Triple ): Triple => deep.map( ( r, k ) => {

	const a = ( 1 / r + r ) / 2, b = ( 1 / r - r ) / 2, back = b / Math.tanh( b * LAYER );
	return ( 1 - SCALP[ k ] * ( a - back ) ) / ( a - SCALP[ k ] + back );

} ) as Triple;
/** What the strands of such a mass keep of the light they take out of its way: the more they hand on, the
 * deeper it gets (diffusion). */
const keeps = ( deep: number ): number => ( 1 - deep ) / ( 1 + 1.3 * deep );
/** how fast the light round a head fades on its way into black hair, beside light that comes straight in */
const FADES = 1.2;

/** Which hair of a head, by its own share of the pigment (0..1), lets as much light through as all of them do
 * on average: one of the paler ones, for what a hair keeps falls off steeply with its pigment. */
function typical( root: number, tip: number, red: number ): number {

	const THROUGH = 2, STEPS = 64;
	const kept = ( share: number ): number => {

		const at = THREE.MathUtils.clamp( ( 0.5 + ( share - 0.5 ) * PIGMENT.along - 0.25 ) / 0.8, 0, 1 );
		return Math.exp( - THROUGH * absorbs( THREE.MathUtils.lerp( root, tip, at ) * ( PIGMENT.least + PIGMENT.more * share ), red, 1 ) );

	};
	let sum = 0, share = 0;
	for ( let k = 0; k < STEPS; k ++ ) sum += kept( ( k + 0.5 ) / STEPS );
	while ( share < 1 && kept( share ) > sum / STEPS ) share += 1 / STEPS;
	return share;

}

/** A person's rows for their strands. */
export function hairRows( person: PersonFile ): PersonUniforms[ 'rows' ] {

	const { hair, hue, browhue, white } = person.numbers, deep = mixedColour( hue[ 0 ], hue[ 1 ], white );
	const colour = ( c: Triple, w: number ): THREE.Vector4 => new THREE.Vector4( ...c, w );
	return {
		hairBox: new THREE.Vector4( ...hair.box.lo, hair.radius ), hairSize: new THREE.Vector4( ...hair.box.size, 1 ),
		hairDrawn: new THREE.Vector4( 1, hair.spread, 1, 1 ),
		pigment: colour( [ 0, 1, 2 ].map( ( k ) => pigment( hue[ 1 ], k ) ) as Triple, hairLobe( hue[ 3 ] ?? 0.28 ) ),
		mass: colour( overScalp( deep ), keeps( deep[ 1 ] ) ),
		// (how dark the strands are at the root and at their ends, which of them stands for all, and how many have
		// lost their colour)
		melanin: colour( [ hue[ 0 ], hue[ 2 ] || hue[ 0 ], typical( hue[ 0 ], hue[ 2 ] || hue[ 0 ], hue[ 1 ] ) ], white ),
		brow: colour( takesOf( browhue[ 0 ], browhue[ 1 ] ), 0.75 * white ),
		short: colour( takesOf( 0.84, 0.35 ), Math.min( 1.15 * white, 1 ) ),
	};

}

/** Sets how many strands the next draw takes and how broad each is, from how large a pixel is on them:
 * the kept ones with as many followers as the pixels can show, or fewer of the kept ones alone. `onHead`
 * tells where a place on the standing head is now. */
export function draws( mesh: THREE.Mesh, person: PersonFile, rows: PersonUniforms[ 'rows' ], onHead: ( p: THREE.Vector3, out: THREE.Vector3 ) => THREE.Vector3 ): void {

	const g = mesh.geometry as THREE.InstancedBufferGeometry, { hair } = person.numbers, copies = followers( person );
	const whole = ( POINTS - 1 ) * 6, centre = new THREE.Vector3(), eye = new THREE.Vector3(), size = new THREE.Vector2();
	const middle = g.boundingSphere!.center.clone();
	mesh.onBeforeRender = ( renderer, _scene, camera ) => {

		onHead( middle, centre ).applyMatrix4( mesh.matrixWorld );
		const lens = camera.projectionMatrix.elements, even = lens[ 15 ] === 1;
		const away = even ? 1 : Math.max( centre.distanceTo( eye.setFromMatrixPosition( camera.matrixWorld ) ), 0.05 );
		const tall = lens[ 5 ];
		const target = renderer.getRenderTarget(), pixels = target ? target.height : renderer.getDrawingBufferSize( size ).y;
		const pixel = 2 * away / ( tall * pixels ), strand = 1.05 * hair.radius;
		const breadth = THREE.MathUtils.lerp( FINE, BREADTH, THREE.MathUtils.smoothstep( pixel, CORNERS, 3 * CORNERS ) );
		const needed = strand / ( breadth * pixel ) * hair.wide;
		const share = THREE.MathUtils.clamp( needed, LEAST_SHARE, 1 ), drawn = THREE.MathUtils.clamp( Math.ceil( needed ), 1, copies );
		g.instanceCount = hair.first + Math.round( ( hair.pieces - hair.first ) * share );
		const few = ( FEW.length - 1 ) * 6;
		if ( needed < 0.5 ) g.setDrawRange( copies * whole, few );
		else if ( pixel > CORNERS ) g.setDrawRange( 0, drawn * whole );
		else g.setDrawRange( copies * whole + few, drawn * whole * 2 );
		// (the strands left out have the ground they covered given to those that stay)
		rows.hairSize.w = hair.wide / share / drawn;
		rows.hairDrawn.x = 1 / share;
		// (the mean of so many hairs varies less than one of them by the root of their number: on the head, elsewhere)
		rows.hairDrawn.z = 1 / Math.sqrt( Math.max( rows.hairSize.w, 1 ) );
		rows.hairDrawn.w = Math.sqrt( share );

	};

}

/** Writes the first strands of a person's file anew, `count` pieces: those that grow on the skin come first. */
export function layStrands( g: THREE.BufferGeometry, person: PersonFile, count: number ): void {

	const rows = ( g.getAttribute( 'p0' ) as THREE.InterleavedBufferAttribute ).data as THREE.InstancedInterleavedBuffer, all = strandPoints( person ), length = count * POINTS * 4;
	if ( rows.array !== all ) ( rows.array as Uint16Array ).set( all.subarray( 0, length ) );
	rows.clearUpdateRanges();
	rows.addUpdateRange( 0, length );
	rows.needsUpdate = true;

}

/** A grid of places the head's hair hangs in, for a person in the making (Shaping.ts): how far each place has gone
 * from where it was when the hair was made, x first, then y, then z (rows of four, m). */
export class HairGrid {

	readonly texture: THREE.Data3DTexture;
	readonly lo: THREE.Vector3;
	readonly cell: number;
	private readonly half: Uint16Array<ArrayBuffer>;

	constructor( lo: Triple, cell: number, cells: Triple ) {

		this.lo = new THREE.Vector3( ...lo );
		this.cell = cell;
		this.half = new Uint16Array( cells[ 0 ] * cells[ 1 ] * cells[ 2 ] * 4 );
		const t = this.texture = new THREE.Data3DTexture( this.half, ...cells );
		t.format = THREE.RGBAFormat;
		t.type = THREE.HalfFloatType;
		t.minFilter = t.magFilter = THREE.LinearFilter;
		t.name = 'the grid the hair hangs in';
		t.needsUpdate = true;

	}

	set( bends: Float32Array ): void {

		for ( let i = 0; i < bends.length; i ++ ) this.half[ i ] = THREE.DataUtils.toHalfFloat( bends[ i ] );
		this.texture.needsUpdate = true;

	}

	/** Where a place (m) goes, for the vertex stage. */
	goes( p: V3 ): V3 {

		const { width, height, depth } = this.texture.image as { width: number; height: number; depth: number };
		return texture3D( this.texture, p.sub( vec3( this.lo.x, this.lo.y, this.lo.z ) ).div( this.cell ).add( 0.5 ).div( vec3( width, height, depth ) ) ).level( float( 0 ) ).xyz as unknown as V3;

	}

}

/** The strands' material. `hung`: the grid that the head's hair of a person in the making hangs in. */
export function hairMaterial( clouds: HairClouds, bones: Bones, hung: HairGrid | null = null ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { metalness: 0, side: THREE.DoubleSide } );
	material.name = 'people hair';
	const box = own( 'hairBox' ), size = own( 'hairSize' ), drawn = own( 'hairDrawn' ), taking = own( 'pigment' );
	const mass = own( 'mass' ), melanin = own( 'melanin' ), brow = own( 'brow' ), short = own( 'short' );
	const of = ( name: string ): V4 => attribute<'vec4'>( name, 'vec4' ) as unknown as V4;
	const piece = of( 'piece' ), part = of( 'part' );
	const points = array( Array.from( { length: POINTS }, ( _, k ) => attribute<'vec4'>( `p${ k }`, 'vec4' ) ) as unknown as V4[] ).toVar() as unknown as { element( i: THREE.Node ): V4 };
	const side = positionGeometry.y as unknown as F, seat = min( floor( positionGeometry.x ), POINTS - 2 ), t = positionGeometry.x.sub( seat );
	const kept = ( by: number ): V4 => points.element( clamp( seat.add( by ), 0, POINTS - 1 ).toInt() );
	const ofScalp = hung === null ? null : float( 1 ).sub( smoothstep( 0.25, 0.75, piece.x.mul( 255 ) ) );
	const nth = ( by: number ): V4 => {

		if ( hung === null ) return kept( by );
		const p = kept( by ).toVar();
		return vec4( p.xyz.add( hung.goes( box.xyz.add( p.xyz.mul( size.xyz ) ) as unknown as V3 ).mul( ofScalp! ).div( size.xyz ) ), p.w ) as unknown as V4;

	};
	const b = nth( 0 ).toVar();
	const c = nth( 1 ).toVar(), u = nth( - 1 ).toVar(), v = nth( 2 ).toVar();
	// (past its ends a piece goes on as it bends there)
	const a = select( seat.lessThan( 0.5 ), b.sub( c ).mul( 3 ).add( v ), u ).toVar();
	const d = select( seat.greaterThan( POINTS - 2.5 ), c.sub( b ).mul( 3 ).add( u ), v ).toVar();
	const bend1 = c.sub( a ), bend2 = a.mul( 2 ).sub( b.mul( 5 ) ).add( c.mul( 4 ) ).sub( d ), bend3 = b.sub( c ).mul( 3 ).add( d ).sub( a );
	const here = b.add( bend1.add( bend2.add( bend3.mul( t ) ).mul( t ) ).mul( t ).mul( 0.5 ) ).toVar();
	const onward = bend1.add( bend2.mul( 2 ).add( bend3.mul( t.mul( 3 ) ) ).mul( t ) );
	const kind = floor( piece.x.mul( 255 ).add( 0.5 ) ), isHair = kind.lessThan( HAIR + 0.5 );
	const way = mix( part.x, part.y, positionGeometry.x.div( POINTS - 1 ) );
	// a follower has numbers of its own, and lies to one side of the strand all the way, a little farther at its end
	const follower = positionGeometry.z as unknown as F, first = fract( piece.z.add( follower.mul( 0.7549 ) ) ).toVar();
	const second = fract( piece.w.add( follower.mul( 0.5698 ) ) ).toVar();
	const round = first.mul( 2 * Math.PI ), high = second.mul( 2 ).sub( 1 ), level = sqrt( clamp( high.mul( high ).oneMinus(), 0, 1 ) );
	const aside = vec3( cos( round ).mul( level ), high, sin( round ).mul( level ) ).mul( here.w.mul( drawn.y ) )
		.mul( mix( float( 0.45 ), float( 1 ), fract( first.mul( 7.13 ).add( second.mul( 3.31 ) ) ) ) ).mul( way.mul( 0.6 ).add( 1 ) )
		.mul( follower.min( 1 ) );
	const centre = box.xyz.add( here.xyz.mul( size.xyz ) ).add( aside ).toVar(), along = normalize( onward.xyz.mul( size.xyz ) ).toVar();
	// --- what it goes with
	const holds = of( 'holds' ), last = bones.chain.length - 1, down = mix( holds.x, holds.y, positionGeometry.x.div( POINTS - 1 ) ).mul( last ).toVar();
	const link = min( floor( down ), last - 1 ).toVar(), chain = array( bones.chain.map( ( b ) => float( b ) ) ) as unknown as { element( i: THREE.Node ): F };
	const byte = ( v: F ): F => floor( v.mul( 255 ).add( 0.5 ) ) as unknown as F, other = select( isHair, down.sub( link ), holds.z ).toVar() as unknown as F;
	const held = bones.held( [ select( isHair, chain.element( link.toInt() ), byte( holds.x as unknown as F ) ), select( isHair, chain.element( link.add( 1 ).toInt() ), byte( holds.y as unknown as F ) ) ] as unknown as F[], [ other.oneMinus() as unknown as F, other ] );
	// --- the ribbon
	const at = modelViewMatrix.mul( vec4( held.at( centre as unknown as V3 ), 1 ) ).xyz.toVar();
	const run = normalize( modelViewMatrix.mul( vec4( held.turn( along as unknown as V3 ), 0 ) ).xyz ).toVar(), toEye = normalize( at.negate() );
	// (how large a pixel is there: an even one over the maps of the light, whose view has no eye)
	const lens = cameraProjectionMatrix as unknown as { element( i: number ): { element( i: number ): F } };
	const pixel = mix( at.z.negate().max( 0.05 ), float( 1 ), lens.element( 3 ).element( 3 ) ).mul( 2 )
		.div( lens.element( 1 ).element( 1 ).mul( viewport.w ) );
	const thin = piece.y.mul( box.w ).mul( mix( float( 1 ), float( 0.35 ), smoothstep( 0.7, 1, way ) ) );
	const ofBody = thin.mul( drawn.x ).mul( float( 1 ).sub( smoothstep( ...SPARSE, pixel ) ) );
	const ofHead = thin.mul( select( isHair, size.w, select( kind.lessThan( LASH + 0.5 ), float( 1 ), drawn.x ) ) );
	const half = select( kind.equal( BODY ), ofBody, ofHead ).toVar();
	// (what is not of the head's hair has no followers: their ribbons shut)
	const broad = max( half, pixel.mul( 0.5 ) ).mul( select( isHair, float( 1 ), float( 1 ).sub( follower.min( 1 ) ) ) );
	const over = normalize( cross( run, toEye ) );
	// (its breadth is laid out on the standing body too, turned back there, so that its bones carry the whole ribbon)
	placeBy( material, held, centre.add( held.back( over.mul( mat3( modelViewMatrix ) ) as unknown as V3 ).mul( side.mul( broad ) ) ).toVar() as unknown as V3, null );
	material.opacityNode = varying( half.div( broad.max( 1e-7 ) ).min( 1 ), 'vCovers' );
	material.alphaTestNode = fract( stippleThreshold().add( varying( first, 'vOwnNumber' ) ) );
	// --- its colour: by its kind, and by its own share of the pigment; those that lost it are white
	const onHead = isHair.or( kind.greaterThan( BEARD - 0.5 ) );
	const single = select( isHair, drawn.z, select( kind.lessThan( LASH + 0.5 ), float( 1 ), drawn.w ) ).toVar() as unknown as F;
	const share = mix( melanin.z, fract( first.mul( 3.71 ).add( second.mul( 5.37 ) ) ), single ).toVar();
	const dark = mix( melanin.x, melanin.y, clamp( way.add( share.sub( 0.5 ).mul( PIGMENT.along ) ).sub( 0.25 ).div( 0.8 ), 0, 1 ) ).mul( share.mul( PIGMENT.more ).add( PIGMENT.least ) );
	const strand = taking.rgb.mul( log( dark.oneMinus().max( LEAST ) ).negate() );
	const takes = select( onHead, strand, select( kind.lessThan( BROW + 0.5 ), brow.rgb, select( kind.lessThan( LASH + 0.5 ), vec3( 1.142, 1.250, 1.306 ), short.rgb ) ) );
	const lost = select( onHead, melanin.w, select( kind.lessThan( BROW + 0.5 ), brow.w, select( kind.lessThan( LASH + 0.5 ), float( 0 ), short.w ) ) );
	const bare = vec3( ...takesOf( ...PALE ) ) as unknown as V3, holding = vec4( takes, mix( lost, first.lessThan( lost ).toFloat(), single ) ).toVar();
	const fibresOf = ( v: V4 ): Fibres => ( { takes: v.xyz as unknown as V3, bare, white: v.w as unknown as F } ), fibres = fibresOf( holding );
	// --- the light
	const l = held.back( keyLocal() ).toVar() as unknown as V3, faces = of( 'faces' ), stands = [ of( 'stands0' ), of( 'stands1' ) ], cloud = cloudUniforms();
	const round_ = aroundHair( clouds, cloud, centre ).toVar(), open = round_.w, outward = normalize( round_.xyz.add( 1e-4 ) ).toVar();
	const overSkin = pastBody( heightOverBody( stands, normalize( faces.xyz.mul( 255 ).sub( 128 ) ) as unknown as V3, l ) ).toVar();
	// (the walk begins outside its own layer of hair: the cloud's cells smear that layer, thicker than
	// it is, and a light along it would never come out; what the layer takes is `deep`)
	const outside = centre.add( outward.mul( float( LIFT ).div( cloud.lo.w ) ) ).toVar(), taken = takenByHair( clouds, cloud, outside, l, 0 ).toVar();
	// about the strand: the eye, the way out of the hair and the light, each square to it
	const eyeward = held.back( toEye.mul( mat3( modelViewMatrix ) ) as unknown as V3 ).toVar() as unknown as V3, lengthwise = dot( along, eyeward ).toVar();
	const square = ( d: V3 ): V3 => normalize( d.sub( along.mul( dot( along, d ) ) ).add( 1e-5 ) ) as unknown as V3;
	const facing = square( eyeward ).toVar(), out = square( outward ).toVar(), broadside = sqrt( clamp( lengthwise.mul( lengthwise ).oneMinus(), 0, 1 ) ).toVar();
	// The strands at the top of the hair shade each other as well, closer together than the cloud's cells.
	// `hid` is what lies over a strand, as a depth of which a light that comes straight in keeps
	// exp( - hid ), and a light that comes aslant takes the longer way. The file tells most of it; a
	// follower lies as much deeper or higher as it is moved aside. What lies closer about it comes by
	// chance: of the strands an eye reaches, so many lie under so much hair as light would come through it
	// along the line of sight, which gives them on average the share Lommel and Seeliger gave a dusty surface.
	// Where the light comes from the eye's side of the strands it takes the eye's own way in, and all
	// that is seen is lit (Hapke 1986's opposition effect, about the strand: they are long).
	// (`under`: what a light keeps that takes `slant` times the straight way; of a strand that stands for many,
	// the mean over all chances.)
	// What the strands mirror comes off the few that lie uppermost and has numbers of its own (SHINE).
	// The loose strands lie clear of the others.
	const buried = float( 1 ).sub( smoothstep( 0.55, 0.85, open ) ).toVar();
	const told = log( part.zw.max( 0.002 ) ).div( - DEPTH_UNIT ) as unknown as THREE.Node<'vec2'>, dense = faces.x.mul( faces.x ).mul( DENSEST );
	const lying = mix( told.x, told.y, positionGeometry.x.div( POINTS - 1 ) ).sub( dot( aside, outward ).mul( dense ) ).max( 0 );
	const chance = clamp( dot( outward, eyeward ), 0.08, 1 ).mul( DEEP.chance ).toVar(), hid = lying.mul( DEEP.over ).toVar();
	const under = ( slant: F ): F => exp( hid.mul( slant ).negate() ).mul( mix( float( 1 ).div( slant.mul( chance ).add( 1 ) ), pow( second.max( 0.004 ), slant.mul( chance ) ), single ) ) as unknown as F;
	const turned = clamp( dot( square( l ), facing ), - 1, 0.9999 ), wide = sqrt( turned.oneMinus().div( turned.add( 1.0001 ) ) );
	const toLight = dot( outward, l ), slanting = wide.div( wide.add( SAME_WAY ) ).div( clamp( toLight.add( 0.25 ).div( 1.25 ), 0.02, 1 ) );
	const deep = mix( float( 1 ), under( slanting as unknown as F ), buried ), past = exp( taken.x.add( taken.y ).negate() );
	const onTop = under( float( SHINE.into ).div( clamp( toLight.add( SHINE.round ).div( 1 + SHINE.round ), 0.01, 1 ) ) as unknown as F ).mul( SHINE.most );
	const dull = select( kind.equal( LASH ).or( kind.equal( BEARD ) ), float( DULL ), float( 1 ) );
	// (off the surface, through the strands, handed on, as far as the hair there: PeopleLighting.ts `shares`)
	const shares = varying( select( onHead, vec4( past.mul( mix( float( 1 ), onTop, buried ) ), past.mul( deep ), exp( taken.x.mul( mass.w ).add( taken.y ).negate() ).mul( pow( deep, mass.w ) ), past ), vec4( dull.mul( 0.45 ), 1, 1, 1 ) )
		.mul( select( isHair, float( 1 ), overSkin ) ), 'vShares' ) as unknown as V4;
	// (each strand a little out of the line of its neighbours, or the shine is one hard band)
	const leaning = normalize( run.add( over.mul( second.sub( 0.5 ).mul( 0.16 ) ) ).add( toEye.mul( first.sub( 0.5 ).mul( 0.10 ) ) ) );
	const T = normalize( varying( leaning, 'vAlong' ) ) as unknown as V3;
	// The light round it. A fibre mirrors a fan of directions about itself, those on the hair's far side
	// dark; the middle of the fan is where the hair faces out, leaned along the strand as a mirror asks.
	// How much comes back of an even light: the fan's Fresnel shares times what gets in to the strands
	// that are seen, worked out over all angles and fitted (`grazes`: a strand seen lengthwise mirrors
	// far more); a strand that lies clear mirrors all round.
	const skinward = normalize( faces.xyz.mul( 255 ).sub( 128 ) ) as unknown as V3;
	const fan = select( onHead, out, square( skinward ) ).mul( broadside ).sub( along.mul( lengthwise ) );
	const lies = varying( vec4( modelViewMatrix.mul( vec4( held.turn( fan as unknown as V3 ), 0 ) ).xyz, select( onHead, buried, float( 0 ) ) ), 'vHairFaces' ) as unknown as V4;
	material.normalNode = normalize( lies.xyz );
	const slant = broadside.oneMinus(), grazes = pow( slant, 3.5 ), away = pow( dot( facing, out ).oneMinus().max( 0 ), 1.5 );
	// (what gets in is on average, over all that an eye sees, as much as comes)
	const sinks = mass.w.mul( FADES ), getsIn = under( sinks as unknown as F ).mul( sinks.mul( 0.75 ).add( 1 ) ).toVar();
	const inMass = grazes.mul( 0.2 ).add( 0.0125 ).add( grazes.mul( 0.27 ).add( 0.0233 ).mul( away ) ).mul( getsIn );
	const alone = pow( slant, 3 ).mul( 0.7183 ).add( 0.0695 );
	const mirrors = varying( select( onHead, mix( alone, inMass, buried ), alone.mul( dull.mul( 0.5 ) ) ), 'vMirrors' ) as unknown as F;
	// (and what enters the fibre and comes out again; a strand that lies clear of the others lets the
	// light behind it through, which has to pass it once)
	const handed = handedOn( fibres, mass.rgb as unknown as V3 ).mul( peopleLook.scatter ).mul( select( onHead, mix( float( 1 ), getsIn, buried ), float( 1 ) ) );
	const clear = select( onHead, smoothstep( 0.55, 0.9, open ).mul( 0.85 ), float( 0 ) );
	material.colorNode = varying( handed.add( insideFibre( fibres, 1.6 ).mul( clear ) ).min( vec3( 1 ) ), 'vHandsOn' );
	material.roughnessNode = float( 0.5 );
	// (no smooth surface's mirror beside the fibre's)
	useSpecular( material, float( 0 ) );
	// (what a mass takes of it with its own strands is counted above: here it is what stands before the mass)
	const before = aroundHair( clouds, cloud, outside ).w.mul( 2 ).min( 1 ).toVar();
	material.aoNode = varying( select( isHair, before, smoothstep( 0.02, 0.5, faces.w ) ), 'vOpen' ) as unknown as F;
	// (a strand is narrower than the pixels of the prepass and of the occlusion drawn from it)
	material.userData.prepassUnread = true;
	return lit( material, () => new HairLighting( { shares, along: T, fibres: fibresOf( varying( holding, 'vFibres' ) as unknown as V4 ), mass: mass.rgb as unknown as V3, lobe: taking.w, mirrors, onward: mix( float( 1 ), float( ONWARD ), mass.w ), faces: lies } ) );

}
