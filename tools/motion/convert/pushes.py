"""People who are pushed at the shoulder and catch themselves (Chatagnon et al., CC BY 4.0, doi.org/10.5281/zenodo.10512652) as takes that take.mjs reads.

Usage: python3 tools/motion/convert/pushes.py <folder of the .c3d> <out> [how many]

The files hold markers alone. A joint lies between the markers on both sides of it, and the hip where the front of the pelvis says (Bell et al. 1989); how a part is turned is read from
three markers on it. The trunk and the head are upright, and face ahead, as he stands before he is pushed. Of all trials those are kept in which he is moved the furthest: as many
backward (`back`), forward (`on`) and aside (`side`), which the take's name says, and of each person no more than a few.
"""
import glob, os, sys
import numpy as np
from bvh import JOINTS, PARENT, frame, write
from c3d import read

X, Y, Z = np.eye( 3 ); I = { n: i for i, n in enumerate( JOINTS ) }


def solve( path ):

    names, p, rate = read( path ); p = np.stack( [ p[ :, :, 0 ], p[ :, :, 2 ], -p[ :, :, 1 ] ], 2 )[ ::2 ]; F = len( p ); t = np.arange( F ); lost = 0
    for k in range( len( names ) ):
        gone = np.isnan( p[ :, k, 0 ] ); lost = max( lost, gone.mean() if not names[ k ].startswith( 'P' ) else 0 )
        if gone.any() and not gone.all(): p[ :, k ] = np.stack( [ np.interp( t, t[ ~gone ], p[ ~gone, k, c ] ) for c in range( 3 ) ], 1 )
    if lost > 0.05: return None
    m = lambda *n: np.mean( [ p[ :, names.index( v ) ] for v in n ], 0 ); of = lambda ahead, left: ( lambda f: np.stack( [ f[ :, :, 1 ], np.cross( f[ :, :, 0 ], f[ :, :, 1 ] ), f[ :, :, 0 ] ], 2 ) )( frame( ahead, left ) )
    pelvis = of( m( 'LFWT', 'RFWT' ) - m( 'LBWT', 'RBWT' ), m( 'LFWT' ) - m( 'RFWT' ) ); chest = of( m( 'CLAV', 'STRN' ) - m( 'C7', 'T10' ), m( 'LSHO' ) - m( 'RSHO' ) ); head = of( m( 'LFHD', 'RFHD' ) - m( 'LBHD', 'RBHD' ), m( 'LFHD', 'LBHD' ) - m( 'RFHD', 'RBHD' ) )
    # as he stands at first he is upright and faces ahead
    def eased( R ): S = R[ :40 ].mean( 0 ); a = pelvis[ :40 ].mean( 0 )[ :, 0 ]; y = np.arctan2( -a[ 2 ], a[ 0 ] ); C, s = np.cos( y ), np.sin( y ); u, _, v = np.linalg.svd( S ); return R @ ( u @ v ).T @ np.array( [ [ C, 0, s ], [ 0, 1, 0 ], [ -s, 0, C ] ] )
    P, T = np.zeros( ( F, 21, 3 ) ), np.zeros( ( F, 21, 3, 3 ) ); wide = np.linalg.norm( m( 'LFWT' ) - m( 'RFWT' ), axis = 1 ).mean(); hip = { s: m( 'LFWT', 'RFWT' ) + pelvis @ ( np.array( [ w * .36, -.3, -.19 ] ) * wide ) for s, w in ( ( 'L', 1 ), ( 'R', -1 ) ) }
    T[ :, 0 ], T[ :, 2 ], T[ :, 4 ] = eased( pelvis ), eased( chest ), eased( head ); u, _, v = np.linalg.svd( T[ :, 0 ] + T[ :, 2 ] ); T[ :, 1 ] = u @ v; u, _, v = np.linalg.svd( T[ :, 2 ] + T[ :, 4 ] ); T[ :, 3 ] = u @ v
    P[ :, 0 ] = ( hip[ 'L' ] + hip[ 'R' ] ) / 2; P[ :, 1 ] = P[ :, 0 ] + T[ :, 0 ] @ ( .09 * Y ); P[ :, 2 ] = m( 'T10', 'STRN' ); P[ :, 3 ] = m( 'C7', 'CLAV' ) + T[ :, 2 ] @ ( .02 * Y ); P[ :, 4 ] = m( 'LFHD', 'RFHD', 'LBHD', 'RBHD' ) - T[ :, 4 ] @ ( .08 * Y )
    for s, w, side in ( ( 'L', 1, 'Left' ), ( 'R', -1, 'Right' ) ):
        A = lambda n: I[ side + n ]; g = lambda a, b, axis, way, to: frame( b - a, axis ) @ frame( way, to ).T
        P[ :, A( 'Shoulder' ) ] = m( 'CLAV' ) * .7 + m( 'C7' ) * .3 + T[ :, 2 ] @ ( np.array( [ w * .02, -.02, 0 ] ) ); P[ :, A( 'Arm' ) ] = m( s + 'SHO' ) - T[ :, 2 ] @ ( .045 * Y ); P[ :, A( 'ForeArm' ) ] = m( s + 'HUM', s + 'RAD' ); P[ :, A( 'Hand' ) ] = m( s + 'WRA', s + 'WRB' )
        P[ :, A( 'UpLeg' ) ] = hip[ s ]; P[ :, A( 'Leg' ) ] = m( s + 'KNE', s + 'KNI' ); P[ :, A( 'Foot' ) ] = m( s + 'ANE', s + 'ANI' ); P[ :, A( 'ToeBase' ) ] = m( s + 'TAR', s + 'TARI' ) - np.array( [ 0, .02, 0 ] )
        out = m( s + 'RAD' ) - m( s + 'HUM' ); knee = ( m( s + 'KNE' ) - m( s + 'KNI' ) ) * w; q = lambda n: P[ :, A( n ) ]
        T[ :, A( 'Shoulder' ) ] = g( q( 'Shoulder' ), q( 'Arm' ), T[ :, 2 ] @ Y, w * X, Y ); T[ :, A( 'Arm' ) ] = g( q( 'Arm' ), q( 'ForeArm' ), out, w * X, Y ); T[ :, A( 'ForeArm' ) ] = g( q( 'ForeArm' ), q( 'Hand' ), out, w * X, Y ); T[ :, A( 'Hand' ) ] = g( q( 'ForeArm' ), q( 'Hand' ), m( s + 'WRA' ) - m( s + 'WRB' ), w * X, Z )
        T[ :, A( 'UpLeg' ) ] = g( q( 'UpLeg' ), q( 'Leg' ), knee, -Y, X ); T[ :, A( 'Leg' ) ] = g( q( 'Leg' ), q( 'Foot' ), knee, -Y, X ); T[ :, A( 'Foot' ) ] = T[ :, A( 'ToeBase' ) ] = g( m( s + 'HEE' ), m( s + 'TOE' ), ( m( s + 'TAR' ) - m( s + 'TARI' ) ) * w, Z, X )
    offsets = np.zeros( ( 21, 3 ) )
    for j, p_ in enumerate( PARENT ):
        if p_ >= 0: offsets[ j ] = np.einsum( 'fki,fk->fi', T[ :, p_ ], P[ :, j ] - P[ :, p_ ] ).mean( 0 )
    # where he is moved to, as he stood
    a = T[ :40, 0 ].mean( 0 ); moved = P[ -20:, 0 ].mean( 0 ) - P[ :40, 0 ].mean( 0 ); return dict( turns = T, offsets = offsets, hips = P[ :, 0 ], fps = rate / 2, side = float( moved @ a[ :, 0 ] ), ahead = float( moved @ a[ :, 2 ] ) )


def main( folder, out, many = 24 ):

    os.makedirs( out, exist_ok = True ); found = { 'back': [], 'on': [], 'side': [] }
    for f in sorted( glob.glob( os.path.join( folder, '**', '*.c3d' ), recursive = True ) ):
        r = solve( f )
        if r: way = 'side' if abs( r[ 'side' ] ) > abs( r[ 'ahead' ] ) else 'on' if r[ 'ahead' ] > 0 else 'back'; found[ way ].append( ( np.hypot( r[ 'side' ], r[ 'ahead' ] ), f, r ) )
    for way, all in found.items():
        taken = {}
        for far, f, r in sorted( all, key = lambda v: -v[ 0 ] ):
            who, trial = f.split( os.sep )[ -3 ], os.path.basename( f )[ :-4 ]; one = who.split( '_' )[ 0 ]
            if taken.get( one, 0 ) < 2 and sum( taken.values() ) < int( many ) and far > ( 0.08 if way == 'back' else 0.15 ): taken[ one ] = taken.get( one, 0 ) + 1; write( os.path.join( out, f'{way}-{who}-{trial}.bvh' ), r[ 'turns' ], r[ 'offsets' ], r[ 'hips' ], r[ 'fps' ] )
        print( way, len( all ), 'trials,', sum( taken.values() ), 'kept' )


main( *sys.argv[ 1: ] )
