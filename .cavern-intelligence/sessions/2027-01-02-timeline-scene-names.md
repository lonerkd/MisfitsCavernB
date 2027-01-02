# Sound timeline: scene names on the blocks (3.58 S2)

Each scene block on the Sound page's Scenes timeline now shows its number and, under it, the scene heading, cut with an ellipsis when the block is too narrow (the phone's 44 pt minimum keeps the number visible). The full heading stays in the block's title; the accessible name is unchanged (the heading line is `aria-hidden`). No migration. `SceneTimeline.test.tsx` asserts the heading is on the block.
