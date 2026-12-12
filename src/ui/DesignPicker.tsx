import { DESIGNS, type Design } from '../data/model'
import { settings, t, updateSettings } from './state'

const names = { coast: 'Coast', fern: 'Fern', signal: 'Signal', apricot: 'Apricot' }

export function DesignPicker({ onboarding = false }: { onboarding?: boolean }) {
  const current = settings.value.design ?? 'paper'
  const choice = (design: Design) => ({
    'aria-pressed': onboarding ? undefined : current === design,
    onClick: () => updateSettings({ design }),
  })
  return (
    <div role="group" aria-label={t('settings.design')} class="design-picker">
      <div class="grid grid-cols-2 gap-3">
        {DESIGNS.map((design) => (
          <button
            key={design}
            type="button"
            class="design-tile"
            data-preview={design}
            {...choice(design)}
          >
            <span class="design-art" aria-hidden="true" />
            <span class="design-name">{names[design]}</span>
          </button>
        ))}
      </div>
      <button type="button" class="link mt-3 min-h-11" {...choice('paper')}>
        {t(onboarding ? 'design.skip' : 'design.paper')}
      </button>
    </div>
  )
}
