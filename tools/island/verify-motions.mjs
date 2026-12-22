// Finds the defects in the islanders' animation clips from their data alone, with no browser.
//
// It reads the clips (public/characters/motions/Motions.gltf, sampled at 30 frames a second) and
// the bare islander the game draws them on (public/characters/hanming-hips/Hanming.gltf, in its
// file's proportions, with no shape keys), poses every frame by forward kinematics and skins the
// mesh as the page does, then flags each fault with its clip, bone, time, measured value and limit:
// - spike: a bone's turning velocity that jumps for one or two frames and comes back; and jerk:
//   one that changes at once and stays. For every bone but the fingers, and for the places of
//   Body and the feet (the rig's foot targets);
// - seam: a bone turning faster in a loop's first or last 0.5 s than anywhere else in it, where
//   the pipeline joins the loop's end to its start (a clip played once is joined to nothing: the
//   game blends it in and out, which `sequence` reads, and a clip that ends moving is `pacing`'s);
//   loop: a loop's last frame not its first. A gait is one stride, all of it quick and its two
//   steps not alike, so it has no calmer rest to hold its seam to: its seam is read against its
//   take by the clips' build (tools/characters/README.md, The comparison);
// - sequence: the joins packages/game/view/Pose.ts plays (the stand to a way down or a movement and
//   back, a way down's end to its posture or a lie's way up, the posture from any of its frames to
//   its way up, a movement from any of its frames back to the stand; a movement with a way in and
//   out, where the file has both, as a posture: the stand to its way down, the way down's end to
//   the movement, the movement from any of its frames to its way up, the way up's end to the
//   stand), each a blend whose length the
//   game reads from the two poses (packages/game/view/Blend.ts `blendTime`, judged here at that
//   length): it may turn no bone faster than its group's ordinary rate, nor move the body faster
//   than a standing person drifts (Blend.ts TURNING, DRIFT), so only two poses too far apart for the
//   longest blend are flagged: they need a clip between them;
// - ground: a vertex below the ground, by the bone that moves it most; skate: a heel or toe point
//   planted (within 2.5 cm of its own lowest heights and slower than 0.5 m/s, the walk's and the
//   jog's ground speed taken out) that slides over its run; float: a foot held still (slower than
//   0.1 m/s for 0.3 s) above the ground, or nothing on the ground for longer than a jog's flight;
// - penetration: a limb's vertex (a hand's, a forearm's, an upper arm's, a foot's, a shin's or a
//   thigh's) inside another bone's volume, its own limb's and its neighbours' spared, and the
//   first 12 cm of a thigh and of an upper arm left out: the folds of the groin and the armpit,
//   which every bent hip and shoulder creases. A volume is the skin its bone moves most, cut every
//   5 cm along the bone, each slice's outline the median distance of its vertices from its middle
//   in 24 directions, read from the skin as it is drawn that frame. A test of each frame's mesh
//   with an exact inside test agrees where the two were compared;
// - joint: a knee or elbow bent backwards or past its range, or a knee bent out of its plane;
// - posture: the head held turned to a side or tilted against the chest for a second, further
//   than half of what a neck reaches. This limit is not the captures': a take whose skeleton was
//   fitted with the head's frame turned holds its head so from its first frame to its last;
// - tremor: a joint's place shaking (the head, the hands, the elbows, the knees, the feet, the
//   body): its part above 4 Hz, as an rms over 0.5 s, more than the eye sees in a still figure
//   (0.5 mm) plus a tenth of how far the joint travels in one period of 4 Hz at its own speed, so a
//   moving joint may carry what a still one may not (TREMOR). Its limit is no capture's: the takes'
//   measurement noise is shaking of this kind, which the clips' build filters out
//   (tools/characters/README.md, The low-pass);
// - pacing: each clip's length, the body's horizontal speed (most, mean, at each end, each second)
//   and the share of time almost nothing moves are reported; tools/characters/motions.json, when
//   it exists, gives limits per clip as `clips.<Name>.pacing` with `seconds` [shortest, longest],
//   `still` (a share) and `ends` (m/s).
// The other limits are what ten raw motion captures reach (the CMU takes the clips were made from,
// read at 120 frames a second from their own skeleton and sampled at 30), per group of bones
// (pelvis, trunk, neck, head, upper arm, forearm, hand, thigh, shin, foot), times MARGIN (1.25).
// The walk's and the jog's limits come from four gait takes, the others' from six: the gait takes'
// knees lock straight and release at once, which reaches four times the turning a kneel or a sit's
// knee does.
// Places are measured in leg lengths. Each limit's comment says what it was read from. So a flag
// is a fault the captures do not have: the retargeting, cutting and blending made it.
//
// Run it after changing the clips or the islander's rig. Today's clips fail it (the clips' report
// lists what), so it is not part of `npm run check`. `--self-test` plants one fault of each rule in
// copies of the clips held in memory (a one-frame knee kick, a head that starts turning at once, a
// jump of the body, a quick nod in a loop's last 0.5 s, a loop's last frame off its first, a join
// to a chest turned too far for a blend, the figure under the ground, lifted, a planted foot slid,
// a knee bent sideways, the body shaking 4 mm at 7.5 Hz while it stands quietly, a hand moved into
// the belly, a knee drawn up into the chest, a head tilted for two seconds, a pacing table the clip
// misses: 15 faults) and checks that each is flagged where it was planted, as a flag the shipped
// clips do not have there.
//
// Usage:
//   node tools/island/verify-motions.mjs [--clip <Name>[,<Name>...]] [--motions <file.gltf>] [--report <file.json>]
//   node tools/island/verify-motions.mjs --self-test
//
// Options:
//   --clip <Names>     check only these clips (comma-separated; the sequences still read the rest)
//   --motions <file>   the clips' file to check instead (another build's, an older one's)
//   --report <file>    where the JSON report goes; the default is artifacts/motions/verify-motions.json
//   --self-test        plant the faults and check that each is found; writes no report
//
// Output: one line per flag (clip, rule, bone, time and frame, the run of frames it spans, value,
// limit, a note), a pacing line per clip, and a JSON report: `flags` (each with `clip`, `time`,
// `frame`, `from`, `to`, `bone`, `rule`, `value`, `limit`, `unit`, `note`), `clips` (the pacing
// readings) and `joins` (each join's blend length in seconds, a range where it joins from any
// frame, and its worst bone or the body: rate, limit, share of the limit). No GPU lock, no
// browser, no Blender. Cost: CPU only, under 10 s; the self-test under 20 s.
//
// Exit codes: 0 nothing flagged (the self-test: every fault found), 1 a flag (a fault missed),
// 2 bad usage or missing assets (fetch them: node tools/repo/assets.mjs pull).
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Quaternion, Vector3 } from 'three';
import { ROOT, outputDir } from '../kit/root.mjs';
import { MOVEMENT_WAYS, MOVEMENTS, POSTURES } from '../../packages/game/view/Pose.ts';
import { BLEND_MAX, DRIFT, STEEPEST, TURNING, blendTime, groupOf } from '../../packages/game/view/Blend.ts';
import { STANDOUT } from '../characters/poses.mjs';

// ---------------------------------------------------------------------------------------------
// What is read

// the clips, and the figure the game draws them on: the bare islander (packages/island/characters/
// looks.ts `bareLook`) on the rig of its file, which is the clips' rig
const MOTIONS = 'public/characters/motions/Motions.gltf';
const MODEL = 'public/characters/hanming-hips/Hanming.gltf';
const PARTS = [ 'Hanming_Head', 'Hanming_Body', 'Hanming_Chest', 'Hanming_Hips', 'Hanming_Legs', 'Hanming_FeetBare' ];
const TABLE = 'tools/characters/motions.json';
const FPS = 30, DT = 1 / FPS, DEG = 180 / Math.PI;
// the clips the game plays in a loop (Pose.ts): the stand, the walk and the jog, the movements of
// work, and the ways of being in a posture
const LOOPS = new Set( [ 'Idle', 'Walk', 'Jog', ...Object.values( MOVEMENTS ), ...Object.values( POSTURES ).map( ( p ) => p.there ).filter( Boolean ) ] );
// the clips held on the spot while the game moves the figure: their ground runs back under them
const GAIT = new Set( [ 'Walk', 'Jog' ] );
// the stand, whose first frame is the stance every way down starts from and every way up ends in
const STAND = 'Idle';

// ---------------------------------------------------------------------------------------------
// Limits (the header says how each was measured)

// the bones checked and their groups; the fingers hold one curl and are left out. The captures'
// skeleton has two neck joints: the head's limits are read from the upper one and the head
// together, as this rig's Head turns for both. The Shoulder bones are the trunk's (the captures'
// collarbones hardly move)
const GROUP = { Body: 'pelvis', Hips: 'trunk', Abdomen: 'trunk', Torso: 'trunk', Chest: 'trunk', Neck: 'neck', Head: 'head' };
for ( const s of [ 'L', 'R' ] ) Object.assign( GROUP, { [ `Shoulder.${ s }` ]: 'trunk', [ `UpperArm.${ s }` ]: 'upperArm', [ `LowerArm.${ s }` ]: 'foreArm', [ `Wrist.${ s }` ]: 'hand', [ `UpperLeg.${ s }` ]: 'thigh', [ `LowerLeg.${ s }` ]: 'shin', [ `Foot.${ s }` ]: 'foot' } );
const MARGIN = 1.25;
// the most the raw captures reach at 30 frames a second, of people walking and jogging (gait: the
// clips held on the spot) and of people standing, working, sitting and lying (the rest): a turn's
// rate off both its neighbours' for one or two frames (spike) and its change from one frame to the
// next (jerk), in degrees a second; the same for the places of the pelvis and the ankles, in legs'
// lengths a second
const LIMITS = {
	gait: {
		spike: scale( { pelvis: 168, trunk: 294, neck: 331, head: 295, upperArm: 401, foreArm: 175, hand: 465, thigh: 412, shin: 442, foot: 646 } ),
		jerk: scale( { pelvis: 231, trunk: 387, neck: 423, head: 372, upperArm: 630, foreArm: 291, hand: 612, thigh: 702, shin: 1040, foot: 950 } ),
		placeSpike: scale( { Body: 1.87, foot: 3.22 } ), placeJerk: scale( { Body: 3.8, foot: 6.71 } ),
		slide: 0.101 * MARGIN,
	},
	rest: {
		spike: scale( { pelvis: 302, trunk: 309, neck: 224, head: 357, upperArm: 544, foreArm: 342, hand: 728, thigh: 338, shin: 194, foot: 432 } ),
		jerk: scale( { pelvis: 342, trunk: 369, neck: 356, head: 567, upperArm: 818, foreArm: 458, hand: 1120, thigh: 394, shin: 420, foot: 452 } ),
		placeSpike: scale( { Body: 0.666, foot: 0.853 } ), placeJerk: scale( { Body: 0.811, foot: 1.07 } ),
		slide: 0.079 * MARGIN,
	},
};
// seconds either side of a loop's seam, where the pipeline joined
const SEAM = 0.5;
// degrees a second a seam's quickest turn may exceed the quickest turn of the rest of its clip:
// the 99th percentile of how much a 0.5 s stretch of the raw captures (not gait) turns quicker than
// the 4 s around it (not their most: every capture has a stretch that holds its quickest motion,
// and a seam is a stretch that should not). The clips' build cuts its loops by the same numbers
// (tools/characters/poses.mjs)
const SEAM_EXCESS = STANDOUT;
// degrees a bone may be off where a loop's last frame meets its first (a key's rounding)
const LOOP_CLOSE = 0.5;
// metres: below the ground (a centimetre of sole pressed in is the skin's); the height above its
// lowest at which a point is in contact
const GROUND = 0.01, CONTACT = 0.025;
// metres a second under which a point in contact is planted (it may slide LIMITS' `slide` metres)
const PLANTED = 0.5;
// seconds with nothing within CONTACT of the ground; a foot still (slower than STILL_FOOT m/s for
// HOLD s) may be held no higher than HOVER m
const FLIGHT = 0.233 * MARGIN, STILL_FOOT = 0.1, HOLD = 0.3, HOVER = 0.061 * MARGIN;
// metres a limb's vertex may lie inside another bone's volume: skin resting on skin (an arm
// hanging against the hip) presses in about that far; and the metres of a thigh from the hip, and
// of an upper arm from the shoulder, that are not tested: the folds of the groin and the armpit
// (at 12 cm a sitting or kneeling figure's thighs read clear of its belly, and a knee in the
// chest reads 12 cm deep)
const DEPTH = 0.02, CREASE = 0.12;
// metres: the height of a volume's slice (a bone's cross-section changes along it); the sectors of
// a slice's outline
const SLICE = 0.05, BINS = 24;
const sector = ( x, z ) => Math.floor( ( Math.atan2( z, x ) / ( 2 * Math.PI ) + 1 ) * BINS ) % BINS;
// degrees: a hinge's flexion range and its bend out of its plane. The captures bend the knee from
// -5.6 to 160 and the elbow from -6.8 to 144, and the limits allow 5 to 16 more; the captures'
// knee never leaves its plane (their solver's knee is a hinge), so its sideways limit is this
// rig's own allowance; the captures' elbow carries the forearm's twist, so its plane is not read
const HINGES = {
	knee: { upper: 'UpperLeg', lower: 'LowerLeg', end: 'Foot', bends: - 1, flexion: [ - 15, 165 ], sideways: 15 },
	elbow: { upper: 'UpperArm', lower: 'LowerArm', end: 'Wrist', bends: 1, flexion: [ - 15, 160 ], sideways: null },
};
// degrees: the most a head may stay turned to a side, or tilted, against the chest over HELD
// seconds: about half of what a neck reaches each way (some 80 of turn, 45 of tilt). A glance goes
// further and comes back; a head that stays there is held crooked. Not read from the captures: an
// actor's skeleton can be fitted with the head's own frame turned, and such a take holds its
// head a sixth of a circle aside from its first frame to its last
const HEAD_TURN = 40, HEAD_TILT = 22, HELD = 1;
// what counts as almost nothing moving, for the pacing: the body slower than this (m/s) and every
// bone turning slower than this (deg/s)
const STILL_SPEED = 0.05, STILL_TURN = 20;
// tremor: the joints whose shaking the eye sees (the head, the hands at the knuckles, the elbows,
// the knees, the feet and the body), and what of a place's motion counts as shaking: its part
// above HZ (the place less its zero-phase low-pass), as an rms over WINDOW seconds. It may be
// FLOOR metres, which the eye does not see (the motion preview draws the figure at about 2.5 mm a
// pixel: a fifth of a pixel), plus SHARE of how far the joint travels in one period of HZ at its
// own speed (the low-passed place's), since a shake that small hides in a moving joint's own
// motion. None of it is read from the takes: their measurement noise is shaking of this kind
const TREMOR = { joints: [ 'Head', 'Middle1.L', 'Middle1.R', 'LowerArm.L', 'LowerArm.R', 'LowerLeg.L', 'LowerLeg.R', 'Foot.L', 'Foot.R', 'Body' ], hz: 4, window: 0.5, floor: 0.0005, share: 0.1 };

function scale( table ) {

	return Object.fromEntries( Object.entries( table ).map( ( [ k, v ] ) => [ k, v * MARGIN ] ) );

}

// ---------------------------------------------------------------------------------------------
// Options

const USAGE = 'usage: node tools/island/verify-motions.mjs [--clip <Name>[,<Name>...]] [--motions <file.gltf>] [--report <file.json>] [--self-test]';
const args = process.argv.slice( 2 );
const opts = { clips: null, motions: MOTIONS, report: null, selfTest: false };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--self-test' ) opts.selfTest = true;
	else if ( ( a === '--clip' || a === '--motions' || a === '--report' ) && args[ i + 1 ] && ! args[ i + 1 ].startsWith( '--' ) ) {

		if ( a === '--clip' ) opts.clips = args[ ++ i ].split( ',' );
		else if ( a === '--motions' ) opts.motions = args[ ++ i ];
		else opts.report = path.resolve( args[ ++ i ] );

	} else {

		console.error( `verify-motions: unknown option or missing value '${ a }'\n${ USAGE }` );
		process.exit( 2 );

	}

}

// ---------------------------------------------------------------------------------------------
// glTF

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const GET = { 5120: [ 'getInt8', 1, 127 ], 5121: [ 'getUint8', 1, 255 ], 5122: [ 'getInt16', 2, 32767 ], 5123: [ 'getUint16', 2, 65535 ], 5125: [ 'getUint32', 4, 1 ], 5126: [ 'getFloat32', 4, 1 ] };

function readGltf( file ) {

	const full = path.join( ROOT, file );
	if ( ! existsSync( full ) ) {

		console.error( `verify-motions: ${ file } is missing; fetch the assets (node tools/repo/assets.mjs pull)` );
		process.exit( 2 );

	}
	const json = JSON.parse( readFileSync( full, 'utf8' ) );
	const buffers = json.buffers.map( ( b ) => readFileSync( path.join( path.dirname( full ), b.uri ) ) );
	const accessor = ( i ) => {

		const a = json.accessors[ i ], v = json.bufferViews[ a.bufferView ], n = SIZE[ a.type ];
		const [ get, bytes, norm ] = GET[ a.componentType ];
		const buf = buffers[ v.buffer ];
		const view = new DataView( buf.buffer, buf.byteOffset + ( v.byteOffset ?? 0 ) + ( a.byteOffset ?? 0 ) );
		const stride = v.byteStride ?? n * bytes;
		const out = new Float64Array( a.count * n );
		for ( let k = 0; k < a.count; k ++ ) for ( let c = 0; c < n; c ++ ) out[ k * n + c ] = view[ get ]( k * stride + c * bytes, true ) / ( a.normalized ? norm : 1 );
		return out;

	};
	return { json, accessor };

}

// ---------------------------------------------------------------------------------------------
// The rig, the figure's vertices and the clips

/** The rig: its bones in an order that puts parents first, their rest places and turns. */
function readRig( model ) {

	const { json } = model;
	const skin = json.skins[ 0 ];
	const parentOf = new Map();
	json.nodes.forEach( ( n, i ) => ( n.children ?? [] ).forEach( ( c ) => parentOf.set( c, i ) ) );
	const order = [];
	const visit = ( j ) => {

		if ( order.includes( j ) ) return;
		const p = parentOf.get( j );
		if ( skin.joints.includes( p ) ) visit( p );
		order.push( j );

	};
	skin.joints.forEach( visit );
	const index = new Map( order.map( ( j, i ) => [ j, i ] ) );
	const bones = order.map( ( j ) => {

		const n = json.nodes[ j ];
		return { name: n.name, node: j, parent: index.get( parentOf.get( j ) ) ?? - 1, t: new Vector3( ...( n.translation ?? [ 0, 0, 0 ] ) ), r: new Quaternion( ...( n.rotation ?? [ 0, 0, 0, 1 ] ) ) };

	} );
	return { bones, byName: new Map( bones.map( ( b, i ) => [ b.name, i ] ) ), skinIndex: skin.joints.map( ( j ) => index.get( j ) ) };

}

/** The figure's vertices: each one's place in its bones' rest frames, its weights, its main bone. */
function readFigure( model, rig ) {

	const { json, accessor } = model;
	const ibm = accessor( json.skins[ 0 ].inverseBindMatrices );
	const local = [], weights = [], bones = [], main = [], rest = [];
	const v = new Vector3();
	for ( const node of json.nodes ) {

		if ( ! PARTS.includes( node.name ) ) continue;
		for ( const p of json.meshes[ node.mesh ].primitives ) {

			const P = accessor( p.attributes.POSITION ), J = accessor( p.attributes.JOINTS_0 ), W = accessor( p.attributes.WEIGHTS_0 );
			for ( let i = 0; i < P.length / 3; i ++ ) {

				let best = 0;
				for ( let k = 0; k < 4; k ++ ) {

					const j = J[ i * 4 + k ], w = W[ i * 4 + k ];
					if ( w > W[ i * 4 + best ] ) best = k;
					const m = ibm.subarray( j * 16, j * 16 + 16 );
					v.set( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] );
					local.push( m[ 0 ] * v.x + m[ 4 ] * v.y + m[ 8 ] * v.z + m[ 12 ], m[ 1 ] * v.x + m[ 5 ] * v.y + m[ 9 ] * v.z + m[ 13 ], m[ 2 ] * v.x + m[ 6 ] * v.y + m[ 10 ] * v.z + m[ 14 ] );
					weights.push( w );
					bones.push( rig.skinIndex[ j ] );

				}
				main.push( rig.skinIndex[ J[ i * 4 + best ] ] );
				rest.push( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] );

			}

		}

	}
	return { count: main.length, local: Float64Array.from( local ), weights: Float64Array.from( weights ), bones: Int32Array.from( bones ), main: Int32Array.from( main ), rest: Float64Array.from( rest ) };

}

/** Each clip's bones, sampled at its frames: places and turns, in the bones' order. */
function readClips( file, rig ) {

	const { json, accessor } = file;
	return json.animations.map( ( a ) => {

		let length = 0;
		const tracks = a.channels.filter( ( c ) => c.target.path !== 'scale' ).map( ( c ) => {

			const s = a.samplers[ c.sampler ];
			const times = accessor( s.input );
			length = Math.max( length, times[ times.length - 1 ] );
			return { bone: rig.byName.get( json.nodes[ c.target.node ].name ), path: c.target.path, times, values: accessor( s.output ), step: s.interpolation === 'STEP' };

		} ).filter( ( t ) => t.bone !== undefined );
		const frames = Math.round( length * FPS ) + 1;
		const nb = rig.bones.length;
		const t = new Float64Array( frames * nb * 3 ), r = new Float64Array( frames * nb * 4 );
		for ( let f = 0; f < frames; f ++ ) rig.bones.forEach( ( b, i ) => {

			t.set( [ b.t.x, b.t.y, b.t.z ], ( f * nb + i ) * 3 );
			r.set( [ b.r.x, b.r.y, b.r.z, b.r.w ], ( f * nb + i ) * 4 );

		} );
		const q0 = new Quaternion(), q1 = new Quaternion();
		for ( const tr of tracks ) {

			const n = tr.path === 'rotation' ? 4 : 3;
			for ( let f = 0; f < frames; f ++ ) {

				const time = f / FPS;
				let k = 0;
				while ( k + 1 < tr.times.length && tr.times[ k + 1 ] <= time + 1e-6 ) k ++;
				const k1 = Math.min( k + 1, tr.times.length - 1 );
				const u = tr.step || k1 === k ? 0 : Math.min( Math.max( ( time - tr.times[ k ] ) / ( tr.times[ k1 ] - tr.times[ k ] ), 0 ), 1 );
				const out = ( f * nb + tr.bone ) * n;
				if ( n === 4 ) {

					q0.fromArray( tr.values, k * 4 );
					q1.fromArray( tr.values, k1 * 4 );
					q0.slerp( q1, u ).normalize();
					( tr.path === 'rotation' ? r : t ).set( [ q0.x, q0.y, q0.z, q0.w ], out );

				} else for ( let c = 0; c < 3; c ++ ) t[ out + c ] = tr.values[ k * 3 + c ] * ( 1 - u ) + tr.values[ k1 * 3 + c ] * u;

			}

		}
		return { name: a.name, frames, length: ( frames - 1 ) / FPS, loop: LOOPS.has( a.name ), t, r };

	} );

}

// ---------------------------------------------------------------------------------------------
// Forward kinematics and skinning

/** Every frame's bones in the armature's space (Y up, the ground at 0, facing +Z): places and turns. */
function pose( clip, rig ) {

	const nb = rig.bones.length, F = clip.frames;
	const wp = new Float64Array( F * nb * 3 ), wq = new Float64Array( F * nb * 4 );
	const q = new Quaternion(), pq = new Quaternion(), v = new Vector3();
	for ( let f = 0; f < F; f ++ ) for ( let i = 0; i < nb; i ++ ) {

		const o = f * nb + i, p = rig.bones[ i ].parent;
		q.fromArray( clip.r, o * 4 );
		v.fromArray( clip.t, o * 3 );
		if ( p >= 0 ) {

			pq.fromArray( wq, ( f * nb + p ) * 4 );
			v.applyQuaternion( pq );
			v.x += wp[ ( f * nb + p ) * 3 ];
			v.y += wp[ ( f * nb + p ) * 3 + 1 ];
			v.z += wp[ ( f * nb + p ) * 3 + 2 ];
			q.premultiply( pq );

		}
		v.toArray( wp, o * 3 );
		q.toArray( wq, o * 4 );

	}
	return { wp, wq };

}

/** Every frame's skinned vertices (linear blend skinning, as the page draws them). */
function skin( clip, rig, figure, posed ) {

	const nb = rig.bones.length, n = figure.count;
	const out = new Float64Array( clip.frames * n * 3 );
	// each bone's turn as a 3x3 matrix, per frame
	const m = new Float64Array( nb * 9 );
	const q = new Quaternion();
	for ( let f = 0; f < clip.frames; f ++ ) {

		for ( let i = 0; i < nb; i ++ ) {

			q.fromArray( posed.wq, ( f * nb + i ) * 4 );
			const { x, y, z, w } = q;
			m.set( [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y + w * z ), 2 * ( x * z - w * y ), 2 * ( x * y - w * z ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z + w * x ), 2 * ( x * z + w * y ), 2 * ( y * z - w * x ), 1 - 2 * ( x * x + y * y ) ], i * 9 );

		}
		for ( let v = 0; v < n; v ++ ) {

			let x = 0, y = 0, z = 0;
			for ( let k = 0; k < 4; k ++ ) {

				const s = v * 4 + k, w = figure.weights[ s ];
				if ( w === 0 ) continue;
				const b = figure.bones[ s ], e = b * 9, l = s * 3, p = ( f * nb + b ) * 3;
				const lx = figure.local[ l ], ly = figure.local[ l + 1 ], lz = figure.local[ l + 2 ];
				x += w * ( m[ e ] * lx + m[ e + 3 ] * ly + m[ e + 6 ] * lz + posed.wp[ p ] );
				y += w * ( m[ e + 1 ] * lx + m[ e + 4 ] * ly + m[ e + 7 ] * lz + posed.wp[ p + 1 ] );
				z += w * ( m[ e + 2 ] * lx + m[ e + 5 ] * ly + m[ e + 8 ] * lz + posed.wp[ p + 2 ] );

			}
			out[ ( f * n + v ) * 3 ] = x;
			out[ ( f * n + v ) * 3 + 1 ] = y;
			out[ ( f * n + v ) * 3 + 2 ] = z;

		}

	}
	return out;

}

// ---------------------------------------------------------------------------------------------
// Measures

const rotationVector = ( q, out ) => {

	let { x, y, z, w } = q;
	if ( w < 0 ) {

		x = - x; y = - y; z = - z; w = - w;

	}
	const s = Math.hypot( x, y, z );
	const a = 2 * Math.atan2( s, w );
	return s < 1e-12 ? out.set( 0, 0, 0 ) : out.set( x, y, z ).multiplyScalar( a / s );

};

/** A bone's turning velocity between frames f and f + 1, in its parent's frame (deg/s). */
function turning( clip, rig, bone, f, g, out = new Vector3() ) {

	const nb = rig.bones.length;
	const a = new Quaternion().fromArray( clip.r, ( f * nb + bone ) * 4 ), b = new Quaternion().fromArray( clip.r, ( g * nb + bone ) * 4 );
	return rotationVector( b.multiply( a.invert() ), out ).multiplyScalar( DEG / DT );

}

/** The angle between a bone's local turns at two frames, of two clips (deg). */
function apart( clipA, fa, clipB, fb, rig, bone ) {

	const nb = rig.bones.length;
	return new Quaternion().fromArray( clipA.r, ( fa * nb + bone ) * 4 ).angleTo( new Quaternion().fromArray( clipB.r, ( fb * nb + bone ) * 4 ) ) * DEG;

}

/** The steps of a clip: pairs of frames ( f, f + 1 ); a loop's last frame is its first, so its
 * steps run on round the seam. */
function steps( clip ) {

	const n = clip.frames - 1;
	return { count: n, at: ( k ) => clip.loop ? ( ( k % n ) + n ) % n : k, inside: ( k ) => clip.loop || ( k >= 0 && k < n ) };

}

// ---------------------------------------------------------------------------------------------
// The rules

/** Check the clips; returns the flags, each { clip, rule, bone, frame, time, value, limit, unit, note }. */
function check( clips, rig, figure, table ) {

	const flags = [];
	const nb = rig.bones.length;
	const flag = ( clip, rule, bone, frame, value, limit, unit, note ) => flags.push( { clip: clip.name, rule, bone, frame, time: + ( frame / FPS ).toFixed( 4 ), value: + value.toFixed( 4 ), limit: + limit.toFixed( 4 ), unit, note } );
	const bone = ( name ) => rig.byName.get( name );
	const checked = Object.keys( GROUP ).map( ( n ) => [ n, bone( n ), GROUP[ n ] ] );
	const legs = legLength( rig );
	const derived = new Map();
	const of = ( clip ) => {

		if ( ! derived.has( clip ) ) {

			const posed = pose( clip, rig );
			derived.set( clip, { posed, skinned: skin( clip, rig, figure, posed ) } );

		}
		return derived.get( clip );

	};
	const reports = { clips: {}, joins: [] };

	for ( const clip of clips ) {

		const { posed, skinned } = of( clip );
		const S = steps( clip );
		const report = reports.clips[ clip.name ] = { seconds: + clip.length.toFixed( 4 ), frames: clip.frames, loop: clip.loop };
		const L = LIMITS[ GAIT.has( clip.name ) ? 'gait' : 'rest' ];

		// smoothness: a rate that jumps and comes back within a frame or two (spike), a rate that
		// changes too fast (jerk); turns, and the places of the body and the ankles
		const series = [];
		for ( const [ name, b, group ] of checked ) {

			const w = [];
			for ( let k = 0; k < S.count; k ++ ) w.push( turning( clip, rig, b, k, k + 1 ) );
			series.push( { name, w, spike: L.spike[ group ], jerk: L.jerk[ group ], unit: 'deg/s' } );

		}
		for ( const [ name, place ] of [ [ 'Body', 'Body' ], [ 'Foot.L', 'foot' ], [ 'Foot.R', 'foot' ] ] ) {

			const b = bone( name ), w = [];
			for ( let k = 0; k < S.count; k ++ ) w.push( new Vector3().fromArray( posed.wp, ( ( k + 1 ) * nb + b ) * 3 ).sub( new Vector3().fromArray( posed.wp, ( k * nb + b ) * 3 ) ).divideScalar( DT ) );
			series.push( { name: `${ name } place`, w, spike: L.placeSpike[ place ] * legs, jerk: L.placeJerk[ place ] * legs, unit: 'm/s' } );

		}
		for ( const s of series ) {

			const w = ( k ) => S.inside( k ) ? s.w[ S.at( k ) ] : null;
			const hits = new Set();
			for ( let k = 0; k < S.count; k ++ ) {

				const prev = w( k - 1 ), here = w( k ), next = w( k + 1 ), after = w( k + 2 );
				if ( ! prev || ! next ) continue;
				const d1 = Math.min( here.distanceTo( prev ), here.distanceTo( next ) );
				const d2 = after ? Math.min( here.distanceTo( prev ), next.distanceTo( after ) ) : 0;
				const d = Math.max( d1, d2 );
				if ( d > s.spike ) {

					flag( clip, 'spike', s.name, k, d, s.spike, s.unit, `turns at ${ here.length().toFixed( 0 ) } between ${ prev.length().toFixed( 0 ) } and ${ next.length().toFixed( 0 ) }${ d2 > d1 ? ' (two frames)' : '' }` );
					hits.add( k ).add( k + 1 ).add( k - 1 );
					if ( d2 > d1 ) hits.add( k + 2 );

				}

			}
			for ( let k = 0; k < S.count; k ++ ) {

				const prev = w( k - 1 ), here = w( k );
				if ( ! prev || hits.has( k ) || hits.has( k - 1 ) ) continue;
				const d = here.distanceTo( prev );
				if ( d > s.jerk ) flag( clip, 'jerk', s.name, k, d, s.jerk, `${ s.unit } a frame`, `from ${ prev.length().toFixed( 0 ) } to ${ here.length().toFixed( 0 ) }` );

			}

		}

		// a loop's seam: the pipeline's join of its end to its start
		const window = Math.round( SEAM * FPS );
		for ( const [ name, b, group ] of clip.loop ? checked : [] ) {

			const gap = apart( clip, 0, clip, clip.frames - 1, rig, b );
			if ( gap > LOOP_CLOSE ) flag( clip, 'loop', name, clip.frames - 1, gap, LOOP_CLOSE, 'deg', 'the last frame is not the first: the loop jumps' );
			if ( GAIT.has( clip.name ) ) continue;
			const rate = [];
			for ( let k = 0; k < S.count; k ++ ) rate.push( series.find( ( s ) => s.name === name ).w[ k ].length() );
			const near = ( k ) => k < window || k >= S.count - window;
			const rest = rate.filter( ( _, k ) => ! near( k ) );
			if ( ! rest.length ) continue;
			const usual = Math.max( ...rest );
			const ks = [ ...rate.keys() ].filter( near ), k = ks.reduce( ( a, c ) => rate[ c ] > rate[ a ] ? c : a, ks[ 0 ] );
			if ( rate[ k ] - usual > SEAM_EXCESS[ group ] ) flag( clip, 'seam', name, k, rate[ k ] - usual, SEAM_EXCESS[ group ], 'deg/s', `turns at ${ rate[ k ].toFixed( 0 ) } at its seam, at most ${ usual.toFixed( 0 ) } elsewhere` );

		}

		// shaking: a joint's place trembling above TREMOR.hz
		report.tremor = tremor( clip, rig, posed, flag );

		// the ground: the figure's lowest point, by the bone its vertices follow most
		const n = figure.count;
		let lowestFrame = [];
		for ( let f = 0; f < clip.frames; f ++ ) {

			const low = new Map();
			let min = Infinity;
			for ( let v = 0; v < n; v ++ ) {

				const y = skinned[ ( f * n + v ) * 3 + 1 ];
				min = Math.min( min, y );
				const b = figure.main[ v ];
				if ( y < ( low.get( b ) ?? Infinity ) ) low.set( b, y );

			}
			lowestFrame.push( min );
			for ( const [ b, y ] of low ) if ( y < - GROUND ) flag( clip, 'ground', regionName( rig.bones[ b ].name ), f, - y, GROUND, 'm', 'below the ground' );

		}
		report.lowest = + Math.min( ...lowestFrame ).toFixed( 4 );

		// the feet: a planted point that slides, a foot held still in the air, nothing on the ground
		const ground = new Vector3();
		const feet = [ 'L', 'R' ].map( ( s ) => ( { side: s, points: figure.feet[ s ].map( ( v ) => ( { v, p: ( f ) => new Vector3().fromArray( skinned, ( f * n + v ) * 3 ) } ) ) } ) );
		if ( GAIT.has( clip.name ) ) {

			// the ground's speed under the feet: the planted points' median velocity
			const vx = [], vz = [];
			for ( const foot of feet ) for ( const pt of foot.points ) for ( let f = 0; f + 1 < clip.frames; f ++ ) if ( pt.p( f ).y < CONTACT ) {

				vx.push( ( pt.p( f + 1 ).x - pt.p( f ).x ) / DT );
				vz.push( ( pt.p( f + 1 ).z - pt.p( f ).z ) / DT );

			}
			ground.set( median( vx ), 0, median( vz ) );
			report.groundSpeed = + ground.length().toFixed( 3 );

		}
		for ( const foot of feet ) {

			for ( const [ i, pt ] of foot.points.entries() ) {

				// (on the ground: within CONTACT of the point's own lowest heights, as the captures
				// were measured; a foot that stands above the ground is the float rule's)
				const floor = percentile( [ ...Array( clip.frames ).keys() ].map( ( f ) => pt.p( f ).y ), 0.01 );
				let run = null;
				const end = ( f ) => {

					if ( run ) {

						// (flagged on each of the run's frames, so the merged flag spans the run)
						const slide = Math.hypot( run.x, run.z );
						if ( slide > L.slide ) for ( let g = run.from; g < f; g ++ ) flag( clip, 'skate', `Foot.${ foot.side }`, g, slide, L.slide, 'm', `its ${ i ? 'toe' : 'heel' } slides while planted` );

					}
					run = null;

				};
				for ( let f = 0; f + 1 < clip.frames; f ++ ) {

					const a = pt.p( f ), b = pt.p( f + 1 );
					const dx = b.x - a.x - ground.x * DT, dz = b.z - a.z - ground.z * DT;
					const planted = a.y < floor + CONTACT && Math.hypot( dx, dz ) / DT < PLANTED;
					if ( planted ) {

						run ??= { from: f, x: 0, z: 0 };
						run.x += dx;
						run.z += dz;

					} else end( f );

				}
				end( clip.frames - 1 );

			}
			// a foot held still above the ground (the ground's own run taken out)
			let still = 0;
			for ( let f = 1; f + 1 < clip.frames; f ++ ) {

				const speed = Math.max( ...foot.points.map( ( pt ) => pt.p( f + 1 ).sub( pt.p( f - 1 ) ).sub( ground.clone().multiplyScalar( 2 * DT ) ).length() / ( 2 * DT ) ) );
				still = speed < STILL_FOOT ? still + 1 : 0;
				const lowest = figure.footVertices[ foot.side ].reduce( ( m, v ) => Math.min( m, skinned[ ( f * n + v ) * 3 + 1 ] ), Infinity );
				if ( still >= HOLD * FPS && lowest > HOVER ) flag( clip, 'float', `Foot.${ foot.side }`, f, lowest, HOVER, 'm', 'held still in the air' );

			}

		}
		let up = 0;
		for ( let f = 0; f < clip.frames; f ++ ) {

			up = lowestFrame[ f ] > CONTACT ? up + 1 : 0;
			// (flagged from the run's first frame on, so the merged flag spans the whole run)
			if ( up * DT > FLIGHT ) for ( let g = f - up + 1; g <= f; g ++ ) flag( clip, 'float', 'Body', g, ( g - f + up ) * DT, FLIGHT, 's', `nothing within ${ CONTACT } m of the ground` );

		}

		// self-penetration: a limb's vertices inside the volume of a bone that is not its neighbour
		for ( let f = 0; f < clip.frames; f ++ ) {

			const q = new Quaternion(), c = new Vector3(), p = new Vector3();
			const worst = new Map();
			for ( const vol of figure.volumes ) {

				q.fromArray( posed.wq, ( f * nb + vol.bone ) * 4 ).invert();
				c.fromArray( posed.wp, ( f * nb + vol.bone ) * 3 );
				const local = ( v ) => p.fromArray( skinned, ( f * n + v ) * 3 ).sub( c ).applyQuaternion( q );
				const slices = outlines( vol, vol.members.map( ( v ) => local( v ).toArray() ) );
				for ( const [ part, vs ] of figure.probes ) {

					if ( vol.spares.has( part ) ) continue;
					for ( const v of vs ) {

						local( v );
						if ( p.y < vol.y0 || p.y > vol.y1 ) continue;
						const e = slices[ Math.min( Math.floor( ( p.y - vol.y0 ) / vol.h ), vol.count - 1 ) ];
						if ( ! e ) continue;
						const depth = e.outline[ sector( p.x - e.cx, p.z - e.cz ) ] - Math.hypot( p.x - e.cx, p.z - e.cz );
						const key = `${ part } in ${ vol.name }`;
						if ( depth > DEPTH && depth > ( worst.get( key ) ?? 0 ) ) worst.set( key, depth );

					}

				}

			}
			for ( const [ key, depth ] of worst ) flag( clip, 'penetration', key.split( ' in ' )[ 0 ], f, depth, DEPTH, 'm', `inside ${ key.split( ' in ' )[ 1 ] }` );

		}

		// posture: the head's turn to a side and its tilt against the chest, since the rest pose, as
		// means over HELD seconds (the whole of a shorter clip)
		{

			const chest = bone( 'Chest' ), head = bone( 'Head' );
			const rest = rig.restWorld[ chest ].clone().invert().multiply( rig.restWorld[ head ] ).invert();
			const turn = [], tilt = [];
			const up = new Vector3( 0, 1, 0 );
			for ( let f = 0; f < clip.frames; f ++ ) {

				// the head's turn since the rest under the chest, in the figure's axes (X to its left, Y up, Z ahead)
				const q = new Quaternion().fromArray( posed.wq, ( f * nb + chest ) * 4 ).invert().multiply( new Quaternion().fromArray( posed.wq, ( f * nb + head ) * 4 ) ).multiply( rest );
				q.premultiply( rig.restWorld[ chest ] ).multiply( rig.restWorld[ chest ].clone().invert() );
				const ahead = new Vector3( 0, 0, 1 ).applyQuaternion( q ), crown = up.clone().applyQuaternion( q );
				turn.push( Math.atan2( ahead.x, ahead.z ) * DEG );
				tilt.push( Math.asin( Math.min( Math.max( crown.dot( new Vector3().crossVectors( up, ahead ).normalize() ), - 1 ), 1 ) ) * DEG );

			}
			const span = Math.min( Math.round( HELD * FPS ), clip.frames );
			for ( const [ values, limit, what ] of [ [ turn, HEAD_TURN, 'turned to a side' ], [ tilt, HEAD_TILT, 'tilted' ] ] ) {

				let sum = 0;
				for ( let f = 0; f < clip.frames; f ++ ) {

					sum += values[ f ] - ( f >= span ? values[ f - span ] : 0 );
					const mean = Math.abs( sum / span );
					// (flagged over the whole window, so the merged flag spans what is held)
					if ( f >= span - 1 && mean > limit ) for ( let g = f - span + 1; g <= f; g ++ ) flag( clip, 'posture', 'Head', g, mean, limit, 'deg', `the head stays ${ what } against the chest` );

				}

			}

		}

		// joint limits: the knees' and elbows' flexion and the knees' bend out of their plane
		for ( const [ joint, h ] of Object.entries( HINGES ) ) for ( const s of [ 'L', 'R' ] ) {

			const [ a, m, e ] = [ h.upper, h.lower, h.end ].map( ( x ) => bone( `${ x }.${ s }` ) );
			const restFront = new Vector3( 0, 0, 1 ).applyQuaternion( rig.restWorld[ a ].clone().invert() );
			for ( let f = 0; f < clip.frames; f ++ ) {

				const P = ( b ) => new Vector3().fromArray( posed.wp, ( f * nb + b ) * 3 );
				const u = P( m ).sub( P( a ) ).normalize(), v = P( e ).sub( P( m ) ).normalize();
				const front = restFront.clone().applyQuaternion( new Quaternion().fromArray( posed.wq, ( f * nb + a ) * 4 ) );
				front.addScaledVector( u, - front.dot( u ) ).normalize();
				const across = new Vector3().crossVectors( u, front );
				const flexion = Math.atan2( v.dot( front ) * h.bends, v.dot( u ) ) * DEG;
				const out = Math.asin( Math.min( Math.max( v.dot( across ), - 1 ), 1 ) ) * DEG;
				const name = `${ h.lower }.${ s }`;
				if ( flexion < h.flexion[ 0 ] ) flag( clip, 'joint', name, f, - flexion, - h.flexion[ 0 ], 'deg', `the ${ joint } bends backwards` );
				if ( flexion > h.flexion[ 1 ] ) flag( clip, 'joint', name, f, flexion, h.flexion[ 1 ], 'deg', `the ${ joint } bends past its range` );
				if ( h.sideways !== null && Math.abs( out ) > h.sideways ) flag( clip, 'joint', name, f, Math.abs( out ), h.sideways, 'deg', `the ${ joint } bends sideways` );

			}

		}

		// pacing: the body's horizontal speed, the share of time almost nothing moves, the ends' speeds
		const body = bone( 'Body' );
		const speed = [];
		for ( let f = 0; f < clip.frames; f ++ ) {

			const a = Math.max( f - 1, 0 ), b = Math.min( f + 1, clip.frames - 1 );
			speed.push( b > a ? Math.hypot( posed.wp[ ( b * nb + body ) * 3 ] - posed.wp[ ( a * nb + body ) * 3 ], posed.wp[ ( b * nb + body ) * 3 + 2 ] - posed.wp[ ( a * nb + body ) * 3 + 2 ] ) / ( ( b - a ) * DT ) : 0 );

		}
		let still = 0;
		for ( let k = 0; k < S.count; k ++ ) if ( speed[ k ] < STILL_SPEED && series.every( ( s ) => s.unit !== 'deg/s' || s.w[ k ].length() < STILL_TURN ) ) still ++;
		Object.assign( report, {
			bodySpeed: { most: round( Math.max( ...speed ) ), mean: round( speed.reduce( ( a, c ) => a + c, 0 ) / speed.length ), first: round( speed[ 0 ] ), last: round( speed[ speed.length - 1 ] ), bySecond: Array.from( { length: Math.ceil( clip.length ) }, ( _, i ) => round( Math.max( ...speed.slice( i * FPS, ( i + 1 ) * FPS + 1 ) ) ) ) },
			stillShare: round( still / S.count ),
		} );
		const pacing = table?.clips?.[ clip.name ]?.pacing;
		if ( pacing ) {

			const [ lo, hi ] = pacing.seconds ?? [ 0, Infinity ];
			if ( clip.length < lo || clip.length > hi ) flag( clip, 'pacing', 'clip', 0, clip.length, clip.length < lo ? lo : hi, 's', `its length is outside ${ lo }-${ hi } s` );
			if ( pacing.still !== undefined && report.stillShare > pacing.still ) flag( clip, 'pacing', 'clip', 0, report.stillShare, pacing.still, 'share', 'almost nothing moves for too long' );
			if ( pacing.ends !== undefined ) for ( const [ f, v ] of [ [ 0, speed[ 0 ] ], [ clip.frames - 1, speed[ speed.length - 1 ] ] ] ) if ( v > pacing.ends ) flag( clip, 'pacing', 'Body', f, v, pacing.ends, 'm/s', 'the body moves at an end' );

		}

	}

	// sequences, as the game plays them (Pose.ts): every change of clip is a blend whose length the
	// game reads from the two poses (Blend.ts `blendTime`), and through which a bone turns at its
	// angle times STEEPEST over that length. A posture's way of being there loops and its way up
	// starts from wherever it has got to, and a movement stops at any frame and goes out from it:
	// from any of its frames. (A way down cut short plays back to its first frame: the stand's join.)
	const named = new Map( clips.map( ( c ) => [ c.name, c ] ) );
	const all = new Map( ( sequenceClips ?? clips ).map( ( c ) => [ c.name, c ] ) );
	const joins = [];
	for ( const p of Object.values( POSTURES ) ) {

		joins.push( { from: STAND, at: 'first', to: p.down, at2: 'first' } );
		if ( p.there ) {

			joins.push( { from: p.down, at: 'last', to: p.there, at2: 'first' } );
			joins.push( { from: p.there, at: 'any', to: p.up, at2: 'first' } );

		} else joins.push( { from: p.down, at: 'last', to: p.up, at2: 'first' } );
		joins.push( { from: p.up, at: 'last', to: STAND, at2: 'first' } );

	}
	// (a movement with its way in and out where the file has both, as the game plays it; else
	// through the spring from the stand and back)
	for ( const [ motion, m ] of Object.entries( MOVEMENTS ) ) {

		const ways = MOVEMENT_WAYS[ motion ];
		if ( ways && all.has( ways.down ) && all.has( ways.up ) ) {

			joins.push( { from: STAND, at: 'first', to: ways.down, at2: 'first' } );
			joins.push( { from: ways.down, at: 'last', to: m, at2: 'first' } );
			joins.push( { from: m, at: 'any', to: ways.up, at2: 'first' } );
			joins.push( { from: ways.up, at: 'last', to: STAND, at2: 'first' } );

		} else {

			joins.push( { from: STAND, at: 'first', to: m, at2: 'first' } );
			joins.push( { from: m, at: 'any', to: STAND, at2: 'first' } );

		}

	}
	const frames = ( c, at ) => at === 'last' ? [ c.frames - 1 ] : at === 'first' ? [ 0 ] : [ ...Array( c.frames ).keys() ];
	for ( const j of joins ) {

		const A = all.get( j.from ), B = all.get( j.to );
		if ( ! A || ! B || ( ! named.has( j.from ) && ! named.has( j.to ) ) ) continue;
		// the flag goes on the clip that is not the stand, at its frame
		const onA = j.to === STAND;
		const target = onA ? A : B;
		const pair = `${ j.from } ${ j.at } frame -> ${ j.to } ${ j.at2 } frame`;
		const fb = frames( B, j.at2 )[ 0 ];
		const pB = posedPlace( B, fb, rig );
		// each bone's worst rate over the frames joined from, as a share of its limit, and the body's
		const worst = new Map();
		let shortest = Infinity, longest = 0;
		for ( const fa of frames( A, j.at ) ) {

			const turns = checked.map( ( [ name, b ] ) => [ name, apart( A, fa, B, fb, rig, b ) / DEG ] );
			const pA = posedPlace( A, fa, rig );
			const place = pA.distanceTo( pB );
			const seconds = blendTime( { turns, place } );
			shortest = Math.min( shortest, seconds );
			longest = Math.max( longest, seconds );
			const rates = turns.map( ( [ name, angle ] ) => [ name, angle * DEG * STEEPEST / seconds, TURNING[ groupOf( name ) ], 'deg/s' ] );
			rates.push( [ 'Body place', place * STEEPEST / seconds, DRIFT, 'm/s' ] );
			for ( const [ name, rate, limit, unit ] of rates ) {

				const w = worst.get( name );
				if ( ! w || rate / limit > w.rate / w.limit ) worst.set( name, { rate, limit, unit, fa, seconds } );

			}

		}
		const entry = { pair, seconds: shortest === longest ? round( shortest ) : [ round( shortest ), round( longest ) ], worst: null };
		for ( const [ name, w ] of worst ) {

			const frame = onA ? w.fa : fb;
			const at = j.at === 'any' ? `${ j.from } at ${ ( w.fa / FPS ).toFixed( 2 ) } s -> ${ j.to } ${ j.at2 } frame (from any frame)` : pair;
			if ( ! entry.worst || w.rate / w.limit > entry.worst.share ) entry.worst = { bone: name, rate: round( w.rate ), limit: w.limit, unit: w.unit, at: + ( w.fa / FPS ).toFixed( 3 ), seconds: round( w.seconds ), share: w.rate / w.limit };
			// (a blend shorter than the longest moves each bone at its limit at most: only the
			// longest's can be over)
			if ( w.rate > w.limit * ( 1 + 1e-9 ) ) flags.push( { clip: target.name, rule: 'sequence', bone: name, frame, time: frame / FPS, value: round( w.rate ), limit: w.limit, unit: w.unit, note: `${ at }: a blend of ${ w.seconds.toFixed( 2 ) } s (the longest, ${ BLEND_MAX } s)` } );

		}
		entry.worst.share = round( entry.worst.share );
		reports.joins.push( entry );

	}
	return { flags: merge( flags ), reports };

}

let sequenceClips = null;
const round = ( v ) => + v.toFixed( 3 );
const median = ( a ) => {

	if ( ! a.length ) return 0;
	const s = [ ...a ].sort( ( x, y ) => x - y );
	return s[ Math.floor( s.length / 2 ) ];

};

function posedPlace( clip, f, rig ) {

	const body = rig.byName.get( 'Body' ), nb = rig.bones.length;
	// the body's place under the root (the root holds its rest)
	return new Vector3().fromArray( clip.t, ( f * nb + body ) * 3 );

}

/** The ground's bones named by part: the fingers are the hand. */
const regionName = ( name ) => name.replace( /^(Index|Middle|Ring|Pinky|Thumb)\d\.(L|R)$/, 'Wrist.$2' );

/** The leg's length, hip joint to ankle, at rest (m): the captures' places are measured in legs. */
function legLength( rig ) {

	const hip = rig.restPlace[ rig.byName.get( 'UpperLeg.L' ) ], knee = rig.restPlace[ rig.byName.get( 'LowerLeg.L' ) ], ankle = rig.restPlace[ rig.byName.get( 'Foot.L' ) ];
	return hip.distanceTo( knee ) + knee.distanceTo( ankle );

}

/** One flag per run of frames in a row of a clip, rule and bone, at its worst frame. */
function merge( flags ) {

	const out = [];
	const key = ( f ) => `${ f.clip }|${ f.rule }|${ f.bone }|${ f.note?.replace( /[\d.]+/g, '' ) }`;
	const sorted = [ ...flags ].sort( ( a, b ) => key( a ).localeCompare( key( b ) ) || a.frame - b.frame );
	for ( const f of sorted ) {

		const run = out[ out.length - 1 ];
		if ( run && key( run ) === key( f ) && f.frame - run.to <= 1 ) {

			run.to = f.frame;
			if ( f.value > run.value ) Object.assign( run, { frame: f.frame, time: f.time, value: f.value, note: f.note } );

		} else out.push( { ...f, from: f.frame, to: f.frame } );

	}
	return out.map( ( f ) => ( { clip: f.clip, rule: f.rule, bone: f.bone, time: + f.time.toFixed( 3 ), frame: f.frame, value: f.value, limit: f.limit, unit: f.unit, from: + ( f.from / FPS ).toFixed( 3 ), to: + ( f.to / FPS ).toFixed( 3 ), note: f.note } ) )
		.sort( ( a, b ) => a.clip.localeCompare( b.clip ) || a.time - b.time || a.rule.localeCompare( b.rule ) );

}

// ---------------------------------------------------------------------------------------------
// Tremor

/** Flags each joint of TREMOR.joints whose place shakes (its part above TREMOR.hz, an rms over
 * TREMOR.window) more than its allowance, at the middle of each window over it; returns the worst
 * share of the allowance, its joint and time. */
function tremor( clip, rig, posed, flag ) {

	const nb = rig.bones.length, F = clip.frames;
	// a loop's last frame is its first: its places run on round the seam
	const n = clip.loop ? F - 1 : F, w = Math.round( TREMOR.window * FPS );
	let worst = { share: 0 };
	for ( const name of TREMOR.joints ) {

		const b = rig.byName.get( name );
		const place = [ 0, 1, 2 ].map( ( c ) => Array.from( { length: n }, ( _, f ) => posed.wp[ ( f * nb + b ) * 3 + c ] ) );
		const slow = place.map( ( x ) => lowpass( x, TREMOR.hz, clip.loop ) );
		const at = ( f ) => clip.loop ? ( ( f % n ) + n ) % n : Math.min( Math.max( f, 0 ), n - 1 );
		const shake = ( f ) => ( place[ 0 ][ f ] - slow[ 0 ][ f ] ) ** 2 + ( place[ 1 ][ f ] - slow[ 1 ][ f ] ) ** 2 + ( place[ 2 ][ f ] - slow[ 2 ][ f ] ) ** 2;
		const speed = ( f ) => Math.hypot( ...slow.map( ( x ) => x[ at( f + 1 ) ] - x[ at( f - 1 ) ] ) ) / ( ( at( f + 1 ) - at( f - 1 ) || 2 ) * DT );
		const starts = clip.loop ? n : Math.max( n - w + 1, 1 );
		for ( let a = 0; a < starts; a ++ ) {

			let sq = 0, v = 0;
			for ( let k = 0; k < w; k ++ ) {

				sq += shake( at( a + k ) );
				v += speed( at( a + k ) );

			}
			const rms = Math.sqrt( sq / w ), limit = TREMOR.floor + TREMOR.share * v / w / TREMOR.hz;
			const mid = at( a + ( w >> 1 ) );
			if ( rms / limit > worst.share ) worst = { share: round( rms / limit ), bone: name, time: + ( mid / FPS ).toFixed( 3 ), value: + ( rms * 1000 ).toFixed( 2 ), limit: + ( limit * 1000 ).toFixed( 2 ) };
			if ( rms > limit ) flag( clip, 'tremor', name, mid, rms * 1000, limit * 1000, 'mm', `shakes above ${ TREMOR.hz } Hz at ${ ( v / w ).toFixed( 2 ) } m/s` );

		}

	}
	return worst;

}

/** A series low-passed at hz with no lag: a second-order Butterworth run forward and backward, its
 * cut-off raised by 1 / 0.802 so the two passes fall 3 dB at hz (Winter, Biomechanics and Motor
 * Control of Human Movement). A loop's series runs on round its end; another's ends are extended by
 * odd reflection. Each pass starts settled on its first value. */
function lowpass( xs, hz, loop ) {

	const m = xs.length, pad = Math.min( m - 1, 3 * Math.round( FPS / hz ) );
	const wc = Math.tan( Math.PI * hz / 0.802 / FPS ), d = 1 + Math.SQRT2 * wc + wc * wc;
	const b0 = wc * wc / d, b1 = 2 * b0, b2 = b0, a1 = 2 * ( wc * wc - 1 ) / d, a2 = ( 1 - Math.SQRT2 * wc + wc * wc ) / d;
	const ext = ( k ) => loop ? xs[ ( ( k % m ) + m ) % m ] : k < 0 ? 2 * xs[ 0 ] - xs[ Math.min( - k, m - 1 ) ] : k >= m ? 2 * xs[ m - 1 ] - xs[ Math.max( 2 * m - 2 - k, 0 ) ] : xs[ k ];
	let ys = Array.from( { length: m + 2 * pad }, ( _, i ) => ext( i - pad ) );
	for ( let pass = 0; pass < 2; pass ++ ) {

		const x0 = ys[ 0 ], out = [];
		let s1 = 0, s2 = 0;
		for ( const x of ys ) {

			const u = x - x0, y = b0 * u + s1;
			s1 = b1 * u - a1 * y + s2;
			s2 = b2 * u - a2 * y;
			out.push( y + x0 );

		}
		ys = out.reverse();

	}
	return ys.slice( pad, pad + m );

}

// ---------------------------------------------------------------------------------------------
// The figure's volumes and probes

/** The rest pose's world places and turns; each bone's volume, and the vertices tested against them. */
function prepare( rig, figure ) {

	const rest = { name: 'rest', frames: 1, t: new Float64Array( rig.bones.length * 3 ), r: new Float64Array( rig.bones.length * 4 ) };
	rig.bones.forEach( ( b, i ) => {

		b.t.toArray( rest.t, i * 3 );
		b.r.toArray( rest.r, i * 4 );

	} );
	const posed = pose( rest, rig );
	rig.restPlace = rig.bones.map( ( _, i ) => new Vector3().fromArray( posed.wp, i * 3 ) );
	rig.restWorld = rig.bones.map( ( _, i ) => new Quaternion().fromArray( posed.wq, i * 4 ) );
	const byName = ( n ) => rig.byName.get( n );
	const hand = ( s ) => new Set( rig.bones.map( ( b, i ) => regionName( b.name ) === `Wrist.${ s }` ? i : - 1 ).filter( ( i ) => i >= 0 ) );
	// the parts whose vertices are tested (every part of a limb), and the bones of each part
	const parts = {};
	for ( const s of [ 'L', 'R' ] ) Object.assign( parts, { [ `Wrist.${ s }` ]: hand( s ), ...Object.fromEntries( [ 'LowerArm', 'UpperArm', 'Foot', 'LowerLeg', 'UpperLeg' ].map( ( n ) => [ `${ n }.${ s }`, new Set( [ byName( `${ n }.${ s }` ) ] ) ] ) ) } );
	// (a limb's skin within CREASE of its joint to the trunk, along its bone, is the fold of the
	// groin or the armpit)
	const along = ( v ) => {

		for ( let k = 0; k < 4; k ++ ) if ( figure.bones[ v * 4 + k ] === figure.main[ v ] ) return figure.local[ ( v * 4 + k ) * 3 + 1 ];

	};
	figure.probes = Object.entries( parts ).map( ( [ part, bones ] ) => [ part, [ ...Array( figure.count ).keys() ].filter( ( v ) => bones.has( figure.main[ v ] ) && ( ! /^Upper/.test( part ) || along( v ) >= CREASE ) ) ] );
	// the volumes: the trunk's, the head's, the thighs' and shins' and the arms' bones; each spares
	// its own limb's parts (a hand on its own forearm, a shin on its own thigh), and the trunk's
	// lowest and highest the limbs that grow from them
	const sides = ( n ) => [ `${ n }.L`, `${ n }.R` ];
	const volumes = [ [ 'Body', sides( 'UpperLeg' ) ], [ 'Hips', sides( 'UpperLeg' ) ], [ 'Abdomen', [] ], [ 'Torso', sides( 'UpperArm' ) ], [ 'Chest', sides( 'UpperArm' ) ], [ 'Neck', [] ], [ 'Head', [] ] ];
	for ( const s of [ 'L', 'R' ] ) {

		const arm = [ `Wrist.${ s }`, `LowerArm.${ s }`, `UpperArm.${ s }` ], leg = [ `LowerLeg.${ s }`, `UpperLeg.${ s }` ];
		volumes.push( [ `UpperArm.${ s }`, arm ], [ `LowerArm.${ s }`, arm ] );
		volumes.push( [ `UpperLeg.${ s }`, leg ], [ `LowerLeg.${ s }`, [ ...leg, `Foot.${ s }` ] ] );

	}
	// a volume is the skin of the vertices its bone moves most, cut into slices along the bone (its
	// Y axis), each SLICE high, between the heights its vertices span at rest; each frame, a slice's
	// outline is those vertices' distance from its middle by direction round the bone, as they are
	// drawn that frame (the skin's cross-section, its crease at a bent joint included: `outlines`)
	figure.volumes = volumes.map( ( [ name, spares ] ) => {

		const b = byName( name );
		const members = [ ...Array( figure.count ).keys() ].filter( ( v ) => figure.main[ v ] === b );
		const ys = [];
		for ( const v of members ) for ( let k = 0; k < 4; k ++ ) if ( figure.bones[ v * 4 + k ] === b ) ys.push( figure.local[ ( v * 4 + k ) * 3 + 1 ] );
		const y0 = percentile( ys, 0.02 ), y1 = percentile( ys, 0.98 );
		const count = Math.max( 1, Math.round( ( y1 - y0 ) / SLICE ) );
		return { name, bone: b, spares: new Set( spares ), members, y0, y1, h: ( y1 - y0 ) / count, count };

	} );
	// the feet's heel and toe: the sole's rearmost and foremost vertices at rest
	figure.feet = {};
	figure.footVertices = {};
	for ( const s of [ 'L', 'R' ] ) {

		const f = byName( `Foot.${ s }` );
		const vs = [ ...Array( figure.count ).keys() ].filter( ( v ) => figure.main[ v ] === f );
		const sole = vs.filter( ( v ) => figure.rest[ v * 3 + 1 ] < Math.min( ...vs.map( ( w ) => figure.rest[ w * 3 + 1 ] ) ) + 0.01 );
		const z = ( v ) => figure.rest[ v * 3 + 2 ];
		figure.feet[ s ] = [ sole.reduce( ( a, v ) => z( v ) < z( a ) ? v : a ), sole.reduce( ( a, v ) => z( v ) > z( a ) ? v : a ) ];
		figure.footVertices[ s ] = vs;

	}

}

/** A volume's slices as its vertices are drawn (points in its bone's frame): each slice's middle
 * and its outline, the median distance of its vertices from the middle in each of BINS sectors
 * (a sector with none takes the nearer of its neighbours' outlines, the smaller where both are as
 * near); a slice with too few vertices to say has none. */
function outlines( vol, points ) {

	const slices = [];
	for ( let i = 0; i < vol.count; i ++ ) {

		// (each slice reads half a slice beyond its ends, so its outline does not jump between slices)
		const band = points.filter( ( x ) => x[ 1 ] >= vol.y0 + ( i - 0.5 ) * vol.h && x[ 1 ] <= vol.y0 + ( i + 1.5 ) * vol.h );
		if ( band.length < 8 ) {

			slices.push( null );
			continue;

		}
		const pick = ( c, p ) => percentile( band.map( ( x ) => x[ c ] ), p );
		const cx = ( pick( 0, 0.02 ) + pick( 0, 0.98 ) ) / 2, cz = ( pick( 2, 0.02 ) + pick( 2, 0.98 ) ) / 2;
		const radii = Array.from( { length: BINS }, () => [] );
		for ( const x of band ) radii[ sector( x[ 0 ] - cx, x[ 2 ] - cz ) ].push( Math.hypot( x[ 0 ] - cx, x[ 2 ] - cz ) );
		const known = radii.map( ( r ) => r.length ? percentile( r, 0.5 ) : null );
		const outline = known.map( ( r, k ) => {

			if ( r !== null ) return r;
			for ( let d = 1; d < BINS; d ++ ) {

				const a = known[ ( k + d ) % BINS ], b = known[ ( k - d + BINS ) % BINS ];
				if ( a !== null || b !== null ) return Math.min( a ?? Infinity, b ?? Infinity );

			}
			return 0;

		} );
		slices.push( { cx, cz, outline } );

	}
	return slices;

}

function percentile( a, p ) {

	const s = [ ...a ].sort( ( x, y ) => x - y );
	return s[ Math.min( s.length - 1, Math.max( 0, Math.round( p * ( s.length - 1 ) ) ) ) ];

}

// ---------------------------------------------------------------------------------------------
// Self-test: one fault planted per rule, in copies of the shipped clips held in memory

/** Plants each fault and checks that its rule reports it where it was planted, as a flag the
 * shipped clips do not already have there; returns the exit code. */
function selfTest( shipped ) {

	const nb = rig.bones.length;
	const B = ( name ) => rig.byName.get( name );
	const named = ( name ) => shipped.find( ( c ) => c.name === name );
	const copy = ( c ) => ( { ...c, t: c.t.slice(), r: c.r.slice() } );
	const ease = ( u ) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * ( 3 - 2 * u );
	// a weight that rises over `rise` frames to 1 at `from`, holds to `to` and falls again
	const ramp = ( f, from, to, rise ) => Math.min( ease( ( f - from + rise ) / rise ), ease( ( to + rise - f ) / rise ) );
	const local = ( c, b, f ) => new Quaternion().fromArray( c.r, ( f * nb + b ) * 4 );
	const setLocal = ( c, b, f, q ) => q.toArray( c.r, ( f * nb + b ) * 4 );
	const one = ( c, f ) => ( { frames: 1, t: c.t.subarray( f * nb * 3, ( f + 1 ) * nb * 3 ), r: c.r.subarray( f * nb * 4, ( f + 1 ) * nb * 4 ) } );
	// turn a bone by a turn given in the armature's space, at one frame
	const turnInWorld = ( c, b, f, q ) => {

		const { wq } = pose( one( c, f ), rig );
		const p = rig.bones[ b ].parent;
		const parent = new Quaternion().fromArray( wq, p * 4 ), world = new Quaternion().fromArray( wq, b * 4 );
		setLocal( c, b, f, parent.invert().multiply( q.clone().multiply( world ) ) );

	};
	const about = ( axis, deg ) => new Quaternion().setFromAxisAngle( axis, deg / DEG );
	const X = new Vector3( 1, 0, 0 );

	const plants = [
		{ rule: 'spike', clip: 'Idle', bone: 'LowerLeg.L', frames: [ 99, 101 ], what: 'a one-frame knee kick of 25 deg', plant( c ) {

			setLocal( c, B( 'LowerLeg.L' ), 100, local( c, B( 'LowerLeg.L' ), 100 ).multiply( about( X, 25 ) ) );

		} },
		{ rule: 'jerk', clip: 'Idle', bone: 'Head', frames: [ 99, 101 ], what: 'a head that starts turning at 750 deg/s at once', plant( c ) {

			for ( let f = 100; f < c.frames; f ++ ) setLocal( c, B( 'Head' ), f, local( c, B( 'Head' ), f ).multiply( about( new Vector3( 0, 1, 0 ), 25 * Math.min( f - 100, 4 ) ) ) );

		} },
		{ rule: 'spike', clip: 'Idle', bone: 'Body place', frames: [ 179, 181 ], what: 'a one-frame 5 cm jump of the body', plant( c ) {

			c.t[ ( 180 * nb + B( 'Body' ) ) * 3 ] += 0.05;

		} },
		{ rule: 'seam', clip: 'Idle', bone: 'Head', frames: [ c => c.frames - 15, c => c.frames - 1 ], what: 'a quick nod in the loop\'s last 0.5 s', plant( c ) {

			const at = c.frames - 12, T = 6;
			for ( let k = 0; k <= T; k ++ ) setLocal( c, B( 'Head' ), at + k, local( c, B( 'Head' ), at + k ).multiply( about( X, 15 * ( 1 - Math.cos( 2 * Math.PI * k / T ) ) / 2 ) ) );

		} },
		{ rule: 'loop', clip: 'Walk', bone: 'UpperArm.L', frames: [ c => c.frames - 1, c => c.frames - 1 ], what: 'a last frame 5 deg off the first', plant( c ) {

			setLocal( c, B( 'UpperArm.L' ), c.frames - 1, local( c, B( 'UpperArm.L' ), c.frames - 1 ).multiply( about( X, 5 ) ) );

		} },
		{ rule: 'sequence', clip: 'GetUp', bone: 'Chest', frames: [ 0, 0 ], what: 'LieDown\'s last frames with the chest turned 80 deg away from GetUp\'s first, too far for the longest blend', plant( c ) {

			for ( let f = c.frames - 15; f < c.frames; f ++ ) setLocal( c, B( 'Chest' ), f, local( c, B( 'Chest' ), f ).multiply( about( X, 80 * ease( ( f - c.frames + 15 ) / 14 ) ) ) );

		}, on: 'LieDown' },
		{ rule: 'ground', clip: 'Idle', bone: /^Foot\./, frames: [ 150, 155 ], what: 'the whole figure 10 cm under the ground', plant( c ) {

			for ( let f = 140; f <= 165; f ++ ) c.t[ ( f * nb + B( 'Root' ) ) * 3 + 1 ] -= 0.1 * ramp( f, 150, 155, 10 );

		} },
		{ rule: 'float', clip: 'Idle', bone: 'Body', frames: [ 40, 60 ], what: 'the whole figure lifted 30 cm for 1 s', plant( c ) {

			for ( let f = 30; f <= 70; f ++ ) c.t[ ( f * nb + B( 'Root' ) ) * 3 + 1 ] += 0.3 * ramp( f, 40, 60, 10 );

		} },
		{ rule: 'skate', clip: 'Idle', bone: 'Foot.L', frames: [ 60, 100 ], what: 'a planted foot slid 20 cm at 0.2 m/s', plant( c ) {

			for ( let f = 70; f < c.frames; f ++ ) c.t[ ( f * nb + B( 'Foot.L' ) ) * 3 ] += 0.2 * Math.min( ( f - 70 ) / 30, 1 );

		} },
		{ rule: 'joint', clip: 'Idle', bone: 'LowerLeg.L', frames: [ 110, 130 ], what: 'a knee bent 35 deg sideways', plant( c ) {

			// (the shin turned about the thigh's front, and the foot, which is its own target, with it)
			const a = B( 'UpperLeg.L' ), b = B( 'LowerLeg.L' ), foot = B( 'Foot.L' ), root = rig.bones[ foot ].parent;
			for ( let f = 100; f <= 140; f ++ ) {

				const { wp, wq } = pose( one( c, f ), rig );
				const at = ( i ) => new Vector3().fromArray( wp, i * 3 );
				const front = new Vector3( 0, 0, 1 ).applyQuaternion( rig.restWorld[ a ].clone().invert() ).applyQuaternion( new Quaternion().fromArray( wq, a * 4 ) );
				const turn = about( front.normalize(), 35 * ramp( f, 110, 130, 10 ) );
				turnInWorld( c, b, f, turn );
				const moved = at( foot ).sub( at( b ) ).applyQuaternion( turn ).add( at( b ) ).sub( at( root ) ).applyQuaternion( new Quaternion().fromArray( wq, root * 4 ).invert() );
				moved.toArray( c.t, ( f * nb + foot ) * 3 );

			}

		} },
		{ rule: 'tremor', clip: 'Idle', bone: 'Body', frames: [ 5, 35 ], what: 'the body shaking 4 mm at 7.5 Hz for 1 s while it stands quietly', plant( c ) {

			for ( let f = 5; f <= 35; f ++ ) c.t[ ( f * nb + B( 'Body' ) ) * 3 ] += 0.004 * Math.sin( 2 * Math.PI * 7.5 * f / FPS ) * ramp( f, 10, 30, 5 );

		} },
		{ rule: 'penetration', clip: 'Idle', bone: /^(Wrist|LowerArm)\.L$/, frames: [ 75, 85 ], what: 'the left hand reaching into the belly', plant( c ) {

			// a few rounds of cyclic coordinate descent: the wrist to the spine's middle
			const chain = [ B( 'LowerArm.L' ), B( 'UpperArm.L' ) ], wrist = B( 'Wrist.L' ), goal = B( 'Abdomen' );
			for ( let f = 60; f <= 100; f ++ ) {

				const before = chain.map( ( b ) => local( c, b, f ) );
				for ( let round = 0; round < 20; round ++ ) for ( const b of chain ) {

					const { wp } = pose( one( c, f ), rig );
					const at = ( i ) => new Vector3().fromArray( wp, i * 3 );
					const to = at( wrist ).sub( at( b ) ).normalize(), want = at( goal ).sub( at( b ) ).normalize();
					turnInWorld( c, b, f, new Quaternion().setFromUnitVectors( to, want ) );

				}
				const w = ramp( f, 75, 85, 15 );
				chain.forEach( ( b, i ) => setLocal( c, b, f, before[ i ].slerp( local( c, b, f ), w ) ) );

			}

		} },
		{ rule: 'penetration', clip: 'Sit', bone: /^(Upper|Lower)Leg\.R$/, frames: [ 40, 60 ], what: 'the right knee drawn up into the chest', plant( c ) {

			// the thigh turned at the hip until the knee lies at the chest's joint
			const thigh = B( 'UpperLeg.R' ), knee = B( 'LowerLeg.R' ), goal = B( 'Chest' );
			for ( let f = 25; f <= 75; f ++ ) {

				const before = local( c, thigh, f );
				const { wp } = pose( one( c, f ), rig );
				const at = ( i ) => new Vector3().fromArray( wp, i * 3 );
				turnInWorld( c, thigh, f, new Quaternion().setFromUnitVectors( at( knee ).sub( at( thigh ) ).normalize(), at( goal ).sub( at( thigh ) ).normalize() ) );
				setLocal( c, thigh, f, before.slerp( local( c, thigh, f ), ramp( f, 40, 60, 15 ) ) );

			}

		} },
		{ rule: 'posture', clip: 'Idle', bone: 'Head', frames: [ 60, 120 ], what: 'the head tilted 30 deg for 2 s', plant( c ) {

			for ( let f = 45; f <= 135; f ++ ) setLocal( c, B( 'Head' ), f, local( c, B( 'Head' ), f ).multiply( about( new Vector3( 0, 0, 1 ), 30 * ramp( f, 60, 120, 15 ) ) ) );

		} },
		{ rule: 'pacing', clip: 'Idle', bone: 'clip', frames: [ 0, 0 ], what: 'a table that asks for a clip of 1-2 s', table: { clips: { Idle: { pacing: { seconds: [ 1, 2 ] } } } } },
	];

	const matches = ( f, p, lo, hi ) => f.clip === p.clip && f.rule === p.rule && ( p.bone instanceof RegExp ? p.bone.test( f.bone ) : f.bone === p.bone ) && f.from * FPS <= hi + 0.5 && f.to * FPS >= lo - 0.5;
	let missed = 0;
	const baseline = new Map();
	for ( const p of plants ) {

		const target = named( p.on ?? p.clip );
		const planted = copy( target );
		p.plant?.( planted );
		const frameOf = ( x ) => typeof x === 'function' ? x( named( p.clip ) ) : x;
		const [ lo, hi ] = p.frames.map( frameOf );
		sequenceClips = shipped;
		if ( ! baseline.has( target ) ) baseline.set( target, check( [ target ], rig, figure, null ).flags );
		const before = baseline.get( target );
		sequenceClips = shipped.map( ( c ) => c === target ? planted : c );
		const after = check( [ planted ], rig, figure, p.table ?? null ).flags;
		const found = after.filter( ( f ) => matches( f, p, lo, hi ) && ! before.some( ( g ) => matches( g, p, f.from * FPS, f.to * FPS ) ) );
		if ( ! found.length ) missed ++;
		const at = found.sort( ( x, y ) => y.value / y.limit - x.value / x.limit )[ 0 ];
		console.log( `${ found.length ? 'found ' : 'MISSED' } ${ p.rule.padEnd( 11 ) } ${ p.clip.padEnd( 6 ) } ${ p.what }${ at ? `: ${ at.bone } at ${ at.time.toFixed( 2 ) } s, ${ at.value } ${ at.unit } > ${ at.limit }` : '' }` );

	}
	console.log( `verify-motions --self-test: ${ plants.length - missed } of ${ plants.length } planted faults found` );
	return missed ? 1 : 0;

}


// ---------------------------------------------------------------------------------------------
// Run

const model = readGltf( MODEL );
const rig = readRig( model );
const figure = readFigure( model, rig );
prepare( rig, figure );
let clips = readClips( readGltf( opts.motions ), rig );
sequenceClips = clips;
if ( opts.clips ) {

	const unknown = opts.clips.filter( ( c ) => ! clips.some( ( k ) => k.name === c ) );
	if ( unknown.length ) {

		console.error( `verify-motions: no clip ${ unknown.join( ', ' ) } (the clips: ${ clips.map( ( c ) => c.name ).join( ', ' ) })` );
		process.exit( 2 );

	}
	clips = clips.filter( ( c ) => opts.clips.includes( c.name ) );

}
if ( opts.selfTest ) process.exit( selfTest( clips ) );
const table = existsSync( path.join( ROOT, TABLE ) ) ? JSON.parse( readFileSync( path.join( ROOT, TABLE ), 'utf8' ) ) : null;
const { flags, reports } = check( clips, rig, figure, table );
const out = opts.report ?? path.join( outputDir( ROOT ), 'motions', 'verify-motions.json' );
mkdirSync( path.dirname( out ), { recursive: true } );
writeFileSync( out, JSON.stringify( { motions: opts.motions, model: MODEL, fps: FPS, table: table ? TABLE : null, flags, clips: reports.clips, joins: reports.joins }, null, '\t' ) + '\n' );
for ( const f of flags ) console.log( `${ f.clip.padEnd( 8 ) } ${ f.rule.padEnd( 11 ) } ${ f.bone.padEnd( 14 ) } ${ f.time.toFixed( 2 ).padStart( 5 ) } s (frame ${ String( f.frame ).padStart( 3 ) }${ f.to > f.from ? `, ${ f.from.toFixed( 2 ) }-${ f.to.toFixed( 2 ) } s` : '' })  ${ f.value } ${ f.unit } > ${ f.limit }  ${ f.note ?? '' }` );
for ( const [ name, r ] of Object.entries( reports.clips ) ) console.log( `${ name.padEnd( 8 ) } ${ r.seconds.toFixed( 2 ) } s, body speed most ${ r.bodySpeed.most } mean ${ r.bodySpeed.mean } first ${ r.bodySpeed.first } last ${ r.bodySpeed.last } m/s, still ${ ( r.stillShare * 100 ).toFixed( 0 ) } %, lowest ${ r.lowest } m, shake ${ r.tremor.share } of its limit (${ r.tremor.bone } at ${ r.tremor.time } s)${ r.groundSpeed !== undefined ? `, ground ${ r.groundSpeed } m/s` : '' }` );
console.log( `verify-motions: ${ flags.length } flags; report ${ path.relative( ROOT, out ) }` );
process.exit( flags.length ? 1 : 0 );
