"""One small HTTP function, shared by the sources. Answers are JSON unless text=True."""
import json, urllib.error, urllib.parse, urllib.request


class HttpError(RuntimeError):
    def __init__(self, status):
        super().__init__('too many requests, trying again later' if status == 429 else f'the server answered {status}')
        self.status = status


def request(url, *, body=None, form=None, token=None, auth=None, method=None, text=False, timeout=20, agent='personal-script/1.0'):
    headers, data = {'Accept': '*/*' if text else 'application/json', 'User-Agent': agent}, None
    if body is not None:
        data = json.dumps(body).encode(); headers['Content-Type'] = 'application/json'
    if form is not None:
        data = urllib.parse.urlencode(form).encode()
    if method == 'POST' and data is None:
        data = b''
    if token or auth:
        headers['Authorization'] = auth or 'Bearer ' + token
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data, headers), timeout=timeout) as r:
            raw = r.read()
    except urllib.error.HTTPError as e:
        raise HttpError(e.code) from None
    except (urllib.error.URLError, TimeoutError) as e:
        raise RuntimeError(f'could not connect ({getattr(e, "reason", e)})') from None
    return raw.decode() if text else json.loads(raw) if raw.strip() else None     # an empty answer means "no data"
