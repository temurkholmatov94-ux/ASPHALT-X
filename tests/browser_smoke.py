from playwright.sync_api import sync_playwright
import os, mimetypes
from urllib.parse import urlparse
from pathlib import Path
root=Path(__file__).resolve().parents[1]
three_path=root/"node_modules/three/build/three.module.js"
assert three_path.is_file(), "Run npm ci first"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':393,'height':850},device_scale_factor=2,is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and ('Shader' in msg.text or 'THREE' in msg.text) else None)
    def route(r):
        if 'three.module.js' in r.request.url: r.fulfill(path=str(three_path),content_type='application/javascript')
        elif r.request.url.startswith('http://127.0.0.1:8765'):
            name=urlparse(r.request.url).path.lstrip('/') or "index.html"
            f=root/name
            if f.is_file():r.fulfill(path=str(f),content_type="application/javascript" if f.suffix in (".js",".mjs") else mimetypes.guess_type(str(f))[0] or "text/plain")
            else:r.fulfill(status=404,body="Not found")
        else: r.abort()
    page.route('**/*',route)
    page.goto('http://127.0.0.1:8765/',wait_until='domcontentloaded')
    page.wait_for_function("document.querySelector('.stage').dataset.graphics === '3d'",timeout=45000)
    page.locator('#game-console summary').click()
    assert '"engine": "3d"' in page.locator('#diagnostic-report').input_value()
    page.locator('#diagnostic-copy').click()
    page.wait_for_function("document.getElementById('diagnostic-feedback').textContent.length>0")
    page.locator('#game-console summary').click()
    stage=page.locator('.stage'); stage.scroll_into_view_if_needed()
    page.locator('#event-select').select_option('drive')
    page.locator('#start-btn').click()
    diag=lambda:page.evaluate('window.ASPHALT_X_3D.diagnostics()')
    print('start',diag(),flush=True)
    assert diag()['design']=='apex' and diag()['districts']==16 and diag()['cityObjects']>5000
    assert page.locator('#city-minimap').is_visible(), 'Navigation map is not visible'
    assert page.locator('#condition-hud').is_visible()
    assert diag()['condition']==100 and diag()['trafficVehicles']==10
    for id in ['left-btn','right-btn','gas-btn','brake-btn','nitro-btn','drift-btn','pause-btn']:
        assert page.locator('#'+id).is_visible(),id
    # Actual browser multitouch through Chromium's CDP, with a stationary steering check.
    cdp=page.context.new_cdp_session(page)
    def point(id,i):
        r=page.locator('#'+id).bounding_box();return {'x':r['x']+r['width']/2,'y':r['y']+r['height']/2,'id':i}
    def touch(points):
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if points else 'touchEnd','touchPoints':points})
    touch([point('right-btn',1)])
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().steering[0] < -0.15',timeout=25000)
    print('wheel steer',diag(),flush=True)
    touch([])
    touch([point('gas-btn',1),point('right-btn',2)])
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().heading > 0.4',timeout=30000)
    touch([])
    print('turn',diag(),flush=True)
    page.locator('#pause-btn').click();assert diag()['paused']
    d=diag();page.wait_for_timeout(500);assert diag()['distance']==d['distance']
    page.locator('#resume-btn').click();assert diag()['active']
    # Drive toward a visible solid object until collision; avoid any fake state mutation.
    touch([point('gas-btn',1)])
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().collisionCount>0',timeout=65000)
    touch([])
    print('impact',diag(),flush=True)
    assert diag()['condition']<100 and diag()['lastDamageZone'] in ('front','rear','left','right')
    before=diag()
    touch([point('brake-btn',1)])
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().speed < -5',timeout=25000)
    touch([])
    print('reverse',diag(),flush=True)
    assert diag()['distance']>before['distance']
    if os.environ.get('SMOKE_SCREENSHOT'):page.screenshot(path=os.environ['SMOKE_SCREENSHOT'],animations='disabled')
    page.locator('#pause-btn').click()
    page.locator('#pause-menu-btn').click()
    page.locator('#event-select').select_option('circuit')
    page.locator('#start-btn').click()
    assert diag()['circuit']['countdown']>0
    assert page.locator('#race-navigation').is_visible()
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().circuit.countdown===0',timeout=35000)
    touch([point('gas-btn',1)])
    page.wait_for_function('window.ASPHALT_X_3D.diagnostics().circuit.completed>=1',timeout=45000)
    touch([])
    assert diag()['circuit']['lap']==1
    page.locator('#pause-btn').click()
    clock=diag()['circuit']['elapsed'];page.wait_for_timeout(250);assert diag()['circuit']['elapsed']==clock
    if os.environ.get('CIRCUIT_SCREENSHOT'):page.screenshot(path=os.environ['CIRCUIT_SCREENSHOT'],animations='disabled')
    print('circuit',diag(),flush=True)
    print('errors',errors,flush=True)
    assert not errors,errors
    # Verify Canvas fallback can become active if both Three.js imports fail.
    fallback=browser.new_page(viewport={'width':800,'height':600})
    def fallback_route(r):
        if "three.module.js" in r.request.url:r.abort()
        else:route(r)
    fallback.route('**/*',fallback_route)
    fallback.goto('http://127.0.0.1:8765/',wait_until='domcontentloaded')
    fallback.wait_for_function("document.querySelector('.stage').dataset.graphics === '2d'")
    assert fallback.locator('#game-console').get_attribute('open') is not None
    assert '"engine": "2d"' in fallback.locator('#diagnostic-report').input_value()
    fallback.locator('#start-btn').click()
    fallback.keyboard.down('ArrowUp')
    fallback.wait_for_function("Number(document.getElementById('speed').textContent)>5")
    fallback.keyboard.up('ArrowUp')
    print('2D fallback passed',flush=True)
    browser.close()
