"""Local Chromium test for Meme Lab, My Space, ranked search, rules and Arena.
Run from the project root against VITE_LOCAL_TEST=1 npm run dev -- --port 5186.
"""

import os
import json
import struct
import subprocess
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = "http://127.0.0.1:5186/"
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH"),
        headless=True,
        args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    )
    context = b.new_context(viewport=dict(width=390, height=844), accept_downloads=True)
    p = context.new_page()
    errors = []
    requests = []
    expect.set_options(timeout=12000)
    p.set_default_timeout(16000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: requests.append((r.method, r.url)))
    p.add_init_script("""window.cams=0;window.tracks=[];window.action='rest';
 const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
 navigator.mediaDevices.getUserMedia=async opts=>{if(opts.audio)throw Error('No microphone');
 window.cams++;const s=await real(opts);window.tracks.push(...s.getTracks());return s;}""")
    p.route(
        "**/mediapipeBackend.ts*",
        lambda r: r.fulfill(
            content_type="text/javascript",
            body="""
 export async function createMediaPipeBackend() {return {
 detectFaces(){const smile=window.action==='both'||window.action==='smile'?.89:.04;return [{landmarks:[],shapes:{mouthSmileLeft:smile,mouthSmileRight:smile},confidence:null}]},
 detectHands(){return window.action==='both'?[{handedness:'Right',confidence:.91,gesture:{name:'Thumb_Up',score:.86},landmarks:Array.from({length:21},(_,i)=>({x:.45,y:i===0?.9:i===9?.6:.3,z:0}))}]:[]}, close(){}};}
 """,
        ),
    )

    def go(route):
        p.goto(base + "#" + route, wait_until="domcontentloaded")
        p.wait_for_selector("main")

    def button(name):
        return p.get_by_role("button", name=name, exact=True)

    def click(name):
        button(name).click()

    def link(name):
        p.get_by_role("link", name=name, exact=True).last.click()

    def saved():
        expect(p.get_by_text("Saved on device", exact=True)).to_be_visible()

    def off():
        assert p.evaluate("tracks.length>0&&tracks.every(t=>t.readyState==='ended')")

    def set_range(label, v):
        p.get_by_label(label, exact=True).evaluate(
            """(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v); e.dispatchEvent(new Event('input',{bubbles:true}))}""",
            v,
        )

    def read_download(label):
        with p.expect_download(timeout=25000) as d:
            click(label)
        return Path(d.value.path())

    try:
        go("lab")
        expect(p.get_by_text("· Local test", exact=False)).to_be_attached()
        expect(button("Download PNG")).to_be_enabled()
        p.get_by_label("Project name").fill("Lab proof")
        p.get_by_label("Layer text").fill("Hello Nuzvid")
        click("Pink text")
        click("Sticker")
        click("Add crown")
        p.locator(".lab-square canvas").scroll_into_view_if_needed()
        box = p.locator(".lab-square canvas").bounding_box()
        x = box["x"] + box["width"] / 2
        y = box["y"] + box["height"] / 2
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x - 50, y - 65, steps=6)
        p.mouse.up()
        assert (
            float(p.locator(".lab-selection").evaluate("e=>parseFloat(e.style.left)"))
            < 40
        )
        click("Move backward")
        click("Duplicate layer")
        assert p.locator(".layer-list button").count() == 4
        click("Undo")
        assert p.locator(".layer-list button").count() == 3
        click("Redo")
        click("Remove layer")
        saved()
        png = read_download("Download PNG").read_bytes()
        assert struct.unpack(">II", png[16:24]) == (1080, 1080)
        url = p.url
        p.reload()
        expect(button("Download PNG")).to_be_enabled()
        expect(p.get_by_label("Project name")).to_have_value("Lab proof")
        assert p.locator(".layer-list button").count() == 3
        assert png == read_download("Download PNG").read_bytes()
        other = p.context.new_page()
        other.goto(url)
        expect(other.get_by_label("Project name")).to_have_value("Lab proof")
        p.get_by_label("Project name").fill("First writer")
        saved()
        other.get_by_label("Project name").fill("Stale writer")
        expect(
            other.get_by_text("This project was changed in another tab. Save a copy.")
        ).to_be_visible()
        other.close()
        p.get_by_label("Project name").fill("Fast exit")
        link("My Space")
        expect(p.get_by_text("Fast exit")).to_be_visible()
        p.locator(".project-list a").click()
        expect(button("Download PNG")).to_be_enabled()
        click("Save a copy")
        expect(p.get_by_label("Project name")).to_have_value("Fast exit copy")
        link("My Space")
        click("Delete Fast exit copy")
        click("Keep project")
        click("Delete Fast exit copy")
        click("Delete project")
        expect(p.locator(".project-list article")).to_have_count(1)
        p.locator(".project-list a").click()
        assert p.url == url
        print(
            "PASS drag, reordering, undo, duplicate, PNG parity, autosave on exit, reopen, copy, delete"
        )
        p.locator("input[type=file]").set_input_files("public/media/loops/friday.mp4")
        expect(button("Export WebM")).to_be_enabled()
        set_range("Trim in", 0.25)
        set_range("Trim out", 1.55)
        click("Hello Nuzvid")
        set_range("Layer start", 0.25)
        set_range("Layer end", 0.5)
        saved()
        p.reload()
        expect(button("Export WebM")).to_be_enabled()
        expect(p.get_by_label("Trim in")).to_have_value("0.25")
        expect(p.get_by_label("Trim out")).to_have_value("1.55")
        click("Play trim")
        expect(button("Play trim")).to_be_visible(timeout=7000)
        clip = read_download("Export WebM")
        assert clip.read_bytes()[:4] == bytes.fromhex("1a45dfa3")
        if shutil.which("ffprobe"):
            r = json.loads(
                subprocess.check_output(
                    [
                        "ffprobe",
                        "-v",
                        "error",
                        "-show_entries",
                        "format=duration:stream=codec_name,width,height:frame=best_effort_timestamp_time",
                        "-of",
                        "json",
                        str(clip),
                    ]
                )
            )
            print("Decoded streams, duration", r["streams"], r["frames"][-1])
            assert (
                len(r["streams"]) == 1
                and r["streams"][0]["width"] == 1080
                and r["streams"][0]["height"] == 1080
            )
            assert len(r["frames"]) == 31
            assert (
                abs(float(r["frames"][-1]["best_effort_timestamp_time"]) - 1.258) < 0.02
            )
            assert abs(float(r["format"]["duration"]) - 1.3) < 0.01
        if (
            p.locator('.lab-out option[value="MP4"]').count()
            or "MP4" in p.locator(".lab-out option").all_text_contents()
        ):
            p.get_by_label("Export format").select_option("MP4")
            movie = read_download("Export MP4")
            assert b"ftyp" in movie.read_bytes()[:24]
            if shutil.which("ffprobe"):
                meta = json.loads(
                    subprocess.check_output(
                        [
                            "ffprobe",
                            "-v",
                            "error",
                            "-show_entries",
                            "format=duration:stream=codec_name,width,height",
                            "-of",
                            "json",
                            str(movie),
                        ]
                    )
                )
                assert abs(float(meta["format"]["duration"]) - 1.3) < 0.01
                assert meta["streams"][0]["codec_name"] == "h264"
            print("PASS MP4 clip export")
        click("Templates")
        p.get_by_label("Find a template").fill("purple giggles")
        click("Purple Giggles")
        expect(button("Download PNG")).to_be_enabled()
        saved()
        p.reload()
        expect(button("Download PNG")).to_be_enabled()
        assert not p.locator(".trim-panel").count()
        print(
            "PASS video import, persistent trim, timed text, playback, export and replacement"
        )
        go("library")
        p.get_by_label("Search memes").fill("తెలుగు college")
        expect(p.locator(".tile-title").first).to_be_visible()
        assert p.locator(".tile").count() >= 4
        click("Telugu")
        p.locator(".tile-title").first.click()
        link("Edit in Meme Lab")
        expect(p.get_by_label("Project name")).to_be_visible()
        go("arena")
        p.locator(".game-list button").first.click()
        click("Two players")
        for i in range(10):
            p.locator(".game-option").first.click()
            expect(p.locator(".game-option.right")).to_have_count(1)
            p.locator(".game-board .pill").click()
        expect(button("Play again")).to_be_visible()
        assert p.evaluate("window.cams") == 0
        print("PASS regional search, library handoff and 10 turns with no camera")
        go("studio/rules")
        click("Add rule")
        expect(p.locator(".rule-row")).to_have_count(1)
        p.get_by_label("Combination", exact=True).select_option("then")
        p.get_by_label("Rule effect").select_option("scene/desk")
        click("Add rule")
        p.reload()
        expect(p.locator(".rule-row")).to_have_count(2)
        click("Delete Smile → Thumbs up")
        click("Start camera")
        p.evaluate("window.action='both'")
        expect(p.get_by_text("Smile + Thumbs up · Celebration")).to_be_visible()
        go("arena")
        expect(p.locator(".game-list")).to_be_visible()
        off()
        p.locator(".game-list button").last.click()
        click("Start camera")
        expect(p.get_by_text("Smile detected")).to_be_visible()
        off()
        click("Choose another game")
        p.locator(".game-list button").nth(1).click()
        click("Start camera")
        expect(button("Stop camera")).to_be_visible()
        click("Stop camera")
        off()
        assert p.evaluate(
            '!Object.keys(localStorage).some(k=>k.includes("pose-examples")||k.includes("adaptive"))'
        )
        assert not errors, errors
        assert not [r for r in requests if r[0] != "GET"]
        print(
            "PASS combined pose firing, rule persistence, game teardown, training isolation, no uploads"
        )
    except Exception:
        print("Errors", errors, "location", p.url, p.locator("body").inner_text()[:750])
        raise
    finally:
        b.close()
