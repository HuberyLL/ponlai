"""What a card means: `of( name )` works out of the few numbers on a card everything figure.py, attire.py
and export.py read. Nothing here is set for one person: what is wrong with one is wrong with a rule.
"""

from functools import cache
import numpy as np
import ages
import base
import build
import faces
import paths
import skin

# along the lid: degrees out from straight ahead, how far above the lashes the fold lies, how deep the lid
# lies under it ( cm )
FOLDS = dict(
	fan=(
		( -50, .10, 0. ), ( -38, .13, .018 ), ( -22, .19, .042 ), ( 0, .27, .056 ), ( 30, .32, .060 ),
		( 58, .34, .056 ), ( 78, .33, .036 ), ( 92, .31, 0. )
	),
	inner=(
		( -50, .09, 0. ), ( -38, .11, .008 ), ( -22, .14, .022 ), ( 0, .19, .038 ), ( 30, .25, .048 ),
		( 58, .29, .048 ), ( 78, .30, .030 ), ( 92, .28, 0. )
	),
	none=( ( -50, .10, 0. ), ( 0, .16, 0. ), ( 92, .20, 0. ) )
)
# bows: how far one looks down when standing at ease, degrees ( a head that does not bow shows the
# underside of its jaw and looks heavy ). seen: how wide the eyes of the library's faces stand, height over
# width; open: how wide that is on the ball of an eye at rest, and top: how high its upper lid stands,
# degrees. brow, thick, low: the brow's width against the one on the face, its least and most ( cm ), and
# how much lower its hairs begin than they are seen.
# chin: how high the chin's underside stands on the body, bowed, m: the head is set by it. Set by the eyes,
# a long face sank between the shoulders. slope: how much lower the shoulders lie beside the neck, cm.
# slim: no neck is thinner than this ( half its breadth, m ): a narrow jaw draws the neck in with it, but
# the neck is the body's. tuck: how far what lies below the jaw's corner is drawn in to the neck ( a man's
# neck is as broad as his jaw )
RULE = dict(
	woman=dict(
		bows=8., open=( 50., 56.5 ), seen=( .33, .43 ), top=( 26.4, 28.6 ), brow=.80, thick=( .17, .32 ),
		low=.10, chin=1.435, slope=1.8, tuck=1., slim=.040
	),
	man=dict(
		bows=7.5, open=( 43., 49. ), seen=( .30, .40 ), top=( 21.3, 24. ), brow=.94, thick=( .22, .40 ),
		low=.10, chin=1.456, slope=.8, tuck=0., slim=0.
	)
)

def mix( a, b, t ):
	return tuple( round( float( p + ( q - p ) * t ), 4 ) for p, q in zip( a, b ) )

def lids( s, r, open_=None, top=None ):
	"""The opening of the eye: its own shape, as wide as a calm eye of the sex stands"""
	q = np.array( s[ 'lid' ], float )
	line = np.interp( q[ :, 0 ], ( q[ 0, 0 ], q[ 4, 0 ] ), ( q[ 0, 1 ], q[ 4, 1 ] ) )
	wide = np.interp( s[ 'open' ], r[ 'seen' ], open_ or r[ 'open' ] )
	y = line + ( q[ :, 1 ] - line ) * wide / ( q[ 2, 1 ] - q[ 6, 1 ] )
	y = y + np.interp( s[ 'open' ], r[ 'seen' ], top or r[ 'top' ] ) - y[ 2 ]
	return tuple( ( round( float( a ), 2 ), round( float( b ), 2 ) ) for a, b in zip( q[ :, 0 ], y ) )

def brow( s, full, r ):
	"""The brow's line and half widths, running out in a point"""
	p, h = np.array( s[ 'brow' ][ 'line' ], float ), np.array( s[ 'brow' ][ 'half' ], float )
	h = np.clip( h * r[ 'brow' ] * ( 1 + .10 * full ), *r[ 'thick' ] ) * np.interp(
		np.linspace( 0, 1, len( h ) ), ( 0, .10, .24, .50, .70, .87, 1 ), ( .62, .88, 1., .95, .70, .40, .10 )
	)
	return dict(
		line=[ [ round( float( a ), 3 ), round( float( y - r[ 'low' ] ), 3 ) ] for a, y in p ],
		wid=[ round( float( v ), 3 ) for v in h ]
	)

def not_grown( p, c, s, r, age ):
	"""A child's body and face out of those of the adult it will be"""
	y = ages.young( age )
	y1 = min( 1., y )
	p.update( base.BODY[ 'man' ], chin=1.462 - .021 * y1, tuck=0. )
	p.update( build.small( c[ 'sex' ], c[ 'frame' ], p ) )
	toward = lambda v, to: tuple( a + ( b - a ) * min( 1., 1.4 * y ) for a, b in zip( v, to ) )
	p[ 'traits' ][ 'lid' ] = lids(
		s, r, toward( r[ 'open' ], ( 54., 60. ) ), toward( r[ 'top' ], ( 27.4, 29.8 ) )
	)
	if 'margin' in p[ 'traits' ]:
		m = p[ 'traits' ][ 'margin' ]
		p[ 'traits' ][ 'margin' ] = (
			m[ 0 ] * ( 1 - .45 * y1 ), m[ 1 ] * ( 1 - .4 * y1 ), m[ 2 ] * ( 1 - .6 * y1 ), *m[ 3: ]
		)
	b = p[ 'brow' ]
	b.update(
		wid=[ v * ( 1 - .34 * y1 ) for v in b[ 'wid' ] ], n=int( b[ 'n' ] * ( 1 - .52 * y1 ) ),
		long=tuple( v * ( 1 - .22 * y1 ) for v in b[ 'long' ] ), r=b[ 'r' ] * ( 1 - .22 * y1 )
	)
	p.update(
		moves=ages.child( age ), eye=p[ 'eye' ] * ( 1 + .085 * y ), fine=.42, specks=.12,
		browhue=( .95 - .24 * y1, .26 ),
		# shorter, single, not swept out past the corner, else a doll's
		lash=tuple( v * ( 1 - .26 * y1 ) for v in ( .66, .24 ) ),
		lashes=dict(
			p[ 'lashes' ], upper=int( 240 - 60 * y1 ), lower=int( 40 - 20 * y1 ),
			r=( .0050 - .0010 * y1, .0018 ), wet=.18, wing=p[ 'lashes' ][ 'wing' ] * .4
		)
	)
	p[ 'skin' ][ 'blush' ] = .28

def colours( p, c, age ):
	"""The skin and the lips out of the skin's two pigments, the hair, the eyes"""
	woman, life = c[ 'sex' ] == 'woman', c[ 'life' ]
	mel, blood = life[ 'mel' ], life[ 'blood' ]
	tone = tuple( np.round( skin.tone( mel, blood ), 4 ).tolist() )
	lips = np.round(
		np.array( ( .50, .178, .142 ) if woman else ( .39, .180, .135 ) )
		* ( 1 + .10 * c[ 'lips' ] * np.array( [ .5, -1, -.6 ] ) )
		* np.exp( -skin.MEL * mel * .55 ) * np.exp( -skin.BLOOD * ( blood - .5 ) ), 4
	)
	if age < 18:
		# a child's lips are hardly redder than its cheeks
		k = .50 * min( 1., ages.young( age ) )
		lips = lips * ( 1 - k ) + np.array( tone ) * np.array( [ 1.0, .74, .72 ] ) * k
	p[ 'skin' ][ 'lips' ] = tuple( lips.tolist() )
	# the bare flesh at the eye was set on light skins, and glowed on a dark one
	p[ 'dim' ] = min( 1., tone[ 0 ] / .33 ) ** .7
	p.update(
		tone=tone, life=life, shine=( .95 if woman else 1. ) * ( .72 + .5 * life[ 'oily' ] ),
		fleshtone=tuple( np.array( p[ 'fleshtone' ] ) * p[ 'dim' ] ),
		iris=mix(
			( .020, .0115, .0070, .046, .0235, .0110 ), ( .034, .0180, .0098, .078, .0400, .0185 ), c[ 'eye' ]
		),
		hue=mix( ( .95, .20, .90, .28 ), ( .985, .15, .965, .27 ), c[ 'dark' ] ) if woman
		else ( .95, .24, .92, .27 ),
		white=0. if age <= 34
		else round( float( np.clip( ( age - 38 + 9 * c.get( 'grey', 0. ) ) / 38, 0, 1 ) ) ** 1.25, 3 )
	)

def aged( p, s, r, age ):
	"""The lids stand less open, the lashes thin out, the whites yellow"""
	e = build.old( age )
	p[ 'traits' ][ 'lid' ] = lids(
		s, r, tuple( v * ( 1 - .17 * e ) for v in r[ 'open' ] ), tuple( v * ( 1 - .20 * e ) for v in r[ 'top' ] )
	)
	p[ 'lashes' ].update(
		upper=int( p[ 'lashes' ][ 'upper' ] * ( 1 - .5 * e ) ),
		lower=int( p[ 'lashes' ][ 'lower' ] * ( 1 - .6 * e ) )
	)
	p[ 'lash' ] = tuple( v * ( 1 - .30 * e ) for v in p[ 'lash' ] )
	# ( a man's are set darker from the start )
	if age > 45 and p[ 'sex' ] == 'woman':
		p[ 'sclera' ] = tuple( np.array( p[ 'sclera' ] ) * ( 1 - .12 * e * np.array( [ .6, 1.1, 1.9 ] ) ) )

def face_at_rest( expression, mood ):
	"""How the face lies when nothing is felt: from stern ( -1 ) to friendly ( 1 )"""
	up, down = max( mood, 0. ), max( -mood, 0. )
	e = dict( expression )
	for k, v in dict(
		mouthSmile=.17 * up, cheekSquint=.10 * up, browInnerUp=.13 * up, browDown=-.10 * up + .14 * down,
		mouthPress=.10 * down, eyeSquint=.05 * up
	).items():
		e[ k ] = round( e.get( k, 0. ) + v, 4 )
	return e

def slid( p, s ):
	"""A card may say how far single things of a face are moved ( creator.py asks it of the mean one ).
	moves: the handles of head.py, cm. eyes: how much farther apart, higher and farther ahead ( cm ), larger
	( share ), how much more they slant ( degrees at the corners ) and stand open ( share ). ear: what is
	added to head.ears. build, level: what is added to the body's proportions, and to how the head is held
	"""
	p[ 'moves' ] = p[ 'moves' ] | s.get( 'moves', {} )
	e = s.get( 'eyes', {} )
	p[ 'eye' ] *= 1 + e.get( 'large', 0. )
	V = faces.data()[ 'V' ].astype( float )
	q = ( np.stack( [ abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ] ], 1 ) - ( 3.15, 3.7, 8.6 ) ) / ( 2.7, 2.3, 3.6 )
	near = np.exp( -( ( q ** 2 ).sum( 1 ) ** 1.5 ) )
	way = np.stack( [ np.sign( V[ :, 0 ] ) * e.get( 'apart', 0. ), 0 * near + e.get( 'high', 0. ), 0 * near + e.get( 'ahead', 0. ) ], 1 )
	p[ 'shape' ] = p[ 'shape' ] + near[ :, None ] * way
	a, y = np.array( p[ 'traits' ][ 'lid' ], float ).T
	line = np.interp( a, ( a[ 0 ], a[ 4 ] ), ( y[ 0 ], y[ 4 ] ) )
	y = line + ( y - line ) * ( 1 + e.get( 'open', 0. ) ) + e.get( 'slant', 0. ) * ( a - a[ [ 0, 4 ] ].mean() ) / 50
	p[ 'traits' ][ 'lid' ] = tuple( zip( a.tolist(), y.round( 2 ).tolist() ) )
	p[ 'ear' ] = { k: v + s.get( 'ear', {} ).get( k, 0. ) for k, v in p[ 'ear' ].items() }
	p[ 'build' ] = { k: v + s.get( 'build', {} ).get( k, 0. ) for k, v in p[ 'build' ].items() }
	p[ 'girth' ] += s.get( 'girth', 0. )

@cache
def of( name ):
	c = paths.card( name )
	sex, age = c[ 'sex' ], float( c[ 'frame' ][ 'age' ] )
	r, s = RULE[ sex ], faces.features( name, c )
	p = {
		k: dict( v ) if isinstance( v, dict ) else v
		for k, v in ( base.FACE[ sex ] | base.BODY[ sex ] ).items()
	}
	p.update(
		name=name, sex=sex, age=age, child=age < 18, seed=c[ 'seed' ], uneven=.003, shape=faces.shape( name, c ),
		under={}, stoop=0., fur=c.get( 'fur', 0. ) if age >= 17 else 0.,
		nod=( round( s[ 'stands' ] + r[ 'bows' ] + .7 * ( c[ 'nod' ][ 0 ] - 1.5 ), 2 ), *c[ 'nod' ][ 1: ] ),
		**{ k: r[ k ] for k in ( 'chin', 'slope', 'tuck', 'slim' ) },
		**{ k: c[ k ] for k in ( 'do', 'curl', 'wear', 'ink' ) },
		whiskers=c.get( 'whiskers' ), stubble=c.get( 'stubble', False ) and age >= 18
	)
	p[ 'brow' ].update( brow( s, c[ 'browfull' ], r ) )
	p[ 'traits' ][ 'lid' ] = lids( s, r )
	if sex == 'woman':
		p[ 'traits' ][ 'fold' ] = FOLDS[ c[ 'fold' ] ]
		if c[ 'fold' ] == 'none':
			m = p[ 'traits' ][ 'margin' ]
			p[ 'traits' ][ 'margin' ] = ( *m[ :3 ], 0., *m[ 4: ] )
		at = c[ 'do' ].get( 'part' )
		p[ 'skin' ].update( part=at or 0., parting=( .060, .62 if at is not None else 0. ) )
	elif c[ 'fold' ] != 'none':
		p[ 'traits' ].update(
			plate=( 6, .95, .02 ), fold=tuple( ( a, .92 * h, .8 * d ) for a, h, d in FOLDS[ c[ 'fold' ] ] ),
			soft=.09, ridge=0.
		)
	if p[ 'child' ]:
		not_grown( p, c, s, r, age )
	else:
		p.update( build.frame( sex, c[ 'frame' ], p ) )
		if sex == 'woman':
			p[ 'back' ] = .018
	colours( p, c, age )
	if age > 40:
		aged( p, s, r, age )
	p[ 'expression' ] = face_at_rest( p[ 'expression' ], c[ 'mood' ] )
	if 'slides' in c:
		slid( p, c[ 'slides' ] )
	return p
