"""What the years do to a face. An adult's own face is the start; from it come the child it was and the
old one it will be, so that one person stays one figure.

child( age ): how the handles of head.py move back. Growth lowers the chin and the mouth, brings the nose
and the jaw forward and leaves the eyes nearly where they were, so a child's eyes look large.
worn( V, M, e ): what sinks and hangs on an old face, laid over anyone's.
folds( age, own ): the wrinkles, as a picture of heights over the head unrolled: lines where the muscles
of a face draw the skin together, each a groove with a raised edge, and between them the fine creases that
run the same way.
"""

from surface import *

# --- a child
CHILD = dict(
	brow=( -.05, .10, -.12 ), browin=( 0, .10, -.24 ), browout=( -.10, .10, -.06 ), glab=( 0, .02, -.20 ),
	nasion=( 0, -.12, -.55 ), bridge=( 0, -.16, -.85 ), side=( .04, -.08, -.45 ), side2=( -.05, .12, -.55 ),
	tip=( 0, .18, -1.18 ), tipside=( -.12, .16, -.94 ), wing=( -.36, .34, -.42 ), sub=( 0, .42, -.58 ),
	philside=( -.05, .52, -.38 ), liptop=( 0, .62, -.42 ), lipup=( -.10, .63, -.34 ),
	corner=( -.33, .74, -.12 ), stomion=( 0, .75, -.40 ), liplow=( 0, .86, -.44 ),
	lipdown=( -.10, .86, -.36 ), fold=( 0, 1.06, -.58 ), chinf=( 0, 1.22, -.72 ), chin=( 0, 1.46, -.76 ),
	jaw1=( -.25, 1.42, -.62 ), jaw2=( -.42, 1.34, -.36 ), jaw3=( -.45, 1.18, -.15 ), jaw4=( -.48, .98, .0 ),
	jaw5=( -.34, .50, .0 ), cheek=( .16, .32, .32 ), nosecheek=( .0, .12, .08 ), bone=( -.04, .04, .04 ),
	zyg=( -.26, .0, .0 ), temple=( -.02, .10, .02 ), fore=( 0, .15, .40 ), foreside=( .14, .18, .34 ),
	hair=( 0, .28, .30 ), earlow=( -.05, .22, .0 ), eartop=( .0, .16, .0 ), neckf=( 0, .95, -.95 ),
	necks=( -.95, .50, .0 ), bag=( 0, -.04, .06 )
)

def young( age ):
	return float(
		np.interp(
			age, ( 3., 6., 8., 10., 12., 14., 16., 18. ), ( 1.28, 1.04, .86, .65, .43, .20, .06, 0. )
		)
	)

def headsize( age ):
	return float(
		np.interp(
			age, ( 3., 4., 6., 8., 10., 12., 14., 16., 18. ),
			( .84, .86, .885, .91, .932, .952, .976, .992, 1. )
		)
	)

def child( age ):
	c = young( age )
	return { k: tuple( np.array( v ) * c ) for k, v in CHILD.items() }

# --- an old face: places on the mean face ( cm, both sides ), reach, how they go ( outward, up, ahead )
# at eighty
WORN = (
	( ( 4.6, 5.7, 9.2 ), ( 2.0, 1.0, 1.7 ), ( 0, -.27, -.02 ) ),
	( ( 1.8, 5.7, 10.6 ), ( 1.5, .9, 1.5 ), ( 0, -.10, -.02 ) ),
	( ( 4.0, 4.7, 9.4 ), ( 1.4, .50, 1.2 ), ( .02, -.21, .06 ) ),
	( ( 6.4, 5.0, 5.8 ), ( 1.5, 2.0, 2.0 ), ( -.20, 0, -.10 ) ),
	( ( 3.2, 1.95, 9.3 ), ( 1.5, .48, 1.2 ), ( 0, -.03, .12 ) ),
	( ( 3.2, 1.10, 9.4 ), ( 1.7, .42, 1.3 ), ( 0, 0, -.15 ) ),
	( ( 4.6, .5, 8.7 ), ( 1.5, 1.2, 1.7 ), ( -.02, -.17, -.12 ) ),
	( ( 5.2, -2.3, 6.9 ), ( 1.5, 1.7, 2.3 ), ( -.29, -.06, -.12 ) ),
	( ( 3.5, -1.8, 9.6 ), ( .9, 1.5, 1.3 ), ( .01, -.17, .15 ) ),
	( ( 2.45, -2.0, 10.2 ), ( .52, 1.4, 1.0 ), ( 0, 0, -.10 ) ),
	( ( 4.1, -6.0, 7.3 ), ( 1.5, 1.1, 2.0 ), ( .16, -.42, .06 ) ),
	( ( 2.5, -6.9, 9.0 ), ( .7, .8, 1.2 ), ( -.02, .06, -.12 ) ),
	( ( 1.2, -2.85, 11.3 ), ( 1.8, .45, 1.1 ), ( 0, -.02, -.13 ) ),
	( ( 1.1, -4.15, 11.1 ), ( 1.7, .48, 1.1 ), ( 0, .05, -.13 ) ),
	( ( 2.65, -3.5, 10.2 ), ( .9, .6, 1.2 ), ( 0, -.15, -.05 ) ),
	( ( 0, .6, 12.6 ), ( 1.2, 1.1, 1.6 ), ( 0, -.25, .02 ) ),
	( ( 1.65, -.3, 10.8 ), ( .8, .7, 1.1 ), ( .07, -.06, 0 ) ),
	( ( 7.6, -1.9, 1.2 ), ( 1.2, 1.7, 1.9 ), ( 0, -.45, 0 ) ),
	( ( 7.8, 3.8, 0 ), ( 1.0, 1.1, 1.6 ), ( .05, .16, 0 ) ),
	( ( 0, -9.0, 6.8 ), ( 2.8, 1.4, 2.8 ), ( 0, -.34, .05 ) ),
	( ( 0, -3.3, 11. ), ( 2.8, 1.5, 2.0 ), ( 0, -.12, -.04 ) )
)

def worn( V, M, e ):
	q = np.stack( [ abs( M[ :, 0 ] ), M[ :, 1 ], M[ :, 2 ] ], 1 )
	sg = np.sign( M[ :, 0 ] )
	D = np.zeros_like( V )
	for at, r, d in WORN:
		w = np.exp( -( ( ( q - at ) / r ) ** 2 ).sum( 1 ) ) * e * 1.32
		D += w[ :, None ] * np.stack(
			[ sg * d[ 0 ], np.full( len( q ), d[ 1 ] ), np.full( len( q ), d[ 2 ] ) ], 1
		)
	return V + D

# --- the wrinkles
# the head unrolled: half the angle about its axis ( radians ), from which height to which ( cm )
SPAN, LOW, HIGH = 2.05, -15., 12.5

def lines( rg, age, own ):
	"""( points in ( angle, height ), half width, depth ( cm ), how it runs out at its ends ); each comes
	at its own time of life and no two faces have the same
	"""
	from scan import data
	d = data()
	F = d[ 'V' ][ :9409 ].astype( float )
	F = F[ F[ :, 2 ] > 2 ]
	ang = lambda x, y: (
		lambda i: np.arctan2( x, F[ i, 2 ].mean() )
	)( ( ( F[ :, 0 ] - x ) ** 2 + ( F[ :, 1 ] - y ) ** 2 ).argsort()[ :4 ] )
	L = []
	when = lambda a, b: float( ss( a, b, np.float64( age ) ) ) * rg.uniform( .7, 1.25 )

	def put( P, w, dep, k, jit=.10, ends=( .22, .22 ) ):
		if k * dep < .002:
			return
		for sg in ( 1, -1 ):
			Q = np.array( P, float ) + rg.normal( 0, jit, ( len( P ), 2 ) ) * ( .5, 1. )
			L.append(
				(
					np.array( [ ( sg * ang( abs( x ), y ) if abs( x ) > .01 else 0., y ) for x, y in Q ] ),
					w * rg.uniform( .85, 1.2 ), dep * k * rg.uniform( .75, 1.2 ), ends
				)
			)

	n = int( rg.integers( 3, 6 ) )
	for i in range( n ):
		# across the forehead, each in one or two pieces, never quite level
		y = 6.75 + ( 9.3 - 6.75 ) * ( i + .5 ) / n + rg.normal( 0, .10 )
		k = when( 34, 66 ) * own[ 'fore' ]
		bow = rg.uniform( -.12, .28 )
		a = rg.uniform( -4.4, -3.2 )
		b = rg.uniform( 3.2, 4.4 )
		xs = np.linspace( a, b, 9 )
		L.append(
			(
				np.array(
					[
						(
							ang( abs( x ), y ) * np.sign( x ),
							y + bow * ( 1 - ( x / 4.4 ) ** 2 ) * .8 + .07 * np.sin( 1.9 * x + i )
							+ rg.normal( 0, .035 )
						)
						for x in xs
					]
				),
				rg.uniform( .050, .080 ), .046 * k * rg.uniform( .6, 1.15 ), ( .25, .25 )
			)
		)
	k = when( 36, 68 ) * own[ 'frown' ]
	put( [ ( .55, 4.5 ), ( .62, 5.2 ), ( .75, 6.0 ), ( .80, 6.5 ) ], .055, .040, k, .05 )
	put( [ ( .95, 4.8 ), ( 1.02, 5.4 ), ( 1.15, 5.9 ) ], .040, .022, k, .05 )
	for i in range( int( rg.integers( 4, 7 ) ) ):
		t = ( i + .5 ) / 5 - .5
		k = when( 32, 60 ) * own[ 'smile' ]
		l = rg.uniform( 1.1, 2.1 )
		a = np.radians( -52 * t * 2 + rg.normal( 0, 5 ) ) * .62
		x0, y0 = 5.05 + .1 * abs( t ), 3.35 - 1.0 * t * 2
		put(
			[
				( x0, y0 ), ( x0 + .45 * l * np.cos( a ) * .75, y0 - .45 * l * np.sin( a ) - .05 ),
				( x0 + l * np.cos( a ) * .75, y0 - l * np.sin( a ) - .24 * l )
			],
			.036, .026, k, .04, ( .15, .45 )
		)
	for y, dep, w in ( ( 2.45, .018, .034 ), ( 2.12, .022, .038 ), ( 1.72, .024, .045 ) ):
		put(
			[ ( 1.7, y + .45 ), ( 2.4, y + .02 ), ( 3.3, y - .20 ), ( 4.2, y - .05 ), ( 4.9, y + .30 ) ], w,
			dep, when( 36, 68 ), .05
		)
	# from the inner corner of the eye down over the cheek
	put(
		[ ( 1.55, 2.95 ), ( 2.0, 2.2 ), ( 2.9, 1.45 ), ( 3.9, 1.15 ) ], .10, .034, when( 34, 70 ), .04,
		( .15, .4 )
	)
	put(
		[ ( 1.98, -.05 ), ( 2.35, -.75 ), ( 2.85, -1.8 ), ( 3.15, -2.9 ), ( 3.20, -3.9 ) ], .085, .070,
		when( 26, 62 ) * own[ 'laugh' ], .04, ( .12, .35 )
	)
	put(
		[ ( 3.0, -.9 ), ( 3.65, -2.0 ), ( 3.95, -3.2 ), ( 3.9, -4.4 ) ], .055, .026, when( 48, 78 ), .08,
		( .3, .4 )
	)
	put(
		[ ( 2.78, -3.75 ), ( 2.95, -4.6 ), ( 2.95, -5.5 ), ( 2.75, -6.3 ) ], .070, .048, when( 40, 72 ),
		.04, ( .12, .4 )
	)
	put( [ ( 0., -5.35 ), ( .8, -5.38 ), ( 1.5, -5.62 ) ], .080, .030, when( 36, 70 ), .04, ( .05, .5 ) )
	for i in range( int( rg.integers( 5, 9 ) ) ):
		x = .15 + 2.2 * ( i + rg.uniform( .2, .8 ) ) / 8 * 1.1
		k = when( 50, 78 )
		put(
			[ ( x, -2.30 - .06 * x ), ( x * 1.05, -1.85 ), ( x * 1.12, -1.35 - rg.uniform( 0, .3 ) ) ],
			.030, .021, k, .03, ( .1, .5 )
		)
		put( [ ( x, -4.62 + .05 * x ), ( x * 1.03, -5.0 ) ], .028, .015, k, .03, ( .1, .6 ) )
	for i in range( int( rg.integers( 3, 6 ) ) ):
		t = i / 5
		put(
			[
				( 5.9 - .1 * t, 1.9 - 1.0 * t ), ( 5.75 - .5 * t, .2 - 1.2 * t ),
				( 5.3 - .5 * t, -1.6 - 1.3 * t ), ( 4.9 - .4 * t, -3.2 - 1.0 * t )
			],
			.050, .013, when( 46, 80 ), .22, ( .40, .45 )
		)
	for y, dep in ( ( -9.3, .040 ), ( -11.0, .046 ), ( -12.7, .034 ) ):
		# round the neck, from side to side in one line
		k = when( 34, 72 )
		xs = np.linspace( -5.7, 5.7, 9 )
		L.append(
			(
				np.array(
					[
						(
							ang( abs( x ), y ) * np.sign( x ),
							y + .9 * ( abs( x ) / 5.6 ) ** 2.4 + rg.normal( 0, .07 )
						)
						for x in xs
					]
				),
				.072 * rg.uniform( .85, 1.2 ), dep * k, ( .22, .22 )
			)
		)
	for i in range( 5 ):
		put(
			[ ( .8 + 1.1 * i, -8.9 ), ( .9 + 1.05 * i, -10.6 ), ( .9 + 1.0 * i, -12.6 ) ], .060, .022,
			when( 56, 82 ), .14, ( .3, .3 )
		)
	return L

def folds( age, seed=1, W=2560, own=None ):
	"""Heights ( cm, rows from the top ) of a person's wrinkles over the head unrolled"""
	rg = np.random.default_rng( 900 + int( seed ) )
	own = own or {
		k: float( np.clip( rg.normal( 1, .28 ), .45, 1.6 ) ) for k in ( 'fore', 'frown', 'smile', 'laugh' )
	}
	R = 9.2
	px = 2 * SPAN * R / W
	H = int( ( HIGH - LOW ) / px )
	h = np.zeros( ( H, W ), np.float32 )
	T = np.zeros( ( H // 8, W // 8, 3 ), np.float32 )
	e = float( ss( 36., 80., np.float64( age ) ) )
	L = lines( rg, age, own )
	near = np.full( ( H // 8, W // 8 ), 1e9, np.float32 )
	gx, gy = np.meshgrid( ( np.arange( W // 8 ) * 8 + 4 ) * px, ( np.arange( H // 8 ) * 8 + 4 ) * px )
	for P, w, dep, ends in L:
		Q = np.stack( [ ( P[ :, 0 ] / ( 2 * SPAN ) + .5 ) * W * px, ( HIGH - P[ :, 1 ] ) ], 1 )
		C = curve( Q, 110 )
		s = np.linspace( 0, 1, 110 )
		m = np.convolve( rg.uniform( .45, 1.35, 110 + 18 ), np.ones( 19 ) / 19, 'valid' )
		m = 1 + 2.2 * ( m - m.mean() )
		prof = ss( 0, ends[ 0 ], s ) * ss( 1, 1 - ends[ 1 ], s ) * np.clip( m, .2, 1.8 )
		pad = 9 * w + .05
		x0, y0 = np.maximum( ( C.min( 0 ) - pad ) / px, 0 ).astype( int )
		x1, y1 = np.minimum( ( C.max( 0 ) + pad ) / px, ( W - 1, H - 1 ) ).astype( int )
		if x1 <= x0 or y1 <= y0:
			continue
		X, Y = np.meshgrid( np.arange( x0, x1 ) * px, np.arange( y0, y1 ) * px )
		X = X + .028 * np.sin( Y * 7 + P[ 0, 0 ] * 9 )
		d2 = np.full( X.shape, 1e9, np.float32 )
		g = np.zeros( X.shape, np.float32 )
		for j in range( 0, 109, 1 ):
			a_, b_ = C[ j ], C[ j + 1 ]
			ab = b_ - a_
			u_ = np.clip(
				( ( X - a_[ 0 ] ) * ab[ 0 ] + ( Y - a_[ 1 ] ) * ab[ 1 ] ) / max( ab @ ab, 1e-9 ), 0, 1
			)
			q = ( X - a_[ 0 ] - u_ * ab[ 0 ] ) ** 2 + ( Y - a_[ 1 ] - u_ * ab[ 1 ] ) ** 2
			k = q < d2
			d2[ k ] = q[ k ]
			g[ k ] = ( prof[ j ] * ( 1 - u_ ) + prof[ j + 1 ] * u_ )[ k ]
		d = np.sqrt( d2 ) / w
		# a soft valley with a fine crease at its bottom: a crease alone looks cut into the skin
		h[ y0:y1, x0:x1 ] += g * dep * (
			-.52 * np.exp( -( d ** 1.5 ) ) - .55 * np.exp( -( d / 3.3 ) ** 2 )
			+ .34 * np.exp( -( ( d - 4.2 ) / 2.5 ) ** 2 )
		)
		t = nz( np.gradient( C, axis=0 ) )[ ::6 ]
		for c, v in zip( C[ ::6 ], t ):
			q = ( gx - c[ 0 ] ) ** 2 + ( gy - c[ 1 ] ) ** 2
			k = q < near
			near[ k ] = q[ k ]
			T[ k, 0 ], T[ k, 1 ] = v[ 0 ] ** 2 - v[ 1 ] ** 2, 2 * v[ 0 ] * v[ 1 ]
	if e > .03:
		# the fine creases: noise drawn out along the way the nearest lines run
		for _ in range( 40 ):
			T[ 1:-1, 1:-1 ] = .25 * ( T[ :-2, 1:-1 ] + T[ 2:, 1:-1 ] + T[ 1:-1, :-2 ] + T[ 1:-1, 2: ] )
		a = np.arctan2( T[ ..., 1 ], T[ ..., 0 ] ) / 2
		dx, dy = (
			np.kron( np.cos( a ), np.ones( ( 4, 4 ) ) ), np.kron( np.sin( a ), np.ones( ( 4, 4 ) ) )
		)
		H2, W2 = dx.shape
		no = rg.normal( 0, 1, ( H2, W2 ) ).astype( np.float32 )
		acc = no.copy()
		Y, X = np.meshgrid( np.arange( H2 ), np.arange( W2 ), indexing='ij' )
		for sg in ( 1, -1 ):
			x, y = X.astype( np.float32 ), Y.astype( np.float32 )
			for i in range( 14 ):
				xi, yi = np.clip( x, 0, W2 - 1 ).astype( int ), np.clip( y, 0, H2 - 1 ).astype( int )
				x = x + sg * dx[ yi, xi ]
				y = y + sg * dy[ yi, xi ]
				acc += no[ np.clip( y, 0, H2 - 1 ).astype( int ), np.clip( x, 0, W2 - 1 ).astype( int ) ]
		acc = acc / acc.std()
		acc = acc - (
			lambda z: ( lambda f: f( f( z, 0 ), 1 ) )(
				lambda q, ax: np.apply_along_axis(
					lambda r: np.convolve( np.pad( r, 6, 'reflect' ), np.ones( 13 ) / 13, 'valid' ), ax, q
				)
			)
		)( acc )
		fine = -np.maximum( 0, acc / acc.std() - .35 ) ** .9
		fine = np.kron( fine, np.ones( ( 2, 2 ), np.float32 ) )
		f_ = np.zeros( ( H, W ), np.float32 )
		hh, ww = min( H, fine.shape[ 0 ] ), min( W, fine.shape[ 1 ] )
		f_[ :hh, :ww ] = fine[ :hh, :ww ]
		f_[ 1:-1, 1:-1 ] = (
			f_[ :-2, 1:-1 ] + f_[ 2:, 1:-1 ] + f_[ 1:-1, :-2 ] + f_[ 1:-1, 2: ] + 2 * f_[ 1:-1, 1:-1 ]
		) / 6
		h += .0105 * e * f_
		a2 = a + np.pi / 2 + .5
		dx, dy = (
			np.kron( np.cos( a2 ), np.ones( ( 4, 4 ) ) ), np.kron( np.sin( a2 ), np.ones( ( 4, 4 ) ) )
		)
		# and a fainter set across them: the diamonds of old skin
		acc = no.copy()
		for sg in ( 1, -1 ):
			x, y = X.astype( np.float32 ), Y.astype( np.float32 )
			for i in range( 8 ):
				xi, yi = np.clip( x, 0, W2 - 1 ).astype( int ), np.clip( y, 0, H2 - 1 ).astype( int )
				x = x + sg * dx[ yi, xi ]
				y = y + sg * dy[ yi, xi ]
				acc += no[ np.clip( y, 0, H2 - 1 ).astype( int ), np.clip( x, 0, W2 - 1 ).astype( int ) ]
		acc = acc / acc.std()
		fine = np.kron( -np.maximum( 0, acc - .5 ), np.ones( ( 2, 2 ), np.float32 ) )
		h[ :hh, :ww ] += .0042 * e * fine[ :hh, :ww ]
	return h

def save( path, h, most=.16 ):
	from PIL import Image
	Image.fromarray(
		np.clip( ( .5 + h / ( 2 * most ) ) * 65535, 0, 65535 ).astype( np.uint16 )
	).save( path )
