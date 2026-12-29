// A line that bears blades, turned bodies, or shoots that bear them: a frond, a leafy twig, a vine's
// side shoot, a flower's spike, a fungus's stem under its cap.
//
// A fern's frond is a shoot of blades in two ranks; a tree fern's is a shoot of such shoots. The
// members' sizes follow an outline, as a leaf's half width does, so a frond has a leaf's shape for
// the same three numbers.
import { mulberry32, type Rng } from '../../util/noise.ts';
import { type Bend, type Vec, GOLDEN, UP, along, axisAt, cross, dot, gauss, growAxis, mix, squareTo, turn, unit, vary } from './Axis.ts';
import { type Bearing, type Blade, type Outline, addBlade, outline } from './Blade.ts';
import { type Cane, caned } from './Cane.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Joined, joined } from './Joined.ts';
import { type Few, placeOneOf } from './Repeat.ts';
import { type Member, addAny } from './Ring.ts';
import { type StemLook, addStem } from './Stem.ts';
import { type Turned, addTurned } from './Turned.ts';

/** What a shoot and a ring bear. */
export type Part = Blade | Shoot | Turned;

export interface Shoot {
	kind: 'shoot';
	/** metres, its bare foot included */
	length: number;
	/** its line's radius at the foot and at the tip, metres */
	radius: readonly [ number, number ];
	surface: string;
	/** the side of its surface's square tile, metres (0.05) */
	tile?: number;
	sides: number;
	steps: number;
	/** the groove along its face, as a share of the radius */
	groove?: number;
	/** the rings its fallen leaves left round it, or a cane's joints: how far apart, metres, and how far it stands out over each, as a share of the radius */
	joints?: { every: number; depth: number };
	/** it is a bamboo's cane: its members stand on the joints over its bare foot, one on each (`count` is not read) */
	cane?: Cane;
	bend?: Bend;
	/** the share of its length without members, from the foot */
	bare: number;
	/** two ranks in pairs or by turns, or round it: a spiral, or pairs that each stand across the last */
	rank: 'pairs' | 'alternate' | 'spiral' | 'crossed';
	/** nodes, each with a pair or with one member; 0 for a bare line */
	count: number;
	/** how the nodes draw together toward the tip: 1 even, above 1 closer there */
	crowd?: number;
	/** the members' length along it, 1 at the longest */
	outline: Outline;
	/** how their width follows their length: 1 the same shape, 0 all as broad */
	narrow?: number;
	/** between a member and the line, at the foot and at the tip, radians */
	angle: readonly [ number, number ];
	/** how far the ranks rise over the plane of its face, radians */
	lift?: number;
	/** a member's turn about its own line, its edge toward the tip up, radians */
	tilt?: number;
	/** leaves that stand round it: how far their faces turn from the line's tip to the sky, 0 to 1 */
	light?: number;
	/** members in two ranks: how far their lines swing round to the way down where the line lies on a slope, and their faces to the sky, 0 to 1 */
	hang?: number;
	/** none: a bare line */
	member?: Part;
	/** its members are a few different ones, placed again and again: a great limb's sprays */
	few?: Few;
	/** whether a member ends it, or what else does: a flower, a head of leaves */
	terminal?: boolean | Member;
	/** it lies loose: its foot has broken off too */
	loose?: boolean;
	/** a great limb: it has grown together with the trunk that bears it */
	grown?: Joined;
	/** scales, hairs or thorns on its own line: how many, over which share of its length from the foot, and how far they stand off it, radians */
	fur?: { member: Blade; count: number; over: number; angle: readonly [ number, number ] };
	/** how much one member's place, direction and size differ from the next's */
	vary?: number;
	/** the share of the members lost */
	missing?: number;
	/** what has eaten or broken it: the usual number of gaps, each of several neighbours on one side lost or bitten short */
	harm?: number;
	/** how far its ranks swing slowly out of their plane and back along it, radians */
	unrest?: number;
	/** how much older than its foot its tip is (below 0: it is still growing) */
	aged?: number;
	/** its line's own age against its members' */
	woody?: number;
}

export function addMember( mesh: GrownMesh, member: Part, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, bearing: Bearing, rng: Rng ): void {

	if ( member.kind === 'blade' ) addBlade( mesh, member, foot, toward, face, bearing, rng );
	else if ( member.kind === 'turned' ) addTurned( mesh, member, foot, toward, face, bearing, rng );
	else addShoot( mesh, member, foot, toward, face, bearing, rng );

}

export function addShoot( mesh: GrownMesh, shoot: Shoot, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, bearing: Bearing, rng: Rng ): void {

	const v = shoot.vary ?? 0.15, length = shoot.length * bearing.size;
	const dir0 = unit( toward ), n0 = squareTo( face, dir0 ), side0 = cross( dir0, n0 );
	const lead = bearing.ahead && dot( side0, bearing.ahead ) < 0 ? - 1 : 1, b = shoot.bend ?? {};
	// (a smaller shoot is thinner by less than it is shorter; a body at its end holds it off the ground)
	const [ r0, r1 ] = shoot.radius, thick = bearing.size ** 0.7, end = shoot.terminal === true ? shoot.member : shoot.terminal, held = Math.max( thick * r0, end && end.kind === 'turned' ? 0.8 * end.radius * bearing.size : 0 );
	const axis = growAxis( foot, dir0, n0, length, shoot.steps, {
		...b,
		arc: ( b.arc ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.25,
		weight: ( b.weight ?? 0 ) * vary( rng, v ),
		sweep: - lead * ( b.sweep ?? 0 ) + gauss( rng ) * v * 0.3,
		twist: gauss( rng ) * ( ( b.twist ?? 0 ) + v * 0.6 ),
	}, rng, mesh.floor( length, held, bearing.phase ) );
	// (one that never rose from the ground its foot stands in lies on it, not in it)
	const level = mesh.floor( length, thick * r0, bearing.phase );
	if ( level !== undefined && foot[ 1 ] < level && axis.p.every( ( p ) => p[ 1 ] < Math.min( level, foot[ 1 ] + 0.3 * length ) ) ) for ( const p of axis.p ) p[ 1 ] += level - foot[ 1 ];
	const radius = ( u: number ) => thick * mix( r0, r1, u ** 0.75 );
	const own = rng(), age = bearing.age, aged = shoot.aged ?? 0;
	const groove = shoot.groove ?? 0, { joints } = shoot;
	const cane = shoot.cane && caned( shoot.cane, length, radius, mulberry32( Math.floor( own * 4294967296 ) ^ 0x5bd1 ) );
	/** how far past the last joint a place is, 0 to 1: they stand a little askew, and no two as far apart */
	const past = ( u: number, a: number ) => {

		const q = u * length / joints!.every + 0.04 * Math.cos( a + own * 40 ) + 0.22 * Math.sin( u * length / joints!.every * 1.9 + own * 90 );
		return q - Math.floor( q );

	};
	const look: StemLook = {
		tone: ( u ) => [ cane ? cane.aged( age, u ) : Math.max( 0, Math.min( 1, age + ( shoot.woody ?? 0 ) * ( 1 - u ) ** 2 + ( joints ? 0.3 * Math.exp( - past( u, 0 ) / 0.07 ) : 0 ) ) ), bearing.lightness, bearing.warmth, own ],
		shape: cane ? cane.shape : groove > 0 || joints ? ( a, u ) => {

			const f = joints ? past( u, a ) : 0;
			return 1 - groove * Math.exp( - ( ( ( a > Math.PI ? a - 2 * Math.PI : a ) / 0.55 ) ** 2 ) ) + ( joints ? joints.depth * ( ( f < 0.05 ? f / 0.05 : 1 - ( f - 0.05 ) / 0.95 ) ** 2.6 - 0.25 ) : 0 );

		} : undefined,
		tile: shoot.tile ?? 0.05, rows: cane ? cane.rows : joints ? Math.max( shoot.steps, Math.round( length / joints.every * 14 ) ) : undefined, spaced: cane?.spaced, loose: shoot.loose, reach: bearing.reach, phase: bearing.phase,
	}, { source } = mesh;
	if ( shoot.grown && source ) {

		Object.assign( look, joined( source, shoot.grown, { body: source.skin.add( axis.p, ( i ) => radius( i / axis.steps ) ), radius, shape: look.shape, tone: look.tone, length, coarse: shoot.steps / length, height: foot[ 1 ], thick: thick * r0, own: own * 100 } ) );
		source.later.push( () => void addStem( mesh.surface( shoot.surface ), axis, radius, shoot.sides, look ) );

	} else addStem( mesh.surface( shoot.surface ), axis, radius, shoot.sides, look );

	const { fur } = shoot, wild = mulberry32( Math.floor( own * 4294967296 ) );
	for ( let i = 0; i < ( fur ? fur.count * bearing.size : 0 ); i ++ ) {

		const u = fur!.over * wild() ** 1.4, at = axisAt( axis, u ), out = turn( at.n, at.t, wild() * 6.283 ), angle = mix( fur!.angle[ 0 ], fur!.angle[ 1 ], wild() ), size = vary( wild, 0.35 );
		const dir = unit( along( [ at.t[ 0 ] * Math.cos( angle ), at.t[ 1 ] * Math.cos( angle ), at.t[ 2 ] * Math.cos( angle ) ], out, Math.sin( angle ) ) );
		addBlade( mesh, fur!.member, along( at.p, out, radius( u ) * 0.92 ), dir, squareTo( out, dir ), { age: Math.max( 0, Math.min( 1, wild() * 0.9 ) ), lightness: bearing.lightness, warmth: bearing.warmth, reach: bearing.reach + u * length, phase: bearing.phase, size, broad: size }, wild );

	}

	const crowd = shoot.crowd ?? 1, { member } = shoot, on = cane?.joints.filter( ( u ) => u >= shoot.bare ), count = ! member ? 0 : on ? on.length : shoot.count === 0 ? 0 : Math.max( 2, Math.round( shoot.count * bearing.size ** 0.35 ) ), narrow = shoot.narrow ?? 1;
	const spin = rng() * 6.283, unrest = shoot.unrest ?? 0, swing = Array.from( { length: 8 }, () => rng() * 6.283 );
	const gaps = Array.from( { length: shoot.harm ? Math.floor( - Math.log( 1 - rng() * 0.999 ) * shoot.harm + rng() * 0.5 ) : 0 }, () => ( { at: rng(), half: 0.015 + 0.07 * rng() ** 2, side: rng() < 0.5 ? 0 : 1, left: rng() < 0.6 ? 0 : 0.25 + 0.5 * rng() } ) );
	/** a slow wave along each rank */
	const slow = ( u: number, k: number, j: number ) => Math.sin( 6.283 * ( 0.9 + 0.5 * j ) * u + swing[ 2 * j + k ] ) + 0.6 * Math.sin( 6.283 * ( 2.3 + 0.7 * j ) * u + swing[ 2 * j + 1 - k ] );
	for ( let i = 0; i < count; i ++ ) {

		const both = shoot.rank === 'pairs' || shoot.rank === 'crossed' ? 2 : 1;
		for ( let k = 0; k < both; k ++ ) {

			const q = ( i + 0.5 + ( rng() - 0.5 ) * v ) / count, at01 = on ? ( on[ i ] - shoot.bare ) / ( 1 - shoot.bare ) : 1 - ( 1 - Math.min( q, 1 ) ) ** crowd, u = on ? on[ i ] : mix( shoot.bare, 1, at01 );
			const rank = ( both === 2 ? k : i ) % 2, hole = gaps.find( ( g ) => g.side === rank && Math.abs( at01 - g.at ) < g.half );
			const at = axisAt( axis, u ), s = outline( shoot.outline, at01 ) * vary( rng, v * 0.6 ) * ( hole ? hole.left * vary( rng, 0.3 ) : 1 );
			const lost = rng() < ( shoot.missing ?? 0 ) || hole?.left === 0;
			let angle = mix( shoot.angle[ 0 ], shoot.angle[ 1 ], at01 ) + gauss( rng ) * v * 0.35;
			angle = Math.max( 0.05, angle + 0.4 * unrest * slow( at01, rank, 2 ) );
			let dir: Vec, n: Vec;
			if ( shoot.rank === 'spiral' || shoot.rank === 'crossed' ) {

				const step = shoot.rank === 'spiral' ? i * GOLDEN : ( i / 2 + k ) * Math.PI, round = turn( at.n, at.t, spin + step + gauss( rng ) * v * 0.6 );
				dir = unit( along( [ at.t[ 0 ] * Math.cos( angle ), at.t[ 1 ] * Math.cos( angle ), at.t[ 2 ] * Math.cos( angle ) ], round, Math.sin( angle ) ) );
				const own = squareTo( at.t, dir ), sky = squareTo( UP, dir ), l = shoot.light ?? 0;
				n = squareTo( [ mix( own[ 0 ], sky[ 0 ], l ), mix( own[ 1 ], sky[ 1 ], l ), mix( own[ 2 ], sky[ 2 ], l ) ], dir );

			} else {

				const sign = rank === 0 ? 1 : - 1, side = cross( at.t, at.n ), lift = ( shoot.lift ?? 0 ) + unrest * slow( at01, rank, 0 ) + gauss( rng ) * v * 0.3;
				const out = unit( along( [ side[ 0 ] * sign * Math.cos( lift ), side[ 1 ] * sign * Math.cos( lift ), side[ 2 ] * sign * Math.cos( lift ) ], at.n, Math.sin( lift ) ) );
				dir = unit( along( [ at.t[ 0 ] * Math.cos( angle ), at.t[ 1 ] * Math.cos( angle ), at.t[ 2 ] * Math.cos( angle ) ], out, Math.sin( angle ) ) );
				n = at.n;
				if ( shoot.hang ) {

					// (down along the slope: as long as the slope is steep, nothing on the level)
					const down = along( [ 0, - 1, 0 ], at.n, at.n[ 1 ] ), h = shoot.hang * vary( rng, v );
					dir = unit( along( [ dir[ 0 ] * ( 1 - Math.min( 1, h ) * Math.hypot( ...down ) ), dir[ 1 ] * ( 1 - Math.min( 1, h ) * Math.hypot( ...down ) ), dir[ 2 ] * ( 1 - Math.min( 1, h ) * Math.hypot( ...down ) ) ], down, h ) );
					n = unit( along( n, UP, 2 * h * Math.hypot( ...down ) ) );

				}
				n = squareTo( n, dir );

			}
			const tilt = ( shoot.tilt ?? 0 ) + 1.3 * unrest * slow( at01, rank, 1 ) + gauss( rng ) * v * 0.5;
			// (the edge toward the tip up, whichever side it stands on)
			if ( tilt !== 0 ) n = turn( n, dir, tilt * ( dot( cross( dir, n ), at.t ) < 0 ? 1 : - 1 ) );
			if ( lost ) continue;
			const from = along( at.p, dir, radius( u ) * 0.6 ), its: Bearing = {
				age: Math.max( 0, Math.min( 1, age + aged * at01 + gauss( rng ) * v * 0.12 ) ),
				lightness: bearing.lightness, warmth: bearing.warmth,
				reach: bearing.reach + u * length, phase: bearing.phase, size: s * bearing.size, broad: s ** narrow * bearing.broad, ahead: at.t,
			};
			if ( shoot.few ) placeOneOf( mesh, member!, shoot.few, from, dir, its, rng );
			else addMember( mesh, member!, from, dir, n, its, rng );

		}

	}
	if ( shoot.terminal ) {

		const at = axisAt( axis, 1 ), s = end === member ? Math.max( 0.35, outline( shoot.outline, 0.97 ) ) : 1;
		const its: Bearing = { age: Math.max( 0, Math.min( 1, age + aged ) ), lightness: bearing.lightness, warmth: bearing.warmth, reach: bearing.reach + length, phase: bearing.phase, size: s * bearing.size, broad: s ** narrow * bearing.broad, ahead: at.t };
		if ( end && end === member && shoot.few ) placeOneOf( mesh, end, shoot.few, at.p, at.t, its, rng );
		else if ( end ) addAny( mesh, end, at.p, at.t, at.n, its, rng );

	}

}
