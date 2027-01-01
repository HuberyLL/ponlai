# GPU behaviour

What WebGPU, WGSL and three.js do that the code is written around. Read the sections your change
touches before you write a shader, a pass, a GPU buffer or a draw of many: most of these fail without
an error. The failure shows as a shader that draws nothing, a picture with a trail, or a few pixels that
change.

The shaders are WGSL, in `.wgsl` files beside the code that runs them, and the passes are made through
the `Kit` of the detail system (`packages/render/detail/Gpu.ts`). One part is TSL on three.js: the
upscaler (`packages/render/upscale/`), which runs on three's renderer over the same GPU device.

Each entry gives the behaviour, what the code does about it and the check that detects it. An entry
marked **r187** is three.js's own behaviour at the pinned version.

Contents:

- [Shaders](#shaders)
- [Bindings and pipelines](#bindings-and-pipelines)
- [Passes](#passes)
- [Buffers and textures](#buffers-and-textures)
- [The upscaler's TSL](#the-upscalers-tsl)
- [Upgrade three.js](#upgrade-threejs)

## Shaders

### Pieces joined as text

A shader is one file or several joined in order (`kit.compute( label, [ frame, light, own ] )`), so all
its pieces share one set of names. A function or a binding of a piece added later may clash with one
that is there, which fails to compile, or stand for another than was meant. Give what a piece keeps to
itself a name of its own, and say at the head of a file which pieces it needs.

Check: the page's console reports what fails to compile; the rest is judgement.

### Uniform control flow

Implicitly filtered texture samples and derivatives need uniform control flow: take them before any
branch or loop. Inside one, sample with `textureSampleLevel` or `textureSampleGrad`, compare with
`textureSampleCompareLevel`, or read with `textureLoad`.

Check: the browser refuses the shader where it can tell; otherwise judgement.

### tanh of a large number

A graphics card may work out `tanh( x )` from powers of e, which leave the range of numbers from
about x = 44 on: the result is not a number, and `clamp` then turns it into its lower bound. Limit
the argument, `tanh( min( x, 20 ) )`, which changes nothing: tanh( 20 ) is 1 already
(`packages/render/sea/ripples.wgsl`).

Check: none; judgement.

### Derivatives

Derivative quads form within a draw, so the same triangles drawn in one draw or split over several
shade some of their pixels a level or two apart. They are not the same from run to run either: while
the GPU is busy with other work, the same draw with the same inputs can compute `dpdx` / `dpdy` one
last bit apart. A pass drawn every frame overwrites such a difference; a result drawn once and kept
takes no derivatives where their last bit would show.

Check: none; judgement.

## Bindings and pipelines

### Bindings by name

A step reads its bindings from the shader's own declarations, and the caller hands over a record of
resources by the names the shader gives them. A name the shader reaches and the caller leaves out is an
error with that name in it; a resource the shader does not reach is ignored without a word.

Check: `Step.set` in `packages/render/detail/Gpu.ts` throws.

### The layout is fixed by the first bindings

A step's pipeline is built on its first use, from what is bound then: whether a sampler blends between
texels, and whether a texture is of a format that can be filtered. A resource of another kind handed to
the same step later does not match its layout.

Check: WebGPU's validation error on the page's console.

### Pipelines are built once

A step asked for again with the same label, code and state is the same step. State that changes from
one picture to the next goes into a uniform, never into a step's constants, or a pipeline is built in the
middle of a frame, which shows as a stutter.

Check: none; judgement.

### The queue keeps its order while a pipeline is built

A submit begins all its new pipelines together and goes to the card once they are there; every write,
submit, read-back and `destroy` behind it waits in its place (`packages/render/detail/Order.ts`). So:

- encode through `kit.submit`, `kit.computing` or `kit.encoded`; a step given an encoder of the device's
  own builds its pipeline at once, and all others stand still meanwhile;
- draw on the canvas with `kit.show`, and only while `kit.waits` is false: the canvas's texture is gone
  with the task, so that submit cannot wait;
- what only a moment needs, as lightning does, has its steps made ahead by `kit.foresees`, which also tells when they
  are there: a driver may take a minute for a large one, and the picture stands still for as long.

Check: `tools/render/verify-order.mjs`.

### Submits go to the card together, but what is timed goes alone

Each `queue.submit` becomes one Metal command buffer, however many command buffers it is given, and a
queue has room for 64 that are not done. Two pictures of seventy submits each are more: the browser's GPU
process then stands still until the card is through with some. So `Order.ts` packs the submits and sends them together,
sixteen at a time and what is left with the end of the script's task. A write goes ahead of what is
packed unless that asks for the buffer or texture; a write to something that was used already in the
same picture sends it all, so give what is written more than once in a picture a buffer for each time.

A pass with `timestampWrites`, a `resolveQuerySet` of times, and a submit that did not come through the
`Kit` go by themselves. With them in the pack the card stood still at the first picture, and only a restart of
the machine brought it back. The likely cause, not proven since each try may cost a restart: Apple's driver has a known fault where a
compute pass that is timed at its end alone, as a picture's last pass is, comes behind passes that are not timed in the same
command buffer (crbug.com/448394568).

Check: `tools/render/verify-order.mjs`; `look.mjs` with `"flows": true` tells how often a picture goes to the card.

### Formats a shader may write to

Without the device feature `texture-formats-tier1` a shader cannot write to `r8unorm`, `rg8unorm`,
`r16float` or `rg16float`. The `Kit` makes such a texture in a wider format there and rewrites the
shader's declaration to match, so a texture's own `format` is what it is, not what was asked for.

Check: none; judgement.

## Passes

### Screen conventions

Screen uv ( 0, 0 ) is the top-left corner, NDC y points up, and depth runs 0..1; the depth here is
reversed, 1 near and 0 at the sky.

Check: none; judgement.

### What a pixel says of itself

Whatever is drawn as the eye sees it writes the same of each pixel: its colour, which way it faces, how
far it has moved since the last picture, in metres in the world, and its depth
(`packages/world/World.ts`, its header; `packages/world/picture/frame.wgsl`). What moves and does not
say so leaves a trail when the pictures are gathered.

Check: judge it on a film, not on a still (`tools/world/look.mjs`, `keep`).

### What a frame keeps from the last one

Data read from the previous picture (a history, the last camera, a clock's step) goes on once per
picture. A leap of the eye that the last picture does not predict clears it (`OpenWorld.jump` in
`packages/world/World.ts`); a history of your own is cleared there as well.

Check: none; judgement.

### Reading and writing one texture

A pass may not read a texture that it writes to in the same pass. What a later pass needs of a target
that is drawn on is copied first, as the world's depth is before its water is drawn
(`packages/world/World.ts`, `front`).

Check: WebGPU's validation error on the page's console.

## Buffers and textures

### A buffer does not grow

A buffer keeps the size it was made with. A larger one is another buffer, and every step it is handed to
binds it anew by itself, without a new pipeline. A list that is filled on the GPU has a fixed length: how
full it was is read back (`packages/world/Told.ts`), and what is drawn becomes coarser before it runs over.

Check: none; judgement.

### Rows of a texture read back

`copyTextureToBuffer` pads each row to a multiple of 256 bytes. Code that indexes the result without the
padding places every texel wrongly, with no error.

Check: none; judgement.

## The upscaler's TSL

### Method forms of mix, step and smoothstep

**r187.** Three TSL methods take their receiver out of order: `t.mix( a, b )` is mix( a, b, t ),
`x.step( edge )` is step( edge, x ) and `x.smoothstep( low, high )` is smoothstep( low, high, x ).
Write the function form (`Upsample.ts`, the comment on `ffxLerp`).

Check: the lint rule `ponlai/tsl-method-order`.

### Shader functions

**r187.** A laid-out helper (`Fn( ... ).setLayout( ... )`) that reads uniforms in its body can be
emitted with another kernel's uniform names: three emits the function once and reuses its code, and the
second kernel fails to compile. Pass the uniforms in as arguments, or keep it a plain function expanded
where it is called (`Common.ts`).

Check: the page's console.

### Bindings of a texture's levels

**r187.** Every texture node of one texture shares one binding, since a node's hash is its texture's
uuid. A kernel that reads one level of a texture and stores into another then binds one view for both,
and every store lands in the first node's level, without an error. Give each level and access a binding
of its own (`packages/render/util/OwnBinding.ts`).

Check: none; judgement.

### Compute calls

**r187.** Each `renderer.compute()` records a compute pass on a command encoder of its own and submits
it, so what the `Kit` has encoded must be submitted before the upscaler runs (`kit.submit`).

Check: none; judgement.

### Derivatives and branches

**r187.** A `select()` by a scalar condition is always an `if` / `else`, and its operands are built
inside the branches; one by a vector condition is WGSL's `select()`. A `.toVar()` made inside an `Fn` is
emitted where it is made, one made outside where it is first read.

Check: none; judgement.

## Upgrade three.js

`three` and `@types/three` are pinned to one exact version. What the code takes from three beyond its
public interface is in `packages/render/util/ThreeDevice.ts` alone.

1. Read three's migration guide and release notes for every version between the pinned one and the new
   one, and note what touches an entry marked r187 above.
2. Change both together, without `^` or `~`:
   `npm install --save-exact three@<version> @types/three@<version>`.
3. Run `node tools/repo/verify-three-internals.mjs`. Where something it relies on is gone, read three's
   new code, change `ThreeDevice.ts`, then set the check's `CHECKED` to the new version.
4. Take the same pictures of the open world before and after (`node tools/kit/finish.mjs`): the
   upscaler is what an upgrade can change.
5. Go through the entries marked r187. Where three no longer behaves so, remove the entry and the code
   that works round it, and update the comments that name the old version.
6. If three ships a newer meshoptimizer, update its notice in `packages/render/detail/` and its line in
   `CREDITS.md`.
