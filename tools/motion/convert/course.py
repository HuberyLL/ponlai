"""The two sets of the motion-capture course of CUTe's lab (Sketchfab, CC BY 4.0; captured, on 3ds Max's Biped) as takes that take.mjs reads.

Usage:
  python3 tools/motion/convert/course.py <out> <glb>...

A take is named by its set and its clip (`84d448d5-Weapon01.bvh`). The files hold no T pose: a bone's own axes are found as biped.py finds them, from all the clips
of one set together, with its `Standby` for somebody who stands at ease. Each hand has two fingers there; they tell how the hand is turned, and are left out.
Each clip begins with a long rest, which is kept: whoever cuts it says from when on it is wanted.
"""
import json, os, re, struct, sys
import numpy as np
from bvh import JOINTS, PARENT, frame, write

BONES = dict( zip( JOINTS, [ 'Pelvis', 'Spine1', 'Spine2', 'Neck', 'Head', *[ f'{s} {b}' for s in 'LR' for b in ( 'Clavicle', 'UpperArm', 'Forearm', 'Hand' ) ], *[ f'{s} {b}' for s in 'LR' for b in ( 'Thigh', 'Calf', 'Foot', 'Toe0' ) ] ] ) )
WANTED = [ *BONES.values(), *[ f'{s} {b}' for s in 'LR' for b in ( 'Toe0Nub', 'Finger0', 'Finger1', 'Finger1Nub' ) ] ]
FPS, SHIN = 60, 0.86     # and how long a leg is, hip to ankle (m): the files have no unit
KINDS = { 5126: 'f4', 5123: 'u2', 5125: 'u4', 5121: 'u1' }; SIZES = { 'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16 }


def matrix( q ):
    x, y, z, w = np.moveaxis( q / np.linalg.norm( q, axis = -1, keepdims = True ), -1, 0 )
    return np.stack( [ np.stack( [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y - z * w ), 2 * ( x * z + y * w ) ], -1 ), np.stack( [ 2 * ( x * y + z * w ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z - x * w ) ], -1 ), np.stack( [ 2 * ( x * z - y * w ), 2 * ( y * z + x * w ), 1 - 2 * ( x * x + y * y ) ], -1 ) ], -2 )


class Clip:

    def __init__( self, name, times, R, P ): self.name, self.n = name, times; at = { b: k for k, b in enumerate( WANTED ) }; self.R = lambda b: R[ :, at[ b ] ]; self.P = lambda b: P[ :, at[ b ] ]


def clips( path ):
    b = open( path, 'rb' ).read(); n = struct.unpack( '<I', b[ 12:16 ] )[ 0 ]; g = json.loads( b[ 20:20 + n ] ); data = b[ 28 + n: ]; N = g[ 'nodes' ]
    parent = { c: i for i, x in enumerate( N ) for c in x.get( 'children', [] ) }
    def read( k ):
        a = g[ 'accessors' ][ k ]; v = g[ 'bufferViews' ][ a[ 'bufferView' ] ]; w = SIZES[ a[ 'type' ] ]; t = np.dtype( '<' + KINDS[ a[ 'componentType' ] ] ); o = v.get( 'byteOffset', 0 ) + a.get( 'byteOffset', 0 )
        s = v.get( 'byteStride', t.itemsize * w ); return np.stack( [ np.frombuffer( data, t, w, o + i * s ) for i in range( a[ 'count' ] ) ] ).astype( np.float64 )
    def bone( name ):     # the first of its name: a clavicle is there twice
        want = '-' + name.replace( ' ', '-' ) + '_'; own = [ i for i, x in enumerate( N ) if want in x.get( 'name', '' ) and re.search( r'Bip001' + re.escape( want ) + r'0*\d+$', x[ 'name' ] ) ]; return own[ 0 ]
    index = [ bone( w ) for w in WANTED ]
    for a in g[ 'animations' ]:
        tracks = {}; begins, ends = 1e9, 0
        for c in a[ 'channels' ]: s = a[ 'samplers' ][ c[ 'sampler' ] ]; t = read( s[ 'input' ] )[ :, 0 ]; tracks[ c[ 'target' ][ 'node' ], c[ 'target' ][ 'path' ] ] = t, read( s[ 'output' ] ); begins, ends = min( begins, t[ 0 ] ), max( ends, t[ -1 ] )
        times = np.arange( begins, ends, 1 / FPS ); F = len( times ); had = {}
        def world( i ):
            if i in had: return had[ i ]
            x = N[ i ]
            if 'matrix' in x: M = np.broadcast_to( np.array( x[ 'matrix' ] ).reshape( 4, 4 ).T, ( F, 4, 4 ) )
            else:
                def value( path, rest ):
                    if ( i, path ) not in tracks: return np.broadcast_to( np.array( x.get( path, rest ), float ), ( F, len( rest ) ) )
                    t, v = tracks[ i, path ]
                    if path == 'rotation': v = v * np.cumprod( np.r_[ 1, np.where( np.sum( v[ 1: ] * v[ :-1 ], 1 ) < 0, -1, 1 ) ] )[ :, None ]
                    return np.stack( [ np.interp( times, t, v[ :, k ] ) for k in range( v.shape[ 1 ] ) ], 1 )
                M = np.zeros( ( F, 4, 4 ) ); M[ :, 3, 3 ] = 1; M[ :, :3, :3 ] = matrix( value( 'rotation', ( 0, 0, 0, 1 ) ) ) * value( 'scale', ( 1, 1, 1 ) )[ :, None, : ]; M[ :, :3, 3 ] = value( 'translation', ( 0, 0, 0 ) )
            had[ i ] = world( parent[ i ] ) @ M if i in parent else M; return had[ i ]
        M = np.stack( [ world( i ) for i in index ], 1 ); R = M[ :, :, :3, :3 ]; R = R / np.linalg.norm( R, axis = 2, keepdims = True ); yield Clip( a[ 'name' ], F, R, M[ :, :, :3, 3 ] )


def mean( v ): v = v.reshape( -1, 3 ).sum( 0 ); return v / np.linalg.norm( v )
def own( R, v ): return np.einsum( 'fji,fj->fi', R, v )


def rests( all ):
    """each bone's own axes in the T pose, in the world"""
    T = {}; X, Y, Z = np.eye( 3 ); ease = [ c for c in all if c.name == 'Standby' ]
    def level( c ):
        side = c.P( 'L Thigh' ) - c.P( 'R Thigh' ); a = np.arctan2( side[ :, 2 ], side[ :, 0 ] ); C, S = np.cos( a ), np.sin( a ); O = np.zeros_like( a ); return np.stack( [ np.stack( [ C, O, S ], 1 ), np.stack( [ O, O + 1, O ], 1 ), np.stack( [ -S, O, C ], 1 ) ], 1 )
    for b in ( 'Pelvis', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'R Clavicle' ):
        S = sum( np.einsum( 'fij,fjk->ik', level( c ), c.R( b ) ) for c in ease ); u, _, v = np.linalg.svd( S ); T[ b ] = u @ v
    for s, w in ( ( 'L', 1 ), ( 'R', -1 ) ):
        for upper, lower, end, way, axis in ( ( 'UpperArm', 'Forearm', 'Hand', w * X, -w * Y ), ( 'Thigh', 'Calf', 'Foot', -Y, X ) ):
            up, lo, en = ( f'{s} {b}' for b in ( upper, lower, end ) ); n1, n2, a1, a2 = [], [], [], []
            for c in all: u = c.P( lo ) - c.P( up ); f = c.P( en ) - c.P( lo ); n = np.cross( u, f ); n1.append( own( c.R( up ), n ) ); n2.append( own( c.R( lo ), n ) ); a1.append( own( c.R( up ), u ) ); a2.append( own( c.R( lo ), f ) )
            to = frame( way, axis ); T[ up ] = to @ frame( mean( np.concatenate( a1 ) ), mean( np.concatenate( n1 ) ) ).T; T[ lo ] = to @ frame( mean( np.concatenate( a2 ) ), mean( np.concatenate( n2 ) ) ).T
        h = f'{s} Hand'; a = mean( np.concatenate( [ own( c.R( h ), c.P( f'{s} Finger1' ) - c.P( h ) ) for c in all ] ) ); k = mean( np.concatenate( [ own( c.R( h ), c.P( f'{s} Finger0' ) - c.P( h ) ) for c in all ] ) ); T[ h ] = frame( w * X, Z ) @ frame( a, k ).T
        for b, to in ( ( f'{s} Foot', f'{s} Toe0' ), ( f'{s} Toe0', f'{s} Toe0Nub' ) ):
            up = mean( np.concatenate( [ own( c.R( b ), np.broadcast_to( Y, ( c.n, 3 ) ) ) for c in ease ] ) ); a = mean( np.concatenate( [ own( c.R( b ), c.P( to ) - c.P( b ) ) for c in ease ] ) ); T[ b ] = frame( Y, Z ) @ frame( up, a ).T
    return T


def main( out, *files ):

    os.makedirs( out, exist_ok = True )
    for path in files:
        all = list( clips( path ) ); T = rests( all ); offsets = np.zeros( ( len( JOINTS ), 3 ) ); ease = [ c for c in all if c.name == 'Standby' ]; far = lambda a, b: np.mean( np.linalg.norm( ease[ 0 ].P( a ) - ease[ 0 ].P( b ), axis = 1 ) )
        size = SHIN / ( far( 'L Thigh', 'L Calf' ) + far( 'L Calf', 'L Foot' ) )
        for j, p in enumerate( PARENT ):
            if p >= 0: a, b = BONES[ JOINTS[ p ] ], BONES[ JOINTS[ j ] ]; offsets[ j ] = T[ a ] @ np.concatenate( [ own( c.R( a ), c.P( b ) - c.P( a ) ) for c in ease ] ).mean( 0 ) * size
        for c in all: write( os.path.join( out, re.search( r'([0-9a-f]{8})\.glb$', path )[ 1 ] + '-' + c.name + '.bvh' ), np.stack( [ c.R( BONES[ n ] ) @ T[ BONES[ n ] ].T for n in JOINTS ], 1 ), offsets, c.P( 'Pelvis' ) * size, FPS )
        print( os.path.basename( path ), len( all ), 'takes, size', round( size, 3 ), { JOINTS[ j ]: np.round( offsets[ j ], 2 ).tolist() for j in ( 1, 2, 4, 6, 7, 8, 14, 15 ) } )


main( *sys.argv[ 1: ] )
