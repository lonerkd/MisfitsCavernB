// What a writer keeps to themselves in a Fountain script: [[notes]] and /* boneyard */. Either can sit inside a line of
// action or dialogue and run over several lines, which reading line by line does not see. Anything that goes to other people
// takes it out of the text before the script is read. One that is never closed is taken as private too: a boneyard to the end
// of the script (as the reader treats one that opens a line), a note to the end of its paragraph. Pure.

export function stripPrivate(content: string): string {
  const text = content.replace(/\r\n?/g, '\n');
  const lines: { text: string; cut: boolean }[] = [{ text: '', cut: false }];
  const last = () => lines[lines.length - 1];
  for (let i = 0; i < text.length;) {
    const open = text.startsWith('[[', i) ? ']]' : text.startsWith('/*', i) ? '*/' : null;
    if (!open) {
      if (text[i] === '\n') lines.push({ text: '', cut: false });
      else last().text += text[i];
      i++;
      continue;
    }
    let end = text.indexOf(open, i + 2);
    // A note does not run past an empty line (two spaces keep a line in it, as Fountain has it).
    const gap = open === ']]' ? text.indexOf('\n\n', i + 2) : -1;
    if (gap >= 0 && (end < 0 || end > gap)) end = gap;
    else if (end >= 0) end += 2;
    else end = text.length;
    last().cut = true;
    for (let k = i; k < end; k++) if (text[k] === '\n') lines.push({ text: '', cut: true });
    i = end;
  }
  // A line that held nothing but private text goes altogether: left blank, it would end a speech.
  return lines.filter((l) => !l.cut || l.text.trim()).map((l) => (l.cut ? l.text.replace(/[ \t]{2,}/g, ' ').replace(/\s+$/, '') : l.text)).join('\n');
}
