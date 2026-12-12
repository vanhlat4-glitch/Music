'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { validateContact, type FieldErrors } from '@/lib/forms';
import { useModeration } from '@/store/moderation';
import { useL } from '@/hooks/useLocale';
import FormField, { ErrorSummary, fieldProps, primaryButton } from '@/components/ui/FormField';

type Keys = 'name' | 'email' | 'message';
const ORDER: Keys[] = ['name', 'email', 'message'];

/** Form liên hệ: kiểm tra phía client và lưu vào hàng chờ kiểm duyệt admin. */
export default function ContactForm() {
  const l = useL();
  const uid = useId();
  const [v, setV] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState<FieldErrors<Keys>>({});
  const [done, setDone] = useState(false);
  const thanks = useRef<HTMLDivElement>(null);
  const id = (k: Keys) => `${uid}-contact-${k}`;

  useEffect(() => {
    if (done) thanks.current?.focus();
  }, [done]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateContact(v);
    setErrors(errs);
    const first = ORDER.find((k) => errs[k]);
    if (first) return document.getElementById(id(first))?.focus();
    useModeration.getState().addContactMessage(v);
    setDone(true);
  }

  if (done) {
    return (
      <div ref={thanks} tabIndex={-1} role="status" className="rounded-md border border-gold/50 bg-umber/60 p-6 outline-none">
        <p className="font-serif text-2xl text-gold">{l(`Cảm ơn ${v.name.trim()}!`, `Thank you, ${v.name.trim()}!`)}</p>
        <p className="mt-2 text-cream/85">
          {l(
            `Tiệm đã nhận lời nhắn và sẽ trả lời qua ${v.email.trim()} trong vòng một ngày làm việc.`,
            `We received your message and will reply to ${v.email.trim()} within one business day.`,
          )}
        </p>
        <button
          type="button"
          onClick={() => { setV({ name: '', email: '', message: '' }); setDone(false); }}
          className="mt-4 text-sm text-gold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          {l('Gửi lời nhắn khác', 'Send another message')}
        </button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-label={l('Liên hệ với tiệm', 'Contact the shop')} className="grid gap-4">
      {Object.keys(errors).length > 0 && <ErrorSummary>{l('Vui lòng kiểm tra lại các ô được đánh dấu', 'Please review the highlighted fields')}</ErrorSummary>}
      <FormField id={id('name')} label={l('Họ và tên', 'Full name')} error={errors.name}>
        <input {...fieldProps(id('name'), errors.name)} autoComplete="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </FormField>
      <FormField id={id('email')} label="Email" error={errors.email}>
        <input {...fieldProps(id('email'), errors.email)} type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
      </FormField>
      <FormField id={id('message')} label={l('Nội dung', 'Message')} error={errors.message}>
        <textarea {...fieldProps(id('message'), errors.message)} rows={5} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} />
      </FormField>
      <div>
        <button type="submit" className={primaryButton}>{l('Gửi lời nhắn', 'Send message')}</button>
      </div>
    </form>
  );
}
