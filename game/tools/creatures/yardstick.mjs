// The cat, on which whatever a card lets stand or swell on a beast is told: a horn, a tusk, a barbel, a wing's arm, a swelling. All of these places are in its numbers, so the same
// antlers stand on any skull, and none has to be measured again for another animal. Nothing of its skin gets into another body but its mouth: its gums, its tongue and its teeth
// are those of every beast that was sculpted without ( jaws.mjs ).
import { join } from 'node:path';
import { add, size, sub } from '../../../packages/render/creature/Vec.ts';
import { readBase } from './base.mjs';
import cat from './bases/cat.mjs';

export const CAT = cat;
/** How high the top of the shoulder blade stands on every beast: they are brought to one size, that a hair's length means the same on each. */
export const HIGH = cat.joints.blade[ 1 ];

const at = ( P, i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

/** A base's table with the lines that every shape has besides its lips: the rim of its ear and the edge of its lids, each piece between two of the places named there ( `ear0` …, `lid0` … ). */
export const lined = ( base ) => {

	const { ear, eye } = base.places, pieces = ( name, points ) => points.slice( 1 ).map( ( p, i ) => [ `${ name }${ i }`, [ points[ i ], p ] ] );
	return { ...base, ridges: { ...base.ridges, ...Object.fromEntries( [ ...pieces( 'ear', ear ), ...eye ? pieces( 'lid', [ ...eye, eye[ 0 ] ] ) : [] ] ) } };

};

/** The cat's left half as readBase gives it. `folder` holds the scans. */
export function catSkin( folder ) {

	const skin = readBase( join( folder, CAT.file ), lined( CAT ) );
	// ( sculpted open at the bottom, its nostril and its ear let one see into the mouth where they are wide: they are closed with triangles between the points that they have, told after all others; so many corners are `sculpted` )
	const eye = CAT.places.eye.reduce( ( s, v ) => add( s, v, 1 / CAT.places.eye.length ), [ 0, 0, 0 ] ), ends = skin.rims.filter( ( r ) => size( sub( r.reduce( ( s, i ) => add( s, [ skin.P[ i * 3 ], skin.P[ i * 3 + 1 ], skin.P[ i * 3 + 2 ] ], 1 / r.length ), [ 0, 0, 0 ] ), eye ) ) > 12 );
	const closed = ends.flatMap( ( r ) => { const out = []; for ( let a = 0, b = r.length - 1, k = 0; b - a > 1; k ++ ) out.push( ...k % 2 ? [ r[ a ], r[ b - 1 ], r[ b -- ] ] : [ r[ a ], r[ a + 1 ], r[ b ] ] ), k % 2 || a ++; return out; } );
	return { ...skin, I: Uint32Array.from( [ ...skin.I, ...closed ] ), sculpted: skin.I.length, rims: skin.rims.filter( ( r ) => ! ends.includes( r ) ) };

}

/** The nearest place on the outside of the cat's skin. */
export const nearestOn = ( S, v ) => { const h = S.tree.nearest( ...v, ( t ) => ! [ 0, 1, 2 ].some( ( k ) => S.inside[ S.I[ t * 3 + k ] ] ) ); return h.of.reduce( ( s, o, k ) => add( s, at( S.P, S.I[ h.t * 3 + k ] ), o ), [ 0, 0, 0 ] ); };

/** What stands for a skull and for a jaw as a whole: a place on the cat, and how far round it is looked at. */
const WHOLE = { head: [ [ 0, 522, 392 ], 42 ], jaw: [ [ 0, 409, 444 ], 26 ] };

/**
 * What a card lets stand and swell on its animal, taken from the cat's coordinates, in which it is given, to the animal's: each with the skin about its root.
 * `horns` ( horn.mjs ), `limbs` ( sprout.mjs; one that is `level` keeps its size and its way ) with the `quills` that stand on them, and of its `build` the `swells` and `creases` ( build.mjs ).
 */
export function planted( { horns, limbs, quills, build, ...plan }, { carry, nearby, stumps = [], long } ) {

	// ( a horn that stands in the middle stays there; what stands in a bone begins where the skin about its root lies now, but looks the way that the whole of the skull or the jaw does, whatever a brow or a lip was bent to there )
	// ( and where the animal's own horn was sawn off it stands on that stump )
	const stumpOf = ( { bone, stuff }, root ) => { if ( bone !== 'head' || stuff === 'tusk' || ! root[ 0 ] || ! stumps.length ) return null; const at = carry( nearby( root ), 16 )( root ), far = ( s ) => size( sub( s.at, at ) ), s = stumps.reduce( ( p, q ) => far( q ) < far( p ) ? q : p ); return far( s ) < 0.5 * long ? s : null; };
	const onBone = ( bone, root, stump ) => { const at = stump?.at ?? carry( nearby( root ), 16 )( root ), whole = carry( ...WHOLE[ bone ] ); return Object.assign( ( v ) => add( at, turned( whole, sub( v, root ) ), whole.size ), { size: whole.size, turn: whole.turn } ); };
	const turned = ( go, v ) => go.turn.map( ( r ) => r[ 0 ] * v[ 0 ] + r[ 1 ] * v[ 1 ] + r[ 2 ] * v[ 2 ] ), sized = ( go, r ) => Array.isArray( r ) ? r.map( ( v ) => v * go.size ) : r * go.size;
	return { ...plan,
		...horns && { horns: horns.map( ( { beams, cell, ...h } ) => {

			const root = beams[ 0 ].path[ 0 ], stump = stumpOf( h, root ), go = onBone( h.bone, root, stump ), flat = beams.map( ( b ) => b.path.every( ( v ) => v[ 0 ] === 0 ) );
			// ( as thick at its root as the stump that it stands on, for the first of its places )
			const foot = stump ? Math.max( 1, 1.06 * stump.r / ( [ beams[ 0 ].r ].flat( 2 )[ 0 ] * go.size ) ) : 1, broad = ( r, i, k ) => i || k > 1 ? r : r * ( k ? ( 2 + foot ) / 3 : foot );
			return { ...h, cell: cell * go.size, beams: beams.map( ( b, i ) => ( { ...b, path: b.path.map( ( v ) => { const w = go( v ); return flat[ i ] ? [ 0, w[ 1 ], w[ 2 ] ] : w; } ), r: [ sized( go, b.r ) ].flat().map( ( r, k ) => broad( r, i, k ) ) } ) ) };

		} ) },
		...limbs && { limbs: limbs.map( ( l ) => { const go = carry( nearby( l.from ), 16 ); if ( l.level ) return { ...l, from: go( l.from ) }; return { ...l, from: go( l.from ), way: turned( go, l.way ), rest: turned( go, l.rest ), long: l.long * go.size, r: sized( go, l.r ), hole: l.hole * go.size, step: l.step * go.size }; } ) },
		...quills && { quills: quills.map( ( q ) => { const { from } = limbs.find( ( l ) => q.parent.startsWith( l.name ) ), by = sub( carry( nearby( from ), 16 )( from ), from ); return { ...q, from: add( q.from, by ), to: add( q.to, by ) }; } ) },
		...build && { build: { ...build, ...build.swells && { swells: build.swells.map( ( w ) => { const go = carry( nearby( w.at ), 14 ); return { ...w, at: go( w.at ), reach: sized( go, w.reach ), ...w.move && { move: sized( go, w.move ) } }; } ) }, ...build.creases && { creases: build.creases.map( ( c ) => { const go = carry( nearby( c.path[ c.path.length >> 1 ] ), 14 ); return { ...c, path: c.path.map( go ), heart: go( c.heart ), wide: c.wide * go.size, deep: c.deep * go.size }; } ) } } },
	};

}
