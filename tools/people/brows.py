"""Eyebrows, and a young man's stubble, as drawn lines on the mean face ( cm ) with a half width along the
way. density() says how much of the skin they shade, strands() and stubble() root hairs in it. The hairs
of a brow stand up at its inner end, then sweep outward and close in on its line from both sides.
"""

from surface import *
import skin
def field( P, line, wid ):
	"""For each point: how far off the line in shares of the width, and how far along"""
	return skin.line( np.stack( [ abs( P[ :, 0 ] ), P[ :, 1 ] ], 1 ), line, wid )

def density( P, b ):
	d, f = field(
		P + .05 * np.stack( [ skin.n3( P, 2.4, 2, 3 + k ) for k in range( 3 ) ], 1 ), b[ 'line' ],
		b[ 'wid' ]
	)
	return ( 1 - ss( .55, 1.25, d ) ) * (
		.45 + .55 * ss( 0, .22, f )
	) * ( 1 - .35 * ss( .75, 1., f ) ) * ( P[ :, 2 ] > 4 )

def strands( X, F, rest, b, rg, unit=1. ):
	"""Hairs on the skin X ( any frame, `unit` its centimetre ), whose places on the mean face are `rest`:
	points ( hairs, 7, 3 ), radii
	"""
	T = tris( F )
	c = rest[ T ].mean( 1 )
	k = ( c[ :, 2 ] > 5 ) & ( c[ :, 1 ] > 4.6 ) & ( c[ :, 1 ] < 7.8 )
	T, c = T[ k ], c[ k ]
	N = vnormals( X, F )
	line = curve( np.array( b[ 'line' ], float ), 60 )
	out, R = [], []
	for sg in ( 1, -1 ):
		own = np.sign( c[ :, 0 ] ) == sg
		t_, c_ = T[ own ], c[ own ]
		near = Tree2( rest[ t_ ].mean( 1 )[ :, :2 ] )
		# the line as it runs on this skin
		L = np.array( [ X[ t_[ near( ( sg * p[ 0 ], p[ 1 ] ) ) ] ].mean( 0 ) for p in line ] )
		L = np.array( [ L[ max( 0, i - 3 ):i + 4 ].mean( 0 ) for i in range( 60 ) ] )
		along_ = nz( np.gradient( L, axis=0 ) )
		w = density( c_, b )
		e = X[ t_ ]
		ar = np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 ) * w
		i = rg.choice( len( t_ ), b[ 'n' ], p=ar / ar.sum() )
		q = rg.dirichlet( ( 1, 1, 1 ), b[ 'n' ] )[ :, :, None ]
		root = ( e[ i ] * q ).sum( 1 )
		u = nz( ( N[ t_[ i ] ] * q ).sum( 1 ) )
		rp = ( rest[ t_[ i ] ] * q ).sum( 1 )
		dd = np.linalg.norm( np.stack( [ abs( rp[ :, 0 ] ), rp[ :, 1 ] ], 1 )[ :, None ] - line, axis=2 )
		j = dd.argmin( 1 )
		f = j / 59
		hw = np.interp( f, np.linspace( 0, 1, len( b[ 'wid' ] ) ), b[ 'wid' ] )
		# + above the line
		off = ( rp[ :, 1 ] - line[ j, 1 ] ) / hw
		a = along_[ j ]
		up = nz( np.cross( a, u ) )
		up *= np.sign( ( up * b.get( 'up', UP[ int( unit < .5 ) ] ) ).sum( 1 ) )[ :, None ]
		stand = ( 1 - ss( .0, .26, f ) ) * b.get( 'stand', 1. )
		tame = b.get( 'tame', 1. )
		lean = 1.15 * stand - .55 * tame * np.clip( off, -1, 1 ) * ( 1 - stand ) + .10
		d = nz(
			a * ( 1 - .62 * stand )[ :, None ] + up * lean[ :, None ]
			+ rg.normal( 0, .13 + .16 * ( 1 - tame ), ( b[ 'n' ], 3 ) )
		)
		d = nz( d - u * ( d * u ).sum( 1 )[ :, None ] )
		ln = rg.uniform( *b[ 'long' ], b[ 'n' ] ) * (
			.62 + .38 * np.sin( np.pi * np.clip( .22 + .62 * f, 0, 1 ) )
		) * ( 1 - .40 * ( b.get( 'stand', 1. ) < 1 ) * ( 1 - ss( 0, .22, f ) ) ) * unit
		t = np.linspace( 0, 1, 7 )[ None, :, None ]
		bend = a * ( .30 * stand + .16 )[ :, None ] - up * ( .35 * tame * np.clip( off, -1, 1 ) )[ :, None ]
		H = root[ :, None ] + ln[ :, None, None ] * (
			d[ :, None ] * t + bend[ :, None ] * t ** 2 * .5 + u[ :, None ] * ( .20 * t - .16 * t ** 2 )
		)
		out.append( H )
		R.append(
			b[ 'r' ] * unit * rg.uniform( .7, 1.2, b[ 'n' ] )[ :, None ] * ( 1 - .85 * t[ 0, :, 0 ] ** 1.8 )
			* ( .9 + .1 * ( 1 - stand ) )[ :, None ]
		)
	return np.concatenate( out ), np.concatenate( R )

def stubble( X, F, rest, rg, n, long, unit=1. ):
	"""A beard of a few days: short hairs on the lip, the chin and along the jaw, thinner toward the cheek:
	points ( hairs, 4, 3 ), radii
	"""
	T = tris( F )
	c = rest[ T ].mean( 1 )
	x, y, z = abs( c[ :, 0 ] ), c[ :, 1 ], c[ :, 2 ]
	edge = np.interp( x, ( 0, 1.5, 3., 4.3, 5.7, 6.6, 7.0 ), ( -7.9, -7.6, -7.0, -6.2, -4.5, -2.4, .5 ) )
	jaw = np.exp(
		-( ( y - edge - .55 ) / 1.05 ) ** 2
	) * ss( .5, 3., x ) * ( 1 - .45 * ss( 5.2, 6.6, x ) ) * ss( -.5, 2.5, z ) * ( y < 1.5 )
	under = .5 * np.exp( -( ( y - edge + 1.2 ) / .9 ) ** 2 ) * ss( 1., 4., z )
	# a faint shadow over the lip, a tuft below it, the chin's edge
	q_ = np.stack( [ x, y ], 1 )
	d1, f1 = skin.line(
		q_, ( ( .55, -1.72 ), ( 1.5, -2.0 ), ( 2.4, -2.65 ), ( 2.95, -3.35 ) ), ( .20, .30, .26, .12 )
	)
	lip = .34 * ( 1 - ss( .5, 1.5, d1 ) ) * ss( 8, 9.5, z )
	tuft = np.exp( -( ( x / .50 ) ** 2 + ( ( y + 4.98 ) / .42 ) ** 2 ) ** 1.3 ) * ss( 8, 9.5, z )
	chin = .62 * np.exp( -( ( x / 1.55 ) ** 2 + ( ( y + 7.15 ) / .85 ) ** 2 ) ** 1.3 ) * ss( 4, 7, z )
	jaw = .16 * jaw
	under = .40 * under
	lip = np.maximum( lip, 1.25 * tuft )
	w = np.maximum.reduce(
		[ lip, chin, jaw, under ]
	) * ( .45 + .55 * ss( -.35, .35, skin.n3( c, .9, 3, 91 ) ) )
	N = vnormals( X, F )
	e = X[ T ]
	ar = np.linalg.norm( np.cross( e[ :, 1 ] - e[ :, 0 ], e[ :, 2 ] - e[ :, 0 ] ), axis=1 ) * w
	i = rg.choice( len( T ), n, p=ar / ar.sum() )
	q = rg.dirichlet( ( 1, 1, 1 ), n )[ :, :, None ]
	root = ( e[ i ] * q ).sum( 1 )
	u = nz( ( N[ T[ i ] ] * q ).sum( 1 ) )
	way = -UP[ int( unit < .5 ) ] + rg.normal( 0, .30, ( n, 3 ) )
	way = nz( way - u * ( way * u ).sum( 1 )[ :, None ] )
	ln = rg.uniform( *long, n )[ :, None, None ] * unit * ( .6 + .7 * w[ i ] )[ :, None, None ]
	t = np.linspace( 0, 1, 4 )[ None, :, None ]
	return root[ :, None ] + ln * (
		u[ :, None ] * ( .75 * t - .30 * t ** 2 ) + way[ :, None ] * ( .45 * t + .45 * t ** 2 )
	), .0036 * unit * rg.uniform( .7, 1.2, ( n, 1 ) ) * ( 1 - .55 * t[ 0, :, 0 ] )

# which way is up: in the scan's frame, in the body's
UP = ( np.array( [ 0, 1., 0 ] ), np.array( [ 0, 0, 1. ] ) )

class Tree2:
	def __init__( s, P ):
		s.P = P

	def __call__( s, p ):
		return ( ( s.P - np.asarray( p ) ) ** 2 ).sum( 1 ).argmin()
