"""Hair that is drawn over the head: every hair keeps to its lock's way, and the locks lie over one
another with grooves between them. Head has what every way of wearing it asks of a head: where hair grows,
how it lies, how a lock is filled.
"""

from surface import *
import hairline
import skin
from guides import Skull
from strands import Strands, rope

def lanes( d0, dK, t, bow ):
	"""Directions from each d0 to dK along the skull, pulled aside by bow on the way ( hairs, points, 3 )"""
	a = np.arccos( np.clip( ( d0 * dK ).sum( -1 ), -1, 1 ) )[ :, None, None ]
	t = t[ ..., None ]
	D = ( np.sin( ( 1 - t ) * a ) * d0[ :, None ] + np.sin( t * a ) * dK ) / np.sin( a ).clip( 1e-3 )
	return nz( D + np.sin( np.pi * np.clip( t, 0, 1 ) ) ** .9 * bow[ :, None ] )

def gather( p, m, rg, rounds=4 ):
	"""M locks among the places p ( cm ): their middles, spread evenly"""
	s = p[ rg.choice( len( p ), min( 9000, len( p ) ), replace=False ) ]
	c = s[ rg.choice( len( s ), m, replace=False ) ]
	for _ in range( rounds ):
		i = nearest( s, c )
		n = np.bincount( i, minlength=m )
		w = np.stack( [ np.bincount( i, s[ :, k ], m ) for k in range( 3 ) ], 1 )
		c = np.where( ( n > 0 )[ :, None ], w / n.clip( 1 )[ :, None ], c )
	return c

def nearest( p, c ):
	return np.concatenate(
		[ ( ( p[ a:a + 4000, None ] - c ) ** 2 ).sum( 2 ).argmin( 1 ) for a in range( 0, len( p ), 4000 ) ]
	)

class Head:
	def __init__( s, z, look, rg ):
		s.z, s.look, s.rg = z, look, rg
		s.K = K = Skull( z, look )
		V, F, P = z[ 'V' ].astype( float ), z[ 'F' ], z[ 'rest' ].astype( float )
		s.V, s.P, s.N = V, P, vnormals( V, F )
		m = np.where( z[ 'head' ] > .5, skin.scalp( P, hairline.EDGE[ look[ 'line' ] ] ), 0 )
		T = tris( F )
		w = m[ T ].min( 1 )
		s.T, w = T[ w > .16 ], w[ w > .16 ]
		e = V[ s.T ]
		s.w = w
		s.ar = np.linalg.norm(
			np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1
		) * ss( .16, .80, w )
		s.S = Strands()
		s.cords = []

	def roots( s, k, where=None ):
		"""K roots on the scalp ( where: a test of their places on the mean face ): in the posed figure,
		their normals, their places, their directions from the skull's middle
		"""
		n = k if where is None else k * 6
		i = s.rg.choice( len( s.T ), n, p=s.ar / s.ar.sum() )
		b = s.rg.dirichlet( ( 1, 1, 1 ), n )[ :, :, None ]
		t = s.T[ i ]
		Q = ( s.P[ t ] * b ).sum( 1 )
		g = slice( None ) if where is None else np.nonzero( where( Q ) )[ 0 ][ :k ]
		X, U, Q = ( s.V[ t ] * b ).sum( 1 )[ g ], nz( ( s.N[ t ] * b ).sum( 1 ) )[ g ], Q[ g ]
		return X, U, Q, nz( s.upright( X ) - s.K.C )

	def upright( s, v ):
		K = s.K
		q = ( ( v - K.K ) @ K.R + K.K - K.off ) * 100
		return np.stack( [ q[ ..., 0 ], q[ ..., 2 ], -q[ ..., 1 ] ], -1 )

	def coil(
		s, T0, U0, n=5200, tube=1.02, wind=1.18, turns=2.0, base=1.25, rise=1.55, phase=.6, twist=1.25,
		ridges=5
	):
		"""The tail twisted and wound on itself: the knot"""
		rg, K = s.rg, s.K
		e1 = nz( np.cross( ( 0, 0, 1. ) if abs( U0[ 2 ] ) < .9 else ( 0, 1., 0 ), U0 ) )
		e2 = np.cross( U0, e1 )
		m = 90
		u = np.linspace( 0, 1, m )
		f = phase + 2 * np.pi * turns * u
		R = wind * ss( -.02, .20, u ) * ( 1 - .82 * ss( .80, 1., u ) )
		z_ = base + rise * u ** 1.1 - .55 * ss( .90, 1., u )
		C = T0 + U0 * z_[ :, None ] + R[ :, None ] * (
			np.cos( f )[ :, None ] * e1 + np.sin( f )[ :, None ] * e2
		)
		C = np.concatenate( [ T0 + U0 * np.linspace( .3, base * .85, 7 )[ :, None ] + .10 * e1, C ] )
		for _ in range( 5 ):
			C[ 1:-1 ] = .25 * C[ :-2 ] + .5 * C[ 1:-1 ] + .25 * C[ 2: ]
		s0 = np.concatenate( [ [ 0 ], np.cumsum( np.linalg.norm( np.diff( C, axis=0 ), axis=1 ) ) ] )
		q = np.linspace( 0, s0[ -1 ], 84 )
		C = np.stack( [ np.interp( q, s0, C[ :, k ] ) for k in range( 3 ) ], 1 )
		from strands import frames
		T, N, B = frames( C )
		w = q / q[ -1 ]
		rt = tube * ( .90 + .10 * ss( .05, .25, w ) ) * ( 1 - .50 * ss( .78, 1., w ) )
		a = rg.uniform( 0, 2 * np.pi, n )
		d = .55 + .45 * rg.uniform( 0, 1, n ) ** .45
		ridge = 1 - .13 * abs( np.sin( ridges * a / 2 + 1. ) ) ** 6 - .05 * abs( np.sin( 11 * a / 2 ) ) ** 8
		al = a[ :, None ] + 2 * np.pi * twist * w[ None ] + .10 * np.sin(
			7 * w[ None ] + rg.uniform( 0, 6.28, ( n, 1 ) )
		)
		r = d[ :, None ] * ridge[ :, None ] * rt[ None ] * (
			1 + .035 * np.sin( w[ None ] * rg.uniform( 8, 26, ( n, 1 ) ) + rg.uniform( 0, 6.28, ( n, 1 ) ) )
		)
		go = rg.uniform( 0, 1, n ) < .02
		r = r + ( go * rg.uniform( .06, .34, n ) )[ :, None ] * np.maximum(
			0, np.sin( w[ None ] * 9 + rg.uniform( 0, 6.28, ( n, 1 ) ) )
		) ** 2
		s.S.add(
			K.pose(
				C[ None ] + ( r * np.cos( al ) )[ ..., None ] * N[ None ]
				+ ( r * np.sin( al ) )[ ..., None ] * B[ None ]
			),
			.000046 * rg.uniform( .75, 1.2, n ), .03, 0
		)
		return e1, e2

	def tie( s, T0, U0, e1, e2, h=.72, r=1.06, turns=3.2, thick=.105, kind='dark' ):
		a = np.linspace( 0, 2 * np.pi * turns, int( 80 * turns ) )
		path = T0 + U0 * (
			h + 1.55 * thick * ( a / 6.28 - turns / 2 )
		)[ :, None ] + r * ( np.cos( a )[ :, None ] * e1 + np.sin( a )[ :, None ] * e2 )
		V, F, A = rope( path, thick, lay=2.4, strands=3, seed=4 )
		s.cords.append( ( kind, s.K.pose( V ), F, A, 0 ) )

	def pin( s, a, b, r=( .24, .13 ), kind='wood' ):
		"""A carved wooden pin from a ( its head ) to b, in cm on the upright head"""
		a, b = np.asarray( a, float ), np.asarray( b, float )
		u = np.linspace( 0, 1, 70 )
		ax = nz( b - a )
		e1 = nz( np.cross( ax, ( .2, 1., .1 ) ) )
		e2 = np.cross( ax, e1 )
		L = np.linalg.norm( b - a )
		c = a + ( b - a ) * u[ :, None ] + e1 * ( .012 * L * np.sin( np.pi * u ) )[ :, None ]
		x = u * L
		rr = (
			r[ 0 ] + ( r[ 1 ] - r[ 0 ] ) * u
		) * np.minimum( 1, ( ( 1 - u ) / .05 ) ) ** .6 + .19 * np.exp( -( ( x - .45 ) / .33 ) ** 2 ) + .06 * np.exp(
			-( ( x - 1.15 ) / .12 ) ** 2
		)
		rr = rr * ss( -.05, .22, x ) + .01
		k = 20
		f = np.linspace( 0, 2 * np.pi, k, endpoint=False )
		V = c[ :, None ] + rr[ :, None, None ] * (
			np.cos( f )[ None, :, None ] * e1 + np.sin( f )[ None, :, None ] * e2
		)
		i = np.arange( 70 * k ).reshape( 70, k )
		j = np.roll( i, -1, 1 )
		s.cords.append(
			(
				kind, s.K.pose( V.reshape( -1, 3 ) ),
				np.stack( [ i[ :-1 ], j[ :-1 ], j[ 1: ], i[ 1: ] ], -1 ).reshape( -1, 4 ),
				np.stack( [ np.tile( f, 70 ), np.repeat( x, k ), 0 * np.repeat( x, k ) ], 1 ), 0
			)
		)

	def edge( s, n=1300, burn=1100, to=None, long_=1., back=.55, up=( .10, .45 ), wild=.20 ):
		"""The fine short hairs where the hair begins, and those before the ears"""
		rg, K = s.rg, s.K
		X, U, Q, d0 = s.roots( 12000 )
		e_ = skin.scalp( Q, hairline.EDGE[ s.look[ 'line' ] ], s.P[ s.z[ 'head' ] > .5 ] )
		k = np.nonzero( ( e_ < .72 ) & ~s.isburn( Q ) & ( Q[ :, 2 ] > -3 ) )[ 0 ][ :n ]
		dr = nz( to( Q[ k ], d0[ k ] ) )
		dr = K.turn( dr )
		dr = nz(
			dr - U[ k ] * ( dr * U[ k ] ).sum( 1 )[ :, None ] * .9
			+ U[ k ] * rg.uniform( *up, ( len( k ), 1 ) ) + rg.normal( 0, wild, ( len( k ), 3 ) )
		)
		t = np.linspace( 0, 1, 9 )[ None, :, None ]
		l = rg.uniform( .005, .021, ( len( k ), 1, 1 ) ) * ss( .05, .7, e_[ k ] + .35 )[ :, None, None ]
		s.S.add(
			X[ k ][ :, None ] + l * ( dr[ :, None ] * t + rg.normal( 0, .20, ( len( k ), 1, 3 ) ) * t ** 2 ),
			.000027 * rg.uniform( .7, 1.2, len( k ) ), .8, 2
		)
		# down the nape they lie the other way, whatever the long hair does: down and in toward the
		# middle, fine and soft
		r2 = np.random.default_rng( 78 )
		k = np.nonzero( ( e_ < .85 ) & ( Q[ :, 2 ] < -2 ) )[ 0 ][ :900 ]
		m = len( k )
		dr = K.turn(
			nz( np.stack( [ -.13 * Q[ k, 0 ] + r2.normal( 0, .22, m ), -1. + 0 * k, .10 + 0 * k ], 1 ) )
		)
		dr = nz(
			dr - U[ k ] * ( dr * U[ k ] ).sum( 1 )[ :, None ] + U[ k ] * r2.uniform( .03, .22, ( m, 1 ) )
		)
		l = r2.uniform( .006, .019, ( m, 1, 1 ) ) * min( long_, 1.2 )
		s.S.add(
			X[ k ][ :, None ]
			+ l * (
				dr[ :, None ] * t - U[ k ][ :, None ] * .06 * t ** 2
				+ r2.normal( 0, .10, ( m, 1, 3 ) ) * t ** 2
			),
			.000026 * r2.uniform( .7, 1.2, m ), .8, 2
		)
		X, U, Q, d0 = s.roots( burn, s.isburn )
		m = len( X )
		dr = K.turn( nz( np.stack( [ 0 * Q[ :, 0 ], -1 + 0 * Q[ :, 0 ], -back + 0 * Q[ :, 0 ] ], 1 ) ) )
		dr = nz( dr - U * ( dr * U ).sum( 1 )[ :, None ] + U * .16 + rg.normal( 0, .13, ( m, 3 ) ) )
		l = rg.uniform( .006, .017, ( m, 1, 1 ) ) * long_ * (
			.45 + .55 * ss( 1.5, 4.6, Q[ :, 1 ] )
		)[ :, None, None ]
		s.S.add(
			X[ :, None ] + l * ( dr[ :, None ] * t - U[ :, None ] * .12 * t ** 2 ),
			.000034 * rg.uniform( .7, 1.2, m ), .7, 0
		)

	def isburn( s, Q ):
		"""The short hair before the ear; what grows right over the ear's top is long and goes up with the
		rest ( with the older line, which ends 2 cm above the ear, it counted as short too )
		"""
		if s.look[ 'line' ] == 'his':
			return ( Q[ :, 1 ] < 4.7 ) & ( Q[ :, 2 ] > 2.75 ) & ( abs( Q[ :, 0 ] ) > 5.4 )
		return ( Q[ :, 1 ] < 5.3 ) & ( Q[ :, 2 ] > 1.7 ) & ( abs( Q[ :, 0 ] ) > 5.4 )
