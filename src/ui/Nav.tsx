import type { MessageKey } from '../i18n'
import { screen, SCREENS } from './router'
import { t } from './state'

const LABEL: Record<(typeof SCREENS)[number], MessageKey> = {
  now: 'nav.now',
  plan: 'nav.plan',
  log: 'nav.log',
  calculator: 'nav.calculator',
}

export function Nav() {
  return (
    <nav
      aria-label={t('nav.label')}
      class="border-rule bg-sheet fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      <ul class="mx-auto flex max-w-xl px-2">
        {SCREENS.map((s) => (
          <li key={s} class="flex-1">
            <a
              href={`#${s}`}
              aria-current={screen.value === s ? 'page' : undefined}
              class="text-mute hover:text-ink aria-[current=page]:text-ink aria-[current=page]:border-accent -mt-px block border-t-[3px] border-transparent pt-3 pb-3.5 text-center aria-[current=page]:font-semibold"
            >
              {t(LABEL[s])}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
