"""Mail digest: what may need a reply, what you are waiting for, and senders you never open.
Read-only (the mailbox is opened with EXAMINE) and headers only: message text is never downloaded."""
import datetime as dt, email, email.policy, email.utils, imaplib, re
import store, suggest

FIELDS = 'FROM TO SUBJECT DATE MESSAGE-ID IN-REPLY-TO REFERENCES LIST-UNSUBSCRIBE LIST-ID PRECEDENCE AUTO-SUBMITTED'
MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
ROBOT = re.compile(r'no-?reply|do-?not-?reply|notification|mailer-daemon|newsletter|automat', re.I)
IDS = re.compile(r'<[^<>\s]+>')


def configured():
    return store.load('mail') is not None


def parse(flags, raw):
    # Reading an address takes ever longer with its length, so one hostile mail could keep the helper busy: long lines are cut first
    lines = re.sub(rb'\r?\n[ \t]+', b' ', raw).splitlines()
    raw = b'\r\n'.join(x[:1000 if re.match(rb'(from|to|date)\s*:', x, re.I) else 8000] for x in lines) + b'\r\n\r\n'
    m = email.message_from_bytes(raw, policy=email.policy.default)

    def head(name):
        try:
            return ' '.join(str(m.get(name) or '').split())
        except Exception:                          # a malformed header must not lose the whole digest
            return ''
    name, addr = email.utils.parseaddr(head('From'))
    to_name, to_addr = email.utils.parseaddr(head('To'))
    try:
        when = email.utils.parsedate_to_datetime(head('Date'))
        when = when if when.tzinfo else when.replace(tzinfo=dt.timezone.utc)
    except (ValueError, TypeError):
        when = None
    robot = bool(ROBOT.search(addr)) or any(head(h) for h in ('List-Unsubscribe', 'List-Id')) or head('Precedence').lower() in ('bulk', 'list', 'junk') \
        or head('Auto-Submitted').lower() not in ('', 'no')
    return {'from': (name or addr)[:80], 'addr': addr.lower(), 'to': (to_name or to_addr)[:80], 'to_addr': to_addr.lower(), 'subject': head('Subject')[:140] or '(no subject)',
            'when': when, 'id': (IDS.findall(head('Message-ID')) or [''])[0], 'refs': set(IDS.findall(head('In-Reply-To') + ' ' + head('References'))),
            'robot': robot, 'seen': '\\seen' in flags.lower(), 'answered': '\\answered' in flags.lower()}


def read_box(box, name, days, limit=600):
    if box.select(name, readonly=True)[0] != 'OK':
        return []
    d = dt.date.today() - dt.timedelta(days=days)
    nums = box.search(None, 'SINCE', f'{d.day}-{MONTHS[d.month - 1]}-{d.year}')[1][0].split()[-limit:]
    if not nums:
        return []
    parts = box.fetch(b','.join(nums).decode(), f'(FLAGS BODY.PEEK[HEADER.FIELDS ({FIELDS})])')[1]
    out = []
    for i, p in enumerate(parts):
        if isinstance(p, tuple):
            after = parts[i + 1] if i + 1 < len(parts) and isinstance(parts[i + 1], bytes) else b''   # flags may follow the text
            out.append(parse((p[0] + after).decode('ascii', 'replace'), p[1]))
    soon = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=1)
    return [m for m in out if m['when'] and m['when'].year < 9000 and m['when'] <= soon]      # a date in the future would pin a mail to the top


def digest(inbox, sent, me, now, choose):
    show = lambda who, m: {'who': who, 'subject': m['subject'], 'date': m['when'].astimezone().strftime('%Y-%m-%d')}
    age = lambda m: now - m['when']
    replied = set().union(*(m['refs'] for m in sent))
    ask = [m for m in sorted(inbox, key=lambda m: m['when'], reverse=True)
           if not m['robot'] and not m['answered'] and m['addr'] != me and m['id'] not in replied and age(m) <= dt.timedelta(days=7)][:15]
    answered = set().union(*(m['refs'] for m in inbox))
    waiting, people = [], set()
    for m in sorted(sent, key=lambda m: m['when'], reverse=True):
        if dt.timedelta(days=2) <= age(m) <= dt.timedelta(days=14) and m['id'] and m['id'] not in answered and m['to_addr'] not in ('', me) \
                and not ROBOT.search(m['to_addr']) and m['to_addr'] not in people:
            people.add(m['to_addr']); waiting.append(show(m['to'], m))
    bulk = {}
    for m in inbox:
        if m['robot']:
            bulk.setdefault(m['addr'], []).append(m)
    ignored = sorted(({'who': ms[-1]['from'], 'count': len(ms)} for ms in bulk.values() if len(ms) >= 3 and not any(m['seen'] for m in ms)), key=lambda x: -x['count'])
    picks = choose([f"{m['from']}: {m['subject']}" for m in ask]) if len(ask) > 3 else None
    return {'reply': [show(m['from'], m) for m in ([ask[i] for i in picks] if picks else ask[:3])], 'more': max(0, len(ask) - 3),
            'byModel': bool(picks), 'waiting': waiting[:5], 'ignored': ignored[:5]}


def connect(c):
    box = imaplib.IMAP4_SSL(c['host'], timeout=30)
    box.login(c['user'], c['password'])
    return box


def sent_folder(box):
    for line in box.list()[1] or []:
        if isinstance(line, bytes) and b'\\Sent' in line:
            return line.decode().rsplit(' "/" ', 1)[-1] if b' "/" ' in line else line.decode().split()[-1]
    return 'Sent'


def fetch():
    c = store.load('mail')
    try:
        box = connect(c)
    except imaplib.IMAP4.error:
        raise RuntimeError('the mail server refused the sign-in') from None
    except OSError as e:
        raise RuntimeError(f'could not reach the mail server ({e})') from None
    try:
        inbox, sent = read_box(box, 'INBOX', 30), read_box(box, sent_folder(box), 14)
    finally:
        try:
            box.logout()
        except Exception:
            pass
    return digest(inbox, sent, c['user'].lower(), dt.datetime.now(dt.timezone.utc), suggest.choose)
