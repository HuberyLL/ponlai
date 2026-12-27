"""The form of the neck, from beneath the jaw to the collarbones, once for the man and once for the woman,
on the points of the one figure ( whole.py ). Its lower part is the neck of the base body, which a
sculptor made with its muscles and bones; toward the jaw it goes over into the scanned head.

A person's own neck is this one, carried along by how the jaw above it and the body below it differ from
those it was made on: nothing is cut, and nothing is solved for one person alone.
"""

from scan import *
import whole

# where the neck begins, on the mean face ( how far ahead, height, cm ): below the jaw's edge, beneath the
# ear, under the back of the skull. Above it the head is the person's own to the last point
LINE = np.array(
	[
		( -10., -3.9 ), ( -7.5, -4.1 ), ( -5., -4.2 ), ( -3., -3.9 ), ( -1.5, -3.9 ), ( 0., -5.4 ),
		( 1.5, -6.6 ), ( 3., -7.4 ), ( 5., -8.5 ), ( 7., -9.2 ), ( 9.5, -9.6 )
	]
)

def under( R ):
	return R[ :, 1 ] - np.interp( R[ :, 2 ], LINE[ :, 0 ], LINE[ :, 1 ] )

def cot( X, F ):
	"""I, j, weight of the surface's own Laplacian ( each quad as the mean of its two ways to be split ),
	and the area each point stands for
	"""
	q = F[ F[ :, 3 ] >= 0 ]
	T = np.concatenate(
		[ q[ :, [ 0, 1, 2 ] ], q[ :, [ 0, 2, 3 ] ], q[ :, [ 0, 1, 3 ] ], q[ :, [ 1, 2, 3 ] ] ]
	)
	t = F[ F[ :, 3 ] < 0 ][ :, :3 ]
	T = np.concatenate( [ T, t, t ] )
	I, J, K = [], [], []
	A = np.zeros( len( X ) )
	for a, b, c in ( ( 0, 1, 2 ), ( 1, 2, 0 ), ( 2, 0, 1 ) ):
		u, v = X[ T[ :, a ] ] - X[ T[ :, c ] ], X[ T[ :, b ] ] - X[ T[ :, c ] ]
		s = np.linalg.norm( np.cross( u, v ), axis=1 ).clip( 1e-12 )
		w = np.clip( ( u * v ).sum( 1 ) / s, -.2, 8. ) * .25
		I += [ T[ :, a ], T[ :, b ] ]
		J += [ T[ :, b ], T[ :, a ] ]
		K += [ w, w ]
		A += np.bincount( T[ :, c ], s / 12, len( X ) )
	return np.concatenate( I ), np.concatenate( J ), np.concatenate( K ), A

class Follow:
	"""How the free points of a coarse mesh move when the others do, as smoothly as a surface can (
	biharmonic ): one fixed matrix
	"""

	def __init__( s, X, F, free ):
		q = np.where( F >= 0, F, F[ :, :1 ] )
		near = free.copy()
		for _ in range( 3 ):
			near[ np.unique( q[ near[ q ].any( 1 ) ] ) ] = True
		u = np.nonzero( near )[ 0 ]
		m = np.full( len( X ), -1 )
		m[ u ] = np.arange( len( u ) )
		k = near[ q ].all( 1 )
		f = np.where( F[ k ] >= 0, m[ F[ k ] ], -1 )
		g = m[ q[ k ] ]
		i, j, w, A = cot( X[ u ], f )
		n = len( u )
		L = np.zeros( ( n, n ) )
		np.add.at( L, ( i, j ), w )
		L[ np.arange( n ), np.arange( n ) ] -= L.sum( 1 )
		fr = free[ u ]
		at = np.zeros( n, bool )
		at[ np.unique( g[ fr[ g ].any( 1 ) ] ) ] = True
		M = L[ at ] / np.sqrt( A[ at ] )[ :, None ]
		# the equation holds at the free points and at those that touch them
		Q = M.T @ M
		s.P, s.free, s.held = -np.linalg.solve(
			Q[ np.ix_( fr, fr ) ], Q[ np.ix_( fr, ~fr ) ]
		), u[ fr ], u[ ~fr ]

	def __call__( s, D ):
		D = D.copy()
		D[ s.free ] = s.P @ D[ s.held ]
		return D

def finer( D, F, n=2 ):
	for _ in range( n ):
		D, F = catmull( D, F )
	return D

def spread( D, F, known, want, n=10 ):
	"""What the coarse motion misses at the points that are known, let die away over the next n rows of the
	others
	"""
	E = np.where( known[ :, None ], want - D, 0. )
	i, j, _ = whole.edges( F )
	i, j = np.concatenate( [ i, j ] ), np.concatenate( [ j, i ] )
	m = np.bincount( i, minlength=len( D ) ).clip( 1 )[ :, None ]
	E0 = E.copy()
	for _ in range( n ):
		E = np.where(
			known[ :, None ], E0,
			.92 * np.stack( [ np.bincount( i, E[ j, c ], len( D ) ) for c in range( 3 ) ], 1 ) / m
		)
	return D + E

def onto( Z, n, B, FB, far=.05 ):
	"""How far each point lies from the surface B along n, outward or inward, whichever is nearer"""
	T = Tree( B, tris( FB ) )
	a, ia = T.trace( Z - n * 1e-5, n, far )
	b, ib = T.trace( Z + n * 1e-5, -n, far )
	a, b = np.where( ia < 0, 9, a ), np.where( ib < 0, 9, b )
	s = np.where( a < b, a, -b )
	return np.where( abs( s ) > 1, 0, s )

def evened( h, F, n ):
	"""A height over the surface, drawn smooth along it"""
	return smooth(
		np.repeat( h[ :, None ], 3, 1 ), F,
		(
			smooth(
				np.repeat( ( abs( h )[ :, None ] > 1e-7 ) * 1., 3, 1 ), F, np.ones( len( h ) ), 4, .5
			)[ :, 0 ] > 1e-4
		) * 1.,
		n, .6
	)[ :, 0 ]

def eased( V, F, f, off, wide=130 ):
	"""The corner in which the neck stands on the shoulders and the back, filled into a longer curve: only
	hollows are filled, and none in front, where the collarbones are
	"""
	n = len( f )
	z = V[ :, 2 ]
	yc = np.interp( z, ( off[ 2 ] - .19, off[ 2 ] - .06 ), ( .012, -.022 ) )
	a = np.degrees( np.arctan2( abs( V[ :, 0 ] ), -( V[ :, 1 ] - yc ) ) )
	m = ss( 62., 92., a ) * ss( off[ 2 ] - .215, off[ 2 ] - .175, z ) * (
		1 - ss( .085, .125, abs( V[ :, 0 ] ) )
	)
	m[ :n ] *= ss( .0, -2.2, f )
	m *= 1 - ( 1 - ss( .006, .030, abs( V[ :, 0 ] ) ) ) * ( 1 - ss( off[ 2 ] - .15, off[ 2 ] - .115, z ) )
	k = m > 0
	S = smooth(
		V, F, ( k | ( z > off[ 2 ] - .24 ) & ( z < off[ 2 ] + .03 ) & ( abs( V[ :, 0 ] ) < .16 ) ) * 1.,
		wide, .8
	)
	N = vnormals( V, F )
	h = ( ( S - V ) * N ).sum( 1 )
	# softly from filled to left alone: a sharp edge there caught the light
	h = np.minimum( .5 * ( h + np.sqrt( h ** 2 + .0012 ** 2 ) ) - .0002, .008 ) * m
	return V + N * evened( h, F, 30 )[ :, None ]

def make( sex ):
	"""The neck ( sex 'm' or 'f' ) on the mean head and on the sex's own body: DATAneck-<sex>.npz"""
	import base
	import figure
	p = dict( base.BODY[ dict( m='man', f='woman' )[ sex ] ], fat=0. )
	w = np.load( whole.FILE )
	H0 = whole.headfaces()
	R0 = data()[ 'V' ].astype( float )[ :14062 ]
	R, H = R0, H0
	for _ in range( 2 ):
		R, H = catmull( R, H )
	B, _ = figure.flesh( p )
	FB, off = np.load( DATA + 'body-male.npz' )[ 'L2' ], figure.head_at( p )
	X0, X = figure.place( R0, off ), figure.place( R, off )
	f0, f = under( R0 ), under( R )
	ring, rim, ring0, rim0 = ( w[ k ] for k in ( 'ring', 'rim', 'ring0', 'rim0' ) )
	# the scan's neck slid along itself until its open edge lies on the body's ring, then laid onto the
	# body's own neck, less and less toward the jaw
	free = f0 < 0
	free[ ring0 ] = False
	D = np.zeros_like( X0 )
	D[ ring0 ] = B[ rim0 ] - X0[ ring0 ]
	d = finer( Follow( X0, H0, free )( D ), H0 )
	known = f >= 0
	known[ ring ] = True
	want = np.zeros_like( X )
	want[ ring ] = B[ rim ] - X[ ring ]
	Z = X + spread( d, H, known, want )
	Z[ ring ] = B[ rim ]
	Z[ f >= 0 ] = X[ f >= 0 ]
	n = nz( smooth( vnormals( Z, H ), H, ( f < .5 ) * 1., 30, .5 ) )
	k = np.nonzero( f < 0 )[ 0 ]
	s = np.zeros( len( Z ) )
	s[ k ] = onto( Z[ k ], n[ k ], B, FB )
	s = s * ( 1 - ss( -4.2, 0., f ) )
	s = np.where( ss( -6., -7.5, f ) * 0 + ( f < 0 ), .5 * s + .5 * evened( s, H, 6 ), s )
	Z = Z + n * s[ :, None ]
	Z[ ring ] = B[ rim ]
	V = np.concatenate( [ Z, B[ w[ 'body' ] ] ] )
	F = w[ 'F' ]
	V = eased( V, F, f, off )
	Z = V[ :len( Z ) ]
	N = vnormals( V, F )
	# drawn smooth: where two parts of a line are equally near, its strength would jump
	up = np.stack(
		[
			evened( rises( V, N, sex, { q: float( q == k_ ) for q in FORM[ sex ] } ), F, 9 )
			for k_ in FORM[ sex ]
		],
		1
	).astype( np.float32 )
	# how much of a change in the neck's girth a point takes: all of it in the middle, none at the jaw and
	# none where the neck spreads into the shoulders; the neck's middle line is straight and leans forward
	z = Z[ :, 2 ]
	low = B[ rim, 2 ].max()
	hs = np.linspace( low + .004, low + .034, 12 )
	at = [ Z[ ( abs( Z[ :, 0 ] ) < .02 ) & ( f < 0 ) & ( abs( z - h ) < .004 ), 1 ] for h in hs ]
	lean = np.polyfit( hs, [ ( y.min() + y.max() ) / 2 for y in at ], 1 )
	mid = np.polyval( lean, V[ :, 2 ] )
	r = np.hypot( V[ :, 0 ], .9 * ( V[ :, 1 ] - mid ) )
	ax = nz( np.array( [ 0, lean[ 0 ], 1. ] ) )
	up_ = ( V - B[ rim ].mean( 0 ) ) @ ax
	girth = ss( -.034, .040, up_ ) * ( 1 - ss( .058, .100, r ) )
	girth[ :len( Z ) ] *= ss( .2, -2.4 - 1.8 * ss( -.01, .04, Z[ :, 1 ] - mid[ :len( Z ) ] ), f )
	# and of lower shoulders beside the neck, which make it read longer
	fall = np.exp(
		-( ( abs( V[ :, 0 ] ) - .072 ) / .036 ) ** 2 - ( ( V[ :, 1 ] - .014 ) / .048 ) ** 2
	) * ss( off[ 2 ] - .27, off[ 2 ] - .20, V[ :, 2 ] )
	fall[ :len( Z ) ] *= ss( .3, -3.2, f )
	fo = Follow(
		np.concatenate( [ Z[ :14062 ], B[ w[ 'body0' ] ] ] ), w[ 'F0' ].astype( np.int64 ),
		np.concatenate( [ free, np.zeros( len( w[ 'body0' ] ), bool ) ] )
	)
	# how much of the head's turn each point takes, for everybody: the whole of it down to the jaw's edge,
	# none from the ring down, between them as smoothly as a surface can
	q = np.zeros( ( 14062 + len( w[ 'body0' ] ), 3 ) )
	q[ :14062 ][ f0 >= 0 ] = 1
	q = fo( q )[ :14062 ]
	q = spread( finer( q, H0 ), H, known, np.repeat( ( f >= 0 )[ :, None ] * 1., 3, 1 ) )[ :, 0 ]
	turn = np.zeros( len( V ) )
	turn[ :len( Z ) ] = np.clip( np.where( f >= 0, 1, q ), 0, 1 )
	np.savez(
		DATA + f'neck-{sex}.npz', Z=Z, turn=turn, ease=V[ len( Z ): ] - B[ w[ 'body' ] ], rim=B[ rim ],
		rim0=B[ rim0 ], B0=B[ w[ 'body0' ] ], X=X, f=f, up=up, names=np.array( list( FORM[ sex ] ) ),
		girth=girth, fall=fall, mid=mid, lean=lean, P=fo.P, free=fo.free, held=fo.held, off=off
	)
	print(
		sex, 'neck: raised at most, mm', ( up.sum( 1 ).max() * 1e3 ).round( 1 ), 'lowered',
		( up.sum( 1 ).min() * 1e3 ).round( 1 ), '; half breadth at its narrowest, mm',
		(
			min(
				abs( Z[ ( abs( Z[ :, 2 ] - h ) < .003 ) & ( f < 0 ), 0 ] ).max()
				for h in np.linspace( off[ 2 ] - .13, off[ 2 ] - .07, 25 )
			) * 1e3
		).round( 1 )
	)

def narrowest( P, off ):
	"""Half the neck's breadth where it is thinnest, seen from the front, in metres"""
	k = ( P[ :, 2 ] > off[ 2 ] - .13 ) & ( P[ :, 2 ] < off[ 2 ] - .06 ) & ( abs( P[ :, 0 ] ) < .075 )
	q = P[ k ]
	return min(
		abs( q[ abs( q[ :, 2 ] - h ) < .002, 0 ] ).max()
		for h in np.linspace( off[ 2 ] - .125, off[ 2 ] - .065, 31 )
	)

def tucked( P, off, much=1., corner=-4.2, tall=3.4 ):
	"""What lies below the jaw's corner drawn in to the neck. The scans' own neck reaches up there and is
	broader than ours: from the front it stood out beneath the jaw's edge like a lump, and the outline
	had a step. From the corner down the breadth now narrows without a stop until it is the neck's; the
	face before it and the nape behind stay. Heights and lengths in cm on the face
	"""
	k = np.nonzero(
		( P[ :, 2 ] > off[ 2 ] - .13 ) & ( P[ :, 2 ] < off[ 2 ] - .03 ) & ( abs( P[ :, 0 ] ) < .09 )
	)[ 0 ]
	q = ( P[ k ] - off ) * 100
	X, y, z = abs( q[ :, 0 ] ), q[ :, 2 ], -q[ :, 1 ]
	ys = np.linspace( -10., -3.4, 67 )
	side = ( z > -1.5 ) & ( z < 4. ) & ( X < 7.5 )
	b = np.array( [ X[ side & ( abs( y - h ) < .16 ) ].max() for h in ys ] )
	b = np.convolve( np.pad( b, 2, 'edge' ), ( .1, .2, .4, .2, .1 ), 'valid' )
	at = b[ ys < -6.5 ].argmin()
	a = np.interp( corner, ys, b )
	u = np.clip( ( corner - ys ) / tall, 0, 1 )
	t = b[ at ] + ( a - b[ at ] ) * ( 1 - u ) ** 2
	r = np.where( ( ys < corner ) & ( np.arange( len( ys ) ) > at ), np.minimum( 1, t / b ), 1. )
	for _ in range( 6 ):
		r[ 1:-1 ] = .25 * r[ :-2 ] + .5 * r[ 1:-1 ] + .25 * r[ 2: ]
	w = ss( -4.5, -1., z ) * ( 1 - ss( 3.2, 5.8, z ) )
	P = P.copy()
	P[ k, 0 ] *= 1 + much * w * ( np.interp( y, ys, r ) - 1 )
	return P

class Neck:
	"""A person put together: `it( H, B )` takes the head's points and the body's ( metres, unmoved, in the
	order of whole.py ) and gives all of them, the neck between carried along
	"""

	def __init__( s, sex ):
		s.n = dict( np.load( DATA + f'neck-{sex}.npz' ) )
		s.w = dict( np.load( whole.FILE ) )
		s.H, s.sex = whole.headfaces(), sex
		s.H2 = s.H
		s.H2 = s.w[ 'F' ][ :len( s.H ) * 16 ]

	def __call__( s, H, B, girth=1., much=None, slope=0. ):
		n, w = s.n, s.w
		b = B[ w[ 'body' ] ]
		D = np.concatenate( [ H[ :14062 ] - n[ 'Z' ][ :14062 ], B[ w[ 'body0' ] ] - n[ 'B0' ] ] )
		D[ w[ 'ring0' ] ] = B[ w[ 'rim0' ] ] - n[ 'rim0' ]
		D[ n[ 'free' ] ] = n[ 'P' ] @ D[ n[ 'held' ] ]
		d = finer( D[ :14062 ], s.H )
		known = n[ 'f' ] >= 0
		want = H - n[ 'Z' ]
		known[ w[ 'ring' ] ] = True
		want[ w[ 'ring' ] ] = B[ w[ 'rim' ] ] - n[ 'rim' ]
		d = spread( d, s.H2, known, want )
		Z = np.where( known[ :, None ], n[ 'Z' ] + want, n[ 'Z' ] + d )
		V = np.concatenate( [ Z, b + n[ 'ease' ] ] )
		g = n[ 'girth' ] * ( girth - 1 )
		y = V[ :, 1 ] - n[ 'mid' ]
		V += np.stack(
			[ g * V[ :, 0 ], g * ( .55 - .30 * np.tanh( y / .02 ) ) * y, -.01 * slope * n[ 'fall' ] ], 1
		)
		k = np.array( [ ( much or {} ).get( str( q ), 1. ) for q in n[ 'names' ] ] )
		return V + vnormals( V, w[ 'F' ] ) * ( n[ 'up' ] @ k )[ :, None ]

	def rest( s, R, b ):
		"""The places the skin is painted by: the average face on the head, the unmoved body below, the
		neck between as it was made
		"""
		return np.where( ( s.n[ 'f' ] >= 0 )[ :, None ], R, b )

# --- what lies under the skin there, as lines on the base bodies ( cm: x outward, y back, z up; each line
# is laid onto the skin ). Read off the sculptor's own relief, which is right in place but
# faint. name: ( line, half breadth at its start, middle and end, how far it rises at strength 1 there,
# how flat its top is: 2 a ridge, 4 a band )
FORM = dict(
	m=dict(
		scm=(
			(
				( 1.25, -8.0, 134.5 ), ( 2.1, -6.9, 136.7 ), ( 2.9, -6.5, 138.8 ), ( 4.0, -6.0, 140.8 ),
				( 5.0, -5.3, 142.4 ), ( 5.7, -4.3, 144.2 ), ( 6.0, -2.9, 146.4 ), ( 6.05, -1.8, 149.6 )
			),
			( .62, 1.20, 1.45 ), ( .22, .25, .06 ), 2.4
		),
		scmc=(
			( ( 4.4, -7.4, 135.9 ), ( 4.4, -6.0, 138.0 ), ( 4.8, -5.5, 140.0 ), ( 5.4, -5.0, 142.4 ) ),
			( 1.3, 1.05, .9 ), ( .09, .13, .0 ), 3.
		),
		bone=(
			(
				( 1.7, -8.7, 134.0 ), ( 3.0, -8.3, 134.9 ), ( 4.5, -7.9, 135.3 ), ( 6., -7.3, 135.8 ),
				( 7.5, -7.0, 136.2 ), ( 9., -6.5, 136.6 ), ( 10.3, -5.4, 137.0 ), ( 11.6, -4.2, 137.6 ),
				( 13., -3.2, 138.3 ), ( 14.8, -2.2, 138.8 )
			),
			( .80, .72, .80 ), ( .24, .22, .06 ), 2.
		),
		above=(
			( ( 5.6, -5.4, 137.7 ), ( 7., -4.8, 137.9 ), ( 8.6, -3.7, 138.4 ), ( 10.6, -2.6, 138.9 ) ),
			( 1.0, 1.35, 1.1 ), ( -.10, -.26, -.10 ), 2.
		),
		between=(
			( ( 3.15, -6.9, 136.6 ), ( 3.5, -6.4, 138.0 ), ( 3.9, -6.0, 139.6 ) ), ( .50, .45, .40 ),
			( -.14, -.13, .0 ), 2.
		),
		below=(
			( ( 9.6, -6.6, 135.6 ), ( 11.4, -5.6, 136.1 ), ( 13., -6.0, 135.7 ) ), ( 1.0, 1.2, 1.1 ),
			( -.04, -.14, -.05 ), 2.
		),
		notch=(
			( ( 0., -8.1, 134.6 ), ( 0., -7.2, 135.7 ), ( 0., -6.9, 137.0 ) ), ( .85, .95, .85 ),
			( -.12, -.30, -.05 ), 2.
		),
		larynx=(
			( ( 0., -7.6, 144.0 ), ( 0., -7.6, 143.2 ), ( 0., -7.3, 142.0 ), ( 0., -7.0, 140.8 ) ),
			( .75, .85, .80 ), ( .16, .36, .06 ), 2.
		),
		ring=( ( ( 0., -6.9, 140.4 ), ( .9, -6.8, 140.4 ) ), ( .75, .75, .70 ), ( .10, .10, .04 ), 2. )
	),
	f=dict(
		scm=(
			(
				( 1.25, -7.6, 132.6 ), ( 1.9, -6.6, 134.6 ), ( 2.5, -6.2, 136.4 ), ( 3.4, -5.9, 137.9 ),
				( 4.2, -5.4, 139.2 ), ( 4.8, -4.8, 141.0 ), ( 5.3, -3.6, 143.2 ), ( 5.8, -1.9, 146.0 )
			),
			( .54, .95, 1.25 ), ( .17, .19, .10 ), 2.4
		),
		scmc=(
			( ( 3.9, -6.7, 133.9 ), ( 3.8, -5.9, 135.7 ), ( 4.2, -5.5, 137.5 ), ( 4.6, -5.1, 139.4 ) ),
			( 1.1, .9, .8 ), ( .05, .08, .0 ), 3.
		),
		bone=(
			(
				( 1.6, -8.4, 131.6 ), ( 3.0, -7.7, 132.6 ), ( 4., -7.4, 132.9 ), ( 5., -6.9, 133.2 ),
				( 6., -6.5, 133.6 ), ( 7., -5.9, 133.9 ), ( 8., -5.2, 134.2 ), ( 9.2, -4.2, 134.6 ),
				( 10.6, -3.0, 134.9 ), ( 12., -2.3, 135.2 ), ( 13.8, -1.4, 135.8 )
			),
			( .80, .74, .84 ), ( .24, .29, .11 ), 2.
		),
		above=(
			( ( 4.6, -5.4, 135.2 ), ( 6., -4.4, 135.7 ), ( 8., -3.0, 135.9 ), ( 9.8, -2.2, 135.8 ) ),
			( .95, 1.35, 1.15 ), ( -.12, -.40, -.18 ), 2.
		),
		between=(
			( ( 2.75, -6.5, 134.5 ), ( 3.0, -6.1, 135.9 ), ( 3.4, -5.9, 137.2 ) ), ( .45, .42, .36 ),
			( -.12, -.10, .0 ), 2.
		),
		below=(
			( ( 8.6, -5.6, 133.0 ), ( 10.6, -4.2, 133.4 ), ( 12.2, -3.9, 133.0 ) ), ( .9, 1.15, 1.0 ),
			( -.05, -.16, -.05 ), 2.
		),
		notch=(
			( ( 0., -7.5, 132.7 ), ( 0., -6.6, 133.9 ), ( 0., -6.4, 135.2 ) ), ( .78, .88, .78 ),
			( -.10, -.26, -.05 ), 2.
		),
		larynx=(
			( ( 0., -7.0, 140.4 ), ( 0., -6.9, 139.4 ), ( 0., -6.6, 138.2 ) ), ( .75, .85, .75 ),
			( .04, .09, .02 ), 2.
		)
	)
)

def rises( P, N, s, much=None ):
	"""How far each point of P ( metres ) rises along its normal for what lies under the skin of the neck
	and about the collarbones; much: strengths by name, the rest at 1. The same on both sides
	"""
	Q = np.stack( [ abs( P[ :, 0 ] ), P[ :, 1 ], P[ :, 2 ] ], 1 ) * 100
	zl, zh = ( 131., 152. ) if s == 'm' else ( 128.5, 148.5 )
	on = np.nonzero(
		( Q[ :, 2 ] > zl - 3 ) & ( Q[ :, 2 ] < zh ) & ( Q[ :, 0 ] < 18. ) & ( N[ :, 1 ] < .55 )
	)[ 0 ]
	q = Q[ on ]
	out = np.zeros( len( P ) )
	for k, ( line, wide, high, flat ) in FORM[ s ].items():
		m = ( much or {} ).get( k, 1. )
		if not m:
			continue
		c = curve( line, 60 )
		for _ in range( 2 ):
			c = q[ np.array( [ ( ( q - x ) ** 2 ).sum( 1 ).argmin() for x in c ] ) ] * .7 + c * .3
			# laid onto the skin
			c[ 1:-1 ] = ( c[ :-2 ] + 2 * c[ 1:-1 ] + c[ 2: ] ) / 4
		near = np.nonzero( ( ( q > c.min( 0 ) - 4 ) & ( q < c.max( 0 ) + 4 ) ).all( 1 ) )[ 0 ]
		a, b = c[ :-1 ], c[ 1: ]
		ab = b - a
		L = ( ab ** 2 ).sum( 1 )
		d, t = np.empty( len( near ) ), np.empty( len( near ) )
		for i in range( 0, len( near ), 8000 ):
			j = near[ i:i + 8000 ]
			v = q[ j, None ] - a
			u = np.clip( ( v * ab ).sum( 2 ) / L, 0, 1 )
			e = ( ( v - u[ ..., None ] * ab ) ** 2 ).sum( 2 )
			g = e.argmin( 1 )
			r = np.arange( len( j ) )
			d[ i:i + 8000 ], t[ i:i + 8000 ] = np.sqrt( e[ r, g ] ), ( g + u[ r, g ] ) / len( a )
		w, h = ( np.interp( t, ( 0, .5, 1 ), x ) for x in ( wide, high ) )
		out[ on[ near ] ] += m * .01 * h * np.exp( -( d / w ) ** flat )
	return out
