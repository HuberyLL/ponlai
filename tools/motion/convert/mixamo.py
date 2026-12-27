"""Mixamo's animations (https://www.mixamo.com, its packs and single ones downloaded by hand as .fbx for its X Bot, 30 frames a second) as takes that take.mjs reads.

Usage:
  blender -b -P tools/motion/convert/fbx-dump.py -- <dumps> <fbx>...
  python3 -I tools/motion/convert/mixamo.py <dumps> <out>

Each .fbx is named after its pack and itself, in small letters and with hyphens: shield-sword-and-shield-slash-3.fbx, of the packs great (Great Sword), shield (Sword
and Shield), proshield (Pro Sword and Shield, of which only the two that draw the sword are others than shield's), axe (Pro Melee Axe), bow (Pro
Longbow), magic (Pro Magic), rifle (Pro Rifle), pistol (Pistol/Handgun Locomotion), injured (Male Injured), and one for a single animation.

A pack parts what one body does in one go: a shield raised, held up, lowered again are three files, each beginning in the pose the last ended in. Here
they are one take again (JOINED), and a stride that is to be gone through again and again is so for some seconds (ROUND). It fails where two of them do not meet.
"""
import glob, os, sys
import numpy as np
sys.path.insert( 0, os.path.dirname( os.path.abspath( __file__ ) ) )     # (python3 -I leaves the script's own folder out)
from vendors import convert

SHIELD, GREAT, MAGIC, BOW = 'shield-sword-and-shield-', 'great-great-sword-', 'magic-standing-', 'bow-standing-'
JOINED = {
    'shield-guarded': [ SHIELD + 'block', SHIELD + 'block-idle', SHIELD + 'block-2' ],
    'shield-guarded-hit': [ SHIELD + 'block', SHIELD + 'impact', SHIELD + 'block-2' ],
    'shield-hit': [ SHIELD + 'impact-2', SHIELD + 'idle' ],
    'shield-hit-hard': [ SHIELD + 'impact-3', SHIELD + 'idle' ],
    'shield-crouched-cut': [ SHIELD + 'crouch', SHIELD + 'slash-5', SHIELD + 'crouching-3', SHIELD + 'crouching' ],
    'shield-cuts': [ SHIELD + 'slash-3', SHIELD + 'slash' ],
    'shield-drawn': [ 'proshield-draw-sword-1', 'proshield-draw-sword-2' ],
    'shield-sheathed': [ 'shield-sheath-sword-1', 'shield-sheath-sword-2' ],
    'great-guarded': [ GREAT + 'blocking', GREAT + 'blocking-2', GREAT + 'blocking-3' ],
    'great-guarded-hit': [ GREAT + 'blocking', GREAT + 'impact', GREAT + 'blocking-3' ],
    'great-crouched-cut': [ GREAT + 'crouching', GREAT + 'slash-5', GREAT + 'crouching-2' ],
    'great-crouched-hit': [ GREAT + 'crouching', GREAT + 'impact-5', GREAT + 'crouching-2' ],
    'great-cuts': [ GREAT + 'slash', GREAT + 'slash-3' ],
    'magic-guarded': [ MAGIC + 'block-start', MAGIC + 'block-idle', MAGIC + 'block-end' ],
    'magic-guarded-hit': [ MAGIC + 'block-start', MAGIC + 'block-react-large', MAGIC + 'block-end' ],
    'bow-shot': [ BOW + 'draw-arrow', BOW + 'aim-recoil' ],
    'bow-held': [ BOW + 'draw-arrow', BOW + 'aim-overdraw' ],
    'pistol-knelt': [ 'pistol-pistol-stand-to-kneel', 'pistol-pistol-kneeling-idle', 'pistol-pistol-kneel-to-stand' ],
    'one-head-light-twice': [ 'one-head-light-right', 'one-head-light-left' ],
}
# a stride that goes round again as it ends, for as many seconds as somebody goes on
GOES_ON = 5
ROUND = [
    *( GREAT + n for n in ( 'walk', 'walk-2', 'strafe', 'strafe-2', 'strafe-4', 'run', 'run-2' ) ), *( SHIELD + n for n in ( 'walk', 'walk-2', 'strafe', 'strafe-2' ) ), *( 'axe-standing-' + n for n in ( 'walk-forward', 'walk-back', 'walk-left', 'walk-right', 'run-forward', 'run-back' ) ),
    *( 'rifle-walk-' + n for n in ( 'forward', 'forward-left', 'forward-right', 'left', 'right', 'backward', 'backward-left', 'backward-right' ) ),
    *( 'injured-injured-' + n for n in ( 'walk', 'walk-backwards', 'run', 'run-backwards' ) ),
]
MEETS = 8     # degrees: how far the bones of the body are off each other where two meet, at the median


def joined( parts ):
    """one after the other, each set down where the last came to"""

    out = dict( parts[ 0 ] ); pose = [ parts[ 0 ][ 'pose' ].astype( float ) ]; hips = [ str( n ).split( ':' )[ -1 ] for n in out[ 'names' ] ].index( 'Hips' )
    for d in parts[ 1: ]:
        a, b = pose[ -1 ][ -1 ], d[ 'pose' ].astype( float ); unit = lambda M: M[ :, :3, :3 ] / np.linalg.norm( M[ :, :3, :3 ], axis = -2, keepdims = True )
        off = np.degrees( np.arccos( np.clip( ( np.einsum( 'bij,bij->b', unit( a ), unit( b[ 0 ] ) ) - 1 ) / 2, -1, 1 ) ) )
        if np.median( off ) > MEETS: raise SystemExit( f'two parts do not meet: { np.median( off ):.0f} degrees' )
        b[ :, :, :2, 3 ] += a[ hips, :2, 3 ] - b[ 0, hips, :2, 3 ]; pose.append( b[ 1: ] )     # (Blender's ground is x and y)
    out[ 'pose' ] = np.concatenate( pose ); return out


dumps, out = sys.argv[ 1: ]; os.makedirs( out, exist_ok = True ); read = lambda n: dict( np.load( os.path.join( dumps, n + '.npz' ) ) )
for f in sorted( glob.glob( os.path.join( dumps, '*.npz' ) ) ):
    name = os.path.basename( f )[ :-4 ]; d = read( name ); convert( joined( [ d ] * int( np.ceil( GOES_ON * float( d[ 'fps' ] ) / ( len( d[ 'pose' ] ) - 1 ) ) ) ) if name in ROUND else d, name, out )
for name, parts in JOINED.items(): convert( joined( [ read( p ) for p in parts ] ), name, out )
