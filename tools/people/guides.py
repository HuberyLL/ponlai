"""Guides: a few thousand ways grown together over the posed body, between which every hair keeps its
place. Skull is the person's own scalp as a radius over directions, between() fills in the hairs.
"""

from surface import *
import figure
from scalp import Scalp

class Skull:
	"""The person's own scalp as a radius over directions from its middle ( cm, the head upright ), and the
	way into the posed figure ( metres ) and back
	"""

	def __init__( s, z, look ):
		s.sc = Scalp( look )
		s.C = s.sc.C
		a, b = np.linspace( -np.pi, np.pi, 181 ), np.linspace( -np.pi / 2, np.pi / 2, 91 )
		A, B = np.meshgrid( a, b, indexing='ij' )
		P, _ = s.sc(
			np.stack(
				[ np.sin( A ) * np.cos( B ), np.sin( B ), np.cos( A ) * np.cos( B ) ], -1
			).reshape( -1, 3 )
		)
		r = np.linalg.norm( P - s.C, axis=1 ).reshape( A.shape )
		r[ :, 0 ], r[ :, -1 ] = r[ :, 0 ].mean(), r[ :, -1 ].mean()
		q = np.pad( np.pad( r, ( ( 5, 5 ), ( 0, 0 ) ), 'wrap' ), ( ( 0, 0 ), ( 5, 5 ) ), 'edge' )
		m = np.median(
			np.lib.stride_tricks.sliding_window_view( q, ( 11, 11 ) ).reshape( *r.shape, 121 ), -1
		)
		# a ray that slipped out between two triangles: the hair over it would be a spike
		r = np.where( ( r > 25. ) & ( b[ None ] > np.radians( -26 ) ), m, r )
		for _ in range( 3 ):
			q = np.pad( r, 1, 'edge' )
			r = ( q[ :-2, 1:-1 ] + q[ 2:, 1:-1 ] + q[ 1:-1, :-2 ] + q[ 1:-1, 2: ] + 4 * r ) / 8
		s.r = r
		s.off, s.K, s.R = z[ 'off' ].astype( float ), z[ 'nodK' ].astype( float ), z[
			'nodR'
		].astype( float )

	def rad( s, D ):
		D = nz( D )
		x = ( np.arctan2( D[ ..., 0 ], D[ ..., 2 ] ) + np.pi ) / ( 2 * np.pi ) * 180
		y = ( np.arcsin( np.clip( D[ ..., 1 ], -1, 1 ) ) + np.pi / 2 ) / np.pi * 90
		i, j = np.minimum( x.astype( int ), 179 ), np.minimum( y.astype( int ), 89 )
		u, v = x - i, y - j
		r = s.r
		return (
			r[ i, j ] * ( 1 - u ) + r[ i + 1, j ] * u
		) * ( 1 - v ) + ( r[ i, j + 1 ] * ( 1 - u ) + r[ i + 1, j + 1 ] * u ) * v

	def at( s, D, lift=0. ):
		D = nz( D )
		return s.C + D * ( s.rad( D ) + lift )[ ..., None ]

	def pose( s, v ):
		return ( figure.place( np.asarray( v ), s.off ) - s.K ) @ s.R.T + s.K

	def turn( s, d ):
		return np.stack( [ d[ ..., 0 ], -d[ ..., 2 ], d[ ..., 1 ] ], -1 ) @ s.R.T

def between( S, G_, g0, X, q, rg, r, kn=30, tuft=.55, wave=.0007, taper=.30, near=.022, loose=.010 ):
	"""Hairs from the roots X among the guides G_ ( guides, points, 3 ) with roots g0; q the places by
	which nearness is judged ( g0's and X's )
	"""
	m, n = len( X ), G_.shape[ 1 ]
	idx = np.concatenate(
		[
			np.argpartition( ( ( q[ 1 ][ a:a + 3000, None ] - q[ 0 ] ) ** 2 ).sum( 2 ), 3, 1 )[ :, :3 ]
			for a in range( 0, m, 3000 )
		]
	)
	d = ( ( q[ 1 ][ :, None ] - q[ 0 ][ idx ] ) ** 2 ).sum( 2 )
	o = np.argsort( d, 1 )
	idx, d = np.take_along_axis( idx, o, 1 ), np.take_along_axis( d, o, 1 )
	w = np.exp( -d / ( 2 * d.mean( 1, keepdims=True ) + 1e-6 ) )
	apart = np.linalg.norm( G_[ idx[ :, 1: ] ] - G_[ idx[ :, :1 ] ], axis=3 ).max( 2 )
	w[ :, 1: ] *= apart < near
	w /= w.sum( 1, keepdims=True )
	keep = rg.uniform( .74, 1., m ) ** .6
	t = np.linspace( 0, 1, kn )[ None ] * keep[ :, None ]
	i = np.minimum( ( t * ( n - 1 ) ).astype( int ), n - 2 )
	a = ( t * ( n - 1 ) - i )[ ..., None ]
	P = 0
	for k in range( 3 ):
		g = idx[ :, k ][ :, None ]
		P = P + w[ :, k ][ :, None, None ] * ( G_[ g, i ] * ( 1 - a ) + G_[ g, i + 1 ] * a )
	lead_ = G_[ idx[ :, :1 ], i ] * ( 1 - a ) + G_[ idx[ :, :1 ], i + 1 ] * a
	L = np.linalg.norm( np.diff( G_[ idx[ :, 0 ] ], axis=1 ), axis=2 ).sum( 1 )
	s = t * L[ :, None ]
	off = ( X - P[ :, 0 ] )[ :, None ] * ( 1 - .72 * ss( .0, .16, s ) )[ ..., None ]
	P = P + off
	# finer tufts toward the ends
	P = P + ( lead_ - P ) * ( tuft * t ** 1.8 )[ ..., None ]
	f = rg.uniform( 0, 6.28, ( len( G_ ), 3 ) )[ idx[ :, 0 ] ]
	P = P + ( wave * ss( .03, .14, s ) )[ ..., None ] * np.sin(
		s[ ..., None ] * ( 58, 47, 66 ) + f[ :, None ] + rg.normal( 0, .35, ( m, 1, 3 ) )
	)
	stray = rg.uniform( 0, 1, m ) < .035
	P = P + rg.normal( 0, 1, ( m, 1, 3 ) ) * np.where( stray, loose, .0009 )[ :, None, None ] * (
		ss( .1, 1, t ) ** 1.4
	)[ ..., None ]
	P[ :, 0 ] = X
	S.add( P, r * rg.uniform( .75, 1.2, m ), taper, 0 )
