# blender -b -P dump.py -- <out folder> <fbx>…: how each bone rests and how it lies in each frame (armature turned to the world), as .npz
import bpy, sys, os, numpy as np
a = sys.argv[ sys.argv.index( '--' ) + 1: ]; out = a[ 0 ]; os.makedirs( out, exist_ok = True )
for f in a[ 1: ]:
    o = os.path.join( out, os.path.basename( f )[ :-4 ] + '.npz' )
    if os.path.exists( o ): continue
    bpy.ops.wm.read_factory_settings( use_empty = True )
    try: bpy.ops.import_scene.fbx( filepath = f )
    except Exception as e: print( 'BAD', f, e ); continue
    arm = next( ( x for x in bpy.data.objects if x.type == 'ARMATURE' ), None ); act = bpy.data.actions[ 0 ] if bpy.data.actions else None
    if not arm or not act: print( 'BAD', f, 'no armature or action', [ ( x.name, x.type ) for x in bpy.data.objects ][ :5 ] ); continue
    s = bpy.context.scene; fr = [ int( v ) for v in act.frame_range ]; B = list( arm.pose.bones ); W = arm.matrix_world
    rest = np.array( [ ( W @ b.bone.matrix_local ) for b in B ] ); L = []
    for k in range( fr[ 0 ], fr[ 1 ] + 1 ): s.frame_set( k ); W = arm.matrix_world; L.append( [ W @ b.matrix for b in B ] )
    np.savez_compressed( o, names = [ b.name for b in B ], parent = [ ( B.index( b.parent ) if b.parent else -1 ) for b in B ], rest = rest, pose = np.array( L, dtype = np.float32 ), fps = s.render.fps / s.render.fps_base ); print( 'OK', os.path.basename( f ), len( L ), s.render.fps )
