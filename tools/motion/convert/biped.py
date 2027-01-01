"""Rocketbox's animations (Microsoft, MIT; made on 3ds Max's Biped) as takes that take.mjs reads.

Usage:
  blender -b -P tools/motion/convert/fbx-dump.py -- <dumps> <fbx>...
  python3 tools/motion/convert/biped.py <dumps> <out>

The files hold no T pose. A bone's own axes are found from what all of them show: the way along a limb is where the next joint lies, and the axis a knee
or an elbow bends about is the one they bend about most; a hand's side is the line of its knuckles; the trunk, the head and the feet are as they are in
somebody who stands at ease (`*_idle_neutral_*`), on the level. Where each finger points is taken as it is, from the places of its joints.
"""
import glob, os, sys
import numpy as np
from bvh import FINGERS, JOINTS, PARENT, frame, write

BONES = dict( zip( JOINTS, [ 'Pelvis', 'Spine1', 'Spine2', 'Neck', 'Head', *[ f'{s} {b}' for s in 'LR' for b in ( 'Clavicle', 'UpperArm', 'Forearm', 'Hand' ) ], *[ f'{s} {b}' for s in 'LR' for b in ( 'Thigh', 'Calf', 'Foot', 'Toe0' ) ] ] ) )
POINTS = [ [ [ f'{s} Hand', *[ f'{s} Finger{i}{k}' for k in ( '', '1', '2', 'Nub' ) ] ] for i in range( len( FINGERS ) ) ] for s in 'LR' ]     # a finger, from the wrist to its tip
WANTED = { *BONES.values(), *[ f'{s} Toe0Nub' for s in 'LR' ], *[ b for hand in POINTS for finger in hand for b in finger ] }
AXES = np.array( [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ 0, -1, 0 ] ], np.float32 )     # Blender's (z up, facing -y) to ours


class Clip:

    def __init__( self, path ):

        d = np.load( path ); names = [ str( n ).replace( 'Bip01 ', '' ).replace( 'Bip02 ', '' ) for n in d[ 'names' ] ]; self.name = os.path.basename( path )[ :-4 ]; self.fps = float( d[ 'fps' ] )
        # (its face is not wanted)
        want = [ i for i, n in enumerate( names ) if n in WANTED ]; M = d[ 'pose' ][ :, want ].astype( np.float32 ); R = np.einsum( 'ij,fbjk->fbik', AXES, M[ :, :, :3, :3 ] ); R /= np.linalg.norm( R, axis = 2, keepdims = True ); P = np.einsum( 'ij,fbj->fbi', AXES, M[ :, :, :3, 3 ] )
        at = { names[ i ]: k for k, i in enumerate( want ) }; self.R = lambda b: R[ :, at[ b ] ]; self.P = lambda b: P[ :, at[ b ] ]; self.has = lambda b: b in at


LONG, SAME = 9, 0.25     # seconds; of a turn's matrix
def mean( v ): v = v.reshape( -1, 3 ).sum( 0 ); return v / np.linalg.norm( v )
def own( R, v ): return np.einsum( 'fji,fj->fi', R, v )


def rests( clips ):
    """each bone's own axes in the T pose, in the world"""
    T = {}; X, Y, Z = np.eye( 3 ); ease = [ c for c in clips if 'idle_neutral' in c.name and 'sit' not in c.name ]
    def level( c ):     # turned to face ahead
        side = c.P( 'L Thigh' ) - c.P( 'R Thigh' ); a = np.arctan2( side[ :, 2 ], side[ :, 0 ] ); C, S = np.cos( a ), np.sin( a ); O = np.zeros_like( a ); return np.stack( [ np.stack( [ C, O, S ], 1 ), np.stack( [ O, O + 1, O ], 1 ), np.stack( [ -S, O, C ], 1 ) ], 1 )
    for b in ( 'Pelvis', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'R Clavicle' ):
        S = sum( np.einsum( 'fij,fjk->ik', level( c ), c.R( b ) ) for c in ease ); u, _, v = np.linalg.svd( S ); T[ b ] = u @ v
    for s, w in ( ( 'L', 1 ), ( 'R', -1 ) ):
        for upper, lower, end, way, axis in ( ( 'UpperArm', 'Forearm', 'Hand', w * X, -w * Y ), ( 'Thigh', 'Calf', 'Foot', -Y, X ) ):
            up, lo, en = ( f'{s} {b}' for b in ( upper, lower, end ) ); n1, n2, a1, a2 = [], [], [], []
            for c in clips: u = c.P( lo ) - c.P( up ); f = c.P( en ) - c.P( lo ); n = np.cross( u, f ); n1.append( own( c.R( up ), n ) ); n2.append( own( c.R( lo ), n ) ); a1.append( own( c.R( up ), u ) ); a2.append( own( c.R( lo ), f ) )
            to = frame( way, axis ); T[ up ] = to @ frame( mean( np.concatenate( a1 ) ), mean( np.concatenate( n1 ) ) ).T; T[ lo ] = to @ frame( mean( np.concatenate( a2 ) ), mean( np.concatenate( n2 ) ) ).T
        h = f'{s} Hand'; a = mean( np.concatenate( [ own( c.R( h ), c.P( f'{s} Finger2' ) - c.P( h ) ) for c in clips ] ) ); k = mean( np.concatenate( [ own( c.R( h ), c.P( f'{s} Finger1' ) - c.P( f'{s} Finger4' ) ) for c in clips if c.has( f'{s} Finger4' ) ] ) ); T[ h ] = frame( w * X, Z ) @ frame( a, k ).T
        for b, to in ( ( f'{s} Foot', f'{s} Toe0' ), ( f'{s} Toe0', f'{s} Toe0Nub' ) ):
            up = mean( np.concatenate( [ own( c.R( b ), np.broadcast_to( Y, ( len( c.R( b ) ), 3 ) ) ) for c in ease ] ) ); a = mean( np.concatenate( [ own( c.R( b ), c.P( to ) - c.P( b ) ) for c in ease ] ) ); T[ b ] = frame( Y, Z ) @ frame( up, a ).T
    return T


def sittings( sex, done ):

    for at, ways in ( 'chair', ( '01', 'left', 'right' ) ), ( 'table', ( 'left', 'right' ) ):
        idle = sorted( n for n in done if n.startswith( f'{sex}_sit_{at}_' ) )
        for i, way in enumerate( ways ): yield f'{sex}_sits_{at}_{way}', [ f'{sex}_sit_down_{at}_{way}', *idle[ i::len( ways ) ], f'{sex}_sit_stand_up_{at}_{way}' ]
    yield f'{sex}_squats', [ f'{sex}_crouch_{piece}' for piece in ( 'in', 'idle', 'gestic', 'out' ) ]


def main( dumps, out ):

    os.makedirs( out, exist_ok = True ); clips = [ Clip( f ) for f in sorted( glob.glob( os.path.join( dumps, '*.npz' ) ) ) ]
    for sex in 'fm':
        rounds, done = 0, {}; mine = [ c for c in clips if c.name.split( '__' )[ 1 ].startswith( sex + '_' ) ]; T = rests( mine ); offsets = np.zeros( ( len( JOINTS ), 3 ) )
        for j, p in enumerate( PARENT ):
            if p < 0: continue
            a, b = BONES[ JOINTS[ p ] ], BONES[ JOINTS[ j ] ]; offsets[ j ] = T[ a ] @ np.concatenate( [ own( c.R( a ), c.P( b ) - c.P( a ) ) for c in mine if 'idle_neutral' in c.name ] ).mean( 0 )
        for c in mine:
            turns, hips = np.stack( [ c.R( BONES[ n ] ) @ T[ BONES[ n ] ].T for n in JOINTS ], 1 ), c.P( 'Pelvis' ); fingers = np.stack( [ np.stack( [ np.stack( [ c.P( b ) for b in finger ], 1 ) for finger in hand ], 1 ) for hand in POINTS ], 1 ); n = len( turns ); name = c.name.split( '__' )[ 1 ]; gone = ( hips[ -1 ] - hips[ 0 ] ) * [ 1, 0, 1 ]
            # a walk or a run is one round, that ends as it began: it goes on
            if ( n - 1 ) / c.fps < LONG and np.linalg.norm( gone ) > 0.3 and np.abs( turns[ -1 ] - turns[ 0 ] ).max() < SAME: times = int( np.ceil( LONG * c.fps / ( n - 1 ) ) ); hips = np.concatenate( [ hips[ :-1 ] + gone * k for k in range( times ) ] ); turns = np.tile( turns[ :-1 ], ( times, 1, 1, 1 ) ); fingers = np.tile( fingers[ :-1 ], ( times, 1, 1, 1, 1 ) ); rounds += 1
            done[ name ] = turns, hips, fingers, c.fps     # (of the fingers only how their points lie to each other is asked)
        # one who sits or squats begins and ends every piece in the same pose: they are put together, from standing to standing
        for name, pieces in list( sittings( sex, done ) ):
            turns, hips, fingers, fps = done[ pieces[ 0 ] ]
            for piece in pieces[ 1: ]:
                more, on, held, _ = done[ piece ]; r = turns[ -1, 0 ] @ more[ 0, 0 ].T; y = np.arctan2( r[ 0, 2 ] - r[ 2, 0 ], r[ 0, 0 ] + r[ 2, 2 ] ); Y = np.array( [ [ np.cos( y ), 0, np.sin( y ) ], [ 0, 1, 0 ], [ -np.sin( y ), 0, np.cos( y ) ] ] )
                if max( np.abs( Y @ more[ 0 ] - turns[ -1 ] ).max(), np.abs( Y @ more[ -1 ] - turns[ -1 ] ).max() if piece != pieces[ -1 ] else 0 ) > 0.02: print( piece, 'does not begin or end as the others do, and is left out' ); continue
                turns = np.concatenate( [ turns, ( Y @ more )[ 1: ] ] ); hips = np.concatenate( [ hips, ( ( on - on[ 0 ] ) @ Y.T + hips[ -1 ] )[ 1: ] ] ); fingers = np.concatenate( [ fingers, ( held @ Y.T )[ 1: ] ] )
            done[ name ] = turns, hips, fingers, fps
        for name, ( turns, hips, fingers, fps ) in done.items(): write( os.path.join( out, name + '.bvh' ), turns, offsets, hips, fps, fingers )
        print( sex, len( mine ), 'takes,', rounds, 'gone on with;', { JOINTS[ j ]: np.round( offsets[ j ], 2 ).tolist() for j in ( 1, 6, 7, 8, 14, 15, 16 ) } )


main( *sys.argv[ 1:3 ] )
