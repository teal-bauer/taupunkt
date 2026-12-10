import { activeRoom, rooms, t, updateSettings } from './state'

export function RoomPicker() {
  if (rooms.value.length < 2) return null
  return (
    <label class="flex items-center gap-3">
      <span class="text-mute">{t('room.label')}</span>
      <select
        class="field flex-1"
        value={activeRoom.value?.id}
        onChange={(e) => updateSettings({ activeRoomId: e.currentTarget.value })}
      >
        {rooms.value.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </label>
  )
}
