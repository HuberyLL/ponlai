"""Plaited bands, cords, bones and small shells laid on a body, as meshes. Metres, in the body's own
frame.
"""

from surface import *
from strands import smooth_path

def bare( z, least=.70 ):
	f = z[ 'F' ]
	k = z[ 'reach' ] > least
	# the faces of the trunk and legs, without the arms
	return f[ k[ np.where( f >= 0, f, f[ :, :1 ] ) ].all( 1 ) ]

class Round:
	"""A smooth surface round the torso: how far it stands from the upright axis, by angle ( 0 ahead, +
	toward their left ) and height
	"""

	def __init__( s, V, F, lo, hi, nz_=70, na=360, off=.0035, span=26 ):
		T = Tree( V, tris( F ) )
		s.z = np.linspace( lo, hi, nz_ )
		s.a = np.arange( na ) / na * 2 * np.pi
		s.y = np.array(
			[
				( lambda q: ( q.min() + q.max() ) / 2 )(
					V[ ( abs( V[ :, 2 ] - z ) < .008 ) & ( abs( V[ :, 0 ] ) < .02 ), 1 ]
				)
				for z in s.z
			]
		)
		s.y = np.convolve( np.pad( s.y, 8, 'edge' ), np.ones( 17 ) / 17, 'valid' )
		Z, A = np.meshgrid( s.z, s.a, indexing='ij' )
		o = np.stack( [ 0 * Z, np.broadcast_to( s.y[ :, None ], Z.shape ), Z ], -1 ).reshape( -1, 3 )
		d = np.stack( [ np.sin( A ), -np.cos( A ), 0 * A ], -1 ).reshape( -1, 3 )
		t, h = T.trace( o, d, .5 )
		R = np.where( h >= 0, t, np.nan ).reshape( Z.shape )
		for r in R:
			# where the arm was joined on: carried over from both sides
			b = np.isnan( r )
			g = np.nonzero( ~b )[ 0 ]
			r[ b ] = np.interp(
				np.nonzero( b )[ 0 ], np.concatenate( [ g - na, g, g + na ] ), np.tile( r[ g ], 3 )
			) if b.any() and len( g ) else r[ b ]
		for k in range( span ):
			m = ( np.roll( R, 3, 1 ) + np.roll( R, -3, 1 ) ) / 2
			# cloth spans the hollows
			R = np.maximum( R, m )
		for k in range( 10 ):
			R = .5 * R + .25 * ( np.roll( R, 1, 1 ) + np.roll( R, -1, 1 ) )
			R[ 1:-1 ] = .5 * R[ 1:-1 ] + .25 * ( R[ :-2 ] + R[ 2: ] )
		s.R = R + off
		s.na = na

	def __call__( s, a, z, out=0. ):
		i = np.clip( ( z - s.z[ 0 ] ) / ( s.z[ 1 ] - s.z[ 0 ] ), 0, len( s.z ) - 1.001 )
		j = ( a / ( 2 * np.pi ) * s.na ) % s.na
		i0, j0 = i.astype( int ), j.astype( int ) % s.na
		u, v = i - i0, j - np.floor( j )
		j1 = ( j0 + 1 ) % s.na
		R = (
			s.R[ i0, j0 ] * ( 1 - v ) + s.R[ i0, j1 ] * v
		) * ( 1 - u ) + ( s.R[ i0 + 1, j0 ] * ( 1 - v ) + s.R[ i0 + 1, j1 ] * v ) * u + out
		y = np.interp( z, s.z, s.y )
		return np.stack( [ np.sin( a ) * R, y - np.cos( a ) * R, z ], -1 )

def lay( P, sdf, clear, n=30, stiff=2 ):
	"""A cord's path pressed to a clearance from the body and drawn smooth"""
	P = P.copy()
	for _ in range( n ):
		d, N = sdf( P )
		P[ 1:-1 ] += ( N * ( clear - d )[ :, None ] * .6 )[ 1:-1 ]
		P = smooth_path( P, stiff )
	return P

def taut( P, sdf, clear, n=900 ):
	"""A cord under a slight pull: it lies on the body where that stands out and runs straight across the
	hollows between
	"""
	P = P.copy()
	for _ in range( n ):
		P[ 1:-1 ] += .5 * ( ( P[ :-2 ] + P[ 2: ] ) / 2 - P[ 1:-1 ] )
		d, N = sdf( P )
		k = np.maximum( clear - d, 0 )
		k[ [ 0, -1 ] ] = 0
		P += N * k[ :, None ]
	return P

def bone( p, q, r, out, rg, n=26, m=14 ):
	"""A small bone from p to q, thicker at its ends, a little bent"""
	d = q - p
	L = np.linalg.norm( d )
	d = d / L
	o = nz( out - d * ( out @ d ) )
	s = np.cross( d, o )
	t = np.linspace( 0, 1, n )
	rr = r * (
		.72 + .42 * np.exp( -( ( t - .04 ) / .10 ) ** 2 ) + .36 * np.exp( -( ( t - .96 ) / .10 ) ** 2 )
	) * np.sqrt( np.clip( 1 - ( 2 * t - 1 ) ** 18, 0, 1 ) )
	c = p + d * L * t[ :, None ] + o * ( rg.uniform( .02, .06 ) * L * np.sin( np.pi * t ) )[ :, None ]
	ph = np.linspace( 0, 2 * np.pi, m, endpoint=False )
	V = c[ :, None ] + rr[ :, None, None ] * (
		np.cos( ph )[ None, :, None ] * o + 1.25 * np.sin( ph )[ None, :, None ] * s
	)
	i = np.arange( n * m ).reshape( n, m )
	j = np.roll( i, -1, 1 )
	return V.reshape( -1, 3 ), np.stack(
		[ i[ :-1 ], j[ :-1 ], j[ 1: ], i[ 1: ] ], -1
	).reshape( -1, 4 ), np.stack(
		[ np.repeat( t * L * 100, m ), np.tile( ph, n ), np.full( n * m, rg.uniform() ) ], 1
	)

def shell( p, down, out, size, rg, n=22, m=30 ):
	"""A small sea shell hanging at p by its narrow end, ribbed and never twice the same: V, F, A"""
	down, out = nz( np.array( down, float ) ), nz( np.array( out, float ) )
	side = nz( np.cross( down, out ) )
	out = np.cross( side, down )
	t = np.linspace( 0, 1, n )
	wide = .30 + .16 * rg.uniform()
	lean = rg.uniform( -.16, .16 )
	r = np.sin( np.pi * t ** .66 ) ** .75 * wide
	ph = np.linspace( 0, 2 * np.pi, m, endpoint=False )
	ribs = 1 + .055 * np.sin( ph * 11 )[ None ] * ss(
		0, .3, t
	)[ :, None ] + .03 * np.sin( t * 42 )[ :, None ]
	deep = .52 + .2 * rg.uniform()
	V = p + size * (
		( down * t[ :, None ] + side * ( lean * t ** 2 )[ :, None ] )[ :, None ]
		+ ( r[ :, None ] * ribs * np.cos( ph ) )[ ..., None ] * side
		+ (
			deep * r[ :, None ] * ribs * np.sin( ph ) * np.where( np.sin( ph ) > 0, 1, .45 )
		)[ ..., None ] * out
	)
	i = np.arange( n * m ).reshape( n, m )
	j = np.roll( i, -1, 1 )
	return V.reshape( -1, 3 ), np.stack(
		[ i[ :-1 ], j[ :-1 ], j[ 1: ], i[ 1: ] ], -1
	).reshape( -1, 4 ), np.stack(
		[ np.repeat( t, m ), np.tile( ph, n ), np.full( n * m, rg.uniform() ) ], 1
	)
