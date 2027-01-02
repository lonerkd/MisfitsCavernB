import { test, expect, stackEnabled, stackSkipReason, signInAs } from './support/stack';
import { chooseProject } from './support/project';

// BACKLOG 4.8 slice 2: the richer character card (craft fields), the arc timeline, named relationships and the side-by-side compare, all
// stored (character_cards, character_arcs, character_relationships) and still there after a reload. Opt-in: E2E_LOCAL_STACK=1.
const SCRIPT = [
  'INT. FERRY - NIGHT', '',
  'MAYA (30s) stands at the rail. LUIS (40s) lights a cigarette.', '',
  'MAYA', 'Do you remember the harbour?', '',
  'LUIS', 'Every winter.', '',
  'MAYA', 'Then you remember the key.', '',
  'EXT. DOCK - DAWN', '',
  'MAYA', 'It is cold.', '',
].join('\n');

// A fake microphone stands in for a real one in the recording test (the launch flags apply to the file; the card test never asks for it).
test.use({ permissions: ['microphone'], launchOptions: { ...(process.env.MC_LOCAL_CHROMIUM ? { executablePath: process.env.MC_LOCAL_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } });

test.describe('Character cards (local Supabase)', () => {
  test.skip(!stackEnabled, stackSkipReason);

  test('fill a card, build an arc, name a relationship, compare, and find it all after a reload', async ({ page, stack }) => {
    test.setTimeout(150_000);
    const sam = await stack.createUser({ label: 'cards' });
    const project = await stack.createProject(sam, { title: `Cards ${stack.tag}`, status: 'pre-production' });
    await stack.insert('scripts', { title: 'Ferry', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
    await signInAs(page, sam);
    await page.setViewportSize({ width: 1400, height: 1000 });
    const open = async () => {
      await page.goto('/studio?tab=production&view=story'); // an old link: it lands in Story
      await chooseProject(page, project.id);
      // An old Production link to the story lands in Write (lib/os/progress.ts, STORY_VIEWS); characters are a section of it.
      await expect(page.getByRole('navigation', { name: 'Studio sections' }).getByRole('tab', { name: /^Write/ })).toHaveAttribute('aria-selected', 'true');
      await page.goto('/studio?tab=story&section=characters');
      await expect(page.getByTestId('character-insights')).toBeVisible({ timeout: 30_000 });
    };
    await open();

    const maya = page.getByTestId('character-card-detail').first();
    await maya.getByRole('button', { name: /Card, arc and relationships/ }).click();
    await maya.getByRole('button', { name: 'Fill the card' }).click();
    await maya.getByLabel('Occupation').fill('Ferry pilot');
    await maya.getByLabel('Want').fill('To bring the ferry home');
    await maya.getByLabel('Flaw').fill('Pride');
    await maya.getByRole('button', { name: 'Save card' }).click();
    await expect(maya).toContainText('Ferry pilot');

    await maya.getByRole('button', { name: 'Where they start' }).click();
    await expect(maya.getByTestId('arc-beat')).toHaveCount(1);
    await maya.getByLabel('Beat', { exact: true }).fill('Leaves the harbour');
    await maya.getByLabel('Scene').fill('Sc 3');
    await maya.getByRole('button', { name: 'Add beat' }).click();
    await expect(maya.getByTestId('arc-beat')).toHaveCount(2);
    await maya.getByRole('button', { name: 'Move Leaves the harbour earlier' }).click();
    await expect(maya.getByTestId('arc-beat').first()).toContainText('Leaves the harbour');

    await maya.getByLabel('Relationship', { exact: true }).selectOption('Rival');
    await maya.getByLabel('With').selectOption('LUIS');
    await maya.getByLabel('What they are to you (optional)').fill('Former ally');
    await maya.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(maya.getByTestId('named-relationship')).toContainText('Rival · LUIS');
    await expect(maya.getByTestId('named-relationship')).toContainText('LUIS is former ally to MAYA');

    // A voice sample: a recording with a name, heard back through a short-lived link.
    await maya.getByLabel('A recording of MAYA').setInputFiles({ name: 'angry_kitchen.webm', mimeType: 'audio/webm', buffer: Buffer.alloc(2048, 1) });
    await expect(maya.getByLabel('Name this sample')).toHaveValue('angry kitchen');
    await maya.getByRole('button', { name: 'Add sample' }).click();
    await expect(maya.getByTestId('voice-sample')).toContainText('angry kitchen');
    await maya.getByRole('button', { name: 'Play' }).click();
    await expect(maya.locator('audio')).toHaveAttribute('src', /character-voices/);

    // Compare two characters.
    const compare = page.getByTestId('character-compare');
    await compare.getByLabel('First character').selectOption('MAYA');
    await compare.getByLabel('Second character').selectOption('LUIS');
    await expect(compare).toContainText('Together in 1 scene');
    await expect(compare).toContainText('Ferry pilot');
    await expect(compare).toContainText('MAYA is rival to LUIS');
    await page.screenshot({ path: '/tmp/pw-out/character-cards-1400.png', fullPage: true });

    // Stored, not remembered by the page.
    await open();
    const again = page.getByTestId('character-card-detail').first();
    await again.getByRole('button', { name: /Card, arc and relationships/ }).click();
    await expect(again).toContainText('Ferry pilot');
    await expect(again.getByTestId('arc-beat').first()).toContainText('Leaves the harbour');
    await expect(again.getByTestId('named-relationship')).toContainText('Rival · LUIS');
    await expect(again.getByTestId('named-relationship')).toContainText('LUIS is former ally to MAYA');
    await expect(again.getByTestId('voice-sample')).toContainText('angry kitchen');

    // A phone: nothing scrolls sideways.
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    // Who talks to whom fits: neither the table nor the diagram is cut off at the screen's edge.
    for (const id of ['relationship-list', 'relationship-diagram']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }
  });

  // A voice sample recorded in the browser (BACKLOG 4.8): a fake microphone stands in for a real one. Nothing is saved until it is named and added.
  test.describe('recording a voice sample', () => {
    test('record, name it, add it, and hear it back after a reload', async ({ page, stack }) => {
      test.setTimeout(120_000);
      const sam = await stack.createUser({ label: 'voicerec' });
      const project = await stack.createProject(sam, { title: `Voice ${stack.tag}`, status: 'pre-production' });
      await stack.insert('scripts', { title: 'Ferry', content: SCRIPT, project_id: project.id, created_by: sam.id, last_edited_by: sam.id });
      await signInAs(page, sam);
      const open = async () => {
        await page.goto('/studio?tab=story&section=characters');
        await chooseProject(page, project.id);
        await expect(page.getByTestId('character-insights')).toBeVisible({ timeout: 30_000 });
        const maya = page.getByTestId('character-card-detail').first();
        await maya.getByRole('button', { name: /Card, arc and relationships/ }).click();
        return maya;
      };
      const maya = await open();
      await maya.getByRole('button', { name: /^Record a voice sample/ }).click();
      await expect(maya.getByRole('button', { name: /^Stop/ })).toBeVisible();
      await page.waitForTimeout(1500);
      await maya.getByRole('button', { name: /^Stop/ }).click();
      // The recording waits for a name: the add button stays off until it has one, and nothing is stored yet.
      await expect(maya.getByLabel('Name this sample')).toHaveValue('');
      await expect(maya.getByRole('button', { name: 'Add sample' })).toBeDisabled();
      await expect(maya.getByTestId('voice-sample')).toHaveCount(0);
      await maya.getByLabel('Name this sample').fill('Calm, at the rail');
      await maya.getByRole('button', { name: 'Add sample' }).click();
      await expect(maya.getByTestId('voice-sample')).toContainText('Calm, at the rail');
      const again = await open();
      await expect(again.getByTestId('voice-sample')).toContainText('Calm, at the rail');
    });
  });
});
