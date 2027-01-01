"""Animations that studios and artists give away as .fbx on a character's skeleton (Motus Man, Unreal's Manny, Mixamo's), as takes that take.mjs reads.

Usage:
  blender -b -P tools/motion/convert/fbx-dump.py -- <dumps> <fbx>...
  python3 -I tools/motion/convert/vendors.py <dumps> <out>

Each file holds the pose its skeleton was built in: arms out to the side, or hanging half way down with the elbows a little bent. That pose is straightened
into the T pose: a limb that is bent in it has its hinge there, a straight one is turned by the least that brings it to where it points in a T, and
a hand's side is the line of its knuckles. Where each finger points is taken as it is, from the places of its joints.
"""
import glob, os, sys
import numpy as np
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )     # (python3 -I leaves the script's own folder out)
from bvh import FINGERS, JOINTS, PARENT, frame, write

def sided( left, right, parts ): return [ p.format( s ) for s in ( left, right ) for p in parts ]
MIXAMO = [ 'Hips', 'Spine1', 'Spine2', 'Neck', 'Head', *sided( 'Left', 'Right', ( '{}Shoulder', '{}Arm', '{}ForeArm', '{}Hand' ) ), *sided( 'Left', 'Right', ( '{}UpLeg', '{}Leg', '{}Foot', '{}ToeBase' ) ) ]
MANNY = [ 'pelvis', 'spine_03', 'spine_05', 'neck_01', 'head', *sided( 'l', 'r', ( 'clavicle_{}', 'upperarm_{}', 'lowerarm_{}', 'hand_{}' ) ), *sided( 'l', 'r', ( 'thigh_{}', 'calf_{}', 'foot_{}', 'ball_{}' ) ) ]
# the first bone of the index finger and of the little one, by side
KNUCKLES = ( ( '{}HandIndex1', '{}HandPinky1', ( 'Left', 'Right' ) ), ( 'index_01_{}', 'pinky_01_{}', ( 'l', 'r' ) ) )
# the bones of a finger, by side, to its tip where the skeleton has one
POINTS = ( lambda finger, k: f'{{}}Hand{finger}{k}', lambda finger, k: f'{finger.lower()}_0{k}_{{}}' )
AXES = np.array( [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ 0, -1, 0 ] ], float )     # Blender's (z up, facing -y) to ours
X, Y, Z = np.eye( 3 )
BENT = 0.1     # rad: an elbow bent by more shows its hinge


def unit( v ): return v / np.linalg.norm( v )


def least( a, b ):
    """the least turn that brings one way to another"""
    a, b = unit( a ), unit( b ); v = np.cross( a, b ); K = np.array( [ [ 0, -v[ 2 ], v[ 1 ] ], [ v[ 2 ], 0, -v[ 0 ] ], [ -v[ 1 ], v[ 0 ], 0 ] ] ); return np.eye( 3 ) + K + K @ K / ( 1 + a @ b )


def convert( d, name, out ):
    """writes what fbx-dump.py read of one file (`d`) as the take `name`"""

    names = [ str( n ).split( ':' )[ -1 ] for n in d[ 'names' ] ]; fps = float( d[ 'fps' ] )
    bones = MANNY if 'pelvis' in names else MIXAMO; index = [ names.index( b ) for b in bones ]
    turned = lambda M: np.einsum( 'ij,...jk->...ik', AXES, M[ ..., :3, :3 ] / np.linalg.norm( M[ ..., :3, :3 ], axis = -2, keepdims = True ) )
    rest, pose = d[ 'rest' ].astype( float ), d[ 'pose' ][ :, index ].astype( float ); R0 = turned( rest[ index ] ); P0 = rest[ index ][ :, :3, 3 ] @ AXES.T; at = { n: P0[ j ] for j, n in enumerate( JOINTS ) }
    own = lambda n: rest[ names.index( n ), :3, 3 ] @ AXES.T
    A = np.tile( np.eye( 3 ), ( len( JOINTS ), 1, 1 ) )     # what brings each bone from the pose it was built in to the T pose
    for s, w, k in ( ( 'Left', 1, 0 ), ( 'Right', -1, 1 ) ):
        J = lambda b: JOINTS.index( s + b ); A[ J( 'Shoulder' ) ] = np.eye( 3 )
        u, f = at[ s + 'ForeArm' ] - at[ s + 'Arm' ], at[ s + 'Hand' ] - at[ s + 'ForeArm' ]; n = np.cross( unit( u ), unit( f ) )
        if np.linalg.norm( n ) > BENT: to = frame( w * X, -w * Y ); A[ J( 'Arm' ) ], A[ J( 'ForeArm' ) ] = to @ frame( u, n ).T, to @ frame( f, n ).T
        else: A[ J( 'Arm' ) ], A[ J( 'ForeArm' ) ] = least( u, w * X ), least( f, w * X )
        first, last, sides = KNUCKLES[ bones is MANNY ]; a, b = own( first.format( sides[ k ] ) ), own( last.format( sides[ k ] ) )
        A[ J( 'Hand' ) ] = frame( w * X, Z ) @ frame( ( a + b ) / 2 - at[ s + 'Hand' ], a - b ).T
        A[ J( 'UpLeg' ) ], A[ J( 'Leg' ) ] = least( at[ s + 'Leg' ] - at[ s + 'UpLeg' ], -Y ), least( at[ s + 'Foot' ] - at[ s + 'Leg' ], -Y )
        # (a foot lies as it stands, and points ahead)
        toe = ( at[ s + 'ToeBase' ] - at[ s + 'Foot' ] ) * [ 1, 0, 1 ]; A[ J( 'Foot' ) ] = A[ J( 'ToeBase' ) ] = least( toe, Z )
    T = A @ R0; offsets = np.array( [ np.zeros( 3 ) if p < 0 else A[ p ] @ ( P0[ j ] - P0[ p ] ) for j, p in enumerate( PARENT ) ] )
    turns = np.einsum( 'fbij,bkj->fbik', turned( pose ), T ); hips = pose[ :, 0, :3, 3 ] @ AXES.T
    # each finger, from the wrist to its tip: of a skeleton without tips the last bone goes on as the one before it does at rest
    fingers = np.empty( ( len( turns ), 2, len( FINGERS ), 5, 3 ) ); place = lambda n: d[ 'pose' ][ :, names.index( n ), :3, 3 ].astype( float ) @ AXES.T
    for h, side in enumerate( sides ):
        fingers[ :, h, :, 0 ] = place( bones[ JOINTS.index( ( 'Left', 'Right' )[ h ] + 'Hand' ) ] )[ :, None ]
        for i, finger in enumerate( FINGERS ):
            of = [ POINTS[ bones is MANNY ]( finger, k ).format( side ) for k in ( 1, 2, 3, 4 ) ]
            for k in range( 3 ): fingers[ :, h, i, k + 1 ] = place( of[ k ] )
            if of[ 3 ] in names: fingers[ :, h, i, 4 ] = place( of[ 3 ] )
            else: last = names.index( of[ 2 ] ); fingers[ :, h, i, 4 ] = fingers[ :, h, i, 3 ] + turned( d[ 'pose' ][ :, last ].astype( float ) ) @ turned( rest[ last ] ).T @ ( own( of[ 2 ] ) - own( of[ 1 ] ) )
    # an artist's first frame that is the skeleton's own pose is no part of what was done
    still = np.abs( turns[ 0 ] @ A - np.eye( 3 ) ).max() < 0.02; turns, hips, fingers = ( a[ int( still ): ] for a in ( turns, hips, fingers ) )
    if len( turns ) < fps / 2: return
    write( os.path.join( out, name + '.bvh' ), turns, offsets, hips, fps, fingers ); print( name, len( turns ), fps, 'its first frame left out' if still else '' )


if __name__ == '__main__':

    os.makedirs( sys.argv[ 2 ], exist_ok = True )
    for f in sorted( glob.glob( os.path.join( sys.argv[ 1 ], '*.npz' ) ) ): convert( np.load( f ), os.path.basename( f )[ :-4 ].replace( ' ', '_' ), sys.argv[ 2 ] )
