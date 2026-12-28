"""What Xsens' suit of sensors writes besides .bvh, as takes that take.mjs reads: its .mvnx, and the workbook (.xlsx) it exports.

Usage: python3 tools/motion/convert/xsens.py <folder or file> <out> [from s] [to s]

`kickcap`: kickboxers, alone and with a partner who is not recorded (KickCap, CC BY 4.0, osf.io/pqnw5). `emokine`: a woman who dances one phrase in several moods (Christensen et al. 2024, CC BY 4.0,
doi.org/10.5281/zenodo.7821844).

Both hold where each of 23 parts begins and how it is turned (w, x, y, z; x ahead, y to the left, z up), and no turn of any is the T pose.
"""
import glob, os, sys, zipfile, re
import xml.etree.ElementTree as ET
import numpy as np
from bvh import JOINTS, PARENT, write

PARTS = 'Pelvis L5 L3 T12 T8 Neck Head RightShoulder RightUpperArm RightForeArm RightHand LeftShoulder LeftUpperArm LeftForeArm LeftHand RightUpperLeg RightLowerLeg RightFoot RightToe LeftUpperLeg LeftLowerLeg LeftFoot LeftToe'.split()
OF = dict( zip( JOINTS, 'Pelvis L3 T8 Neck Head LeftShoulder LeftUpperArm LeftForeArm LeftHand RightShoulder RightUpperArm RightForeArm RightHand LeftUpperLeg LeftLowerLeg LeftFoot LeftToe RightUpperLeg RightLowerLeg RightFoot RightToe'.split() ) )
# the package's axes (x to the left, y up, z ahead) from the suit's
AXES = np.array( [ [ 0, 1, 0 ], [ 0, 0, 1 ], [ 1, 0, 0 ] ], float )


def mvnx( path ):

    places, turns, rate = [], [], 0
    for _, e in ET.iterparse( path ):
        tag = e.tag.split( '}' )[ -1 ]
        if tag == 'subject': rate = float( e.get( 'frameRate' ) )
        if tag != 'frame': continue
        if e.get( 'type' ) == 'normal':
            got = { c.tag.split( '}' )[ -1 ]: c.text for c in e if c.tag.split( '}' )[ -1 ] in ( 'position', 'orientation' ) }; places.append( np.array( got[ 'position' ].split(), float ) ); turns.append( np.array( got[ 'orientation' ].split(), float ) )
        e.clear()
    # (the rate stands on an element that closes after its frames)
    return np.array( places ).reshape( len( places ), 23, 3 ), np.array( turns ).reshape( len( turns ), 23, 4 ), rate


def sheet( z, target ):

    # a row is read as text: the workbook is too large to be held as a tree
    rows, rest = [], b''
    with z.open( target ) as f:
        while True:
            more = f.read( 1 << 22 ); parts = ( rest + more ).split( b'</row>' ); rest = parts.pop()
            for r in parts:
                v = re.findall( rb'<v>([^<]*)</v>', r )
                if len( v ) in ( 70, 93 ) and b't="s"' not in r: rows.append( np.array( v[ 1: ], float ) )
            if not more: break
    return np.array( rows )


def xlsx( path ):

    z = zipfile.ZipFile( path ); book = ET.fromstring( z.read( 'xl/workbook.xml' ) ); links = { r.get( 'Id' ): r.get( 'Target' ) for r in ET.fromstring( z.read( 'xl/_rels/workbook.xml.rels' ) ) }; found = {}
    for s in book.iter():
        if s.tag.endswith( '}sheet' ): found[ s.get( 'name' ) ] = 'xl/' + links[ next( v for k, v in s.attrib.items() if k.endswith( '}id' ) ) ].lstrip( '/' ).removeprefix( 'xl/' )
    p, q = sheet( z, found[ 'Segment Position' ] ), sheet( z, found[ 'Segment Orientation - Quat' ] )
    return p.reshape( len( p ), 23, 3 ), q.reshape( len( q ), 23, 4 ), 60


def convert( path, out, since, until ):

    p, q, rate = ( mvnx if path.endswith( '.mvnx' ) else xlsx )( path ); a, b = int( since * rate ), int( min( until * rate, len( p ) ) ); p, q = p[ a:b ], q[ a:b ]; w, x, y, z = np.moveaxis( q / np.linalg.norm( q, axis = 2, keepdims = True ), 2, 0 )
    R = np.stack( [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y - w * z ), 2 * ( x * z + w * y ), 2 * ( x * y + w * z ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z - w * x ), 2 * ( x * z - w * y ), 2 * ( y * z + w * x ), 1 - 2 * ( x * x + y * y ) ], 2 ).reshape( len( p ), 23, 3, 3 )
    I = [ PARTS.index( OF[ j ] ) for j in JOINTS ]; T = AXES @ R[ :, I ] @ AXES.T; P = p[ :, I ] @ AXES.T; offsets = np.zeros( ( 21, 3 ) )
    for j, k in enumerate( PARENT ):
        if k >= 0: offsets[ j ] = np.median( np.einsum( 'fki,fk->fi', T[ :, k ], P[ :, j ] - P[ :, k ] ), 0 )
    name = re.sub( r'^(Awinda|MVNX)_', '', os.path.basename( path ).rsplit( '.', 1 )[ 0 ] ); write( os.path.join( out, name + '.bvh' ), T, offsets, P[ :, 0 ], rate ); print( name, f'{len( p ) / rate:.1f} s, {rate:g} a second' )


def main( where, out, since = 0, until = 1e9 ):

    os.makedirs( out, exist_ok = True )
    for f in [ where ] if os.path.isfile( where ) else sorted( glob.glob( os.path.join( where, '**', '*.mvnx' ), recursive = True ) + glob.glob( os.path.join( where, '**', 'Awinda*.xlsx' ), recursive = True ) ): convert( f, out, float( since ), float( until ) )


main( *sys.argv[ 1: ] )
