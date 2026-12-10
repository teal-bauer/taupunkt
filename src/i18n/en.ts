import type { de } from './de'

export const en: Record<keyof typeof de, string> = {
  'app.name': 'Taupunkt',
  'nav.label': 'Sections',
  'nav.now': 'Now',
  'nav.calculator': 'Calculator',

  'calc.title': 'Dew point calculator',
  'calc.dewPointNote': 'Surfaces colder than this get wet.',
  'calc.mouldLimit': 'Mould limit',
  'calc.mouldLimitNote':
    'Below this surface temperature the humidity at the surface reaches 80 % or more.',
  'calc.vapourPressure': 'Vapour pressure',
  'calc.saturationPressure': 'Saturation vapour pressure',
  'calc.surfaceTitle': 'Check a surface',
  'calc.surfaceTemperature': 'Surface temperature ({unit})',
  'calc.surfaceRh': 'At this surface the air has {rh} % relative humidity.',

  'place.intro': 'Which place should the outdoor air be checked for?',
  'place.searchLabel': 'Search for a place',
  'place.searchPlaceholder': 'e.g. Leeds',
  'place.useLocation': 'Use current location',
  'place.locating': 'Finding your location …',
  'place.locationFailed': 'Your location is not available. Search for a place instead.',
  'place.myLocation': 'My location',
  'place.noResults': 'No matching place found.',
  'place.loadFailed': 'The place list could not be loaded.',
  'place.change': 'Change place',
  'place.cancel': 'Cancel',

  'indoor.title': 'Indoor air',
  'indoor.prompt':
    'Measure the temperature and humidity in the room, for example with a hygrometer, and enter them here.',
  'indoor.temperature': 'Temperature ({unit})',
  'indoor.humidity': 'Relative humidity (%)',
  'indoor.save': 'Use these values',
  'indoor.measuredAt': 'Measured at {time}',
  'indoor.invalid': 'Enter a temperature from {min} to {max} and a humidity from 1 to 100 %.',

  'verdict.open': 'Air the room now',
  'verdict.short': 'Air briefly',
  'verdict.keepShut': 'Keep the windows closed',
  'verdict.minutes': '{n} minutes',
  'explain.open':
    'The outdoor air is clearly drier. A thorough air exchange takes moisture out of the room.',
  'explain.shortDry': 'The room air is already dry. {n} minutes are enough for fresh air.',
  'explain.shortMarginal':
    'The outdoor air is only slightly drier. Airing helps a little but hardly dries the room.',
  'explain.keepShut':
    'Right now the outdoor air carries as much water as the room air, or more. Airing would not dry anything.',
  'explain.keepShutDehumidify':
    'Airing does not help right now, and the room is humid. A dehumidifier can lower the humidity.',
  'water.estimate': 'A complete air exchange carries out about {l} litres of water (estimate).',
  'rain.note': 'Rain is likely ({p} %). Keep an eye on open windows.',

  'air.title': 'Indoors and outdoors',
  'air.indoor': 'Indoors',
  'air.outdoor': 'Outdoors',
  'air.temperature': 'Temperature',
  'air.humidity': 'Relative humidity',
  'air.dewPoint': 'Dew point',
  'air.absolute': 'Water per cubic metre',
  'air.difference': 'Outdoors {d} g/m³ drier',
  'air.differenceWetter': 'Outdoors {d} g/m³ more humid',

  'wall.title': 'Coldest wall',
  'wall.body': 'The surface is about {t}; the air right at it has {rh} % relative humidity.',
  'wall.ok': 'That is below the 80 % mould limit.',
  'wall.mould':
    'Mould can grow from 80 % at the surface. Lower the indoor humidity or keep the wall warmer.',
  'wall.condensation':
    'The wall is colder than the dew point of the room air, so water condenses on it.',

  'night.title': 'Tonight',
  'night.body':
    'The coldest hour is around {time} at {t}. The wall then cools to about {ts}, with {rh} % humidity at the surface.',

  'weather.loading': 'Loading the forecast …',
  'weather.stale': 'No current forecast. Showing data from {time}.',
  'weather.none': 'No weather data available. Check the internet connection.',
  'weather.retry': 'Load again',
  'weather.source': 'Weather data: {source}',

  'storage.invalid': 'Stored data could not be read and was reset.',
  'storage.full': 'Browser storage is full. New entries cannot be saved.',

  'room.defaultName': 'Home',
}
