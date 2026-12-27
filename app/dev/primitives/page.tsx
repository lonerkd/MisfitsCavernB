import { notFound } from 'next/navigation';
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { InteractiveMatrix } from './Interactive';

// The primitive state matrix (design-language.md, "Primitive state matrix"): each primitive side by side in its states, so a
// change to one can be looked at in one screenshot. Dev and preview only: a production build answers 404.
export const metadata = { title: 'Primitive state matrix', robots: { index: false, follow: false } };

const VARIANTS: ButtonVariant[] = ['primary', 'quiet', 'ghost', 'danger', 'outline'];
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const LONG = 'A very long label that has to wrap or clip with grace on a phone';

const cell = { display: 'flex', flexWrap: 'wrap' as const, gap: 12, alignItems: 'center' };
const head = { fontSize: 12, color: 'var(--fg-muted)', textTransform: 'uppercase' as const, letterSpacing: 0.4 };

export default function PrimitiveMatrixPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return (
    <main style={{ padding: '24px', maxWidth: 960, margin: '0 auto', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 32 }}>
      <h1 style={{ fontSize: 24 }}>Primitive state matrix</h1>
      <p style={{ color: 'var(--fg-muted)' }}>Tab through the page to see focus; hover and press the controls to see those states; set reduced motion in your system to check it.</p>

      <section aria-labelledby="m-buttons" style={{ display: 'grid', gap: 12 }}>
        <h2 id="m-buttons" style={head}>Button: variant by size</h2>
        {VARIANTS.map((v) => (
          <div key={v} style={cell}>
            {SIZES.map((s) => <Button key={s} variant={v} size={s}>{v} {s}</Button>)}
            <Button variant={v} disabled>disabled</Button>
            <Button variant={v} isLoading>loading</Button>
            <Button variant={v}>{LONG}</Button>
          </div>
        ))}
      </section>

      <section aria-labelledby="m-inputs" style={{ display: 'grid', gap: 12 }}>
        <h2 id="m-inputs" style={head}>Input</h2>
        <div style={cell}>
          <Input aria-label="Empty field" placeholder="Empty" />
          <Input aria-label="Filled field" defaultValue="Filled" />
          <Input label="Floating label" defaultValue="With a label" />
          <Input aria-label="Disabled field" defaultValue="Disabled" disabled />
          <Input label="With an error" defaultValue="Wrong" error="Say what to change, and what to do next." />
          <Input aria-label="Long text" defaultValue={`${LONG} `.repeat(3)} />
        </div>
      </section>


      <section aria-labelledby="m-selects" style={{ display: 'grid', gap: 12 }}>
        <h2 id="m-selects" style={head}>Select</h2>
        <div style={cell}>
          <Select aria-label="Default select"><option>First</option><option>Second</option></Select>
          <Select label="With a label" defaultValue="Second"><option>First</option><option>Second</option></Select>
          <Select aria-label="Disabled select" disabled><option>Disabled</option></Select>
          <Select label="With an error" error="Pick one to go on."><option value="">Choose</option><option>First</option></Select>
          <Select aria-label="Long option"><option>{LONG}</option></Select>
        </div>
      </section>

      <section aria-labelledby="m-textareas" style={{ display: 'grid', gap: 12 }}>
        <h2 id="m-textareas" style={head}>Textarea</h2>
        <div style={cell}>
          <Textarea aria-label="Empty text" placeholder="Empty" />
          <Textarea label="With a label and a limit" defaultValue="Some text" maxLength={40} />
          <Textarea aria-label="Disabled text" defaultValue="Disabled" disabled />
          <Textarea label="With an error" defaultValue="Wrong" error="Say what to change, and what to do next." />
          <Textarea aria-label="Long text" defaultValue={`${LONG} `.repeat(6)} />
        </div>
      </section>

      <InteractiveMatrix />
    </main>
  );
}
