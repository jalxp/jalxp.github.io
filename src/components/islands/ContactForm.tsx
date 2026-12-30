import { useEffect, useRef, useState, type FormEvent } from 'react';

interface Props {
  to: string;
  from: string;
}

const EMPTY = { name: '', email: '', msg: '' };
type Field = keyof typeof EMPTY;

const check = (form: typeof EMPTY) => {
  const errors: Partial<Record<Field, string>> = {};
  if (!form.name.trim()) errors.name = 'your name is missing.';
  if (!form.email.trim()) errors.email = 'your email is missing.';
  else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = "that doesn't look like an email address, e.g. ada@analytical.engine";
  if (!form.msg.trim()) errors.msg = 'the message is empty.';
  return errors;
};

export default function ContactForm({ to, from }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [handedOver, setHandedOver] = useState(false);
  const note = useRef<HTMLHeadingElement>(null);

  // the form is replaced by a note, so take keyboard and screen reader there
  useEffect(() => { if (handedOver) note.current?.focus(); }, [handedOver]);

  const set = (k: Field) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = check(form);
    setErrors(found);
    const first = (Object.keys(EMPTY) as Field[]).find((k) => found[k]);
    if (first) {
      document.getElementById(`c-${first}`)?.focus();
      return;
    }
    const subject = encodeURIComponent(`Hello from ${form.name} — ${from}`);
    const body = encodeURIComponent(
      `${form.msg}\n\n—\nfrom: ${form.name} <${form.email}>\nsent via ${from}`
    );
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
    setHandedOver(true);
  };

  if (handedOver) {
    return (
      <div className="c-sent">
        <h3 ref={note} tabIndex={-1}>handed to your mail app</h3>
        <p>
          thanks, <span className="acc">{form.name}</span>. it isn't sent until you press
          send there. if nothing opened, write to me directly at{' '}
          <a href={`mailto:${to}`}>{to}</a>.
        </p>
        <div className="c-actions">
          <button className="btn" type="button" onClick={() => setHandedOver(false)}>← back to my message</button>
          <button className="btn" type="button" onClick={() => { setForm(EMPTY); setHandedOver(false); }}>↺ start another</button>
        </div>
        <style>{formStyles}</style>
      </div>
    );
  }

  return (
    <form className="c-form" onSubmit={onSubmit} noValidate>
      <Row id="name" label="name" value={form.name} error={errors.name} onChange={set('name')} placeholder="ada lovelace" />
      <Row id="email" label="email" type="email" value={form.email} error={errors.email} onChange={set('email')} placeholder="ada@analytical.engine" />
      <Row id="msg" label="message" area value={form.msg} error={errors.msg} onChange={set('msg')} placeholder="tell me what you're building..." />

      <div className="c-actions">
        <button className="btn primary" type="submit">▸ transmit</button>
        <button className="btn" type="button" onClick={() => { setForm(EMPTY); setErrors({}); }}>↺ reset</button>
      </div>
      <p className="c-note">opens your mail client — no server, no tracking.</p>

      <style>{formStyles}</style>
    </form>
  );
}

interface RowProps {
  id: Field;
  label: string;
  value: string;
  error?: string;
  placeholder: string;
  type?: string;
  area?: boolean;
  onChange: (v: string) => void;
}

function Row({ id, label, value, error, placeholder, type = 'text', area, onChange }: RowProps) {
  const field = {
    id: `c-${id}`,
    value,
    placeholder,
    required: true,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `c-${id}-error` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <div className="c-row">
      <label htmlFor={field.id} className="c-label">
        {label} <span className="c-op" aria-hidden="true">:=</span>
      </label>
      <div>
        {area
          ? <textarea {...field} rows={6} />
          : <input {...field} type={type} autoComplete={id} />}
        {error && <p className="c-error" id={`c-${id}-error`}>! {error}</p>}
      </div>
    </div>
  );
}

const formStyles = `
.c-form { display: flex; flex-direction: column; gap: 16px; }
.c-row { display: grid; grid-template-columns: 96px 1fr; gap: 6px 14px; align-items: start; }
@media (max-width: 700px) { .c-row { grid-template-columns: 1fr; } }

.c-label { padding-top: 10px; font-family: var(--mono-ui); font-size: var(--t-s); color: var(--accent); }
.c-op { color: var(--ink-muted); }

.c-row input, .c-row textarea {
  display: block;
  width: 100%;
  min-height: 46px;
  padding: 9px 12px;
  border: 1px solid var(--ink-muted);
  border-radius: 2px;
  background: var(--panel-2);
  color: var(--ink);
  caret-color: var(--accent);
  /* 16px or more, or iPhones zoom the page when a field is tapped */
  font-family: var(--mono-body); font-size: var(--t-m); line-height: 1.6;
  resize: vertical;
}
.c-row input:focus, .c-row textarea:focus {
  outline: 2px solid var(--accent);
  outline-offset: -1px;
  border-color: var(--accent);
}
.c-row [aria-invalid] { border-color: var(--red); }
.c-row input::placeholder, .c-row textarea::placeholder { color: var(--ink-muted); opacity: 1; font-style: italic; }
.c-error { margin: 6px 0 0; font-size: var(--t-s); line-height: 1.5; color: var(--red); }

.c-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.c-note { margin: 0; font-family: var(--mono-ui); font-size: var(--t-xs); color: var(--ink-muted); }

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 6px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink);
  font-family: var(--mono-ui);
  font-size: var(--t-s);
  cursor: pointer;
  transition: color .15s ease, background .15s ease, border-color .15s ease;
}
.btn:hover {
  color: var(--accent);
  border-color: color-mix(in oklab, var(--accent) 50%, var(--line));
  background: color-mix(in oklab, var(--accent) 8%, transparent);
}
.btn.primary { background: var(--accent); color: var(--bg); border-color: var(--accent); }
.btn.primary:hover { background: transparent; color: var(--accent); }

.c-sent { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; padding: 8px 0; }
.c-sent h3 { margin: 0; font-family: var(--mono-display); font-size: var(--t-l); font-weight: 600; color: var(--accent); }
.c-sent h3:focus { outline: none; }
.c-sent p { margin: 0; font-size: var(--t-m); color: var(--ink); }
.c-sent .acc { color: var(--accent); }
.c-sent a { text-decoration: underline; text-underline-offset: 3px; }
`;
