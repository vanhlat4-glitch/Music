'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/store/auth';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import { safeNextPath } from '@/lib/forms';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

const TABS = [
  { key: 'dang-nhap', vi: 'Đăng nhập', en: 'Sign in' },
  { key: 'dang-ky', vi: 'Đăng ký', en: 'Register' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

export default function AuthTabs() {
  const l = useL();
  const params = useSearchParams();
  const router = useRouter();
  const hydrated = useHydrated();
  const user = useAuth((s) => s.user);
  const [tab, setTab] = useState<TabKey>(params.get('tab') === 'dang-ky' ? 'dang-ky' : 'dang-nhap');
  const refs = useRef<Record<TabKey, HTMLButtonElement | null>>({ 'dang-nhap': null, 'dang-ky': null });
  const target = safeNextPath(params.get('next')) ?? '/tai-khoan';

  useEffect(() => {
    if (hydrated && user) router.replace(target);
  }, [hydrated, user, target, router]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].key);
    refs.current[TABS[next].key]?.focus();
  }

  if (hydrated && user) return <p className="text-cream/80">Đang chuyển trang…</p>;

  return (
    <div>
      <div role="tablist" aria-label="Đăng nhập hoặc đăng ký" className="flex border-b border-amber/40">
        {TABS.map((t, i) => {
          const on = tab === t.key;
          return (
            <button
              key={t.key}
              ref={(el) => { refs.current[t.key] = el; }}
              role="tab"
              type="button"
              id={`tab-${t.key}`}
              aria-selected={on}
              aria-controls={`panel-${t.key}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`-mb-px border-b-2 px-5 py-3 font-serif text-sm tracking-[0.18em] uppercase focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold ${
                on ? 'border-gold text-gold' : 'border-transparent text-cream/80 hover:text-gold'
              }`}
            >
              {l(t.vi, t.en)}
            </button>
          );
        })}
      </div>
      {TABS.map((t) => (
        <div
          key={t.key}
          role="tabpanel"
          id={`panel-${t.key}`}
          aria-labelledby={`tab-${t.key}`}
          hidden={tab !== t.key}
          className="pt-6"
        >
          {t.key === 'dang-nhap' ? (
            <LoginForm onSuccess={() => setTab('dang-nhap')} />
          ) : (
            <RegisterForm onSuccess={() => setTab('dang-nhap')} />
          )}
        </div>
      ))}

      <div className="mt-8 border-t border-amber/30 pt-5 text-center">
        <p className="text-xs text-cream/70">
          {l('Bạn là quản trị viên của tiệm?', 'Are you a store administrator?')}
        </p>
        <Link
          href="/admin/login"
          prefetch={false}
          className="mt-2.5 inline-flex items-center gap-2 rounded-sm border border-gold/60 bg-umber/60 px-4 py-2 font-serif text-xs tracking-[0.16em] text-gold uppercase transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          {l('Cổng đăng nhập Quản trị (Admin) →', 'Administrator Portal (Admin) →')}
        </Link>
      </div>
    </div>
  );
}
