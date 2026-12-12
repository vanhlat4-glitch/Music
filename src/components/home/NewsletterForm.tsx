'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { isValidEmail } from '@/lib/checkout';
import { useModeration } from '@/store/moderation';
import { useL } from '@/hooks/useLocale';

/** Đăng ký nhận tin: chỉ kiểm tra phía client (không có backend). Lỗi gắn với ô nhập bằng aria-describedby. */
export default function NewsletterForm() {
  const l = useL();
  const id = useId();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const errId = `${id}-err`;
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (done) thanks.current?.focus(); // form biến mất: đưa focus sang lời cảm ơn thay vì rơi về body
  }, [done]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return setError(l('Vui lòng nhập email của bạn.', 'Please enter your email address.'));
    if (!isValidEmail(email)) return setError(l('Email không hợp lệ. Ví dụ: ten@gmail.com', 'Invalid email address. Example: name@gmail.com'));
    setError('');
    useModeration.getState().addSubscriber(email);
    setDone(true);
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <div role="status" aria-live="polite">
        {done && (
          <p ref={thanks} tabIndex={-1} className="font-serif text-2xl tracking-[0.04em] text-gold outline-none md:text-3xl">
            {l('Cảm ơn bạn!', 'Thank you!')}
          </p>
        )}
      </div>
      {done ? (
        <p className="mt-2 text-sm text-cream/70">
          {l(
            'Tiệm sẽ gửi tin về đĩa mới và những buổi nghe chung đến hộp thư của bạn.',
            'We will send fresh pressings and listening-session invites straight to your inbox.',
          )}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <label htmlFor={`${id}-email`} className="block font-serif text-xs tracking-[0.3em] text-gold uppercase">
            {l('Email nhận tin từ tiệm', 'Newsletter from the shop')}
          </label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              placeholder={l('ten@email.com', 'you@email.com')}
              className="h-12 min-w-0 flex-1 rounded-full border border-gold/50 bg-ink/60 px-5 text-cream placeholder:text-cream/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold aria-invalid:border-[#ff9b86]"
            />
            <button
              type="submit"
              className="h-12 rounded-full border border-gold bg-gold px-7 font-serif text-sm tracking-[0.14em] text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              {l('Đăng ký', 'Subscribe')}
            </button>
          </div>
          <p id={errId} role="alert" className="mt-3 min-h-5 text-sm text-[#ff9b86]">
            {error}
          </p>
        </form>
      )}
    </div>
  );
}
