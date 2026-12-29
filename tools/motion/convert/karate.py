"""Kyokushin karate, alone and against another (Szczesna, Blaszczyszyn and Pawlyta 2021, CC0, doi.org/10.6084/m9.figshare.12315629) as takes that take.mjs reads.

Usage: python3 tools/motion/convert/karate.py <folder of the .c3d> <out>

The files hold what Vicon's Plug-in Gait solved beside the markers: of each part its origin, which is the joint at its far end, and a point along each of its axes: `A` ahead, `L` to the
left, `P` to the joint at its near end (an upper arm's `A` points behind). Where two were captured at once every name opens with the person's, and each is written as a take of its own in the same space and time.
"""
import glob, os, re, sys
import numpy as np
from bvh import JOINTS, PARENT, frame, write
from c3d import read

X, Y, Z = np.eye( 3 ); I = { n: i for i, n in enumerate( JOINTS ) }
WAY = { 'S01': 'punch', 'S02': 'front', 'S03': 'round.low', 'S04': 'round.high', 'S05': 'hook' }; HOW = { 'E01': 'air', 'E02': 'shield', 'E03': 'pair', 'E04': 'pair' }
# the front of a pelvis lies lower than its back in one who stands upright (rad)
TILT = 0.17


def solve( names, p, rate, who ):

    F = len( p ); t = np.arange( F ); at = {}

    def m( n ):

        if n not in at:
            v = p[ :, names.index( who + n ) ].copy(); gone = np.isnan( v[ :, 0 ] )
            if gone.all() or gone.mean() > 0.05: raise ValueError( who + n )
            if gone.any(): v = np.stack( [ np.interp( t, t[ ~gone ], v[ ~gone, c ] ) for c in range( 3 ) ], 1 )
            at[ n ] = v
        return at[ n ]

    axis = lambda s, a: m( s + a ) - m( s + 'O' ); P, T = np.zeros( ( F, 21, 3 ) ), np.zeros( ( F, 21, 3, 3 ) )
    # (a part of the trunk: its left is held, its up is squared to that; the chest's own `P` points down, and its `L` to the right)
    trunk = lambda s, up = 1: frame( axis( s, 'L' ) * up, axis( s, 'P' ) * up ); c, s_ = np.cos( TILT ), np.sin( TILT ); half = lambda a, b: ( lambda u, _, v: u @ v )( *np.linalg.svd( a + b ) )
    T[ :, 0 ], T[ :, 2 ], T[ :, 4 ] = trunk( 'PEL' ) @ np.array( [ [ 1, 0, 0 ], [ 0, c, s_ ], [ 0, -s_, c ] ] ).T, trunk( 'TRX', -1 ), trunk( 'HED' ); T[ :, 1 ] = half( T[ :, 0 ], T[ :, 2 ] ); T[ :, 3 ] = half( T[ :, 2 ], T[ :, 4 ] )
    P[ :, 0 ] = ( m( 'LFEP' ) + m( 'RFEP' ) ) / 2; P[ :, 1 ] = P[ :, 0 ] + T[ :, 0 ] @ ( .09 * Y ); P[ :, 2 ] = ( m( 'T10' ) + m( 'STRN' ) ) / 2; P[ :, 3 ] = ( m( 'C7' ) + m( 'CLAV' ) ) / 2 + T[ :, 2 ] @ ( .02 * Y ); P[ :, 4 ] = ( m( 'LFHD' ) + m( 'RFHD' ) + m( 'LBHD' ) + m( 'RBHD' ) ) / 4 - T[ :, 4 ] @ ( .08 * Y )
    for s, w, side in ( ( 'L', 1, 'Left' ), ( 'R', -1, 'Right' ) ):
        A = lambda n: I[ side + n ]; q = lambda n: P[ :, A( n ) ]; g = lambda a, b, about, way, to: frame( b - a, about ) @ frame( way, to ).T
        P[ :, A( 'Shoulder' ) ] = m( 'CLAV' ) * .7 + m( 'C7' ) * .3 + T[ :, 2 ] @ np.array( [ w * .02, -.02, 0 ] ); P[ :, A( 'Arm' ) ] = m( s + 'HUP' ); P[ :, A( 'ForeArm' ) ] = m( s + 'HUO' ); P[ :, A( 'Hand' ) ] = m( s + 'RAO' )
        P[ :, A( 'UpLeg' ) ] = m( s + 'FEP' ); P[ :, A( 'Leg' ) ] = m( s + 'FEO' ); P[ :, A( 'Foot' ) ] = m( s + 'TIO' ); P[ :, A( 'ToeBase' ) ] = m( s + 'TOE' ) - np.array( [ 0, .02, 0 ] )
        T[ :, A( 'Shoulder' ) ] = g( q( 'Shoulder' ), q( 'Arm' ), T[ :, 2 ] @ Y, w * X, Y ); T[ :, A( 'Arm' ) ] = g( q( 'Arm' ), q( 'ForeArm' ), -axis( s + 'HU', 'A' ), w * X, Z ); T[ :, A( 'ForeArm' ) ] = g( q( 'ForeArm' ), q( 'Hand' ), m( s + 'WRA' ) - m( s + 'WRB' ), w * X, Z ); T[ :, A( 'Hand' ) ] = g( q( 'Hand' ), m( s + 'HNO' ), m( s + 'WRA' ) - m( s + 'WRB' ), w * X, Z )
        T[ :, A( 'UpLeg' ) ] = g( q( 'UpLeg' ), q( 'Leg' ), axis( s + 'FE', 'L' ), -Y, X ); T[ :, A( 'Leg' ) ] = g( q( 'Leg' ), q( 'Foot' ), axis( s + 'FE', 'L' ), -Y, X ); T[ :, A( 'Foot' ) ] = T[ :, A( 'ToeBase' ) ] = g( m( s + 'HEE' ), m( s + 'TOE' ), axis( s + 'TI', 'L' ), Z, X )
    offsets = np.zeros( ( 21, 3 ) )
    for j, p_ in enumerate( PARENT ):
        if p_ >= 0: offsets[ j ] = np.median( np.einsum( 'fki,fk->fi', T[ :, p_ ], P[ :, j ] - P[ :, p_ ] ), 0 )
    return T, offsets, P[ :, 0 ], rate


def main( folder, out ):

    os.makedirs( out, exist_ok = True ); seen = set()
    for f in sorted( glob.glob( os.path.join( folder, '**', '*.c3d' ), recursive = True ) ):
        one, way, how, trial = re.search( r'(B\d+)-(S\d+)-(E\d+)-T(\d+)', os.path.basename( f ) ).groups(); names, p, rate = read( f ); people = sorted( { n.split( ':' )[ 0 ] + ':' for n in names if n.endswith( ':C7' ) } ) or [ '' ]
        # (every other frame: 125 a second)
        p = np.stack( [ p[ :, :, 0 ], p[ :, :, 2 ], -p[ :, :, 1 ] ], 2 )[ ::2 ]; key = p[ 100:110, :39 ].tobytes()
        # one fight lies in the folders of both who fought it
        if key in seen: print( os.path.basename( f ), 'is there twice' ); continue
        seen.add( key )
        try: solved = [ ( who, solve( names, p, rate / 2, who ) ) for who in people ]
        except ValueError as e: print( os.path.basename( f ), 'lacks', e ); continue
        if len( people ) == 2:
            # the striker is the one whose folder an `E03` lies in, and the other of an `E04`
            striker = one if how == 'E03' else next( ( w[ :-1 ] for w in people if w[ :-1 ] != one ), one )
            for who, s in solved: write( os.path.join( out, f"{WAY[ way ]}-pair-{one}{how[ 1: ]}{trial}-{'strikes' if who[ :-1 ] == striker else 'wards'}.bvh" ), *s )
        elif HOW[ how ] != 'pair': write( os.path.join( out, f'{WAY[ way ]}-{HOW[ how ]}-{one}{trial}.bvh' ), *solved[ 0 ][ 1 ] )
        else: print( os.path.basename( f ), 'holds one of the two' )


main( *sys.argv[ 1: ] )
