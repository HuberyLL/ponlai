"""The few traits all our people have in common: the eyes a little more open, the bridge of the nose a
little broader and straight up to the brow. Works on the scan's points ( cm, y up, z ahead ), whose places
on the mean face name them.

lid: the opening of the eye in degrees on the ball: inner corner, three points of the upper lid, outer
corner, three of the lower ( way out from the nose, height ).
"""

from scan import *

def line( P, n=200 ):
	return curve( np.array( P, float ), n )

def angles( q ):
	l = np.linalg.norm( q, axis=1 ).clip( 1e-6 )
	return np.degrees( np.arctan2( q[ :, 0 ], q[ :, 2 ] ) ), np.degrees(
		np.arcsin( np.clip( q[ :, 1 ] / l, -1, 1 ) )
	), l

def seat( X, c, r, sg, lid, ring ):
	"""Where the ball lies: as high as the wished opening asks, as far ahead as the lids that rest on it"""
	c = c.copy()
	want = np.radians( ( lid[ 2 ][ 1 ] + lid[ 6 ][ 1 ] ) / 2 )
	a, _, _ = angles( ( X[ ring ] - c ) * ( sg, 1, 1 ) )
	mid = ring[ ( a > -22 ) & ( a < 42 ) ]
	y = X[ mid, 1 ]
	c[ 1 ] = ( y.max() + y.min() ) / 2 - r * np.sin( want )
	for _ in range( 30 ):
		c[ 2 ] += .6 * ( np.median( np.linalg.norm( X[ mid ] - c, axis=1 ) ) - r - .045 )
	return c

def eye_( X, c, r, sg, lid, ring ):
	"""The lids slid over the ball to a new opening, what lies about them following less and less"""
	q = ( X - c ) * ( sg, 1, 1 )
	az, el, l = angles( q )
	a, e = az[ ring ], el[ ring ]
	i, o = a.argmin(), a.argmax()
	side = e > np.interp( a, ( a[ i ], a[ o ] ), ( e[ i ], e[ o ] ) )
	t = np.clip( ( a - a[ i ] ) / ( a[ o ] - a[ i ] ), 0, 1 )
	up, lo = line( ( lid[ 0 ], *lid[ 1:4 ], lid[ 4 ] ) ), line(
		( lid[ 0 ], lid[ 7 ], lid[ 6 ], lid[ 5 ], lid[ 4 ] )
	)
	way = lambda c_: ( c_[ :, 0 ] - c_[ 0, 0 ] ) / ( c_[ -1, 0 ] - c_[ 0, 0 ] )
	to = np.where(
		side[ :, None ], np.stack( [ np.interp( t, way( up ), up[ :, k ] ) for k in ( 0, 1 ) ], 1 ),
		np.stack( [ np.interp( t, way( lo ), lo[ :, k ] ) for k in ( 0, 1 ) ], 1 )
	)
	D = to - np.stack( [ a, e ], 1 )
	far = np.linalg.norm( X[ ring ] - c, axis=1 )
	rest = r + .035 + .11 * ss( 24., 42., -a )
	# no lid stands off its ball; the inner corner a little
	pull = np.minimum( 0, rest - far )
	k = np.nonzero( ( l < 2.7 * r ) & ( q[ :, 2 ] > -.15 * r ) )[ 0 ]
	d2 = ( ( az[ k, None ] - a ) * np.cos( np.radians( el[ k, None ] ) ) ) ** 2 + ( el[ k, None ] - e ) ** 2
	w = 1 / ( d2 + 9. ) ** 1.6
	m = ( w[ ..., None ] * D ).sum( 1 ) / w.sum( 1 )[ :, None ]
	near = np.sqrt( d2.min( 1 ) )
	m = m * ( ( 1 - ss( 3., 36., near ) ) * ( 1 - ss( 1.7, 2.6, l[ k ] / r ) ) )[ :, None ]
	p = ( w * pull ).sum( 1 ) / w.sum( 1 ) * ( 1 - ss( 1., 17., near ) )
	A, E = np.radians( az[ k ] + m[ :, 0 ] ), np.radians( el[ k ] + m[ :, 1 ] )
	Y = X.copy()
	Y[ k ] = c + np.stack(
		[ np.sin( A ) * np.cos( E ), np.sin( E ), np.cos( A ) * np.cos( E ) ], 1
	) * ( l[ k ] + p )[ :, None ] * ( sg, 1, 1 )
	return Y

def calm( X, V, n, k ):
	"""How the head differs from the mean one, made smoother where k says so: no crease that only a
	scan's shadow put there
	"""
	F, M = data()[ 'F' ], data()[ 'M' ]
	f = F[ M <= 1 ]
	e = np.concatenate( [ f[ :, [ i, ( i + 1 ) % 4 ] ] for i in range( 4 ) ] )
	e = np.unique( np.sort( e[ ( e >= 0 ).all( 1 ) ], 1 ), axis=0 )
	e = np.concatenate( [ e, e[ :, ::-1 ] ] )
	e = e[ k[ e[ :, 0 ] ] > 0 ]
	m = np.bincount( e[ :, 0 ], minlength=len( X ) ).clip( 1 )[ :, None ]
	D = X - V
	for _ in range( n ):
		D += ( .6 * k )[ :, None ] * (
			np.stack(
				[ np.bincount( e[ :, 0 ], D[ e[ :, 1 ], c ], len( X ) ) for c in range( 3 ) ], 1
			) / m - D
		)
	return V + D

def shape( X, eyes, spec ):
	"""X changed; the balls in `eyes` are put where the lids rest on them"""
	V = data()[ 'V' ].astype( float )
	n = 11248
	L = lids()
	if 'under' in spec:
		x, y, z = abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ]
		k = ss( 1.35, 2.0, x ) * ( 1 - ss( 3.9, 5.1, x ) ) * ss( .2, 1.0, y ) * (
			1 - ss( 2.45, 2.85, y )
		) * ( z > 5 ) * (
			np.arange( len( V ) ) < n
		)
		# the hollow under the eye as on the mean face, no deeper
		X = calm( X, V, int( spec[ 'under' ] ), k )
	if 'crisp' in spec:
		# the scans' mean has its edges worn away, as every average has: what is finer than a centimetre
		# about the nose and the lips stands out more again ( share for the nose, for the lips )
		x, y, z = abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ]
		on = np.arange( len( V ) ) < 9409
		kn = on * ( 1 - ss( 2.3, 3.4, x ) ) * ss( -1.9, -1.0, y ) * (
			1 - ss( 1.6, 3.2, y )
		) * ss( 8., 9.6, z )
		kl = on * ( 1 - ss( 2.5, 3.4, x ) ) * ss( -5.6, -4.8, y ) * (
			1 - ss( -1.9, -1.1, y )
		) * ss( 8., 9.4, z )
		w = np.maximum( kn, kl )
		soft = calm( X, 0 * X, 9, ss( 0, .15, w ) )
		X = X + ( spec[ 'crisp' ][ 0 ] * kn + spec[ 'crisp' ][ 1 ] * kl )[ :, None ] * ( X - soft )
	if 'lid' in spec:
		for i, sg in enumerate( ( 1, -1 ) ):
			c, r = eyes[ i ]
			c = seat( X, c, float( r ), sg, spec[ 'lid' ], L[ i ] )
			eyes[ i ] = ( c, r )
			X = eye_( X, c, float( r ), sg, spec[ 'lid' ], L[ i ] )
	if 'plate' in spec:
		X = plate( X, eyes, spec )
	if 'dorsum' in spec:
		x, y, z = abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ]
		on = np.arange( len( V ) ) < n
		X = X.copy()
		X[ :, 2 ] += on * spec[ 'dorsum' ] * np.exp( -( x / .80 ) ** 2 ) * ss( .7, 2.4, y ) * (
			1 - ss( 4.0, 6.0, y )
		) * ( z > 7. )
		# the bridge of the nose higher between the eyes, and smooth down its sides
		X = calm(
			X, V, 24,
			on * ( 1 - ss( 1.15, 1.75, x ) ) * ss( 1.0, 1.9, y ) * ( 1 - ss( 5.0, 6.2, y ) ) * ( z > 8. )
		)
	return X

def rails( raw ):
	"""The lines the lashes stand on ( cm ): their left upper and lower lid, then the right ones"""
	d = data()
	F, T, M, uv = d[ 'F' ], d[ 'T' ], d[ 'M' ], d[ 'uv' ]
	vu = np.zeros( ( len( raw ), 2 ) )
	f, t = F[ M == 11 ], T[ M == 11 ]
	ok = f >= 0
	vu[ f[ ok ] ] = uv[ t[ ok ] ]
	out = []
	for e in range( 2 ):
		for c0 in ( 0, 3 ):
			i = 25351 + 114 * ( c0 + 6 * e ) + np.arange( 114 )
			v = vu[ i ]
			root = i[ v[ :, 1 ] > v[ :, 1 ].max() - 2e-3 ]
			out.append( curve( raw[ root[ np.argsort( abs( raw[ root, 0 ] ) ) ] ], 200 ) )
	return out

def above( az, el, l, lid, r, up, rail=None ):
	"""How far above the upper lid's edge a point lies ( cm ). rail: the line the lashes stand on, as
	angles and distance from the ball's middle: then it is the true way over the skin from there.
	Without it, by the angle alone from the edge on the ball, which counts too little where the skin
	leaves the ball and takes the lid's own thickness along: the first women's folds, asked for at 1.4
	mm, lay 4 mm up because of it
	"""
	d = el - np.interp(
		az, up[ :, 0 ], up[ :, 1 ]
	) + .55 * np.maximum( az - lid[ 4 ][ 0 ], 0 ) + .2 * np.maximum( lid[ 0 ][ 0 ] - az, 0 )
	a_, e_, l_ = angles( rail )
	o = np.argsort( a_ )
	a_, e_, l_ = a_[ o ], np.radians( e_[ o ] ), l_[ o ]
	y0, p0 = np.interp( az, a_, l_ * np.sin( e_ ) ), np.interp( az, a_, l_ * np.cos( e_ ) )
	y0 = y0 - .030 * np.maximum( az - a_[ -1 ], 0 ) - .012 * np.maximum( a_[ 0 ] - az, 0 )
	e = np.radians( el )
	y, p = l * np.sin( e ) - y0, l * np.cos( e ) - p0
	t = .60 * p + .80 * y
	return np.where( t > 0, np.hypot( y, p ), t )

def plate( X, eyes, spec ):
	"""The skin between the lashes and the brow made one full, even surface: the scans have a step of their
	own two or three millimetres above the lashes ( the mean of many people's folds, at nobody's height
	), which a moved lid makes sharper; with a fold pressed in besides, an eye had two. spec[ 'plate' ]:
	rounds of smoothing, how far up it goes ( cm ), how much the skin is filled out in the middle of it
	( cm )
	"""
	n, top, full = spec[ 'plate' ]
	lid = spec[ 'lid' ]
	R = rails( X )[ ::2 ]
	up = line( ( lid[ 0 ], *lid[ 1:4 ], lid[ 4 ] ) )
	k = np.zeros( len( X ) )
	b = np.zeros( ( len( X ), 3 ) )
	for ( c, r ), sg, rl in zip( eyes, ( 1, -1 ), R ):
		q = ( X - c ) * ( sg, 1, 1 )
		az, el, l = angles( q )
		h = above( az, el, l, lid, r, up, ( rl - c ) * ( sg, 1, 1 ) )
		on = (
			np.arange( len( X ) ) < 9409
		) * ( l < 2.7 * r ) * ( q[ :, 2 ] > -.1 * r ) * ss( -72., -52., az ) * ( 1 - ss( 74., 96., az ) )
		w = on * ss( .02, .14, h ) * ( 1 - ss( .72 * top, 1.25 * top, h ) )
		k = np.maximum( k, w )
		b += (
			q / l.clip( 1e-6 )[ :, None ]
			* (
				full * on * ss( .05, .30, h ) * ( 1 - ss( .45 * top, 1.15 * top, h ) )
				* np.exp( -( ( az - 14. ) / 46. ) ** 4 )
			)[ :, None ]
		) * ( sg, 1, 1 )
	return calm( X, 0 * X, int( n ), k ) + b

def fold( X, inside, eyes, spec, raw ):
	"""The upper lid's fold and the soft roll under the lower lid, on the finely divided skin X ( cm ): the
	scans' mean has none, it runs from the lashes to the brow in one slope, and an eye without them
	looks like a mask's. spec[ 'fold' ]: along the lid ( degrees out from straight ahead, how far above
	its edge the fold lies, how deep the lid lies under it, cm ); spec[ 'roll' ]: how far the skin under
	the lower lid stands out
	"""
	X = X.copy()
	lid = spec[ 'lid' ]
	R = rails( raw )[ ::2 ] if 'plate' in spec else ( None, None )
	up, lo = line( ( lid[ 0 ], *lid[ 1:4 ], lid[ 4 ] ) ), line(
		( lid[ 0 ], lid[ 7 ], lid[ 6 ], lid[ 5 ], lid[ 4 ] )
	)
	T = np.array( spec[ 'fold' ], float )
	for ( c, r ), sg, rl in zip( eyes, ( 1, -1 ), R ):
		k = np.nonzero(
			( np.linalg.norm( X - c, axis=1 ) < 2.6 * r ) & ( X[ :, 2 ] > c[ 2 ] - .1 * r )
			& ( inside < .05 )
		)[ 0 ]
		q = ( X[ k ] - c ) * ( sg, 1, 1 )
		az, el, l = angles( q )
		h = above( az, el, l, lid, r, up, None if rl is None else ( rl - c ) * ( sg, 1, 1 ) )
		hc, D = np.interp( az, T[ :, 0 ], T[ :, 1 ] ), np.interp( az, T[ :, 0 ], T[ :, 2 ] )
		d = -D * ss( .10 * hc, .85 * hc, h ) * (
			1 - ss( hc, hc + spec.get( 'soft', .10 ), h )
		) + spec.get( 'ridge', .22 ) * D * np.exp( -( ( h - hc - .20 ) / .15 ) ** 2 )
		e = np.interp( az, lo[ :, 0 ], lo[ :, 1 ] )
		g = np.radians( e - el ) * l
		w = ss( -44, -14, az ) * ( 1 - ss( 38, 68, az ) )
		d = d + spec.get( 'roll', 0. ) * w * (
			np.exp( -( ( g - .27 ) / .17 ) ** 2 ) - .55 * np.exp( -( ( g - .68 ) / .20 ) ** 2 )
		)
		X[ k ] += ( q / l[ :, None ] * d[ :, None ] ) * ( sg, 1, 1 )
	return X

def crease( X, eyes, spec, raw ):
	"""0..1 along the line of the upper lid's fold, for the shade that lies in it"""
	lid = spec[ 'lid' ]
	up = line( ( lid[ 0 ], *lid[ 1:4 ], lid[ 4 ] ) )
	T = np.array( spec[ 'fold' ], float )
	m = np.zeros( len( X ) )
	R = rails( raw )[ ::2 ] if 'plate' in spec else ( None, None )
	for ( c, r ), sg, rl in zip( eyes, ( 1, -1 ), R ):
		k = np.nonzero(
			( np.linalg.norm( X - c, axis=1 ) < 2.2 * r ) & ( X[ :, 2 ] > c[ 2 ] - .1 * r )
		)[ 0 ]
		az, el, l = angles( ( X[ k ] - c ) * ( sg, 1, 1 ) )
		h = above( az, el, l, lid, r, up, None if rl is None else ( rl - c ) * ( sg, 1, 1 ) )
		hc, D = np.interp( az, T[ :, 0 ], T[ :, 1 ] ), np.interp( az, T[ :, 0 ], T[ :, 2 ] )
		m[ k ] = np.exp( -( ( h - hc - .01 ) / .050 ) ** 2 ) * np.clip(
			D / max( T[ :, 2 ].max(), 1e-6 ), 0, 1
		)
	return m

# where that flesh lies ( degrees from the corner ), how big it is and how deep it sits, cm
CORNER = ( 6.5, 1.5, .185, .115, .095, .050 )

def corner( c, r, sg, lid, at, n=18 ):
	"""The small pink flesh in the inner corner of an eye ( cm ): V, F"""
	a, e = np.radians( lid[ 0 ][ 0 ] + at[ 0 ] ), np.radians( lid[ 0 ][ 1 ] + at[ 1 ] )
	d = np.array( [ sg * np.sin( a ) * np.cos( e ), np.sin( e ), np.cos( a ) * np.cos( e ) ] )
	s = nz( np.cross( ( 0, 1., 0 ), d ) )
	u = np.cross( d, s )
	f, g = np.linspace( 0, np.pi, n ), np.linspace( 0, 2 * np.pi, 2 * n, endpoint=False )
	P = np.stack(
		[
			np.outer( np.sin( f ), np.cos( g ) ), np.outer( np.sin( f ), np.sin( g ) ),
			np.outer( np.cos( f ), np.ones( 2 * n ) )
		],
		-1
	).reshape( -1, 3 )
	k = r / 1.5
	V = c + d * ( r - at[ 5 ] * k ) + (
		P[ :, :1 ] * s * at[ 2 ] + P[ :, 1:2 ] * u * at[ 3 ] + P[ :, 2: ] * d * at[ 4 ]
	) * k
	i = np.arange( n * 2 * n ).reshape( n, 2 * n )
	j = np.roll( i, -1, 1 )
	return V, np.stack( [ i[ :-1 ], i[ 1: ], j[ 1: ], j[ :-1 ] ], -1 ).reshape( -1, 4 )
