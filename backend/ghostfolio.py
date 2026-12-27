"""Ghostfolio: one number, your net worth, read from your own server. Never stored or synced."""
import store, web


def configured():
    return store.load('ghostfolio') is not None


def fetch(c=None):
    c = c or store.load('ghostfolio')
    token = web.request(c['url'] + '/api/v1/auth/anonymous', body={'accessToken': c['token']})['authToken']
    p = web.request(c['url'] + '/api/v2/portfolio/performance?range=max', token=token, timeout=60)['performance']
    value = p.get('currentNetWorth')
    if value is None:
        value = p['currentValueInBaseCurrency']
    return {'value': value, 'currency': c.get('currency', '')}
