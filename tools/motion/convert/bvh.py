"""Writes poses as a BVH take that take.mjs reads: the joints of LAB, each at no turn in the T pose (x to the left, y up, z ahead).

A module of the converters beside it. `turns`: each joint's turn in the world since the T pose, frames by JOINTS by 3 by 3; `offsets`: each
joint's place from its parent's in the T pose (m); `hips`: where the hips are (m).
"""
import numpy as np

JOINTS = [ 'Hips', 'Spine', 'Spine1', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase' ]
PARENT = [ -1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19 ]
ENDS = { 'Head': ( 0, .18, 0 ), 'LeftHand': ( .18, 0, 0 ), 'RightHand': ( -.18, 0, 0 ), 'LeftToeBase': ( 0, 0, .06 ), 'RightToeBase': ( 0, 0, .06 ) }


def write( path, turns, offsets, hips, fps ):

    F = len( turns ); local = np.empty_like( turns )
    for j, p in enumerate( PARENT ): local[ :, j ] = turns[ :, j ] if p < 0 else np.einsum( 'fki,fkj->fij', turns[ :, p ], turns[ :, j ] )
    # turned about z, then x, then y
    x = np.arcsin( np.clip( local[ :, :, 2, 1 ], -1, 1 ) ); z = np.arctan2( -local[ :, :, 0, 1 ], local[ :, :, 1, 1 ] ); y = np.arctan2( -local[ :, :, 2, 0 ], local[ :, :, 2, 2 ] )
    angles = np.degrees( np.stack( [ z, x, y ], 2 ) ); out = [ 'HIERARCHY' ]

    def joint( j, deep ):

        t = '\t' * deep; o = [ 0, 0, 0 ] if j == 0 else offsets[ j ] * 100
        out.extend( [ f"{t}{'JOINT' if j else 'ROOT'} {JOINTS[ j ]}", t + '{', f'{t}\tOFFSET {o[ 0 ]:.5f} {o[ 1 ]:.5f} {o[ 2 ]:.5f}', f"{t}\tCHANNELS {'3 ' if j else '6 Xposition Yposition Zposition '}Zrotation Xrotation Yrotation" ] )
        for k, p in enumerate( PARENT ):
            if p == j: joint( k, deep + 1 )
        if JOINTS[ j ] in ENDS: e = ENDS[ JOINTS[ j ] ]; out.extend( [ t + '\tEnd Site', t + '\t{', f'{t}\t\tOFFSET {e[ 0 ] * 100:.2f} {e[ 1 ] * 100:.2f} {e[ 2 ] * 100:.2f}', t + '\t}' ] )
        out.append( t + '}' )

    order = []
    def walk( j ): order.append( j ); [ walk( k ) for k, p in enumerate( PARENT ) if p == j ]
    joint( 0, 0 ); walk( 0 ); out.extend( [ 'MOTION', f'Frames: {F}', f'Frame Time: {1 / fps:.7f}' ] )
    rows = np.concatenate( [ hips * 100, angles[ :, order ].reshape( F, -1 ) ], 1 )
    out.extend( ' '.join( f'{v:.4f}' for v in r ) for r in rows )
    with open( path, 'w' ) as f: f.write( '\n'.join( out ) + '\n' )


def frame( along, about ):
    """a turn whose columns are a way, one square to it on the side of another, and the third"""
    a = along / np.linalg.norm( along, axis = -1, keepdims = True ); b = about - np.sum( about * a, -1, keepdims = True ) * a; b = b / np.linalg.norm( b, axis = -1, keepdims = True )
    return np.stack( [ a, b, np.cross( a, b ) ], -1 )
