"""The name of where you are ("area, city"), from OpenStreetMap's Nominatim. Asked only when the page has a location to name.
Usage policy: https://operations.osmfoundation.org/policies/nominatim/ : at most one request a second, answers are kept, OpenStreetMap is
credited (Settings > Weather), and the service can be changed without new code: {"url": "https://..."} in place.json next to the other logins.
The position is rounded to about 100 m before it is sent."""
import math, threading, time, urllib.parse
import store, web

URL = 'https://nominatim.openstreetmap.org/reverse'
AGENT = 'personal-dashboard/1.0'
AREA = ('suburb', 'neighbourhood', 'quarter', 'village', 'hamlet', 'city_district', 'borough')
CITY = ('city', 'town', 'municipality', 'county')
NEAR = 150                                          # metres: closer than this to a known place, nobody is asked
_lock, _last = threading.Lock(), [0.0]


def metres(a, b):
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111320


def label(answer):
    """Area and city, without saying the same thing twice. None when the map has no name there."""
    address = (answer or {}).get('address') or {}
    area, city = (next((address[k] for k in keys if address.get(k)), None) for keys in (AREA, CITY))
    return ', '.join(dict.fromkeys(p for p in (area, city) if p)) or address.get('country')


def name(lat, lon):
    here = (round(lat, 3), round(lon, 3))
    with _lock:                                     # one at a time
        known = store.load('cache-place', [])
        for k in known:
            if metres(here, (k['lat'], k['lon'])) < NEAR:
                return k['name']
        time.sleep(max(0, _last[0] + 1.1 - time.monotonic()))
        query = urllib.parse.urlencode({'format': 'jsonv2', 'lat': here[0], 'lon': here[1], 'zoom': 14, 'addressdetails': 1, 'accept-language': 'en'})
        try:
            found = label(web.request(f"{store.load('place', {}).get('url') or URL}?{query}", agent=AGENT, timeout=15))
        finally:
            _last[0] = time.monotonic()
        if found:
            store.save('cache-place', [{'lat': here[0], 'lon': here[1], 'name': found}, *known][:50])
        return found
