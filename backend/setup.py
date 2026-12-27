#!/usr/bin/env python3
"""Connect a source, once, in the terminal:   python3 backend/setup.py garmin|withings|mail|ghostfolio
Disconnect it again:                          python3 backend/setup.py garmin off
Logins are kept in ~/.config/compass (only readable by you), never in this folder and never in the browser."""
import getpass, http.server, imaplib, socket, sys, urllib.parse
import garmin, ghostfolio, mail, store, withings


def setup_garmin():
    print('Make a key at https://connect.garmin.com/app/settings/personalApiToken (it is shown only once).')
    key = getpass.getpass('Paste the key (it stays invisible): ').strip()
    if not key or not key.isascii() or any(c.isspace() for c in key):
        raise RuntimeError('that does not look like a key')
    garmin.new_token(key)                          # proves that Garmin accepts it
    store.save('garmin', {'key': key})


CALLBACK = 'http://localhost:8000'


def catch_answer(c, port=8000):
    """Waits for the browser to come back from Withings with the code, and uses it at once (it works for 30 seconds only)."""
    result = []

    class Catcher(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            if q.get('state') != [c['state']]:                 # not the answer to this sign-in (an icon, an old tab)
                return self.send_error(404)
            try:
                if 'code' not in q:
                    raise RuntimeError('access was not allowed')
                withings.finish_setup(c, self.path); result.append(None)
            except Exception as e:
                result.append(e)
            words = b'Withings is connected. You can close this page.' if result[0] is None else b'That did not work. The terminal says why.'
            self.send_response(200); self.send_header('Content-Type', 'text/plain'); self.send_header('Content-Length', str(len(words))); self.end_headers()
            self.wfile.write(words)

        def log_message(self, *a):
            pass

    with http.server.HTTPServer(('127.0.0.1', port), Catcher) as server:
        print('\nOpen this address in the browser and allow access. Nothing to copy back, this window notices it:\n\n' + withings.authorize_url(c) + '\n', flush=True)
        while not result:
            server.handle_request()
    if result[0]:
        raise RuntimeError(result[0])


def setup_withings():
    with socket.socket() as s:                                 # the answer comes to the port Compass normally uses
        if s.connect_ex(('127.0.0.1', 8000)) == 0:
            raise RuntimeError('Compass is still running. Stop it first (Ctrl+C where it runs), then try again.')
    old = store.load('withings') or {}
    print(f'Make a free app at https://developer.withings.com/dashboard (Public API), with {CALLBACK} as its registered URL.')
    if old.get('client_id') and old.get('client_secret'):
        print('Press Enter twice to use the details from last time.')
    c = {'client_id': input('Client ID: ').strip() or old.get('client_id', ''), 'client_secret': getpass.getpass('Client secret (stays invisible): ').strip() or old.get('client_secret', ''),
         'redirect_uri': CALLBACK, 'state': withings.new_state()}
    if not c['client_id'] or not c['client_secret']:
        raise RuntimeError('the Client ID or secret is missing')
    if not withings.configured():
        store.save('withings', {k: c[k] for k in ('client_id', 'client_secret')})      # so another try needs no typing
    catch_answer(c)


def setup_mail():
    print('Personal mail only. For Gmail, make an app password at https://myaccount.google.com/apppasswords')
    user = input('Email address: ').strip()
    guess = 'imap.' + user.rpartition('@')[2]
    c = {'user': user, 'host': input(f'IMAP server [{guess}]: ').strip() or guess, 'password': getpass.getpass('App password: ').replace(' ', '')}
    mail.connect(c).logout()
    store.save('mail', c)


def setup_ghostfolio():
    c = {'url': (input('Ghostfolio address [http://localhost:3333]: ').strip() or 'http://localhost:3333').rstrip('/'),
         'token': getpass.getpass('Security token: ').strip(), 'currency': input('Base currency (for example EUR): ').strip().upper()}
    ghostfolio.fetch(c)
    store.save('ghostfolio', c)


def off(name):
    store.forget(name); store.forget('cache-' + name)
    if name == 'garmin':
        store.forget('garmin-token')


SETUPS = {'garmin': setup_garmin, 'withings': setup_withings, 'mail': setup_mail, 'ghostfolio': setup_ghostfolio}
if __name__ == '__main__':
    args = sys.argv[1:]
    if not args or args[0] not in SETUPS or args[1:] not in ([], ['off']):
        sys.exit(__doc__)
    try:
        if args[1:]:
            off(args[0]); print(f'{args[0]} disconnected.')
        else:
            SETUPS[args[0]](); print(f'{args[0]} connected. Restart scripts/serve.py, then reload Compass.')
    except (KeyboardInterrupt, EOFError):
        sys.exit('\nStopped, not connected.')
    except (RuntimeError, OSError, KeyError, imaplib.IMAP4.error) as e:
        sys.exit(f'That did not work: {e}')
