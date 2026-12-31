# Keepsake

An offline app for editing videos and photos on iPhone, iPad and PC. Everything stays on the device.

## Put it on an iPhone or iPad

1. Open the app's link in **Safari**, not in a private tab.
2. Tap Share, then **Add to Home Screen**.
3. Open Keepsake **from the Home Screen** while online. Wait for "Ready to use without internet."

Always use the Home Screen icon. Work made in a Safari tab does not appear in the Home Screen app. Update to the newest iOS first. On a PC, open the link in Chrome or Edge and choose Install.

## Video

Tap **Video**, choose photos and videos, pick a style, and tap **Make my film**. Tap **Edit** to change anything, then **Save video**.

- **Slow a part of a clip**: choose the clip, tap **Speed**, then **One part**. Drag the two edges, set the speed, and set how gently it changes. The clip gets longer by itself: 5 seconds with one second at 0.5x becomes 6 seconds.
- **Movement points**: choose a clip or a layer, tap **Move**, then **Your own points**. Add points by moving the picture at different times. Choose how it moves between two points: Flow, Smooth, Start slow, End slow, Snappy, Steady and more, or draw **Your own** curve. Drag the diamonds on the timeline to change the timing.
- **Layers**: tap **Layers** to put videos, photos, words and stickers on top of each other. Change their order or hide one there.
- **More room**: drag the white line above Play up for a larger timeline and menu, or down for a larger film. Tap it twice to go back.
- **Small things**: once a sticker or layer is chosen, drag anywhere on the picture to move it and pinch anywhere to resize it. An enlarged view shows in the corner.
- **Turning**: drag around the circle, up to 360 degrees. With two movement points, a full circle makes a full spin.
- **Several fingers**: slide the timeline with one and tap with another. Tap the picture above an open panel to close it.
- **Arrows** beside Play jump to the end of this clip, then the start of the next one, and back the same way.

## Photo

Tap **Photo**, then edit one photo, make a collage, or start from one of the 28 designs.

- **Lines**: swipe across the picture to add a line, drag a line to move it, tap it and drag its ends to tilt it.
- **Look closer**: pinch when nothing is chosen. The whole picture gets larger on the screen, and nothing in it changes. Tap the button with the percentage to see all of it again.
- **The photo as a layer**: tap the photo, then drag or pinch it. Words and stickers stay where they are. In a collage this moves the photo inside its place.
- Hold a photo and drop it on another to swap them.
- Tap a photo for **Light**, **Filters**, **Effects**, **Focus** and **Crop**.
- **Stickers** come in groups: New Year, Ramadan, Eid, birthday, wedding, flowers, baby, family and more. They are quiet drawings and thin lettering made from shapes, so they stay sharp at any size.
- **Emoji** have a page of their own with every regular emoji. They are the emoji of the device itself: an iPhone shows the iPhone's.
- **Many things close together**: tap the small button with a number at the corner of the picture. Everything on the picture shows in a row with numbers. Tap one to choose it, then drag anywhere to move it. Tap it again for its settings.
- **Fonts**: over 70, in English and Arabic, shown in your own words.
- **Place** adds stickers with the place, date, time and weather, in 48 designs. Under **Font** and **Underline** each one can have any font and a line under it.

## Place and weather

With internet, one tap fills in the weather. Only an approximate location (rounded to about 10 km) and the date are sent to Open-Meteo. Photos are never sent. Without internet, the built-in city list suggests the place and the weather is chosen by hand. Everything can be edited.

To use the place where a photo was taken on iPhone, tap **Options** in the photo picker and turn **Location** on.

## Good to know

- **Small files, same look**: before saving, the app tries a few sizes on parts of your film and keeps the smallest one that looks the same. On iPhone, iPad and Mac it uses HEVC, the format the camera uses. Turn on **For older devices too** if someone cannot play it. Pictures are saved the same way as JPG; **Exact copy** makes a much larger PNG.
- Work in progress lives only inside the app on that device. Deleting the app deletes it, so save finished videos and pictures to Photos.
- **Updates**: open Keepsake while online. It shows how far the download is, then asks to update now or later. **Update now** restarts the app and returns to the same film or picture. **Later** keeps working, and the new version starts the next time the app is opened. Settings shows the version and has **Check for updates**. Work in progress stays.
- **Automatic films**: the app looks for sharp, steady, lively parts of each video and listens for speech, so sentences stay whole and dull parts stay out. Most joins are soft dissolves or plain cuts. All of it happens on the device.
- **Trim**: tap a video, then **Trim**. The whole video is shown on its own timeline; drag the two ends to choose the part that is shown, or slide the middle.
- **Automatic films** keep a moment whole. A short video is never cut, and a longer one gives a second part only when something else is happening there. Interesting means talking or laughing, faces, more movement than usual in that video, or lively sound, in a steady, sharp picture.
- **Cannot hear the music?** (in Music) says how the music stands in the film, shows whether sound is being sent, and can send it another way.
- **Typing**: while the keyboard is open, the app keeps itself in the room above it (`src/keyboard.ts`), so the field and the picture both stay in view.
- **Length**: choose **Custom** for any length from 10 seconds to 30 minutes. The film is exactly that long, as far as the photos and videos can fill it.
- **Songs**: fourteen, eight of them calm. All were written for this app: `tools/make_music.py` and `tools/make_calm.py`.
- **Make it again**: the three dots on a film, or **Options** while watching it, open the full menu with its photos, videos, words, length and music filled in. **Use all** puts in every photo and video. The old film is kept unless you choose otherwise.
- **Many files**: add them, then keep editing. They join the film in the order they were chosen, and one Undo takes the whole batch out. An iPhone fetches originals from iCloud and converts videos before it hands them to any web app; that part cannot be made faster from here.
- **Sound late?** Wireless headphones can delay it. **Music**, then **Sound and picture not together?** has a check and a slider. Saved videos are not affected.
- A new web address counts as a new, empty app.

## Building

`npm ci && npm run build` writes the app to `dist/`, which can be served from any HTTPS address, also from a folder such as `/keepsake/`. `src/data/emoji.json` is only a list of emoji, written by `tools/make_emoji.mjs` from unicode-emoji-json (MIT). Their pictures come from the device. `tests/small.mjs` measures sizes and needs real footage. The checks are in `tests/` and need your own sample photos and videos (`FIXTURES=/path/`).

## Publishing

GitHub Pages serves the `docs/` folder of `main`. Raise the version in `package.json`, run `npm ci && npm run release`, and commit the source together with `docs/`. Never edit files in `docs/` by hand: the app checks a hash of each one before storing it for offline use.

## Credits

Weather by Open-Meteo.com (CC BY 4.0). Place names from GeoNames (CC BY 4.0).
