"""Reads the points of a C3D file (c3d.org): their names, their places (frames by points by 3, in metres; nan where a point was not seen) and the rate."""
import struct
import numpy as np


def read( path ):

    b = open( path, 'rb' ).read(); at = b[ 0 ]; head = struct.unpack( '<10h', b[ 0:20 ] ); points, analog, first, last = head[ 1 ], head[ 2 ], struct.unpack( '<H', b[ 6:8 ] )[ 0 ], struct.unpack( '<H', b[ 8:10 ] )[ 0 ]; scale, start = struct.unpack( '<f', b[ 12:16 ] )[ 0 ], head[ 8 ]; rate = struct.unpack( '<f', b[ 20:24 ] )[ 0 ]
    p = ( at - 1 ) * 512; assert b[ p + 3 ] == 84, 'only Intel floats are read'; p += 4; groups, params = {}, {}
    while True:
        n, g = struct.unpack( '<bb', b[ p:p + 2 ] )
        if n == 0: break
        n = abs( n ); name = b[ p + 2:p + 2 + n ].decode( 'latin1' ); q = p + 2 + n; step = struct.unpack( '<h', b[ q:q + 2 ] )[ 0 ]
        if g < 0: groups[ -g ] = name
        else:
            kind = struct.unpack( '<b', b[ q + 2:q + 3 ] )[ 0 ]; nd = b[ q + 3 ]; dims = list( b[ q + 4:q + 4 + nd ] ); s = q + 4 + nd; count = int( np.prod( dims ) ) if nd else 1; raw = b[ s:s + count * abs( kind ) ]
            params[ g, name ] = [ raw[ i * dims[ 0 ]:( i + 1 ) * dims[ 0 ] ].decode( 'latin1' ).strip() for i in range( count // max( dims[ 0 ], 1 ) ) ] if kind == -1 and nd else np.frombuffer( raw, { 1: 'u1', 2: '<u2', 4: '<f4' }.get( kind, 'S1' ) )
        if step == 0: break
        p = q + step
    P = { ( groups.get( g ), n ): v for ( g, n ), v in params.items() }; names = [ n for k in ( 'LABELS', 'LABELS2', 'LABELS3' ) for n in P.get( ( 'POINT', k ), [] ) ]; unit = { 'mm': .001, 'cm': .01, 'm': 1 }[ ( P.get( ( 'POINT', 'UNITS' ) ) or [ 'mm' ] )[ 0 ] ]
    size = 4 if scale < 0 else 2; row = points * 4 + analog; data = np.frombuffer( b, '<f4' if scale < 0 else '<i2', offset = ( start - 1 ) * 512 ); F = min( len( data ) // row, int( P.get( ( 'POINT', 'FRAMES' ), [ 0 ] )[ 0 ] ) or 10 ** 9 ); d = data[ :F * row ].reshape( F, row )[ :, :points * 4 ].reshape( F, points, 4 ).astype( float )
    x = d[ :, :, :3 ] * ( 1 if scale < 0 else scale ) * unit; x[ ( d[ :, :, 3 ] < 0 ) | ( np.abs( d[ :, :, :3 ] ).sum( 2 ) == 0 ) ] = np.nan
    return names[ :points ], x, rate
