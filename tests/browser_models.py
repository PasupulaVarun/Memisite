"""Smoke-test the actual bundled MediaPipe models, without a camera or a mocked tracker."""
from base64 import b64encode
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

# Google MediaPipe test inputs. Only held in the CI job's memory.
def fixture(name):
    with urlopen("https://storage.googleapis.com/mediapipe-assets/" + name + ".jpg", timeout=30) as r:
        content = r.read(5_000_000)
        assert content[:2] == b"\xff\xd8", name
        return "data:image/jpeg;base64," + b64encode(content).decode("ascii")

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, args=["--disable-webgl"])
    try:
        page = browser.new_page()
        page.goto("http://127.0.0.1:5186/#home", wait_until="domcontentloaded")
        data = {key: fixture(key) for key in ["portrait", "thumb_up", "victory"]}
        results = page.evaluate("""async samples => {
          const { createMediaPipeBackend } = await import('/mediapipeBackend.ts');
          const { LiveReactions } = await import('/src/reactionSample.ts');
          const { blankModel } = await import('/src/adaptiveProfile.ts');
          const {MixDeck} = await import('/src/mixes.ts');
          const deck = new MixDeck();
          const tracker = await createMediaPipeBackend();
          const summary = {};
          let t = 100;
          try {
            for (const [key, src] of Object.entries(samples)) {
              const image = new Image();
              image.src = src;
              await image.decode();
              const c = document.createElement('canvas');
              const scale = 640 / Math.max(image.width, image.height);
              c.width = Math.round(image.width * scale);
              c.height = Math.round(image.height * scale);
              const ctx = c.getContext('2d');
              ctx.fillRect(0,0,c.width,c.height);
              for (let i=0; i<3; i++, t+=100) {
                tracker.detectFaces(c,t);
                tracker.detectHands(c,t);
              }
              ctx.drawImage(image,0,0,c.width,c.height);
              const detector = new LiveReactions(), model = blankModel();
              const fired = [];
              let shapes = 0, hand = '';
              for (let i=0; i<8; i++,t+=100) {
                const faces=tracker.detectFaces(c,t), hands=tracker.detectHands(c,t);
                shapes = Math.max(shapes, Object.keys(faces[0]?.shapes ?? {}).length);
                hand = hands[0]?.gesture?.name ?? hand;
                const {match}=detector.observe({timestampMs:t,frameWidth:c.width,frameHeight:c.height,faces,hands,inferenceMs:0},model);
                if (match) fired.push(match.cue);
              }
              const card = fired.length && deck.next(fired[0]);
              if (card) {
                const poster = new Image();
                poster.src = card.poster;
                await poster.decode();
                const offscreen = document.createElement('canvas');
                offscreen.width=offscreen.height=128;
                const g=offscreen.getContext('2d');
                g.drawImage(poster,0,0,128,128);
                const pixels=g.getImageData(32,32,64,64).data;
                if (new Set(pixels).size < 40) throw Error('Missing illustration');
                if (card.cue !== fired[0]) throw Error('Wrong cue');
              }
              summary[key] = { shapes, hand, fired, card:card?.id };
            }
          } finally { tracker.close(); }
          for (const channel of ['face','hands']) {
            const single = await createMediaPipeBackend(channel);
            try {
              const image = new Image();
              image.src = channel === 'face' ? samples.portrait : samples.thumb_up;
              await image.decode();
              const faces = single.detectFaces(image,100);
              const hands = single.detectHands(image,100);
              summary[channel] = [faces.length, hands.length];
            } finally { single.close(); }
          }
          return summary;
        }""", data)
        print("Real model smoke (repeated stills, not accuracy or latency):", results, flush=True)
        assert results["face"] == [1, 0] and results["hands"] == [0, 1]
        assert results["portrait"]["shapes"] >= 50
        assert results["portrait"]["fired"] == ["smile"]
        assert results["thumb_up"]["fired"] == ["like"]
        assert results["victory"]["fired"] == ["peace"]
    finally:
        browser.close()
