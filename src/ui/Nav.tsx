import type { ReactNode } from 'react';
import type { Page } from './router.ts';

const ITEMS: { page: Page; zh: string; icon: ReactNode }[] = [
  { page: 'home', zh: '首頁', icon: <path d="M4 11.500 12 5l8 6.500V20h-5.500v-5h-5v5H4z" /> },
  { page: 'cards', zh: '卡片', icon: <><rect x="4" y="7" width="12" height="13" rx="1.500" /><path d="M8.500 4H20v12.500" /></> },
  { page: 'studio', zh: '聽說', icon: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="13.500" width="4.500" height="6.500" rx="1.500" /><rect x="16.500" y="13.500" width="4.500" height="6.500" rx="1.500" /></> },
  { page: 'read', zh: '讀解', icon: <><path d="M5 4h11l3 3v13H5z" /><path d="M8.500 10.500h7M8.500 14h7M8.500 17.200h4" /></> },
  { page: 'gaps', zh: '盲點', icon: <><circle cx="11" cy="11" r="6.500" /><path d="m16 16 4.500 4.500M8.500 11h5" /></> },
  { page: 'me', zh: '我的', icon: <><circle cx="12" cy="8" r="3.800" /><path d="M4.500 20c.8-4 3.700-6 7.500-6s6.700 2 7.500 6" /></> },
];

/** 手機在下方，寬螢幕接在狀態列下面 */
export function Nav({ page: here }: { page: Page }) {
  // 聽解掛在「聽說」下面，考題和模擬考掛在「盲點」下面
  const page = here === 'listen' ? 'studio' : here === 'quiz' || here === 'exam' ? 'gaps' : here;
  return (
    <nav aria-label="主要頁面" className="bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-panel px-[env(safe-area-inset-left)] pb-[env(safe-area-inset-bottom)] md:static md:border-b md:border-t-0 md:pb-0">
      <ul className="mx-auto grid max-w-[1080px] grid-cols-6 md:flex md:gap-1 md:px-4">
        {ITEMS.map(i => (
          <li key={i.page}>
            <a href={`#${i.page}`} aria-current={page === i.page ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] text-xs font-medium no-underline md:min-h-12 md:flex-row md:gap-2 md:border-b-[3px] md:border-t-0 md:px-3 md:text-base ${page === i.page ? 'border-ink font-bold text-ink' : 'border-transparent text-sub hover:text-ink'}`}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{i.icon}</svg>
              {i.zh}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
