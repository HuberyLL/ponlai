"""Dances of northern Thailand in a suit of sensors ("A Multimodal Dataset of Traditional Lanna Dance", CC BY 4.0, doi.org/10.5281/zenodo.24150940) as takes that take.mjs reads.

Usage: blender -b -P tools/motion/convert/fbx-dump.py -- <dumps> <fbx>..., then python3 tools/motion/convert/lanna.py <dumps> <out>

The skeleton rests in the T pose, z up and facing against y: how far a bone is turned from its rest is how far the joint is turned since that pose.
"""
import glob, os, sys
import numpy as np
from bvh import JOINTS, PARENT, write

OF = { 'Hips': 'Hips', 'Spine': 'Spine2', 'Spine1': 'Spine4', 'Neck': 'Neck', 'Head': 'Head', **{ s + a: s + b for s in ( 'Left', 'Right' ) for a, b in ( ( 'Shoulder', ) * 2, ( 'Arm', ) * 2, ( 'ForeArm', ) * 2, ( 'Hand', ) * 2, ( 'UpLeg', 'Thigh' ), ( 'Leg', 'Shin' ), ( 'Foot', ) * 2, ( 'ToeBase', 'Toe' ) ) } }
AXES = np.array( [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ 0, -1, 0 ] ], float )


def main( dumps, out ):

    os.makedirs( out, exist_ok = True )
    for f in sorted( glob.glob( os.path.join( dumps, '*.npz' ) ) ):
        d = np.load( f ); names = list( d[ 'names' ] ); I = [ names.index( OF[ j ] ) for j in JOINTS ]; pose, rest = d[ 'pose' ][ :, I ].astype( float ), d[ 'rest' ][ I ].astype( float ); bare = lambda m: m / np.linalg.norm( m, axis = -2, keepdims = True )
        T = AXES @ bare( pose[ :, :, :3, :3 ] ) @ np.swapaxes( bare( rest[ :, :3, :3 ] ), 1, 2 ) @ AXES.T; P = pose[ :, :, :3, 3 ] @ AXES.T; offsets = np.zeros( ( 21, 3 ) )
        for j, k in enumerate( PARENT ):
            if k >= 0: offsets[ j ] = np.median( np.einsum( 'fki,fk->fi', T[ :, k ], P[ :, j ] - P[ :, k ] ), 0 )
        write( os.path.join( out, os.path.basename( f )[ :-4 ] + '.bvh' ), T, offsets, P[ :, 0 ], float( d[ 'fps' ] ) )


main( *sys.argv[ 1: ] )
