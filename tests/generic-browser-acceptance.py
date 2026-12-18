"""Desktop Chromium acceptance helpers. No phone or human-author claims.
Run after npm run build. Set CHROMIUM if no usable system browser exists.
QA_PLAN optionally overrides the adjacent browser action plan.
"""
import json
import os
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FLAGS = '--no-sandbox --no-zygote --single-process --in-process-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --disable-dev-shm-usage'.split()
LAUNCH = re.compile(r'(<script\b[^>]*\bid=["\']snow-level["\'][^>]*>)(.*?)(</script>)', re.S)


def player_doc(html):
    match = LAUNCH.search(html)
    assert match, 'No shared player launch slot'
    assert not LAUNCH.search(html, match.end()), 'Duplicate launch slot'
    return (html[:match.start(2)] + '[APPLICATION DATA]' + html[match.end(2):],
            json.loads(match[2]))


def actions(page, steps, *, required=False):
    assert steps or not required, "Required action list was empty"
    for command, *a in steps:
        if command == 'click':
            page.locator(a[0]).click()
        elif command == 'fill':
            page.locator(a[0]).fill(str(a[1]))
        elif command == 'check':
            page.locator(a[0]).check()
        elif command == 'select':
            page.locator(a[0]).select_option(str(a[1]))
        elif command == 'press':
            page.locator(a[0]).press(a[1])
        elif command == 'wait':
            page.locator(a[0]).wait_for()
        elif command == 'text':
            assert a[1] in page.locator(a[0]).inner_text()
        elif command == 'enabled':
            assert page.locator(a[0]).is_enabled() == a[1]
        elif command == 'drag':
            page.locator(a[0]).drag_to(page.locator(a[1]))
        else:
            raise AssertionError(f'Unknown author action: {command}')


def download(page, selector, path):
    with page.expect_download() as result:
        page.locator(selector).click()
    result.value.save_as(path)
    return path.read_text(encoding='utf-8-sig')


def storage(page, prefixes):
    return page.evaluate("""prefixes => Object.fromEntries(
      ['localStorage','sessionStorage'].map(k => [k,Object.fromEntries(
       Object.keys(window[k]).sort().filter(x=>prefixes.some(p=>x.startsWith(p)))
         .map(x=>[x,window[k].getItem(x)]))]))""", prefixes)


def solve_books(scope, which, arrow):
    canvas = scope.locator('#game')
    # Select with real player keyboard input. The active selection is not
    # mutated by QA; ARIA/text and the real completion button are authoritative.
    canvas.press(']')
    if which == 2:
        canvas.press(']')
    depart = scope.locator('#depart')
    assert depart.is_disabled(), 'Authored start must not already pass'
    for _ in range(30):
        canvas.press('Shift+' + arrow)
        if depart.is_enabled():
            break
    assert depart.is_enabled(), 'Real input did not satisfy the authored alignment'
    depart.click()
    scope.locator('#save').click()


def main():
    plan = json.loads(Path(os.environ.get('QA_PLAN', Path(__file__).with_name('generic-browser-plan.json'))).read_text(encoding='utf-8'))
    official = ROOT / plan.get('official', 'aurora.html')
    workshop = ROOT / plan.get('workshop', 'snow-editor.html')
    shell, original = player_doc(official.read_text(encoding='utf-8'))
    assert original['preview'] is False
    chromium = os.environ.get('CHROMIUM') or ('/tmp/chromium' if Path('/tmp/chromium').exists() else shutil.which('chromium'))
    with sync_playwright() as p, TemporaryDirectory() as td:
        temp = Path(td)
        browser = p.chromium.launch(executable_path=chromium, args=FLAGS)
        ctx = browser.new_context(viewport={'width': 1200, 'height': 880}, offline=True, accept_downloads=True)
        errors, externals = [], []
        ctx.on('page', lambda page: page.on('pageerror', lambda e: errors.append(str(e))))
        ctx.on('request', lambda req: externals.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
        page = ctx.new_page()
        page.goto(workshop.as_uri())
        page.wait_for_function('typeof window.workshop?.read === "function"', polling=100)
        snap = lambda: page.evaluate('window.workshop.read()')
        state = snap()
        file = page.locator(plan.get('file', '#file'))
        file.set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{'})
        page.locator('#toast:not([hidden])').wait_for()
        assert snap() == state, 'Malformed import changed current draft'
        legacy = ROOT / 'src/snow/levels/aurora.json'
        file.set_input_files(legacy)
        page.wait_for_function("window.workshop.read().level.title === '极光快递'", polling=100)
        assert len(snap()['level']['items']) == 12
        print('PASS: browser editor rejects malformed import; legacy Aurora restores 12 props', flush=True)
        if not plan:
            print('SKIP: author/export/preview replay (set QA_PLAN after selectors settle)', flush=True)
            browser.close()
            return
        actions(page, plan['from_blank'], required=True)
        print("PASS: blank author UI built two-book alignment", flush=True)
        authored = download(page, plan.get('save', '#saveBtn'), temp/'authored.json')
        assert json.loads(authored) != original['level'], 'Authored variant was not changed'
        newhtml = download(page, plan.get('publish', '#publishBtn'), temp/'variant.html')
        variant_shell, variant = player_doc(newhtml)
        assert variant_shell == shell and variant['preview'] is False
        assert variant['level'] == json.loads(authored)
        before_draft = snap()
        before_storage = storage(page, plan['storage_prefixes'])
        page.locator(plan.get('preview', '#preview')).click()
        iframe = page.locator(plan.get('iframe', '#player iframe'))
        iframe.wait_for()
        assert iframe.get_attribute('sandbox') == 'allow-scripts'
        pshell, preview = player_doc(iframe.get_attribute('srcdoc'))
        assert pshell == shell and preview == {'level': variant['level'], 'preview': True}
        frame = iframe.content_frame
        actions(frame, plan['preview_actions'], required=True)
        if plan.get('solve_books'):
            solve_books(frame, 2, 'ArrowUp')
            print("PASS: preview completion uses real player controls", flush=True)
            assert '不写入正式存档' in frame.locator('#message').inner_text()
        page.locator(plan.get('return', '#return')).click()
        assert storage(page, plan['storage_prefixes']) == before_storage
        assert snap() == before_draft
        file.set_input_files(temp/'authored.json')
        page.wait_for_function("document.querySelector('#toast').textContent.includes('已作为新草稿打开')", polling=100)
        assert snap()['level'] == variant['level']
        print("PASS: downloaded authored JSON reimported", flush=True)
        variant_page = ctx.new_page()
        variant_page.goto((temp/'variant.html').as_uri())
        actions(variant_page, plan['variant_actions'], required=True)
        if plan.get('solve_books'):
            solve_books(variant_page, 1, 'ArrowDown')
            print("PASS: standalone completion uses different layout", flush=True)
            assert '摆法已收好' in variant_page.locator('#message').inner_text()
            saved = storage(variant_page, ['tidy.organize.1.'])
            assert saved['localStorage']
            variant_page.close()
            variant_page = ctx.new_page()
            variant_page.goto((temp/'variant.html').as_uri())
            variant_page.locator('#message').wait_for(state='visible')
            assert '摆法已收好' in variant_page.locator('#message').inner_text()
            assert storage(variant_page, ['tidy.organize.1.']) == saved
        official_page = ctx.new_page()
        official_page.goto(official.as_uri())
        actions(official_page, plan['official_actions'], required=True)
        for tab in [variant_page, official_page]:
            assert all(tab.locator(x).count()==1 for x in ('#game', '#view', '#undo', '#depart', '#again', '#save', '#message'))
        assert not errors and not externals, (errors, externals)
        print('PASS: UI-authored variant roundtrip, same shell, sandboxed preview, and both standalone controls', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
