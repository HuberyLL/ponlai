"""Hair in locks that each wave as one: it springs from the hairline, goes back over the skull or down
past the temple, and falls. A few thousand guides are grown together over the posed body and gathered in
locks, and every hair lies among the guides that stand round its root. Also bone beads on thin plaits,
plaited rows along the skull, and the short hair before the ears.
"""

from surface import *
import hairline
from groom import gather, nearest
from strands import DOWN, Strands, along, blur, plait, rope, smooth_path

# how far out from the middle the face is to stay free of hair, by height on the head ( cm )
FREE = np.array(
	[
		( -14., 3.6 ), ( -9., 4.6 ), ( -7., 5.2 ), ( -4.5, 5.8 ), ( -2., 6.2 ), ( 1., 6.4 ), ( 4., 6.3 ),
		( 6., 5.9 ), ( 8., 5.0 ), ( 9.5, 3.4 )
	]
)

def grow(
	h, sdf, rg, X, U, lead, rise, L, c0, fwd, n=36, heavy=.44, free=FREE, sway=.012, slide=1.5,
	high=( 7.2, 8.6 ), back=0., behind=None, ramp=.055, hold=0., sets=( .045, .100 ), cling=0., lid=None,
	calm=False
):
	"""Guides ( m, n, 3 ) in metres: out of the skin along `lead` ( head's frame ), lifted by `rise`, then
	down; c0: how far off the body they lie; fwd: those that fall before the shoulder; lid ( 0 to 1 each
	): those that rise no higher than they are to lie, over the skull; calm: which side of the shoulder
	it falls to draws it aside there and not before, at the ear
	"""
	K = h.K
	ld = K.turn( nz( lead ) )
	x = X
	flat = lambda N: nz( ld - N * ( ld * N ).sum( 1 )[ :, None ] + 1e-6 )
	v = nz( flat( U ) + U * rise[ :, None ] )
	ds = L / ( n - 1 )
	out = [ x ]
	f = rg.uniform( 0, 6.28, ( len( x ), 3 ) )
	sg = np.sign( h.upright( x )[ :, 0 ] )
	bias = np.where(
		fwd[ :, None ], np.stack( [ .10 * sg, -slide + 0 * sg, 0 * sg ], 1 ),
		np.stack( [ -.25 * sg, slide + 0 * sg, 0 * sg ], 1 )
	)
	for i in range( n - 1 ):
		s = i * ds
		D, N = sdf( x )
		c = c0 * ss( 0, ramp, s ) + .0018
		on = ( 1 - ss( .004, .010, D - .8 * c + .002 ) )[ :, None ]
		g = np.clip( heavy * ss( .010 + hold, .075 + hold, s ) * ds / .010, 0, .75 )[ :, None ]
		pull = DOWN + bias * on * (
			.25 + .75 * np.clip( N[ :, 2: ], 0, 1 )
		) * ( 1 - ss( -10., -7., h.upright( x )[ :, 1:2 ] ) if calm else 1. )
		pull = pull - N * np.minimum( 0, ( pull * N ).sum( 1 ) )[ :, None ] * on
		q = h.upright( x )
		ax = abs( q[ :, 0 ] )
		lack = (
			np.interp( q[ :, 1 ], free[ :, 0 ], free[ :, 1 ] ) - ax
		) * ss( 1.5, 4., q[ :, 2 ] ) * ss( .010, .035, s ) * ( 1 - ss( *high, q[ :, 1 ] ) )
		aside = K.turn(
			np.stack( [ np.where( q[ :, 0 ] == 0, sg, np.sign( q[ :, 0 ] ) ), 0 * ax, 0 * ax - back ], 1 )
		)
		v = nz(
			v * ( 1 - g ) + pull * g + flat( N ) * ( .40 * ( 1 - ss( .035, .115, s ) ) )[ :, None ]
			+ N * (
				.34 * np.clip( ( c - D ) / .008, -.12 - cling * ( 1 - ss( .06, .12, s ) ), 1.5 )
			)[ :, None ]
			+ sway * np.sin( s[ :, None ] * 30 + f ) + aside * np.clip( lack + .1, 0, 1.2 )[ :, None ] * .4
			+ (
				0 if behind is None
				else K.turn( np.array( [ [ 0, 0, -1. ] ] ) )
				* (
					.55 * np.clip( ( q[ :, 2 ] - behind ) / 2.5, 0, 1 ) * ss( *sets, s )
					* ( 1 - ss( 5., 7.5, q[ :, 1 ] ) ) * ss( -11., -8., q[ :, 1 ] )
				)[ :, None ]
			)
		)
		x = x + v * ds[ :, None ] + aside * ( np.clip( lack, 0, 1.5 ) * .0030 )[ :, None ]
		D, N = sdf( x )
		x = x + N * (
			np.maximum( 0, .8 * c - D )
			- (
				0 if lid is None
				else lid * np.maximum( 0, D - 1.06 * ( c0 * ss( 0, ramp, s + ds ) + .0018 ) )
				* ( 1 - ss( .06, .11, s ) )
			)
		)[ :, None ]
		out.append( x )
	G_ = np.stack( out, 1 )
	B = blur( G_, 2 )
	# ( smoothed at its root a hair would lie down again )
	return B if lid is None else B + ( G_ - B ) * (
		lid[ :, None ] * np.interp( np.arange( n ), ( 1, 3 ), ( 1., 0. ) )
	)[ ..., None ]

def waved( G_, Q, sdf, rg, locks, amp, lam, clump=.50, late=( .02, .17 ) ):
	"""The guides gathered into locks by where they stand, each lock drawn together toward its end and
	waving as one
	"""
	m, n = G_.shape[ :2 ]
	c = gather( Q, locks, rg )
	own = nearest( Q, c )
	cnt = np.bincount( own, minlength=locks ).clip( 1 )
	M = np.stack(
		[
			np.stack( [ np.bincount( own, G_[ :, i, k ], locks ) for k in range( 3 ) ], 1 ) / cnt[ :, None ]
			for i in range( n )
		],
		1
	)
	t = np.linspace( 0, 1, n )
	L = np.linalg.norm( np.diff( M, axis=1 ), axis=2 ).sum( 1 )
	s = t[ None ] * L[ :, None ]
	T = nz( np.gradient( M, axis=1 ) )
	_, O = sdf( M.reshape( -1, 3 ) )
	O = blur( O.reshape( M.shape ), 8 )
	O = nz( O - T * ( O * T ).sum( 2, keepdims=True ) )
	B = np.cross( T, O )
	la = rg.uniform( *lam, locks )[ :, None ]
	a = rg.uniform( *amp, locks )[ :, None ] * ss( *late, s ) * ( .75 + .45 * t )
	p, p2 = rg.uniform( 0, 6.28, ( 2, locks, 1 ) )
	jit = rg.normal( 0, .22, ( m, 1 ) )
	k = rg.normal( 1, .13, ( m, 1 ) )
	f = 2 * np.pi * ( s + .10 * s ** 2 ) / la
	off = B[ own ] * (
		np.sin( ( f + p )[ own ] + jit ) * a[ own ] * k
	)[ ..., None ] + O[ own ] * (
		.55 * np.cos( ( f * .94 + p2 )[ own ] + jit ) * a[ own ] * k
	)[ ..., None ]
	G_ = G_ + ( M[ own ] - G_ ) * ( clump * ss( .10, .90, t ) )[ None, :, None ] + off
	D, N = sdf( G_.reshape( -1, 3 ) )
	return G_ + (
		N * np.maximum( 0, .0032 - D )[ :, None ]
	).reshape( G_.shape ) * ss( 0, .12, t )[ None, :, None ]

def beaded( h, sdf, rg, G_, cords, size=1., bead=True ):
	"""A thin plait along each path of G_ ( metres ), a bone bead near its end, or ( bead='shell' ) a wound
	cord and a small shell
	"""
	import cloth
	for g in G_:
		g = smooth_path( g, 6 )
		s = along( g )
		q = np.linspace( 0, s[ -1 ], 70 )
		g = np.stack( [ np.interp( q, s, g[ :, k ] ) for k in range( 3 ) ], 1 )
		_, nn = sdf( g )
		nn = nz( smooth_path( nn, 14 ) )
		plait(
			h.S, g, nn, rg, w=.0026 * size, h=.0014 * size, rs=.00160 * size, hairs=48, r=.000050,
			lam=.0114 * size, lift=.0, step=.00085, grow=( .45, .03 ), end=.55, stray=.12
		)
		j = 63
		ax = nz( g[ j + 1 ] - g[ j - 1 ] )
		b = nz( np.cross( ax, nn[ j ] ) )
		f = np.linspace( 0, 2 * np.pi * 5, 260 )
		V, F, A = rope(
			g[ j ] + (
				ax * ( ( f / f[ -1 ] - .5 ) * .0062 )[ :, None ]
				+ nn[ j ] * ( .0024 * np.cos( f ) )[ :, None ] + b * ( .0030 * np.sin( f ) )[ :, None ]
			) * size,
			.00066 * size, lay=2.2, strands=2, seed=3
		)
		cords.append( ( 'cord2', V, F, A, 0 ) )
		V, F, A = cloth.shell(
			g[ j ] + nn[ j ] * .0034 * size + ax * .0020 * size, nz( ax + DOWN * .4 ), nn[ j ],
			.0125 * size, rg
		)
		cords.append( ( 'shell', V, F, A, 0 ) )

def sideburn( h, n=1500, seed=8, r=.000030 ):
	"""The fine short hairs before each ear, thick where the hair of the temple ends, fewer and shorter
	downward
	"""
	rg = np.random.default_rng( seed )
	z = h.z
	T = tris( z[ 'F' ] )
	c = h.P[ T ].mean( 1 )
	k = (
		abs( c[ :, 0 ] ) > 5.6
	) & ( c[ :, 1 ] > 1.2 ) & ( c[ :, 1 ] < 6.4 ) & ( c[ :, 2 ] > 1.6 ) & ( c[ :, 2 ] < 6.6 ) & (
		z[ 'head' ][ T ].min( 1 ) > .5
	)
	T, c = T[ k ], c[ k ]
	e = h.V[ T ]
	ar = np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 )
	y, d = c[ :, 1 ], c[ :, 2 ]
	mid = 4.55 - .30 * ( 5.6 - y )
	half = np.interp( y, ( 1.4, 3., 5.6 ), ( .34, .66, 1.00 ) )
	w = ar * np.exp( -( abs( d - mid ) / half ) ** 2.6 ) * ( .08 + .92 * ss( 1.4, 5.2, y ) )
	i = rg.choice( len( T ), 2 * n, p=w / w.sum() )
	b = rg.dirichlet( ( 1, 1, 1 ), 2 * n )[ :, :, None ]
	X = ( e[ i ] * b ).sum( 1 )
	U = nz( ( h.N[ T[ i ] ] * b ).sum( 1 ) )
	y = ( c[ i, 1 ] )
	v = h.K.turn(
		nz(
			np.stack( [ 0 * y, -1 + 0 * y, -.62 - .10 * ( y - 3. ) ], 1 )
			+ rg.normal( 0, .11, ( 2 * n, 3 ) )
		)
	)
	v = nz( v - U * ( v * U ).sum( 1 )[ :, None ] )
	t = np.linspace( 0, 1, 9 )[ None, :, None ]
	l = ( rg.uniform( .007, .019, 2 * n ) * ( .45 + .75 * ss( 1.6, 5.4, y ) ) )[ :, None, None ]
	back = h.K.turn( np.array( [ [ 0, 0, -1. ] ] ) )[ 0 ]
	h.S.add(
		X[ :, None ]
		+ l * ( v[ :, None ] * t + U[ :, None ] * ( .16 * t - .13 * t ** 2 ) + back * .22 * t ** 2 ),
		r * rg.uniform( .65, 1.2, 2 * n ), .75, 0
	)

FREEC = np.array(
	[
		( -14., 3.2 ), ( -9., 4.6 ), ( -7., 5.3 ), ( -4.5, 5.9 ), ( -2., 6.25 ), ( 1., 6.4 ), ( 4., 6.0 ),
		( 6., 5.2 ), ( 7.5, 4.2 ), ( 9., 2.6 ), ( 10., .8 )
	]
)

def rows( h, rg, n=15, reach=.50, w=.215, far=47., half=.575 ):
	"""Thin plaits from the brow's hairline back over the crown, the hair between them drawn into them from
	both sides; returns where they end ( the upright head, cm ) with the way they go there
	"""
	line_ = hairline.LINE[ h.look[ 'line' ] ]
	hl = curve( np.concatenate( [ ( line_ * ( -1, 1, 1 ) )[ :0:-1 ], line_ ] ), 400 )
	s = along( hl )
	s = s / s[ -1 ] * 2 - 1
	sc = h.K.sc
	S = Strands()
	ends, at_ = [], lambda u: np.array( [ np.interp( u, s, hl[ :, c ] ) for c in range( 3 ) ] )

	def to( u ):
		v = u / reach
		a = np.radians( np.sign( v ) * ( 5 + far * abs( v ) ** .95 ) )
		return np.array( [ 7.4 * np.sin( a ), 5 + 8.8 * np.cos( a ), -3.3 - .5 * abs( v ) ] )

	for k in range( n ):
		u = ( k - ( n - 1 ) / 2 ) / ( ( n - 1 ) / 2 ) * reach
		P, U = sc.way(
			at_( u ), to( u ) + rg.normal( 0, .15, 3 ), 90,
			bow=( -.030 * np.sign( u ) * ( 1 - abs( u ) ), .11 * ( 1 - abs( u ) ), .03 )
		)
		s_ = along( P )
		a = np.searchsorted( s_, 2.3 )
		ph = plait(
			S, P[ a: ], U[ a: ], rg, w=w * rg.uniform( .90, 1.10 ), h=.115, rs=.142, hairs=84,
			lam=.98 * rg.uniform( .92, 1.08 ), stray=.10, grow=( .25, 2.4 )
		)
		ends.append( ( ph[ -1 ], nz( ph[ -1 ] - ph[ -6 ] ), U[ -1 ] ) )
		T_ = nz( np.gradient( P, axis=0 ) )
		B_ = np.cross( T_, U )
		m = int( 5200 * max( 1., half / .575 ) )
		i0 = 80 * rg.uniform( 0, 1, m ) ** 1.25
		sd = rg.choice( [ -1., 1. ], m )
		wide = half * rg.uniform( 0, 1, m ) ** .75
		t = np.linspace( 0, 1, 11 )
		span = np.interp( i0, ( 0, 26 ), ( 34, 9 ) )
		i1 = np.minimum( i0[ :, None ] + span[ :, None ] * t[ None ], 88.9 )
		f_ = i1.astype( int )
		v = ( i1 - f_ )[ ..., None ]
		at = lambda A: A[ f_ ] * ( 1 - v ) + A[ f_ + 1 ] * v
		back_ = -.45 * rg.uniform( 0, 1, m ) ** 2.2 * ( i0 < 3 )
		q_ = ss( 1.2, 4.6, np.interp( i1, np.arange( len( s_ ) ), s_ ) )
		gone = np.where( q_[ :, :1 ] < .95, ( q_ - q_[ :, :1 ] ) / ( 1 - q_[ :, :1 ] ).clip( .05 ), t )
		S.add(
			at( P ) + at( T_ ) * back_[ :, None, None ] * ( 1 - t )[ None, :, None ]
			+ at( B_ ) * ( ( sd * wide )[ :, None ] * ( 1 - .86 * gone ) )[ ..., None ]
			+ at( U )
			* ( .004 + .11 * t ** 1.6 + rg.uniform( 0, .030, ( m, 1 ) ) * np.sin( np.pi * t ) )[ ..., None ],
			.0034 * rg.uniform( .6, 1.15, m ), .25, 0
		)
	P, R, nn, kd = S.out()
	h.S.P.append( h.K.pose( P ).astype( np.float32 ) )
	h.S.R.append( R * .01 )
	h.S.n.append( nn )
	h.S.k.append( kd )
	return ends, at_, to, sc
