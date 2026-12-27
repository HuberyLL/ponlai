"""Loose locks that frame a face, and the small flowers worn in the hair. Ways over the head are curves of
directions from the skull's middle, so that hair from the brow goes round the side of the head and never
over its top.
"""

from surface import *
from strands import along, clear_of, frames, smooth_path

def bez( a, b, c, d, t ):
	"""Directions along a cubic from a to d, pulled toward b and c ( hairs, points, 3 )"""
	t = t[ ..., None ]
	s = 1 - t
	return nz(
		s ** 3 * a[ :, None ] + 3 * s * s * t * b[ :, None ] + 3 * s * t * t * c[ :, None ]
		+ t ** 3 * d[ :, None ]
	)

def flower( p, out, up, size, rg, petals=5, wide=.50, cup=.55 ):
	"""A small flower of round petals that lie over one another: V, F, A ( along the petal, across it, its
	own number ); cm
	"""
	out = nz( np.array( out, float ) )
	e1 = nz( np.array( up, float ) - out * ( np.array( up, float ) @ out ) )
	e2 = np.cross( out, e1 )
	nu, nv = 18, 13
	V, F, A = [], [], []
	u, v = np.linspace( 0, 1, nu )[ :, None ], np.linspace( -1, 1, nv )[ None ]
	a0 = rg.uniform( 0, 6.28 )
	for i in range( petals ):
		a = a0 + 2 * np.pi * i / petals + rg.normal( 0, .05 )
		r, s = np.cos( a ) * e1 + np.sin( a ) * e2, -np.sin( a ) * e1 + np.cos( a ) * e2
		L = size * .5 * rg.uniform( .93, 1.06 )
		th = cup * rg.uniform( .85, 1.15 ) * ( 1.35 - 2.05 * u )
		du = 1 / ( nu - 1 )
		R, Z = np.cumsum( np.cos( th ) * du, 0 ) - np.cos( th[ 0 ] ) * du, np.cumsum(
			np.sin( th ) * du, 0
		) - np.sin( th[ 0 ] ) * du
		w = wide * np.sin( np.pi * np.clip( .05 + .90 * u ** .80, 0, 1 ) ) ** .72
		notch = 1 - .09 * np.exp( -( v / .30 ) ** 2 ) * ss( .82, 1., u )
		x, y = L * R * notch + 0 * v, L * w * v
		h = L * (
			Z + .15 * v ** 2 * ( .35 + .65 * u ) * ( 1 - .6 * u ) + .035 * v
			+ .018 * u ** 2 * np.sin( 7 * v + rg.uniform( 0, 6.28 ) ) + .05 * rg.normal() * u * v
		)
		V.append( p + ( x + .07 * L )[ ..., None ] * r + y[ ..., None ] * s + h[ ..., None ] * out )
		j = np.arange( nu * nv ).reshape( nu, nv ) + i * nu * nv
		F.append(
			np.stack( [ j[ :-1, :-1 ], j[ :-1, 1: ], j[ 1:, 1: ], j[ 1:, :-1 ] ], -1 ).reshape( -1, 4 )
		)
		A.append(
			np.stack(
				[
					np.broadcast_to( u, x.shape ), np.broadcast_to( v, x.shape ),
					np.full( x.shape, rg.uniform() )
				],
				-1
			).reshape( -1, 3 )
		)
	return np.concatenate( [ q.reshape( -1, 3 ) for q in V ] ), np.concatenate( F ), np.concatenate( A )

def ball( c, r, k=8 ):
	a, b = np.linspace( 0, np.pi, k ), np.linspace( 0, 2 * np.pi, 2 * k, endpoint=False )
	V = c + r * np.stack(
		[
			np.outer( np.sin( a ), np.cos( b ) ), np.outer( np.cos( a ), np.ones( 2 * k ) ),
			np.outer( np.sin( a ), np.sin( b ) )
		],
		-1
	).reshape( -1, 3 )
	i = np.arange( 2 * k * k ).reshape( k, 2 * k )
	j = np.roll( i, -1, 1 )
	return V, np.stack( [ i[ :-1 ], i[ 1: ], j[ 1: ], j[ :-1 ] ], -1 ).reshape( -1, 4 )

def stamens( p, out, up, size, rg, n=11 ):
	"""The threads in a flower's middle with their yellow tips: A ( 0 thread, 1 tip )"""
	out = nz( np.array( out, float ) )
	e1 = nz( np.array( up, float ) - out * ( np.array( up, float ) @ out ) )
	e2 = np.cross( out, e1 )
	V, F, A, o = [], [], [], 0
	for i in range( n ):
		a, q = 2 * np.pi * i / n + rg.normal( 0, .2 ), rg.uniform( .25, 1. )
		d = nz( out + ( np.cos( a ) * e1 + np.sin( a ) * e2 ) * .62 * q )
		l = size * .5 * rg.uniform( .30, .42 )
		g = p + d * np.linspace( 0, l, 5 )[ :, None ]
		s1 = nz( np.cross( d, e1 + .1 * e2 ) )
		s2 = np.cross( d, s1 )
		f = np.linspace( 0, 2 * np.pi, 5, endpoint=False )
		v = (
			g[ :, None ]
			+ size * .006 * ( np.cos( f )[ None, :, None ] * s1 + np.sin( f )[ None, :, None ] * s2 )
		).reshape( -1, 3 )
		j = np.arange( 25 ).reshape( 5, 5 )
		k = np.roll( j, -1, 1 )
		for v_, f_, tip in (
			( v, np.stack( [ j[ :-1 ], k[ :-1 ], k[ 1: ], j[ 1: ] ], -1 ).reshape( -1, 4 ), 0. ),
			( *ball( g[ -1 ], size * .021, 6 ), 1. )
		):
			V.append( v_ )
			F.append( f_ + o )
			A.append( np.tile( ( tip, rg.uniform(), 0. ), ( len( v_ ), 1 ) ) )
			o += len( v_ )
	return np.concatenate( V ), np.concatenate( F ), np.concatenate( A )

def bud( p, out, size, rg ):
	"""A closed flower: a drop with the turned edges of its petals"""
	out = nz( np.array( out, float ) )
	e1 = nz( np.cross( out, ( .3, 1., .2 ) ) )
	e2 = np.cross( out, e1 )
	n, m = 16, 20
	u, f = np.linspace( 0, 1, n )[ :, None ], np.linspace( 0, 2 * np.pi, m, endpoint=False )[ None ]
	r = size * .30 * np.sin( np.pi * ( .06 + .94 * u ) ** .80 ).clip( 0 ) ** .8 * (
		1 + .07 * np.cos( 3 * ( f + 2.6 * u ) )
	)
	V = p + ( u * size )[ ..., None ] * out + ( r * np.cos( f ) )[ ..., None ] * e1 + (
		r * np.sin( f )
	)[ ..., None ] * e2
	i = np.arange( n * m ).reshape( n, m )
	j = np.roll( i, -1, 1 )
	return V.reshape( -1, 3 ), np.stack(
		[ i[ :-1 ], j[ :-1 ], j[ 1: ], i[ 1: ] ], -1
	).reshape( -1, 4 ), np.stack(
		[
			np.broadcast_to( u, r.shape ), np.broadcast_to( np.cos( 3 * ( f + 2.6 * u ) ), r.shape ),
			np.full( r.shape, rg.uniform() )
		],
		-1
	).reshape( -1, 3 )

# the locks beside the face: half width ( cm ), how many hairs, length below the jaw ( m ), where along
# the hairline they leave the hair ( 0 at the parting, 1 before the ear ), how far out from the head's
# side and ahead of it they hang ( cm )
SIDES = (
	( .82, 330, .135, .46, .10, .25 ), ( .46, 170, .205, .74, .30, -.75 ), ( .42, 48, .050, .34, .02, .75 ),
	( .26, 14, .010, .22, -.15, 1.15 )
)

# a light fringe: thin strands from beside the parting that fall over the forehead's corner, past the
# brow's end and down before the cheekbone: ( places on the mean face with how far off the skin, cm ),
# half width ( cm ), hairs, how far they hang on ( m )
# 1: a few short hairs loose at the temple ( from the parting over the bare forehead they were two feelers
# ); 3: a lock from the parting over the forehead's side, past the brow's end and down the cheek; 4: a
# thinner one within it
FRINGE = (
	(
		(
			( .55, 10.35, .30 ), ( 1.9, 9.9, .75 ), ( 3.5, 8.7, .80 ), ( 4.9, 6.9, .62 ), ( 5.8, 4.6, .50 ),
			( 6.25, 2.0, .45 )
		),
		.36, 46, .062
	),
	(
		(
			( 3.2, 9.75, .30 ), ( 4.55, 8.8, .75 ), ( 5.65, 7.2, .80 ), ( 6.35, 5.0, .62 ),
			( 6.75, 2.7, .50 )
		),
		.26, 24, .030
	),
	(
		(
			( .60, 10.3, .30 ), ( 2.4, 10.0, .85 ), ( 4.3, 8.7, .95 ), ( 5.7, 6.6, .75 ), ( 6.5, 4.0, .60 ),
			( 6.7, 1.0, .60 )
		),
		.42, 60, .090
	),
	(
		(
			( .55, 10.35, .30 ), ( 1.7, 10.0, .85 ), ( 3.0, 9.0, .95 ), ( 4.2, 7.4, .85 ),
			( 5.1, 5.4, .65 ), ( 5.75, 3.2, .50 ), ( 6.0, .8, .45 ), ( 5.75, -1.8, .45 )
		),
		.40, 190, .070
	),
	(
		(
			( .50, 10.40, .30 ), ( 1.4, 9.95, .80 ), ( 2.5, 9.0, .90 ), ( 3.6, 7.6, .80 ),
			( 4.5, 6.0, .60 ), ( 5.1, 4.2, .50 ), ( 5.35, 2.4, .45 )
		),
		.20, 60, .022
	)
)

def fringe( h, sdf, rg, sg, places, wide, m, long_, tufts=5 ):
	K = h.K
	k_ = np.nonzero( h.P[ :, 2 ] > 2. )[ 0 ]
	g = []
	if places[ 0 ][ 0 ] > 2.:
		aside, down, long_ = rg.uniform( -.35, .25 ), rg.uniform( -.5, .5 ), long_ * rg.uniform( .5, 1.8 )
		# loose at a temple: no two alike
		places = [ ( x + aside * ( y < 9.5 ), y + down, o ) for x, y, o in places ]
	for x, y, o in places:
		x = x + rg.uniform( -.12, .12 ) * ( y < 9.5 )
		e_ = ( ( h.P[ k_, :2 ] - ( sg * x, y ) ) ** 2 ).sum( 1 )
		c_ = np.nonzero( e_ < e_.min() + .05 )[ 0 ]
		p = h.upright( h.V[ k_[ c_[ h.P[ k_[ c_ ], 2 ].argmax() ] ] ][ None ] )[ 0 ]
		g.append( p + nz( p - K.C ) * o )
	g = K.pose( np.array( g ) )
	X_ = K.turn( np.array( [ [ sg, 0, 0 ] ] ) )[ 0 ]
	s = np.linspace( 0, 1, 5 )[ 1:, None ]
	g = curve(
		np.concatenate(
			[
				g,
				g[ -1 ] + np.array( [ 0, 0, -1. ] ) * s * long_
				+ X_ * ( .05 * np.sin( np.pi * s ) - .10 * s ** 2 ) * long_
			]
		),
		90
	)
	g = clear_of( g, sdf, .0030, 40, 2 )
	g = clear_of(
		np.concatenate( [ g[ :1 ], smooth_path( g, 90 )[ 1: ] ] ), sdf, .0026, 6, 3
	)
	l = along( g )
	q = np.linspace( 0, l[ -1 ], 56 )
	g = np.stack( [ np.interp( q, l, g[ :, k ] ) for k in range( 3 ) ], 1 )
	T, N, B = frames( g )
	# drawn even: where the brow turns into the temple it had a corner
	u = q / q[ -1 ]
	w = .01 * wide * ( .45 + .75 * ss( 0, .5, u ) ) * ( 1 - .35 * ss( .7, 1., u ) )
	tufts = max( 3, min( tufts, m // 5 ) )
	c = rg.normal( 0, .75, ( tufts, 2 ) )
	own = rg.integers( 0, tufts, m )
	r_ = rg.normal( 0, 1, ( m, 2 ) )
	end = rg.uniform( .72, 1., tufts )[ own ] * rg.uniform( .82, 1., m )
	t = np.linspace( 0, 1, 40 )[ None ] * end[ :, None ]
	x = t * 55
	i = np.minimum( x.astype( int ), 54 )
	v = ( x - i )[ ..., None ]
	pick = lambda A: A[ i ] * ( 1 - v ) + A[ i + 1 ] * v
	W = np.interp( t, u, w )
	p_ = rg.uniform( 0, 6.28, ( 2, tufts ) )[ :, own, None ]
	a, b = [
		( c[ own, j ][ :, None ] * ( .5 + ss( .1, .9, t ) ) + r_[ :, j:j + 1 ] * .30 ) * W
		+ .0012 * np.sin( t * 9 + p_[ j ] ) * ss( .2, .7, t )
		for j in ( 0, 1 )
	]
	H = pick( g ) + a[ ..., None ] * pick( N ) + b[ ..., None ] * pick( B )
	D, G = sdf( H.reshape( -1, 3 ) )
	H = H + (
		G * np.maximum( 0, .0016 - D )[ :, None ]
	).reshape( H.shape ) * ss( .04, .16, t )[ ..., None ]
	h.S.add( H, .000035 * rg.uniform( .7, 1.2, m ), .60, 0 )
