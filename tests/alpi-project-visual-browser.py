"""Smoke test in an isolated Studio instance with a fresh project."""
import json, os, re, subprocess, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
ORIGIN='http://127.0.0.1:10294'
def request(path,payload=None):
 req=urllib.request.Request(ORIGIN+path,data=json.dumps(payload).encode() if payload else None,headers={'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=5) as r:return json.load(r)
with tempfile.TemporaryDirectory() as work:
 with open(Path(work)/'server.log','w+') as log:
  server=subprocess.Popen(['node','server.js'],cwd=ROOT,env={**os.environ,'PORT':'10294','DATABASE_URL':'','HYDRO_DATA_DIR':work},stdout=log,stderr=log)
  try:
   for _ in range(60):
    try:request('/api/auth/status');break
    except Exception:time.sleep(.2)
   auth=request('/api/auth/setup',{'name':'Test Alpi','username':'isolated-alpi','password':'isolated-alpi-finish-smoke'})
   with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('HYDRO_CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(service_workers='block',viewport={'width':1250,'height':920})
    page.add_init_script('localStorage.setItem("hydropolis-auth-token",'+json.dumps(auth['token'])+')')
    page.goto(ORIGIN,wait_until='domcontentloaded')
    page.wait_for_function("() => typeof catalogIndex!=='undefined' && catalogIndex.maker('Alpi').length===3095",timeout=35000)
    assert page.get_by_text('Importer les conditions Alpi',exact=True).count()==0
    page.evaluate("""() => {
      const row=catalogIndex.maker('Alpi').find(p=>p.reference==='LG14600POI');
      const room=state.rooms[0].id;
      state.selected=[createSelectedProductRecord({...row,image:'',images:[],price:1953,totalPrice:1953,configuratorType:'alpi-configured'},room)];
      showView('project');renderRooms();
    }""")
    modes=page.locator('.alpi-photo-controls')
    modes.wait_for()
    room=page.locator('#roomsEditor')
    assert 'finition illustrative' in modes.inner_text()
    image=room.locator('.room-live-image').first
    assert 'lg14600-cr.webp' in image.get_attribute('src')
    original=image.get_attribute('src')
    modes.get_by_role('button',name='Simuler finition',exact=True).click()
    page.wait_for_function("() => state.selected[0].alpiVisualMode==='simulation'",timeout=22000)
    assert '/api/alpi-finish-simulation?' in image.get_attribute('src') and 'finish=POI' in image.get_attribute('src')
    assert 'non contractuel' in modes.inner_text()
    assert page.evaluate("() => state.selected[0].image")==original
    assert page.evaluate("() => state.selected[0].catalogPrice")==1953
    page.evaluate("() => {showView('preview');buildDocument();}")
    assert page.get_by_text(re.compile('Simulation de finition.*non contractuel')).count()>0
    page.evaluate("() => {showView('project');renderRooms();}")
    modes.get_by_role('button',name='Photo',exact=True).click()
    assert image.get_attribute('src')==original
    assert page.evaluate("() => state.selected[0].reference")== 'LG14600POI'
    print('Alpi Chromium: saved item chrome fallback, real simulation matching selected POI, original restored, disclaimer in dossier, no sidebar import.')
    browser.close()
  finally:
   server.terminate()
   try:server.wait(5)
   except subprocess.TimeoutExpired:server.kill()
