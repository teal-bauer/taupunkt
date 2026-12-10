export const de = {
  'app.name': 'Taupunkt',
  'nav.label': 'Bereiche',
  'nav.now': 'Jetzt',
  'nav.calculator': 'Rechner',
  'nav.plan': 'Plan',

  'plan.title': 'Die nächsten 24 Stunden',
  'plan.needsData':
    'Für den Plan braucht es einen Ort, eine Vorhersage und eine Messung der Raumluft.',
  'plan.toNow': 'Raumluft eintragen',
  'plan.bestLabel': 'Beste Zeit zum Lüften',
  'plan.alsoGood': 'Auch gut: {times}',
  'plan.verdict.open': 'Lüften',
  'plan.verdict.short': 'Kurz lüften',
  'plan.verdict.keepShut': 'Nicht lüften',
  'plan.noneGood': 'In den nächsten 24 Stunden trocknet Lüften den Raum nicht.',
  'plan.chartLabel': 'Feuchteunterschied zwischen innen und außen für jede Stunde',
  'plan.chartHint': 'Tipp auf eine Stunde, um ihre Werte zu sehen.',
  'plan.hourLine': 'draußen {t}, {rh} %. {diff}. Regen {rain} %.',
  'plan.legendDrier': 'draußen trockener',
  'plan.legendWetter': 'draußen feuchter',
  'plan.legendThreshold': 'ab hier trocknet Lüften',
  'plan.legendNight': 'Nacht',
  'plan.legendBest': 'beste Zeit',
  'plan.legendAlsoGood': 'auch gut',
  'plan.legendRain': 'Regen wahrscheinlich',
  'plan.tableTitle': 'Alle Stunden',
  'plan.colTime': 'Zeit',
  'plan.colDelta': 'g/m³ trockener',
  'plan.colRain': 'Regen',
  'plan.colAdvice': 'Empfehlung',

  'calc.title': 'Taupunktrechner',
  'calc.dewPointNote': 'Flächen, die kälter sind, werden nass.',
  'calc.mouldLimit': 'Schimmelgrenze',
  'calc.mouldLimitNote':
    'Unter dieser Oberflächentemperatur liegt die Feuchte an der Fläche bei 80 % oder mehr.',
  'calc.vapourPressure': 'Dampfdruck',
  'calc.saturationPressure': 'Sättigungsdampfdruck',
  'calc.surfaceTitle': 'Oberfläche prüfen',
  'calc.surfaceTemperature': 'Oberflächentemperatur ({unit})',
  'calc.surfaceRh': 'An dieser Oberfläche hat die Luft {rh} % relative Feuchte.',

  'place.intro': 'Für welchen Ort soll die Außenluft geprüft werden?',
  'place.searchLabel': 'Ort suchen',
  'place.searchPlaceholder': 'z. B. Leipzig',
  'place.useLocation': 'Aktuellen Standort verwenden',
  'place.locating': 'Standort wird ermittelt …',
  'place.locationFailed': 'Der Standort ist nicht verfügbar. Such bitte nach einem Ort.',
  'place.myLocation': 'Mein Standort',
  'place.noResults': 'Kein passender Ort gefunden.',
  'place.loadFailed': 'Die Ortsliste konnte nicht geladen werden.',
  'place.change': 'Ort ändern',
  'place.cancel': 'Abbrechen',

  'indoor.title': 'Raumluft',
  'indoor.prompt':
    'Miss Temperatur und Luftfeuchte im Raum, etwa mit einem Hygrometer, und trag die Werte hier ein.',
  'indoor.temperature': 'Temperatur ({unit})',
  'indoor.humidity': 'Relative Luftfeuchte (%)',
  'indoor.save': 'Werte übernehmen',
  'indoor.measuredAt': 'Gemessen um {time}',
  'indoor.invalid':
    'Gib eine Temperatur von {min} bis {max} und eine Luftfeuchte von 1 bis 100 % ein.',

  'verdict.open': 'Jetzt lüften',
  'verdict.short': 'Kurz lüften',
  'verdict.keepShut': 'Nicht lüften',
  'verdict.minutes': '{n} Minuten',
  'explain.open':
    'Die Außenluft ist deutlich trockener. Ein kräftiger Luftaustausch holt Feuchtigkeit aus dem Raum.',
  'explain.shortDry': 'Die Raumluft ist schon trocken. {n} Minuten reichen für frische Luft.',
  'explain.shortMarginal':
    'Die Außenluft ist nur wenig trockener. Lüften hilft etwas, trocknet aber kaum.',
  'explain.keepShut':
    'Draußen ist gerade genauso viel oder mehr Wasser in der Luft als drinnen. Lüften würde nichts trocknen.',
  'explain.keepShutDehumidify':
    'Lüften hilft gerade nicht, und die Raumluft ist feucht. Ein Luftentfeuchter kann die Feuchte senken.',
  'water.estimate':
    'Ein vollständiger Luftaustausch trägt etwa {l} Liter Wasser hinaus (Schätzung).',
  'rain.note': 'Regen ist wahrscheinlich ({p} %). Behalte offene Fenster im Blick.',

  'air.title': 'Innen und außen',
  'air.indoor': 'Innen',
  'air.outdoor': 'Außen',
  'air.temperature': 'Temperatur',
  'air.humidity': 'Relative Luftfeuchte',
  'air.dewPoint': 'Taupunkt',
  'air.absolute': 'Wasser pro Kubikmeter',
  'air.difference': 'Draußen {d} g/m³ trockener',
  'air.differenceWetter': 'Draußen {d} g/m³ feuchter',

  'wall.title': 'Kälteste Wand',
  'wall.body': 'Die Oberfläche hat etwa {t}, die Luft direkt daran {rh} % relative Feuchte.',
  'wall.ok': 'Das liegt unter der Schimmelgrenze von 80 %.',
  'wall.mould':
    'Ab 80 % an der Oberfläche kann Schimmel wachsen. Senk die Raumfeuchte oder halt die Wand wärmer.',
  'wall.condensation':
    'Die Wand ist kälter als der Taupunkt der Raumluft. Dort schlägt sich Wasser nieder.',

  'night.title': 'Heute Nacht',
  'night.body':
    'Am kältesten wird es gegen {time} mit {t}. Die Wand kühlt dann auf etwa {ts} ab, bei {rh} % Feuchte an der Oberfläche.',

  'weather.loading': 'Vorhersage wird geladen …',
  'weather.stale': 'Keine aktuelle Vorhersage. Angezeigt werden Daten von {time}.',
  'weather.none': 'Keine Wetterdaten verfügbar. Prüf die Internetverbindung.',
  'weather.retry': 'Erneut laden',
  'weather.source': 'Wetterdaten: {source}',

  'storage.invalid': 'Gespeicherte Daten waren nicht lesbar und wurden zurückgesetzt.',
  'storage.full': 'Der Browserspeicher ist voll. Neue Einträge können nicht gespeichert werden.',

  'room.defaultName': 'Wohnung',
}
