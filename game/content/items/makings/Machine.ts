// A machine with joints: a puppet of wood, a guard of iron plates with nobody in it, a thing that walks on six legs, a
// robot.
//
// It is a frame ( where its joints are and how thick it is, Frames.ts ), what its members meet in, and what lies over
// them ( Covered.ts ): a list says for each kind of member, or for one by its name, which covers it has and what each is
// made of. So the same frame is a lay figure when every limb is one turned block and a robot when the same limb is a
// dark rod under two white shells, and whatever can move a body of its kind can move it.
import { type BodyCover as Cover, type BodyFrame as Frame, type Carving, type HeldItem as Item, type Hinge, type MadeVec as Vec, type BodyMember as Member, type Placed, type Posture, ballOf, bonesOf, coverOf, broadAt as halfAt, hingeOf, laid, lying, outAt, outlineRound, ownOf, setOn, turnTo } from '../../../../packages/render/making.ts';
import { sizedAs } from '../../../../packages/render/building.ts';
import { joined } from '../Looks.ts';
import { sharp } from '../../buildings/Making.ts';
import { type By, type Look, type Ornament, type Pieces, type Stuff, TAU, filling, put } from './Kit.ts';
import { type Head, type HeadParts, headOf } from './Heads.ts';

export interface Shell extends Omit<Cover, 'worked'> {
	stuff: Look;
	/** ornament on it: on all of it, or in bands, each so far along it and so broad, shares; `times`: how often round */
	of?: readonly Ornament[];
	by?: By;
	times?: number;
	bands?: ReadonlyArray<{ at: number; wide: number; of: readonly Ornament[]; times?: number }>;
	/** it goes only on machines' members of this side, or of both */
	side?: 'left' | 'right';
}
/** What two members meet in: a ball between them, or something round about the line it turns on. */
export type Joint = { as: 'ball'; r: number; stuff: Look } | ( { as: 'hinge'; stuff: Look; pins?: Look } & Hinge );
/** Something set on a member: so far along it, so far round, standing off it by so much of its breadth. */
export interface Mount { on: string; at: number; turn: number; off?: number; as: 'boss' | 'stone' | 'spike' | 'ring'; size: number; high: number; stuff: Look; of?: readonly Ornament[] }
export interface Machine {
	frame: Frame;
	/** how much larger than on something held in a hand its ornament, its edges and its grain are */
	coarse?: number;
	/** how much coarser its net is than that asks: what is large and rough, or seen from afar only */
	net?: number;
	/** by a member's kind, by its name without its side, or by its whole name: the nearest name holds. `null` leaves it bare */
	covers: Readonly<Record<string, readonly Shell[] | null>>;
	/** none for what is only worn */
	joints?: Readonly<Record<string, Joint | null>>;
	/** what each part of its head is made of ( Heads.ts ); one that is not told is as its `trim` */
	head?: { of: Head; trim: Look } & Partial<Record<keyof HeadParts, Look>>;
	mounts?: readonly Mount[];
	/** forms of its own on a member, told as they lie at rest from its joint ( Ends.ts ) */
	ends?: ( name: string, m: Member ) => ReadonlyArray<readonly [ stuff: Look, of: Placed[] ]>;
	stands?: Posture;
	/** how it lies when it is put down, if it does not stand */
	down?: Vec;
	/** two members and a place on each, told by share, turn and how far off: a rod that slides in a tube between them */
	pistons?: ReadonlyArray<{ from: readonly [ on: string, at: number, turn: number, off: number ]; to: readonly [ on: string, at: number, turn: number, off: number ]; r: number; tube: Look; rod: Look }>;
	/** what is all through it, by the name of a surface, if it is not of one piece but full of works */
	weighs?: string;
}

const plain = ( name: string ) => { const n = name.replace( /^(left|right)/, '' ); return n === name ? n : n[ 0 ].toLowerCase() + n.slice( 1 ); };
const named = <T>( of: Readonly<Record<string, T>>, name: string, m: Member ): T | undefined => name in of ? of[ name ] : plain( name ) in of ? of[ plain( name ) ] : m.kind && m.kind in of ? of[ m.kind ] : of[ m.as ];

export function machineOf( { frame, coarse = 2, net: rough = 1, covers, joints = {}, head, mounts = [], ends, stands, pistons = [], weighs, down = [ 0, - 1, 0 ] }: Machine ): Item {

	const { members } = frame, bones: Record<string, NonNullable<Item[ 'bones' ]>[ string ]> = { ...bonesOf( frame ) }, looks: Look[] = [];
	const lies = new Map<string, { bone: string; look: number; of: Placed[]; whole: boolean }>(), cuts = new Map<string, Placed[]>();
	// ( a ball is `whole`: a piece of its own that its own socket takes nothing from )
	const take = ( bone: string, stuff: Look, of: readonly Placed[], whole = false ) => { if ( ! of.length ) return; let look = looks.indexOf( stuff ); if ( look < 0 ) look = looks.push( stuff ) - 1; const key = `${ bone } ${ look } ${ whole }`, had = lies.get( key ); if ( had ) had.of.push( ...of ); else lies.set( key, { bone, look, of: [ ...of ], whole } ); };
	const larger = ( s: Stuff ): Stuff => ( { ...s, up: s.up * coarse, line: s.line * coarse } );
	const room = ( name: string, of: Placed ) => cuts.set( name, [ ...cuts.get( name ) ?? [], of ] );
	const moved = ( p: Placed, m: Member, to: Member ): Placed => {

		// (one member's own ways seen from another's)
		const a = ownOf( m ), b = ownOf( to ), d: Vec = [ m.at[ 0 ] - to.at[ 0 ], m.at[ 1 ] - to.at[ 1 ], m.at[ 2 ] - to.at[ 2 ] ], own = ( v: Vec ): Vec => [ b.x, b.y, b.z ].map( ( w ) => w[ 0 ] * v[ 0 ] + w[ 1 ] * v[ 1 ] + w[ 2 ] * v[ 2 ] ) as Vec;
		return { form: { kind: 'joined', of: [ { ...p, less: false } ] }, at: own( d ), turn: turnTo( own( a.x ), own( a.y ) ), less: p.less, soft: p.soft };

	};
	for ( const [ name, m ] of Object.entries( members ) ) {

		for ( const shell of named( covers, name, m ) ?? [] ) {

			const { stuff, of, by = 'carved', times = 1, bands = [], side, ...cover } = shell;
			if ( side && ! name.startsWith( side ) ) continue;
			const s = typeof stuff === 'string' ? null : larger( stuff ), worked: Cover[ 'worked' ] = s && ( of || bands.length ) ? ( { a, b, r, turn, wide } ) => [ ...of ? [ { at: 0.5, wide: 0.84, of, times } ] : [], ...bands ].flatMap( ( n ): Carving[] => {

				const round = TAU * r * wide, long = b - a, count = n.times ?? 1, mid = wide < 1 ? TAU * r * ( turn - 0.25 ) : 0, box: [ number, number ] = [ ( wide < 1 ? 0.88 : 1 ) * round / count, n.wide * long ];
				if ( wide >= 1 ) return put( laid( filling( s, n.of, box ), { at: [ 0, a + n.at * long ] } ), by, 'round', { times: count } );
				return put( Array.from( { length: count }, ( _, k ) => laid( filling( s, n.of, box ), { at: [ mid + ( k - ( count - 1 ) / 2 ) * box[ 0 ], a + n.at * long ] } ) ).flat(), by, 'round' );

			} ) : undefined;
			take( name, stuff, coverOf( m, { ...cover, worked } ) );

		}
		const joint = named( joints, name, m );
		if ( joint ) {

			const on = m.on ? members[ m.on ] : undefined;
			if ( joint.as === 'ball' ) {

				const { ball, room: free } = ballOf( m, joint.r );
				take( name, joint.stuff, [ ball ], true );
				const gap = Math.min( 0.0006 * coarse, 0.06 * joint.r * halfAt( m, 0 ) );
				room( name, free( gap ) );
				if ( on ) room( m.on!, moved( free( 2 * gap ), m, on ) );

			} else {

				const { drum, pin } = hingeOf( m, joint );
				take( name, joint.stuff, drum );
				take( name, joint.pins ?? joint.stuff, pin );

			}

		}

	}
	if ( head && members.head ) {

		const m = members.head, H = ownOf( m ).long, parts = headOf( head.of );
		for ( const [ key, of ] of Object.entries( parts ) as Array<[ keyof HeadParts, Placed[] ]> ) { const jaw = key === 'jaw' || key === 'lower'; if ( of.length ) take( jaw ? 'jaw' : 'head', head[ key ] ?? ( key === 'lower' ? head.teeth : key === 'jaw' ? head.skull : undefined ) ?? head.trim, lying( jaw ? members.jaw : m, sizedAs( of, H ) ) ); }

	}
	if ( ends ) for ( const [ name, m ] of Object.entries( members ) ) for ( const [ stuff, of ] of ends( name, m ) ) take( name, stuff, lying( m, of ) );
	for ( const { on, at, turn, off = 0, as, size, high, stuff, of } of mounts ) for ( const [ name, m ] of Object.entries( members ) ) if ( name === on || plain( name ) === on || m.kind === on ) {

		const { long, mirrored } = ownOf( m ), w = halfAt( m, at ), out = ( 1 + off ) * w * outAt( outlineRound( m.deep, {} ), turn ), s = typeof stuff === 'string' ? null : larger( stuff ), r = size;
		const form: Placed[ 'form' ] = as === 'stone' ? { kind: 'turned', line: [ [ - high, 0 ], ...sharp( [ - high, 0.94 * r ] ), [ 0, r ], [ 0.35 * high, 0.93 * r ], [ 0.75 * high, 0.62 * r ], [ high, 0 ] ] } : as === 'spike' ? { kind: 'turned', line: [ [ - 0.4 * r, 0 ], ...sharp( [ - 0.4 * r, 1.1 * r ], [ 0, 1.1 * r ], [ 0.12 * high, 0.8 * r ] ), [ 0.6 * high, 0.36 * r ], [ high, 0 ] ] }
			: { kind: 'turned', line: [ [ - high, 0 ], ...sharp( [ - high, r ], [ 0.8 * high, r ], [ high, 0.95 * r ], [ high, 0.84 * r ], [ 0.6 * high, 0.8 * r ] ), ...as === 'ring' ? sharp( [ 0.6 * high, 0.55 * r ], [ - 0.2 * high, 0.52 * r ] ) : [], [ as === 'ring' ? - 0.2 * high : 0.6 * high, 0 ] ] };
		const placed = setOn( at * long, turn, out, { kind: 'joined', of: [ { form, carved: s && of && put( laid( filling( s, of, [ 1.3 * r, 1.3 * r ] ), { turn: 0 } ), 'carved', 'far' ) || undefined } ] } );
		take( name, stuff, mirrored ? [ { form: { kind: 'joined', of: [ placed ] }, flip: true } ] : [ placed ] );

	}
	const pieces: Pieces = {};
	pistons.forEach( ( { from, to, r, tube, rod }, k ) => {

		const place = ( [ on, at, turn, off ]: typeof from ): Vec => { const m = members[ on ], { x, y, z, long, mirrored } = ownOf( m ), a = TAU * turn, R = off * halfAt( m, at ), c = R * Math.cos( a ), s = ( mirrored ? - 1 : 1 ) * R * Math.sin( a ); return [ 0, 1, 2 ].map( ( e ) => m.at[ e ] + x[ e ] * at * long + y[ e ] * c + z[ e ] * s ) as Vec; };
		const a = place( from ), b = place( to ), long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), eye = ( x: number ): Placed => ( { form: { kind: 'turned', line: [ [ - 1.1 * r, 0 ], ...sharp( [ - 1.1 * r, 1.25 * r ], [ 1.1 * r, 1.25 * r ] ), [ 1.1 * r, 0 ] ] }, turn: [ 0, Math.PI / 2, 0 ], at: [ x, 0, 0 ] } );
		const half = ( name: string, on: string, at: Vec, aim: Vec, over: string, look: Look, of: Placed[] ) => { bones[ name ] = { at, on, aims: { at: aim, on: over } }; const way: Vec = [ ( aim[ 0 ] - at[ 0 ] ) / long, ( aim[ 1 ] - at[ 1 ] ) / long, ( aim[ 2 ] - at[ 2 ] ) / long ], side: Vec = Math.abs( way[ 0 ] ) < 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], y: Vec = [ way[ 1 ] * side[ 2 ] - way[ 2 ] * side[ 1 ], way[ 2 ] * side[ 0 ] - way[ 0 ] * side[ 2 ], way[ 0 ] * side[ 1 ] - way[ 1 ] * side[ 0 ] ], l = Math.hypot( ...y ); pieces[ name ] = { ...made( look, of, 2.6 * r ), bone: name, at, turn: turnTo( way, [ y[ 0 ] / l, y[ 1 ] / l, y[ 2 ] / l ] ) }; };
		half( `tube${ k }`, from[ 0 ], a, b, to[ 0 ], tube, [ eye( 0 ), { form: { kind: 'turned', line: [ [ 0.8 * r, 0 ], ...sharp( [ 0.8 * r, 0.8 * r ], [ 1.6 * r, r ], [ 0.56 * long, r ], [ 0.56 * long, 1.15 * r ], [ 0.6 * long, 1.15 * r ] ), [ 0.6 * long, 0 ] ] } } ] );
		half( `rod${ k }`, to[ 0 ], b, a, from[ 0 ], rod, [ eye( 0 ), { form: { kind: 'turned', line: [ [ 0.8 * r, 0 ], ...sharp( [ 0.8 * r, 0.52 * r ], [ 0.7 * long, 0.52 * r ] ), [ 0.7 * long, 0 ] ] } } ] );

	} );
	/** Forms as a piece of what they are made of; what one looks at from near, a face or a hand, on a finer net, and what is thin with sharper edges. */
	function made( stuff: Look, of: Placed[], thick: number, near = false ): Pieces[ string ] {

		const form: Placed[ 'form' ] = { kind: 'joined', of }, net = Math.max( 0.0006, 0.0008 * coarse * rough * ( near ? 0.5 : 1 ) ), edge = Math.min( coarse, 130 * thick );
		if ( typeof stuff === 'string' ) return { by: 'joinery', old: 0.5, of: joined( stuff, { size: [ 0.5, 2 * thick, 2 * thick ], fine: [ ( near ? 1 : 1.4 ) * net, net ], edge: [ 0.0006 * edge, 0.0014 * edge ], form } ) };
		return { by: 'forming', weighs, of: { ...stuff.look, fine: net, edge: stuff.look.edge * edge, form } };

	}
	for ( const { bone, look, of, whole } of lies.values() ) {

		const m = members[ bone ], { x, y } = ownOf( m ), stuff = looks[ look ];
		pieces[ `${ bone }${ look }${ whole ? 'Ball' : '' }` ] = { ...made( stuff, [ ...of, ...whole ? [] : cuts.get( bone ) ?? [] ], Math.max( ...m.line.map( ( p ) => p[ 1 ] ) ), m.as === 'head' || m.as === 'jaw' || m.as === 'hand' || m.as === 'finger' ), bone, at: m.at, turn: turnTo( x, y ) };

	}
	// (one takes hold of a small one round its hips; a large one goes by itself)
	const waist = members.hips, own = waist && ownOf( waist ), half = waist && 0.7 * halfAt( waist, 0.3 ), gripAt = ( t: number ): Vec => [ 0, 1, 2 ].map( ( k ) => waist.at[ k ] + own.x[ k ] * 0.3 * own.long + own.z[ k ] * t ) as Vec, grips: Item[ 'grips' ] = waist && frame.high < 0.5 ? { hand: { from: gripAt( - half ), to: gripAt( half ), palm: own.y } } : {};
	return { pieces, bones, stands: { ...frame.stands, ...stands }, down, grips };

}
