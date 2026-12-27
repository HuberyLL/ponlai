"""What is worn, as one mesh with a kind, a dye and a pattern at each point: worn() joins the pieces
attire.py left, thins them out and says what each is made of. The renderer weaves the cloth itself.
"""

from surface import *
from dyes import DYE
from strands import along, frames

# cm from thread to thread
PITCH = .115

# over how many threads each figure repeats: plain, stripes, lozenge, waves, meander, border
FIGURES = [ ( 1, 1 ), ( 22, 22 ), ( 18, 18 ), ( 26, 11 ), ( 20, 20 ), ( 16, 64 ) ]

KIND = dict( cloth=0, cord=1, jade=2, shell=3, bone=4, wood=5, flesh=6, petal=7 )

CLOTH = dict( plain=0, stripes=1, lozenge=2, waves=3, meander=4, border=5 )

CORD = dict(
	cord=( .035, .020, .012 ), blue=( .02, .05, .10 ), cord2=( .070, .032, .016 ),
	cord3=( .13, .050, .024 ), dark=( .020, .014, .011 )
)

# at its edge or its tip, at its foot
FLOWER = dict(
	petal=( ( .86, .85, .82 ), ( .74, .72, .36 ) ), stamen=( ( .72, .46, .10 ), ( .78, .76, .52 ) ),
	bud=( ( .84, .83, .79 ), ( .40, .50, .22 ) )
)

def worn( q, ground, z, fleshtone ):
	V, N, A, S, F, W_, dye, n = [], [], [], [], [], [], [ 'none' ], 0
	tone = [ ( .5, .5, .5 ) ]
	grids = {}

	def colour( k, c ):
		if k not in dye:
			dye.append( k )
			tone.append( tuple( float( x ) for x in c ) )
		return dye.index( k )

	def add( v, nrm, a, kind, f, pat=0, c1=0, c2=0 ):
		nonlocal n
		W_.append( np.full( len( v ), len( W_ ) ) )
		V.append( v )
		N.append( nrm )
		A.append( a )
		S.append( np.tile( np.array( [ kind, pat, c1, c2 ], np.uint8 ), ( len( v ), 1 ) ) )
		F.append( f + n )
		n += len( v )

	i = 0
	before = 0
	last, lastk = 0, None
	while f'c{i}V' in q.files:
		v, f, a, k = q[ f'c{i}V' ].astype( float ), q[ f'c{i}F' ], q[ f'c{i}A' ].astype( float ), str(
			q[ f'c{i}n' ]
		)
		i += 1
		before += len( v )
		w = k.split( ':' )
		if w[ 0 ] == 'cloth':
			if len( v ) == last and k == lastk:
				last = 0
				# its inside: one layer, seen from both sides, is enough
				continue
			last, lastk = len( v ), k
			nu = int( abs( f[ 0 ] - np.roll( f[ 0 ], 1 ) ).max() )
			fg = FIGURES[ CLOTH[ w[ 2 ] ] ]
			laid = lambda c: np.stack(
				[
					c[ :, 0 ] * .01, c[ :, 1 ] * .01,
					( abs( c[ :, 1 ] - c[ :, 2 ] / 2 ) - .44 * c[ :, 2 ] ) * .01,
					c[ :, 0 ] / PITCH / fg[ 0 ], c[ :, 1 ] / PITCH / fg[ 1 ]
				],
				1
			)
			if len( v ) % nu or nu < 8:
				# a cut cloth, no grid: as it is
				add(
					v, vnormals( v, f ), laid( a ), KIND[ 'cloth' ], np.where( f >= 0, f, f[ :, :1 ] ),
					CLOTH[ w[ 2 ] ], colour( w[ 1 ], DYE[ w[ 1 ] ] ), colour( w[ 3 ], DYE[ w[ 3 ] ] )
				)
				continue
			m = len( v ) // nu
			ring = len( f ) == ( m - 1 ) * nu
			P, C = v.reshape( m, nu, 3 ), a.reshape( m, nu, 3 )
			nn = vnormals( v, f ).reshape( m, nu, 3 )
			if np.ptp( C[ 0, :, 1 ] ) < 1e-6:
				rise = C[ -1, :, 1 ] - np.median( C[ -1, :, 1 ] )
				C[ ..., 1 ] -= rise
				# ( a wrap hangs from a level edge, and its figures go with its own hem: a corner that is
				# drawn up takes them with it. On a sash's ends they are laid across )
				C[ ..., 2 ] -= rise
			wide, high = np.linalg.norm( np.diff( P, axis=1 ), axis=2 ).sum( 1 ).mean(), np.linalg.norm(
				np.diff( P, axis=0 ), axis=2
			).sum( 0 ).mean()
			ju = np.unique(
				np.round( np.linspace( 0, nu - 1, max( 5, min( nu, int( wide / .0062 ) ) ) ) ).astype( int )
			)
			jv = np.unique(
				np.round( np.linspace( 0, m - 1, max( 4, min( m, int( high / .0100 ) ) ) ) ).astype( int )
			)
			p, c, u = [ y[ jv ][ :, ju ] for y in ( P, C, nn ) ]
			if ring:
				# it closes on itself: its first threads stand there twice, and its figures go round a
				# whole number of times
				far_ = c[ 0, -1, 0 ] + ( C[ 0, 1, 0 ] - C[ 0, 0, 0 ] ) * ( nu - ju[ -1 ] )
				k_ = lambda one: max( 1, round( abs( far_ ) / one ) ) * one / abs( far_ )
				last_ = c[ :, :1 ].copy()
				last_[ ..., 0 ] = far_
				p, c, u = np.concatenate(
					[ p, p[ :, :1 ] ], 1
				), np.concatenate( [ c, last_ ], 1 ), np.concatenate(
					[ u, u[ :, :1 ] ], 1
				)
				c[ ..., 0 ] *= k_( PITCH * fg[ 0 ] )
			G = np.arange( p.shape[ 0 ] * p.shape[ 1 ] ).reshape( p.shape[ :2 ] )
			t = np.stack( [ G[ :-1, :-1 ], G[ 1:, :-1 ], G[ 1:, 1: ], G[ :-1, 1: ] ], -1 ).reshape( -1, 4 )
			p, c, u = [ y.reshape( -1, 3 ) for y in ( p, c, u ) ]
			fn = np.cross( p[ t[ 0, 1 ] ] - p[ t[ 0, 0 ] ], p[ t[ 0, 3 ] ] - p[ t[ 0, 0 ] ] )
			t = t if fn @ u[ t[ 0, 0 ] ] > 0 else t[ :, ::-1 ]
			grids[ len( W_ ) ] = G.shape
			add(
				p, u, laid( c ), KIND[ 'cloth' ], t, CLOTH[ w[ 2 ] ], colour( w[ 1 ], DYE[ w[ 1 ] ] ),
				colour( w[ 3 ], DYE[ w[ 3 ] ] )
			)
		elif w[ 0 ] in (
			'cord', 'cord2', 'cord3', 'blue', 'dark'
		) and len( v ) % 9 == 0 and len( np.unique( a[ :, 2 ] ) ) < 5:
			st = len( np.unique( a[ :, 2 ] ) )
			m = len( v ) // ( st * 9 )
			P = v.reshape( st, m, 9, 3 )
			mid = P.mean( ( 0, 2 ) )
			r = np.linalg.norm( P - mid[ None, :, None ], axis=3 ).max( ( 0, 2 ) ) * .93
			l = along( mid )
			step = 2.6 * float( np.median( r ) )
			bend = np.linalg.norm(
				np.gradient( nz( np.gradient( mid, axis=0 ) ), axis=0 ), axis=1
			).cumsum() / .14
			u = l / step + bend
			j = np.unique(
				np.round( np.interp( np.arange( 0, u[ -1 ] + 1e-6, 1. ), u, np.arange( m ) ) ).astype( int )
			)
			j = np.unique( np.concatenate( [ j, [ m - 1 ] ] ) )
			C = mid[ j ]
			shut = np.linalg.norm( mid[ 0 ] - mid[ -1 ] ) < 2.5 * r[ 0 ] and l[ -1 ] > 12 * r[ 0 ]
			tan, a1, a2 = frames( C )
			sides = 6
			ph = np.arange( sides + 1 ) / sides * 2 * np.pi
			D = np.cos( ph )[ None, :, None ] * a1[ :, None ] + np.sin( ph )[
				None, :, None
			] * a2[ :, None ]
			p = C[ :, None ] + D * r[ j ][ :, None, None ]
			G = np.arange( len( j ) * ( sides + 1 ) ).reshape( len( j ), sides + 1 )
			t = np.stack( [ G[ :-1, :-1 ], G[ :-1, 1: ], G[ 1:, 1: ], G[ 1:, :-1 ] ], -1 ).reshape( -1, 4 )
			fn = np.cross(
				p.reshape( -1, 3 )[ t[ 0, 1 ] ] - p.reshape( -1, 3 )[ t[ 0, 0 ] ],
				p.reshape( -1, 3 )[ t[ 0, 3 ] ] - p.reshape( -1, 3 )[ t[ 0, 0 ] ]
			)
			t = t if fn @ D.reshape( -1, 3 )[ t[ 0, 0 ] ] > 0 else t[ :, ::-1 ]
			turns_ = np.concatenate(
				[
					[ 0 ],
					np.cumsum(
						np.diff( l[ j ] )
						/ ( 2.2 * 2.4 * np.maximum( ( r[ j ][ 1: ] + r[ j ][ :-1 ] ) / 2, 1e-5 ) )
					)
				]
			)
			c = np.stack(
				np.broadcast_arrays(
					ph[ None ] * r[ j ][ :, None ], l[ j ][ :, None ], r[ j ][ :, None ],
					st * ph[ None ] / 2 / np.pi, ( st * turns_ )[ :, None ]
				),
				-1
			).reshape( -1, 5 )
			base = CORD[ w[ 0 ] ] if len( w ) == 1 else tuple( .75 * x for x in DYE[ w[ 1 ] ] )
			add(
				p.reshape( -1, 3 ), D.reshape( -1, 3 ), c, KIND[ 'cord' ], t, st,
				colour( 'cord-' + ( w[ 1 ] if len( w ) > 1 else w[ 0 ] ), base )
			)
		elif w[ 0 ] in FLOWER:
			# ( the petals and the tips of the threads are laid with their backs outward: the back
			# counts as a cloth's inside )
			back = np.full(
				len( f ), w[ 0 ] == 'petal'
			) | ( a[ f[ :, 0 ], 0 ] > .5 ) & ( w[ 0 ] == 'stamen' )
			f = np.where( back[ :, None ], f[ :, ::-1 ], f )
			f = np.where( f >= 0, f, f[ :, 1:2 ] )
			edge, foot = FLOWER[ w[ 0 ] ]
			add(
				v, vnormals( v, f ), np.concatenate( [ a, np.zeros( ( len( v ), 2 ) ) ], 1 ),
				KIND[ 'petal' ], f, 0, colour( w[ 0 ], edge ), colour( w[ 0 ] + '-foot', foot )
			)
		else:
			a = np.concatenate(
				[ ( a if len( a ) == len( v ) else v * 100 ), np.zeros( ( len( v ), 2 ) ) ], 1
			)
			kind = {
				'jade': 'jade', 'shell': 'shell', 'bone': 'bone', 'bead': 'bone', 'wood': 'wood'
			}[ w[ 0 ] ]
			add( v, vnormals( v, f ), a, KIND[ kind ], np.where( f >= 0, f, f[ :, :1 ] ) )
	fv, ff = z[ 'fleshV' ].astype( float ), z[ 'fleshF' ]
	ff = np.where( ff >= 0, ff, ff[ :, :1 ] )
	add(
		fv, vnormals( fv, ff ), np.concatenate( [ fv * 100, fv[ :, :2 ] * 0 ], 1 ), KIND[ 'flesh' ],
		ff if ff.shape[ 1 ] == 4 else np.concatenate( [ ff, ff[ :, :1 ] ], 1 ), 0,
		colour( 'flesh', fleshtone )
	)
	t = np.concatenate( F )
	t = np.concatenate( [ t[ :, [ 0, 1, 2 ] ], t[ :, [ 0, 2, 3 ] ] ] )
	t = t[ ( t[ :, 0 ] != t[ :, 1 ] ) & ( t[ :, 1 ] != t[ :, 2 ] ) & ( t[ :, 2 ] != t[ :, 0 ] ) ]
	say( 'worn', i, 'things,', before, '->', n, 'points,', len( t ), 'triangles' )
	return np.concatenate( V ), nz(
		np.concatenate( N )
	), np.concatenate( A ), np.concatenate( S ), t, tone, np.concatenate( W_ ), grids
