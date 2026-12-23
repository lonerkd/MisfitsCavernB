// A scene's number as people read it. `scene_number` is the scene's position (an integer the schedule and the sorts do
// arithmetic on); `scene_label` is the number a locked script holds for it ("12", "12A", "A1"), null while the script is
// not locked, when the label is the position. Show the label, sort by the position.
export function sceneLabel(scene: { scene_number: number; scene_label?: string | null }): string {
  return scene.scene_label?.trim() || String(scene.scene_number);
}
