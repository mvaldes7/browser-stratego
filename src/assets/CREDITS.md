# Asset credits

Every image in this folder is **CC0 / public domain**. Nothing here needs
attribution, but the sources are recorded here so the board can be rebuilt or
swapped later without hunting for them again.

## Sources

| File | Source | Original asset | Licence |
| --- | --- | --- | --- |
| `board_wood.jpg` | Poly Haven | `oak_wood_planks` (diffuse, 1k) | CC0 |
| `board_wood_normal.jpg` | Poly Haven | `oak_wood_planks` (normal, 1k) | CC0 |
| `board_wood_rough.jpg` | Poly Haven | `oak_wood_planks` (roughness, 1k) | CC0 |
| `table_wood.jpg` | Poly Haven | `dark_wooden_planks` (diffuse, 1k) | CC0 |
| `table_wood_normal.jpg` | Poly Haven | `dark_wooden_planks` (normal, 1k) | CC0 |
| `grass_field.jpg` | ambientCG | `Grass008` (colour, 1k) | CC0 |
| `grass_field_normal.jpg` | ambientCG | `Grass008` (normal, 1k) | CC0 |
| `stone.jpg` | Poly Haven | `cobblestone_01` (diffuse, 1k) | CC0 |
| `stone_normal.jpg` | Poly Haven | `cobblestone_01` (normal, 1k) | CC0 |
| `pool_floor.jpg` | Poly Haven | `river_small_rocks` (diffuse, 1k) | CC0 |
| `pool_floor_normal.jpg` | Poly Haven | `river_small_rocks` (normal, 1k) | CC0 |
| `water_color.jpg` | CraftPBR | flat tint, generated locally | CC0 |
| `water_normal.jpg` | CraftPBR | `DOw6V5CFYFalQczLBAzU` — "Seamless texture stylized calm water" by yukka.kuznetsov (normal map) | CC0 |

- Poly Haven — <https://polyhaven.com>
- ambientCG — <https://ambientcg.com>
- CraftPBR — <https://craftpbr.com>

## Local processing

The files here are not the originals. They were resized to 1024 px on the long
edge (the field textures are 2560 px, because one baked square covers one
board square) and re-encoded as JPEG to keep the repository light.

`grass_field.jpg` and `grass_field_normal.jpg` are **baked**: the lawn photo is
cropped into a 10 x 10 grid of independent squares, each rotated and flipped at
random, and a subtle two-tone checker is multiplied into the colour map only.
The colour and normal maps share one seed, so the blades line up in both.

`water_color.jpg` is a flat 8 x 8 tint; the water surface itself is carried by
`water_normal.jpg`, whose ripples are scrolled slowly across the lakes.
