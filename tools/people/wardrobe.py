"""What grown people wear, after what was worn in the south of old China: cloth of bast thread dyed with
plants, wrapped and tied, never cut to a figure; woven sashes; slit rings and crescents of jade, shells,
cords.

Pieces that know nothing of each other, chosen by numbers ( `wear` on the card ): hips ( a wrap: how long,
where it closes ), chest ( a band, on women ), sash, neck, ears, arms. Every piece is laid round the body
as it stands, so it fits whoever wears it.
"""

from surface import *
import cloth
import stance
from cloth import Round, bare
from strands import Field, along, rope, smooth_path

def nameof( dye, pattern, second ):
	return f'cloth:{dye}:{pattern}:{second}'

def grid( P, A, kind, both=.0011, wrap=False ):
	"""A cloth out of rows and columns of points, with an inside"""
	m, n = P.shape[ :2 ]
	i = np.arange( m * n ).reshape( m, n )
	j = np.roll( i, -1, 1 ) if wrap else i[ :, 1: ]
	i0 = i if wrap else i[ :, :-1 ]
	f = np.stack( [ i0[ :-1 ], i0[ 1: ], j[ 1: ], j[ :-1 ] ], -1 ).reshape( -1, 4 )
	V = P.reshape( -1, 3 )
	N = vnormals( V, f )
	c = V.mean( 0 )
	s = np.sign( ( N * ( V - c ) * ( 1, 1, 0 ) ).sum() )
	f = f if s > 0 else f[ :, ::-1 ]
	N = N * s
	return [
		( kind, V, f, A.reshape( -1, 3 ), 0 ), ( kind, V - N * both, f[ :, ::-1 ], A.reshape( -1, 3 ), 0 )
	]

class Fit:
	"""The body to be dressed: heights, and how far it reaches in every direction at each"""

	def __init__( s, z, look ):
		s.z, s.look = z, look
		s.b, s.F, s.g = z[ 'V' ].astype( float ), z[ 'F' ], z[ 'reach' ]
		s.crotch, s.ground = [ float( v ) for v in z[ 'marks' ] ]
		s.body = z[ 'head' ] < .5
		s.N = vnormals( s.b, s.F )
		s.trunk = s.body & ( s.g > .72 )
		s.sex = look[ 'sex' ]
		s.hip = s.crotch + ( .185 if s.sex == 'woman' else .165 ) * (
			( z[ 'off' ][ 2 ] - s.crotch ) / .66
		) ** .8
		k = s.trunk
		lo, hi = s.b[ k ].min( 0 ), s.b[ k ].max( 0 )
		s.sdf = Field(
			s.b[ k ], s.N[ k ], ( -.30, -.28, s.crotch - .62 ), ( .30, .28, s.crotch + .50 ), .010
		)

	def spans( s, z0, z1, n, na=420, off=.004 ):
		"""The way round the body, straight from bulge to bulge as a cloth goes, at n heights from z0 down
		to z1
		"""
		a = np.arange( na ) / na * 2 * np.pi
		D = np.stack( [ np.sin( a ), -np.cos( a ) ], 1 )
		hs = np.linspace( z0, z1, n )
		low = s.b[ s.trunk & ( s.b[ :, 2 ] < max( z0, z1 ) + .03 ) & ( s.b[ :, 2 ] > min( z0, z1 ) - .03 ) ]
		zz = np.linspace( min( z0, z1 ), max( z0, z1 ), 12 )
		yy = np.array(
			[
				(
					lambda q: ( np.percentile( q, 2 ) + np.percentile( q, 98 ) ) / 2 if len( q ) > 9
					else np.nan
				)( low[ abs( low[ :, 2 ] - v ) < .022, 1 ] ) for v in zz
			]
		)
		ok = np.isfinite( yy )
		yc = np.interp( hs, zz[ ok ], yy[ ok ] )
		W = np.zeros( ( n, na ) )
		for i, h in enumerate( hs ):
			q = low[ abs( low[ :, 2 ] - h ) < .013 ][ :, :2 ] - ( 0, yc[ i ] )
			W[ i ] = ( q @ D.T ).max( 0 ) if len( q ) > 30 else W[ i - 1 ]
		# from the support in every direction to the hull's own radius there
		c, sn = np.cos( a[ None ] - a[ :, None ] ), 0
		R = np.empty_like( W )
		for i in range( n ):
			R[ i ] = np.where( c > .05, W[ i ][ :, None ] / np.maximum( c, .05 ), 9. ).min( 0 )
		for _ in range( 6 ):
			R = .5 * R + .25 * ( np.roll( R, 2, 1 ) + np.roll( R, -2, 1 ) )
		R[ 1:-1 ] = .5 * R[ 1:-1 ] + .25 * ( R[ :-2 ] + R[ 2: ] )
		return a, hs, yc, R + off

def broad( p, k=9 ):
	"""A push at single spots, given to all the cloth round them, so that nothing shows as a dent"""
	q = p
	for ax in ( 0, 1 ):
		n = k if ax == 0 else 2 * k
		w = np.exp( -.5 * ( np.arange( -n, n + 1 ) / ( .5 * n ) ) ** 2 )
		pad = [ ( n, n ) if a == ax else ( 0, 0 ) for a in ( 0, 1 ) ]
		e = np.pad( q, pad, 'edge' )
		m = np.max( [ np.roll( e, i, ax ) for i in range( -n, n + 1 ) ], 0 )
		q = np.apply_along_axis( lambda c: np.convolve( c, w / w.sum(), 'same' ), ax, m )
		q = q[ n:-n ] if ax == 0 else q[ :, n:-n ]
	return np.maximum( p, q )

def belt( f, high=.056, top=None, off=.0132 ):
	"""Where a sash lies, tight round the hips: angles, heights, middles, radii, and how much higher it
	sits on one side. What it holds is pressed in to stay under it; above that its edge closes on the
	skin
	"""
	z0 = ( top or f.hip ) + .5 * high + .004
	a, hs, yc, R = f.spans( z0, z0 - high, 26, off=off )
	R = R - ( off - .0036 ) * ( 1 - ss( .001, .0125, z0 - hs ) )[ :, None ]
	f.belt = ( a, hs, yc, R, .006 * np.sin( a - .6 ) )
	return f.belt

def held( f, P, gap=.0024, slope=.85 ):
	"""Points of a cloth under the belt: no further out than it lets them; below its edge the cloth comes
	out from under it little by little
	"""
	a, hs, yc, R, tilt = f.belt
	c = np.interp( P[ ..., 2 ], hs[ ::-1 ], yc[ ::-1 ] )
	x, y = P[ ..., 0 ], P[ ..., 1 ] - c
	b = np.arctan2( x, -y ) % ( 2 * np.pi )
	r = np.hypot( x, y )
	fa = b / ( 2 * np.pi ) * len( a )
	i = fa.astype( int ) % len( a )
	j = ( i + 1 ) % len( a )
	t = fa - np.floor( fa )
	up = tilt[ i ] * ( 1 - t ) + tilt[ j ] * t
	z = P[ ..., 2 ] - up
	fh = np.clip( ( hs[ 0 ] - z ) / ( hs[ 0 ] - hs[ -1 ] ), 0, 1 ) * ( len( hs ) - 1 )
	h = np.minimum( fh.astype( int ), len( hs ) - 2 )
	v = fh - h
	at = lambda q: ( R[ q, i ] * ( 1 - t ) + R[ q, j ] * t )
	most = at( h ) * ( 1 - v ) + at( h + 1 ) * v - gap + slope * np.maximum( 0, hs[ -1 ] + .002 - z )
	k = np.minimum( 1., most / np.maximum( r, 1e-6 ) )
	Q = P.copy()
	Q[ ..., 0 ] = x * k
	Q[ ..., 1 ] = c + y * k
	return Q

def wrap(
	f, rg, long_=.42, at=.5, dye='indigo', pattern='plain', second='hemp', top=None, slit=.10, flare=1.
):
	"""A cloth once and a bit round the hips, its outer end lying over the inner one at the angle `at`,
	held by what is tied over it; long_: its length as a share of the way from the hips to the ground
	"""
	z0 = ( top or f.hip ) + .012
	z1 = z0 - long_ * ( z0 - f.ground )
	nh = 100
	a, hs, yc, R = f.spans( z0, z1, nh, off=.0048 )
	y_ = yc.copy()
	for i in range( 1, nh ):
		yc[ i ] = yc[ i - 1 ] + .55 * ( y_[ i ] - yc[ i - 1 ] ) * .12
		back = -( yc[ i ] - y_[ i ] ) * -np.cos( a )
		# it hangs from where the hips are widest, and does not follow the flesh in again below
		R[ i ] = np.maximum( R[ i ] + np.maximum( 0, back ), .9945 * R[ i - 1 ] )
	over = .75
	nb = 470
	b = np.linspace( at, at + 2 * np.pi + over, nb )
	u = ( ( z0 - hs ) / ( z0 - z1 ) )[ :, None ]
	r = np.stack( [ np.interp( b, a, R[ i ], period=2 * np.pi ) for i in range( nh ) ] )
	lay = ss( at + 2 * np.pi - .35, at + 2 * np.pi - .02, b )[ None ] * .0044
	w = np.convolve( np.pad( rg.uniform( 0, 1, nb ), 16, 'reflect' ), np.ones( 33 ) / 33, 'valid' )
	ph = np.cumsum( .5 + 1.1 * w )
	ph = ph / ph[ -1 ] * 2 * np.pi * ( 9 + 4 * long_ )
	deep = ( .0012 + .0125 * long_ ** .7 * u ** 1.25 ) * flare
	fold = np.sin(
		ph[ None ] + 1.1 * np.sin( 2.0 * u + .13 * ph[ None ] )
	) + .4 * np.sin( 2.1 * ph[ None ] + 1.7 + 1.3 * u )
	r = r + lay + u * .020 * long_ * flare + deep * ( fold + 1.15 ) * .8 - .0008 * np.sin(
		60 * u + 3 * np.sin( b * 2 )
	)[ :, : ] * ( 1 - ss( 0, .16, u ) )
	end = ss( at + 2 * np.pi + over - 1.1, at + 2 * np.pi + over, b )[ None ]
	hem = u * ( 1 - slit * end ** 1.6 )
	zz = z0 - hem * ( z0 - z1 ) + .003 * u * np.sin( ph[ None ] * .5 )
	y = np.interp( zz, hs[ ::-1 ], yc[ ::-1 ] )
	P = np.stack( [ np.sin( b )[ None ] * r, y - np.cos( b )[ None ] * r, zz ], -1 )
	d, m = f.sdf( P.reshape( -1, 3 ) )
	m[ :, 2 ] = 0
	P = P + nz( m ).reshape( P.shape ) * broad(
		np.maximum( 0, .0035 - d ).reshape( P.shape[ :2 ] )
	)[ ..., None ]
	if hasattr( f, 'belt' ):
		out_ = ss( at + 2 * np.pi - .35, at + 2 * np.pi - .02, b )[ None ]
		under = held( f, P, .0066 )
		over_ = held( f, P, .0024 )
		P = under + ( over_ - under ) * out_[ ..., None ]
	s = np.concatenate( [ [ 0 ], np.cumsum( np.linalg.norm( np.diff( P[ 30 ], axis=0 ), axis=1 ) ) ] )
	A = np.stack(
		np.broadcast_arrays( s[ None ] * 100, ( zz - z1 ) * 100, 1. * ( long_ * ( z0 - f.ground ) * 100 ) ),
		-1
	)
	kind = nameof( dye, pattern, second )
	out = grid( P, A, kind )
	e = P[ :, -1 ]
	n = nz( np.cross( np.gradient( P[ :, -1 ], axis=0 ), P[ :, -1 ] - P[ :, -4 ] ) )
	for Q, r_ in ( ( P[ -1 ], .0016 ), ( P[ :, -1 ], .0014 ) ):
		V, F_, A_ = rope( smooth_path( Q, 2 ), r_, lay=2.6, strands=2, seed=3 )
		# the edge is whipped with its own thread
		out.append( ( f'cord:{dye}', V, F_, A_, 0 ) )
	# how far out the cloth comes, with its folds, at each height and angle: what hangs before it hangs
	# outside that
	c_ = f.belt[ 2 ].mean() if hasattr( f, 'belt' ) else yc.mean()
	x, y = P[ ..., 0 ], P[ ..., 1 ] - c_
	most = np.zeros( ( nh, len( a ) ) )
	np.maximum.at(
		most,
		(
			np.repeat( np.arange( nh ), nb ),
			(
				np.arctan2( x, -y ).ravel() % ( 2 * np.pi ) / ( 2 * np.pi ) * len( a )
			).astype( int ) % len( a )
		),
		np.hypot( x, y ).ravel()
	)
	most = np.max( [ np.roll( most, i, 1 ) for i in range( -3, 4 ) ], 0 )
	f.outer = ( c_, P[ ..., 2 ].mean( 1 ), most )
	return out

def before( f, P, gap=.0035 ):
	"""How far points have to go out to hang before the wrap ( metres; 0 where they do, or below it ), and
	the way out
	"""
	c, hs, most = f.outer
	x, y = P[ ..., 0 ], P[ ..., 1 ] - c
	r = np.hypot( x, y )
	na = most.shape[ 1 ]
	fa = np.arctan2( x, -y ) % ( 2 * np.pi ) / ( 2 * np.pi ) * na
	i = fa.astype( int ) % na
	t = fa - np.floor( fa )
	fh = np.clip(
		np.interp( P[ ..., 2 ], hs[ ::-1 ], np.arange( len( hs ) )[ ::-1 ] ), 0, len( hs ) - 1.001
	)
	h = fh.astype( int )
	v = fh - h
	at = lambda q: most[ q, i ] * ( 1 - t ) + most[ q, ( i + 1 ) % na ] * t
	return np.maximum(
		0, at( h ) * ( 1 - v ) + at( h + 1 ) * v + gap - r
	) * ( P[ ..., 2 ] > hs[ -1 ] - .004 ), np.stack( [ x / r, y / r, 0 * r ], -1 )

def sash(
	f, rg, high=.056, dye='madder', pattern='meander', second='hemp', at=.55, tails=( .30, .24 ), top=None
):
	"""A woven band tied over the wrap's upper edge, its two ends hanging"""
	a, hs, yc, R, tilt = f.belt if hasattr( f, 'belt' ) else belt( f, high, top )
	z0, z1 = hs[ 0 ], hs[ -1 ]
	u = np.linspace( -1, 1, 26 )[ :, None ]
	tilt = tilt[ None ]
	r = R + .0012 * np.sin( 5 * u + 2.5 * np.sin( 2 * a )[ None ] ) + .0010 * ( 1 - u ** 2 )
	P = np.stack(
		[ np.sin( a )[ None ] * r, yc[ :, None ] - np.cos( a )[ None ] * r, hs[ :, None ] + tilt ], -1
	)
	s = a * r.mean() * 100
	A = np.stack( np.broadcast_arrays( s[ None ], ( hs[ :, None ] - z1 ) * 100, high * 100 ), -1 )
	kind = nameof( dye, pattern, second )
	out = grid( P, A, kind, wrap=True )
	k = int( ( at % ( 2 * np.pi ) ) / ( 2 * np.pi ) * len( a ) )
	c = P[ 13, k ]
	o = nz( np.array( [ np.sin( at ), -np.cos( at ), 0. ] ) )
	t = np.array( [ np.cos( at ), np.sin( at ), 0. ] )
	# the knot: a turn of the band drawn together
	th = np.linspace( 0, 2 * np.pi, 80 )
	for q, tw in ( ( 0., .5 ), ( .006, -.6 ) ):
		C = c + o * ( .006 + q ) + np.stack(
			[ np.cos( th ) * .017, np.sin( th ) * .015, .3 * np.sin( 2 * th ) * .010 ], 1
		) @ np.stack( [ t, np.array( [ 0, 0, 1. ] ), o ] )
		V, F_, A_ = rope( C, .0072, lay=3.4, strands=3, seed=int( q * 1e3 ) + 5, lump=.12 )
		out.append( ( f'cord:{dye}', V, F_, A_, 0 ) )
	for j, L in enumerate( tails ):
		nv, nu = 60, 13
		v = np.linspace( 0, 1, nv )
		x = np.linspace( -1, 1, nu )
		wd = .5 * high * ( .45 + .55 * ss( 0, .22, v ) )
		sg = 1 if j else -1
		mid = c + o * .013 + t * (
			sg * .010 + sg * .030 * v
		)[ :, None ] - np.array( [ 0, 0, 1. ] ) * ( L * v )[ :, None ]
		zz = mid[ :, 2 ]
		rr = np.interp(
			zz, f.outer[ 1 ][ ::-1 ],
			f.outer[ 2 ][
				:,
				int(
					( ( at + sg * .1 ) % ( 2 * np.pi ) ) / ( 2 * np.pi ) * f.outer[ 2 ].shape[ 1 ]
				) % f.outer[ 2 ].shape[ 1 ]
			][ ::-1 ]
		) if hasattr( f, 'outer' ) else np.full( nv, np.hypot( c[ 0 ], c[ 1 ] ) )
		far = np.hypot( mid[ :, 0 ], mid[ :, 1 ] - yc.mean() )
		mid = mid + o * np.maximum( rr + .012 - far, -.02 * ss( .1, .5, v ) )[ :, None ]
		mid = smooth_path( mid, 12 )
		P = mid[ :, None ] + t[ None, None ] * (
			wd[ :, None ] * x[ None ]
		)[ ..., None ] + o[ None, None ] * (
			.0035 * np.sin( 2.2 * x[ None ] + 5 * v[ :, None ] + j ) * ss( .05, .4, v )[ :, None ]
		)[ ..., None ]
		if hasattr( f, 'outer' ):
			go, way = before( f, P )
			go = broad( go * ss( .02, .12, v )[ :, None ], 5 )
			P = P + way * go[ ..., None ]
		A = np.stack(
			np.broadcast_arrays( v[ :, None ] * L * 100, ( x[ None ] + 1 ) * .5 * high * 100, high * 100 ),
			-1
		)
		out += grid( P, A, kind )
		for q in range( 9 ):
			p = P[ -1, int( q * ( nu - 1 ) / 8 ) ]
			l = .038 * rg.uniform( .8, 1.15 )
			w_ = np.linspace( 0, 1, 14 )[ :, None ]
			Q = p + w_ * np.array( [ 0, 0, -l ] ) + .0018 * np.sin( w_ * 4 + q ) * t
			go, way = before( f, Q, .0025 ) if hasattr( f, 'outer' ) else ( np.zeros( len( Q ) ), 0 * Q )
			go = np.maximum.accumulate( go )
			go = np.convolve( np.pad( go, 2, 'edge' ), np.ones( 5 ) / 5, 'valid' )
			go[ 0 ] = 0
			V, F_, A_ = rope( Q + way * go[ :, None ], .0011, lay=2.2, strands=2, seed=q )
			out.append( ( f'cord:{second}', V, F_, A_, 0 ) )
	return out

def carried( look, was ):
	"""The band's places were drawn on a body whose trunk was `was` times the base body's: a height there, on
	the body as it is now
	"""
	st = stance.Stance( look[ 'body' ], look[ 'build' ], look[ 'stand' ], look[ 'cut' ] )
	q = np.linspace( .5, 1.7, 700 )
	a, b = st.heights( was )( q ), st.heights()( q )
	return lambda z: np.interp( z, a, b )

def bowed( z, look, pts ):
	"""Places about the neck and shoulders, where a rounded back has carried them"""
	pts = np.array( pts, float )
	d = z[ 'nodK' ].astype( float ) - np.array( [ 0, .012, look[ 'cut' ] - .015 ] )
	return pts + ss( 1.25, 1.40, pts[ :, 2 ] )[ :, None ] * d

def band( f, rg, dye='sky', pattern='plain', second='hemp', knot=.0 ):
	"""A cloth wound round a woman's chest and tucked in"""
	H = carried( f.look, 1.05 )
	z = f.z
	S = Round( f.b, bare( z, .66 ), H( 1.060 ), H( 1.275 ), off=.0050 )
	top = lambda a: H( 1.232 ) - .018 * ( 1 + np.cos( a + np.pi ) ) / 2 + .006 * np.exp(
		-( ( abs( ( a + np.pi ) % ( 2 * np.pi ) - np.pi ) - .55 ) / .30 ) ** 2
	)
	bot = lambda a: H( 1.094 ) + .010 * ( 1 + np.cos( a + np.pi ) ) / 2
	a = np.arange( 400 ) / 400 * 2 * np.pi
	v = np.linspace( 0, 1, 60 )[ :, None ]
	zz = bot( a )[ None ] + v * ( top( a ) - bot( a ) )[ None ]
	fold = .0011 * np.sin(
		23 * v + 1.6 * np.sin( 2 * a )[ None ] + .9 * np.sin( 5 * a + 1 )[ None ]
	) + .0007 * np.sin( 47 * v + 3 * np.sin( 3 * a + 2 )[ None ] )
	lip = .0016 * ( np.exp( -( v / .05 ) ** 2 ) + np.exp( -( ( 1 - v ) / .05 ) ** 2 ) )
	P = S(
		np.broadcast_to( a, zz.shape ).ravel(), zz.ravel(), ( .0010 + fold + lip ).ravel()
	).reshape( *zz.shape, 3 )
	A = np.stack( np.broadcast_arrays( a[ None ] * .14 * 100, ( zz - zz.min() ) * 100, 14. ), -1 )
	kind = nameof( dye, pattern, second )
	out = grid( P[ ::-1 ], A[ ::-1 ], kind, wrap=True )
	for q, r_ in ( ( top, .0019 ), ( bot, .0019 ) ):
		th = np.linspace( 0, 2 * np.pi, 361 )
		V, F_, A_ = rope( S( th, q( th ), .0030 ), r_, lay=2.6, strands=2, seed=2 )
		out.append( ( f'cord:{dye}', V, F_, A_, 0 ) )
	return out

def ring_about( f, g0, sg, off=.0012, n=120 ):
	"""A closed way round an arm or a wrist: g0 the way along the skin from the finger tips"""
	k = f.body & ( abs( f.g - g0 ) < .012 ) & ( f.b[ :, 0 ] * sg > .02 )
	q = f.b[ k ]
	k2 = f.body & ( abs( f.g - g0 ) < .05 ) & ( f.b[ :, 0 ] * sg > .02 )
	_, _, w = np.linalg.svd( f.b[ k2 ] - f.b[ k2 ].mean( 0 ), full_matrices=False )
	c = q.mean( 0 )
	ax = nz(
		f.b[ f.body & ( abs( f.g - g0 - .04 ) < .012 ) & ( f.b[ :, 0 ] * sg > .02 ) ].mean( 0 )
		- f.b[ f.body & ( abs( f.g - g0 + .04 ) < .012 ) & ( f.b[ :, 0 ] * sg > .02 ) ].mean( 0 )
	)
	arm = f.b[ f.body & ( abs( f.g - g0 ) < .052 ) & ( f.b[ :, 0 ] * sg > .02 ) ]
	h_ = ( arm - c ) @ ax
	q = arm[ abs( h_ ) < .007 ]
	c = c + ( ( q - c ) - ( ( q - c ) @ ax )[ :, None ] * ax ).mean( 0 )
	e1 = nz( np.cross( ax, ( 0, 1., 0 ) ) )
	e2 = np.cross( ax, e1 )
	th = np.linspace( 0, 2 * np.pi, n )
	D = np.cos( th )[ :, None ] * e1 + np.sin( th )[ :, None ] * e2
	v = q - c
	v = v - ( v @ ax )[ :, None ] * ax
	W = ( v @ D.T ).max( 0 )
	C = np.cos( th[ None ] - th[ :, None ] )
	R = np.where( C > .05, W[ :, None ] / np.maximum( C, .05 ), 9 ).min( 0 )
	R = np.convolve( np.pad( R[ :-1 ], 6, 'wrap' ), np.ones( 13 ) / 13, 'valid' )
	R = np.append( R, R[ 0 ] ) + off
	return c, ax, D, R

def armlet( f, g0, sg, kind='cord', r=.0032, turns=3, stone=False ):
	c, ax, D, R = ring_about( f, g0, sg, off=r * .8 )
	if stone:
		# a bangle of jade, a little too wide, resting where the hand begins to broaden
		R = np.full( len( R ), R.max() + .0025 )
		th = np.linspace( 0, 2 * np.pi, len( R ) )
		m = 16
		p = np.linspace( 0, 2 * np.pi, m, endpoint=False )
		C = c + D * R[ :, None ]
		V = C[ :-1, None ] + D[ :-1, None ] * ( .0036 * np.cos( p ) )[ None, :, None ] + ax[ None, None ] * (
			.0055 * np.sin( p )
		)[ None, :, None ]
		n = len( R ) - 1
		i = np.arange( n * m ).reshape( n, m )
		j = np.roll( i, -1, 0 )
		i2, j2 = np.roll( i, -1, 1 ), np.roll( j, -1, 1 )
		return [
			(
				'jade', V.reshape( -1, 3 ), np.stack( [ i, j, j2, i2 ], -1 ).reshape( -1, 4 ),
				V.reshape( -1, 3 ) * 100, 0
			)
		]
	th = np.linspace( 0, 2 * np.pi * turns, 110 * turns )
	q = np.interp( th % ( 2 * np.pi ), np.linspace( 0, 2 * np.pi, len( R ) ), R )
	d = np.stack(
		[
			np.interp( th % ( 2 * np.pi ), np.linspace( 0, 2 * np.pi, len( R ) ), D[ :, k ] )
			for k in range( 3 )
		],
		1
	)
	V, F_, A_ = rope(
		c + nz( d ) * q[ :, None ] + ax * ( 1.9 * r * ( th / ( 2 * np.pi ) - turns / 2 ) )[ :, None ], r,
		lay=2.3, strands=3, seed=2
	)
	return [ ( kind, V, F_, A_, 0 ) ]

def jue( f, sg, size=.0125 ):
	"""A slit ring of jade in the ear"""
	j = ( ( f.z[ 'rest' ] - ( 7.55 * sg, -1.55, 1.35 ) ) ** 2 ).sum( 1 ).argmin()
	p = f.b[ j ] + f.N[ j ] * .0018 + np.array( [ 0, 0, -size * .80 ] )
	out = nz( f.N[ j ] * ( 1, 1, 0 ) + np.array( [ 0, -.35, 0 ] ) )
	t = np.cross( ( 0, 0, 1. ), out )
	up = np.array( [ 0, 0, 1. ] )
	th = np.radians( np.linspace( 97, 443, 70 ) )
	m = 14
	q = np.linspace( 0, 2 * np.pi, m, endpoint=False )
	sq = lambda v: np.sign( v ) * abs( v ) ** .7
	r0, w, h = size * .66, size * .34, .0021
	V = p + (
		( r0 + w * sq( np.cos( q ) )[ None ] ) * np.cos( th )[ :, None ]
	)[ ..., None ] * t + (
		( r0 + w * sq( np.cos( q ) )[ None ] ) * np.sin( th )[ :, None ]
	)[ ..., None ] * up + ( h * sq( np.sin( q ) )[ None ] * np.ones( ( 70, 1 ) ) )[ ..., None ] * out
	i = np.arange( 70 * m ).reshape( 70, m )
	k = np.roll( i, -1, 1 )
	F_ = np.concatenate(
		[
			np.stack( [ i[ :-1 ], i[ 1: ], k[ 1: ], k[ :-1 ] ], -1 ).reshape( -1, 4 ),
			np.stack(
				[
					i[ 0, :m // 2 ], i[ 0, 1:m // 2 + 1 ], i[ 0, ::-1 ][ :m // 2 ],
					np.roll( i[ 0, ::-1 ], 1 )[ :m // 2 ]
				],
				-1
			)
		]
	)
	return [ ( 'jade', V.reshape( -1, 3 ), F_, V.reshape( -1, 3 ) * 100, 0 ) ]

def settled( P, sdf, clear, heavy=4., steps=420 ):
	"""A closed cord let go: every piece keeps its length, falls, and lies on the skin where it meets it;
	what hangs from its lowest point draws it down there
	"""
	n = 88
	Q = np.concatenate( [ P, P[ :1 ] ] ) if np.linalg.norm( P[ 0 ] - P[ -1 ] ) > 1e-4 else P
	s = np.concatenate( [ [ 0 ], np.cumsum( np.linalg.norm( np.diff( Q, axis=0 ), axis=1 ) ) ] )
	x = np.stack( [ np.interp( np.arange( n ) / n * s[ -1 ], s, Q[ :, k ] ) for k in range( 3 ) ], 1 )
	L = s[ -1 ] / n
	v = np.zeros_like( x )
	m = int( x[ :, 2 ].argmin() )
	w = np.ones( n )
	w[ [ m - 1, m, ( m + 1 ) % n ] ] = 1 / heavy
	ev = np.arange( 0, n, 2 )
	dt = 1 / 200.
	for i in range( steps ):
		v[ :, 2 ] -= 9.8 * dt
		y = x + v * dt * .97
		for j in range( 44 ):
			for a in ( ev, ev + 1 ):
				b = ( a + 1 ) % n
				d = y[ b ] - y[ a ]
				l = np.linalg.norm( d, axis=1 ).clip( 1e-9 )
				c = ( d * ( ( l - L ) / l / ( w[ a ] + w[ b ] ) )[ :, None ] )
				y[ a ] += c * w[ a, None ]
				y[ b ] -= c * w[ b, None ]
			if j % 4 == 0:
				# a cord does not fold sharply
				y += .10 * ( ( np.roll( y, 1, 0 ) + np.roll( y, -1, 0 ) ) / 2 - y )
			if j % 4 == 3:
				d, N = sdf( y )
				k = np.maximum( clear - d, 0 )
				y += N * k[ :, None ]
		t = y - x
		on = d < clear + .0006
		t[ on ] -= ( t - N * ( t * N ).sum( 1 )[ :, None ] )[ on ] * .55
		x = x + t
		# the skin holds it a little
		v = t / dt * ( .96 if i < steps * .7 else .85 )
	r = np.roll( x, n // 2 - m, 0 )
	return smooth_path( np.concatenate( [ r, r[ :1 ] ] ), 2 )

def neck( f, rg, what='huang', drop=.105 ):
	"""A cord round the neck, and what hangs from it: a crescent of jade, a row of shells, or a few beads
	of stone
	"""
	z = f.z
	man = f.sex == 'man'
	zc = f.look[ 'cut' ]
	low = zc - .055 - drop
	half = np.array(
		[
			( 0, -.115, low ), ( .032, -.108, low + .030 ), ( .066 if man else .056, -.070, zc - .058 ),
			( .070 if man else .058, -.015, zc - .020 ), ( .044, .034, zc - .002 ), ( 0, .050, zc - .002 )
		]
	)
	pts = np.concatenate( [ half * ( -1, 1, 1 ), half[ -2::-1 ] ] )[ ::1 ]
	pts = np.concatenate( [ half[ ::-1 ] * ( -1, 1, 1 ), half[ 1: ] ] )
	on = ( f.body & ( f.g > .60 ) ) | ( ~f.body & ( z[ 'rest' ][ :, 1 ] < -6. ) )
	whole = Field( f.b[ on ], f.N[ on ], ( -.24, -.24, zc - .32 ), ( .24, .20, zc + .07 ), .008 )
	w = curve( bowed( z, f.look, pts ), 260 )
	w = cloth.lay( w, whole, .0034, 60, 2 )
	w = settled( cloth.taut( w, whole, .0032, 300 ), whole, .0030 )
	w = np.stack(
		[
			np.interp( np.linspace( 0, 1, 260 ), np.linspace( 0, 1, len( w ) ), w[ :, k ] )
			for k in range( 3 )
		],
		1
	)
	out = []
	if what == 'shells':
		V, F_, A_ = rope( w, .0017, lay=2.3, strands=3, seed=4 )
		out.append( ( 'cord3', V, F_, A_, 0 ) )
		l = along( w )
		m = int( np.argmin( w[ :, 2 ] ) )
	else:
		V, F_, A_ = rope( w, .0019, lay=2.3, strands=3, seed=4 )
		out.append( ( 'cord2', V, F_, A_, 0 ) )
		l = along( w )
		m = int( np.argmin( w[ :, 2 ] ) )
	d, n = whole( w[ m ][ None ] )
	o = nz( n[ 0 ] * ( 0, 1, .3 ) )
	if what == 'huang':
		R0, R1 = .024, .040
		th = np.radians( np.linspace( 205, 335, 60 ) )
		q = np.linspace( 0, 2 * np.pi, 14, endpoint=False )
		sq = lambda v: np.sign( v ) * abs( v ) ** .65
		r0, wd = ( R0 + R1 ) / 2, ( R1 - R0 ) / 2
		up = nz( np.array( [ 0, 0, 1. ] ) - o * o[ 2 ] )
		t = np.cross( up, o )
		c = w[ m ] + up * .021 + o * .0030
		taper = np.minimum( 1, np.minimum( np.arange( 60 ), np.arange( 60 )[ ::-1 ] ) / 3 + .55 )[ :, None ]
		V = c + (
			( r0 + wd * taper * sq( np.cos( q ) )[ None ] ) * np.cos( th )[ :, None ]
		)[ ..., None ] * t + (
			( r0 + wd * taper * sq( np.cos( q ) )[ None ] ) * np.sin( th )[ :, None ]
		)[ ..., None ] * up + ( .0026 * sq( np.sin( q ) )[ None ] * np.ones( ( 60, 1 ) ) )[ ..., None ] * o
		i = np.arange( 60 * 14 ).reshape( 60, 14 )
		k = np.roll( i, -1, 1 )
		F_ = np.stack( [ i[ :-1 ], i[ 1: ], k[ 1: ], k[ :-1 ] ], -1 ).reshape( -1, 4 )
		caps = [
			np.array( [ [ r[ a ], r[ a + 1 ], r[ 12 - a ], r[ 13 - a ] ] for a in range( 6 ) ] )
			for r in ( i[ 0 ], i[ -1 ][ ::-1 ] )
		]
		out.append(
			( 'jade', V.reshape( -1, 3 ), np.concatenate( [ F_ ] + caps ), V.reshape( -1, 3 ) * 100, 0 )
		)
	elif what == 'shells':
		for j in range( -5, 6 ):
			i = int( np.clip( np.searchsorted( l, l[ m ] + j * .0125 ), 0, len( w ) - 1 ) )
			d, n = whole( w[ i ][ None ] )
			V, F_, A_ = cloth.shell(
				w[ i ] + n[ 0 ] * .002, ( .06 * j / 5, 0, -1 ), n[ 0 ],
				.0165 * ( 1 - .05 * abs( j ) ) * rg.uniform( .85, 1.15 ), rg
			)
			out.append( ( 'shell', V, F_, A_, 0 ) )
	else:
		for j in range( -3, 4 ):
			i = int( np.clip( np.searchsorted( l, l[ m ] + j * .0118 ), 2, len( w ) - 3 ) )
			ax = nz( w[ i + 2 ] - w[ i - 2 ] )
			V, F_, A_ = cloth.bone(
				w[ i ] - ax * .0052, w[ i ] + ax * .0052, .0040 + .0010 * ( j == 0 ), o, rg
			)
			out.append( ( 'jade' if j % 2 == 0 else 'bone', V, F_, V * 100 if j % 2 == 0 else A_, 0 ) )
	return out

def dress( z, rg, look, w ):
	"""Everything somebody wears; returns the pieces"""
	f = Fit( z, look )
	out = []
	if w.get( 'sash' ):
		belt( f, w[ 'sash' ].get( 'high', .056 ), w[ 'sash' ].get( 'top' ) )
	if w.get( 'hips' ):
		out += wrap( f, rg, **w[ 'hips' ] )
	if w.get( 'chest' ):
		out += band( f, rg, **w[ 'chest' ] )
	if w.get( 'sash' ):
		out += sash( f, rg, **w[ 'sash' ] )
	if w.get( 'neck' ):
		out += neck( f, rg, **w[ 'neck' ] )
	for sg in w.get( 'ears', () ):
		out += jue( f, sg )
	for a in w.get( 'arms', () ):
		out += armlet( f, **a )
	return out
