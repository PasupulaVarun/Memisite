"""Exercise the local Vite site using Chromium's simulated camera and synthetic pose scores."""

import base64
import json
import os
import re
import struct
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = "http://127.0.0.1:5186/"

with sync_playwright() as pw:
    args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"]
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), headless=True, args=args)
    p = b.new_page(viewport={"width": 390, "height": 844}, accept_downloads=True)
    errors = []
    requests = []
    tracks = """window.tracks=[];window.cams=0;window.mics=0;window.movement="rest";
 const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async a=>{window.cams++;if (a.audio) window.mics++;
 if (window.rejectCamera) throw new DOMException("Blocked for test","NotAllowedError");
 const m=await g(a);window.tracks.push(...m.getTracks());return m;}"""
    p.add_init_script(tracks)
    p.set_default_timeout(20000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: requests.append((r.method, r.url)))

    def go(route):
        p.goto(BASE + "#" + route, wait_until="domcontentloaded")
        p.wait_for_selector("main")

    def btn(x):
        return p.get_by_role("button", name=x, exact=True)

    def click(x):
        btn(x).click()

    def link(x):
        p.get_by_role("link", name=x, exact=True).first.click()

    def off():
        assert p.evaluate('window.tracks.every(t=>t.readyState==="ended") && window.mics===0')

    def storage():
        return p.evaluate(
            'Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.includes("pose-examples")||key.includes("adaptive")))'
        )

    def setpose(x):
        p.evaluate("(x)=> window.movement=x", x)

    def check_width():
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), p.url

    def download(x):
        with p.expect_download() as info:
            click(x)
        return Path(info.value.path()).read_bytes()

    try:
        go("home")
        link("Meme Match")
        expect(p.get_by_label("What happened?")).to_be_visible()
        for w,h in [(320,610),(390,844),(768,1024),(1280,800)]:
            p.set_viewport_size({"width":w,"height":h})
            check_width()
        p.set_viewport_size({"width":390,"height":844})
        p.get_by_label("What happened?").fill("All tests passed")
        click("Match")
        matched = p.locator(".match-print img")
        expect(matched).to_have_attribute("alt", re.compile("^All tests passed"))
        first = matched.get_attribute("src")
        assert first.startswith("/media/mix/mix-green-")
        png = download("Save PNG")
        assert struct.unpack(">II", png[16:24]) == (720,720)
        click("Next meme")
        assert first != matched.get_attribute("src")
        assert p.evaluate("window.cams") == 0
        click("Add this meme")
        click("Add clip")
        click("Move up 2")
        p.get_by_label("Duration 1",exact=True).press("ArrowLeft")
        click("Copy edit link")
        share = p.get_by_label("Editable reel link").input_value()
        assert share.startswith(BASE+"#match/reel/card-friday~1.5,mix-"), share
        assert "All tests" not in share
        p.goto(share)
        expect(p.get_by_label("Duration 1",exact=True)).to_have_value("1.5")
        expect(p.locator(".mix-reel li")).to_have_count(2)
        check_width()
        click("Render reel")
        expect(btn("Save video")).to_be_visible(timeout=45000)
        movie = download("Save video")
        with tempfile.NamedTemporaryFile() as output:
            output.write(movie)
            output.flush()
            probe = subprocess.check_output(["ffprobe","-v","error","-show_entries",
                "stream=codec_type,width,height:format=duration:frame=best_effort_timestamp_time",
                "-of","json",output.name])
        meta=json.loads(probe)
        assert meta["streams"] == [{"codec_type":"video","width":720,"height":720}], meta
        assert len(meta["frames"]) == 84, meta
        assert abs(float(meta["format"]["duration"])-3.5)<0.1, meta
        assert p.evaluate("window.cams") == 0
        print("PASS editable link roundtrip, reorder and silent 3.5s video export",flush=True)
        link("Edit")
        expect(p.get_by_label("Project name")).to_be_visible()
        expect(p.locator(".lab-square canvas")).to_be_visible()
        assert p.evaluate("window.cams") == 0
        print("PASS camera-free situation matching, layout, PNG and editor", flush=True)
        go("home")
        link("Try demo")
        expect(p.locator(".quick-art canvas")).to_be_visible()
        assert p.evaluate("window.cams") == 0
        go("demo/animals-01")
        expect(p.locator(".quick-art canvas")).to_be_visible()
        for w, h in [
            (320, 610),
            (375, 780),
            (390, 844),
            (768, 1024),
            (810, 440),
            (1024, 691),
            (1366, 800),
        ]:
            p.set_viewport_size({"width": w, "height": h})
            check_width()
        p.set_viewport_size({"width": 390, "height": 844})
        click("Purple Giggles")
        p.locator(".quick-trigger select").select_option("wave")
        p.locator("#quick-text").fill("When the lab closes before my code runs")
        click("top")
        expect(p.locator("canvas")).to_be_visible()
        p.reload()
        expect(p.locator("#quick-text")).to_have_value("When the lab closes before my code runs")
        expect(p.locator(".quick-trigger select")).to_have_value("wave")
        expect(p.locator("canvas")).to_be_visible()
        png = download("Download PNG")
        assert png[:8] == bytes.fromhex("89504e470d0a1a0a") and struct.unpack(
            ">II", png[16:24]
        ) == (1080, 1080)
        assert png == base64.b64decode(
            p.locator(".quick-art canvas").evaluate('c=>c.toDataURL().split(",")[1]')
        )
        click("Use in Studio")
        expect(p.get_by_text("Trigger · Open palm", exact=True)).to_be_visible()
        expect(btn("Preview Open palm, Purple Giggles")).to_have_count(1)
        click("Captions")
        expect(p.locator('textarea, input[maxlength="80"]').first).to_have_value(
            "When the lab closes before my code runs"
        )
        click("Studio")
        click("Feedback & diagnostics")
        report = json.loads(download("Download report"))
        assert set(report) == {"category", "context", "feedback", "note", "version"}, report
        p.get_by_label("Include inference speed", exact=False).check()
        report = json.loads(download("Download report"))
        assert set(report["diagnostics"]) == {
            "inferenceRate",
            "inferenceMs",
            "display",
            "secureContext",
        }
        click("Close")
        p.evaluate("window.rejectCamera=true")
        click("Start camera")
        expect(p.get_by_text("Camera access is blocked")).to_be_visible()
        link("Try demo")
        click("Reset")
        assert not p.evaluate('sessionStorage.getItem("memisite:demo:v1")')
        print(
            "PASS demo, PNG byte parity, gestures, captions, feedback fields, denial/recovery",
            flush=True,
        )
        go("train")
        link("Try quick setup")
        expect(p.locator(".setup-panel")).to_be_visible()
        click("Skip this pose")
        click("Skip this pose")
        click("Skip this pose")
        expect(p.get_by_text("No poses selected")).to_be_visible()
        click("Start over")
        p.evaluate("window.rejectCamera=true")
        click("Start camera")
        expect(p.get_by_text("Camera access is blocked")).to_be_visible()
        p.evaluate("window.rejectCamera=false")
        assert storage() == {}
        print("PASS skipped setup and camera permission recovery", flush=True)
        expect(p.get_by_text("· Local test", exact=False)).to_be_attached()
        # In-memory movement fixture exercises the simulated camera stream and tracking loop with deterministic scores.
        p.route(
            "**/mediapipeBackend.ts*",
            lambda r: r.fulfill(
                content_type="text/javascript",
                body="""
export async function createMediaPipeBackend() {return {
  detectFaces(){const a=window.movement==='smile'?.44:window.movement==='grin'?.78:.06;return [{landmarks:[],shapes:{mouthSmileLeft:a,mouthSmileRight:a},confidence:null}]},
  detectHands(){return window.movement==='thumb'?[{handedness:'Right',confidence:.91,gesture:{name:'Thumb_Up',score:.86},landmarks:Array.from({length:21},(_,i)=>({x:.45,y:i===0?.9:i===9?.6:.3,z:0}))}]:[]}, close(){}};}
""",
            ),
        )
        p.reload()
        click("Start camera")
        click("Keep resting face")
        assert storage() == {}
        link("Training")
        expect(p.locator(".train-tools")).to_be_visible()
        off()
        assert storage() == {}
        link("Try quick setup")
        click("Start camera")
        click("Keep resting face")
        expect(btn("Keep smile")).to_be_disabled()
        setpose("smile")
        click("Keep smile")
        setpose("thumb")
        click("Keep thumbs up")
        expect(btn("Save to Profile 1")).to_be_visible()
        assert storage() == {}
        off()
        click("Save to Profile 1")
        expect(p.get_by_text("Setup complete")).to_be_visible()
        before = storage()
        assert len(json.loads(before["memisite:pose-examples:v1"])) == 3
        link("Test new poses")
        expect(btn("Test")).to_have_attribute("aria-pressed", "true")
        setpose("smile")
        click("Start camera")
        click("Capture pose")
        expect(p.get_by_role("dialog")).to_be_visible()
        click("Smile")
        expect(p.get_by_text("Personal 1/1")).to_be_visible()
        expect(p.get_by_text("Default 0/1")).to_be_visible()
        assert storage() == before
        p.locator(".test-results summary").click()
        d = json.loads(download("Download results"))
        assert d["byPose"]["smile"] == {"total": 1, "personal": 1, "standard": 0}, d
        assert not re.search("time|landmark|camera|profile|values", json.dumps(d))
        click("Restart test")
        expect(p.get_by_text("Personal 0/0")).to_be_visible()
        click("Stop camera")
        off()
        click("Train")
        click("Undo")
        expect(p.get_by_text("0 saved poses")).to_be_visible()
        click("Undo")
        expect(p.get_by_text("3 saved poses")).to_be_visible()
        p.get_by_label("Learning profile").select_option("1")
        expect(p.get_by_text("0 saved poses")).to_be_visible()
        p.get_by_label("Learning profile").select_option("0")
        expect(p.get_by_text("3 saved poses")).to_be_visible()
        print(
            "PASS staged setup, cancel, undo, profile isolation, blind scoring and private report",
            flush=True,
        )
        link("Open Studio")
        click("Start camera")
        expect(p.get_by_text("Smile · Personal")).to_be_visible(timeout=12000)
        click("Too slow")
        assert len(json.loads(storage()["memisite:pose-examples:v1"])) == 3
        setpose("rest")
        p.wait_for_timeout(1300)
        setpose("thumb")
        click("Wrong pose")
        click("Peace sign")
        expect(p.locator(".react-current")).to_contain_text("Do Not Disturb")
        setpose("rest")
        p.wait_for_timeout(1400)
        setpose("thumb")
        expect(p.get_by_text("Peace sign · Personal")).to_be_visible()
        click("No gesture")
        expect(p.locator(".react-current")).to_have_count(0)
        setpose("rest")
        p.wait_for_timeout(1400)
        setpose("grin")
        click("Correct")
        click("Pin reaction")
        expect(p.get_by_role("switch", name="Auto reactions")).to_have_attribute(
            "aria-checked", "false"
        )
        click("Capture photo")
        expect(p.get_by_text("Your photo")).to_be_visible()
        off()
        click("Back to Studio")
        click("Feedback & diagnostics")
        r = json.loads(download("Download report"))
        assert r["feedback"] == {"correct": 1, "wrong": 1, "false": 1, "slow": 1, "teach": 0}, r
        click("Close")
        click("Forget examples")
        click("Clear learning history")
        assert storage() == {}
        print(
            "PASS simulated video stream with mocked tracker, feedback, pinning, photo review, cleanup",
            flush=True,
        )
        go("match")
        click("Live match")
        p.evaluate("window.rejectCamera=true")
        click("Start camera")
        expect(p.get_by_text("Camera access is blocked", exact=False)).to_be_visible()
        p.evaluate("window.rejectCamera=false")
        setpose("grin")
        click("Start camera")
        expect(p.locator(".match-meta")).to_contain_text("Smile matched")
        assert p.locator(".match-sensor").evaluate("v=>getComputedStyle(v).opacity") == "0"
        poster = p.locator(".match-print img")
        live_png = download("Save PNG")
        expected = poster.evaluate("""im=>{
          const c=document.createElement('canvas');c.width=c.height=720;
          c.getContext('2d').drawImage(im,0,0,720,720);
          return c.toDataURL().split(',')[1]
        }""")
        assert live_png == base64.b64decode(expected)
        setpose("rest")
        p.wait_for_timeout(1300)
        setpose("thumb")
        expect(p.locator(".match-meta")).to_contain_text("Thumbs up matched")
        click("No camera")
        off()
        assert storage() == {}
        print("PASS live match, meme-only PNG parity, no training and camera release", flush=True)
        go("train")
        link("Held-out benchmark")
        p.get_by_label("Save progress in this tab", exact=False).check()
        p.get_by_label("OS version").fill("synthetic")
        p.get_by_label("Browser version").fill("chromium")
        p.get_by_label("These trials were not used", exact=False).check()
        setpose("rest")
        click("Start camera")
        click("Record trial")
        data = json.loads(download("Download benchmark"))
        device = data["devices"][0]
        row = device["conditions"][0]["trials"][0]
        assert data["schema"] == 2 and device["source"] == "synthetic"
        assert row["observed"] and row["live"] == "none" and row["latencyMs"] is None, row
        assert "values" not in row and "landmarks" not in row and storage() == {}
        link("Back to training")
        expect(p.locator(".train-tools")).to_be_visible()
        off()
        print("PASS benchmark export, frozen profile and release", flush=True)
        link("Held-out benchmark")
        expect(p.get_by_text("Restored 1 completed trial", exact=False)).to_be_visible()
        expect(p.get_by_label("OS version")).to_have_value("synthetic")
        assert json.loads(download("Download benchmark")) == data
        prompt = p.locator("main strong").inner_text()
        p.reload()
        expect(p.get_by_text("Restored 1 completed trial", exact=False)).to_be_visible()
        assert p.locator("main strong").inner_text() == prompt
        assert p.evaluate("window.cams") == 0
        click("Start camera")
        click("Record trial")
        p.reload()
        expect(p.get_by_text("A trial was interrupted", exact=False)).to_be_visible()
        expect(btn("Record trial")).to_be_disabled()
        assert json.loads(download("Download benchmark")) == data
        p.once("dialog", lambda dialog: dialog.accept())
        click("Discard benchmark")
        expect(p.get_by_label("OS version")).to_have_value("")
        expect(btn("Download benchmark")).to_be_disabled()
        print("PASS checkpoint restore, prompt order, interrupted trial lock and discard", flush=True)
        for cycle in range(10):
            go("studio")
            before = p.evaluate("window.tracks.length")
            click("Start camera")
            expect(btn("Stop camera")).to_be_visible()
            assert p.evaluate("window.tracks.length") > before
            assert p.evaluate("window.tracks.at(-1).readyState") == "live"
            go("home")
            expect(p.locator(".studio")).to_have_count(0)
            assert p.evaluate("window.tracks.length") > before
            off()
        print("PASS 10/10 synthetic Studio exits released all camera tracks", flush=True)
        assert not errors, errors
        assert all(url.startswith((BASE, "blob:", "data:")) for _, url in requests)
        assert not [m for m, url in requests if m != "GET"], [
            (m, url) for m, url in requests if m != "GET"
        ]
        print("PASS no automatic uploads or page errors", flush=True)
    except Exception:
        print("errors", errors, "url", p.url, p.locator("body").inner_text()[:1300], flush=True)
        raise
    finally:
        b.close()
