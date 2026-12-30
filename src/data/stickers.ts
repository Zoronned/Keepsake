/** Every sticker the app offers, by occasion. An emoji is drawn from emoji.json, "art:" and "say:" from engine/art.ts, so all of them stay sharp at any size. */
const E = (s: string) => s.split(' ');
export const SETS: { id: string; name: string; art: string[] }[] = [
  { id: 'new', name: 'New Year', art: [...E('say:year say:hny say:hello say:nyar say:wish art:fire art:fire2 art:ball art:burst art:clock art:hat art:stars'), ...E('🎆 🎇 ✨ 🎉 🎊 🥳 🪩 🕛 ⏰ 🌟 💫 ⭐ 🎈 🎁')] },
  { id: 'ramadan', name: 'Ramadan', art: [...E('say:rk say:rkar say:rmar say:mubarak art:fanous art:fanous2 art:moon art:moonlamp art:hang art:skyline art:arch art:star8 art:dates art:pot'), ...E('🌙 🕌 🕋 📿 🤲 🪔 🏮 ☪️ 📖 🌃 🌅 🌴 🥣 🍲 🥘 🧆 🫖 🥛 ⭐ 🌟')] },
  { id: 'eid', name: 'Eid', art: [...E('say:em say:emar say:adha say:fitr say:asakum art:hang art:moon art:star8 art:envelope art:kahk art:bunting art:skyline art:balloons art:sheep'), ...E('🌙 🕌 🕋 🐑 🐏 🐪 🎁 🍬 🍪 🍫 💌 🎀 👗 🧕 🤗 🌹 ☕ 🎈')] },
  { id: 'birthday', name: 'Birthday', art: [...E('say:hbd say:hbdar say:hbdar2 say:party art:cake art:balloons art:bunting art:hat art:burst art:gift'), ...E('say:n1 say:n2 say:n3 say:n4 say:n5 say:n6 say:n7 say:n8 say:n9 say:n0'), ...E('🎂 🍰 🧁 🎈 🎉 🎊 🎁 🥳 🕯️ 👑 🎀 🍭 🍦 🍫 🪅 🪄')] },
  { id: 'love', name: 'Love', art: [...E('say:love say:lovear say:forever say:mylove say:both art:heart art:hearts art:heartline'), ...E('❤️ 🤍 🩷 💛 🧡 💚 💙 🩵 💜 🤎 🖤 💕 💞 💓 💗 💖 💘 💝 💌 😍 🥰 😘 🌹 💐 🫶 💍 🔐 ♾️ 💋')] },
  { id: 'wedding', name: 'Wedding', art: [...E('say:mabrouk say:mr say:years art:rings art:laurel art:heartline art:stars'), ...E('💍 👰 🤵 💐 💒 👑 🕊️ 🥀 🌹 🎂 💌 ✨ 🤍 🎀')] },
  { id: 'baby', name: 'Baby', art: [...E('say:baby say:babyar say:first art:cloud art:bunting art:balloons'), ...E('👶 🍼 🧸 🐣 🐥 👣 🎀 🧦 🤱 🚼 🦄 🪁 🐘 🐰 🌈 ☁️ 🧩 🎠')] },
  { id: 'grad', name: 'Well done', art: [...E('say:congrats say:mabrouk say:proud art:laurel art:rosette art:burst'), ...E('🎓 📜 🏆 🥇 🏅 🎖️ ✏️ 🎒 📚 🏫 🌟 💯 👏 💪 🚀')] },
  { id: 'winter', name: 'Winter', art: [...E('say:cosy art:flake art:stars'), ...E('❄️ ☃️ ⛄ 🌨️ 🧣 🧤 🧥 🏔️ ⛷️ 🛷 🎿 ☕ 🔥 🌧️ ☔ 🎄')] },
  { id: 'family', name: 'Family', art: [...E('say:family say:familyar say:mum say:mumar say:dad say:home art:hearts art:heartline'), ...E('🏡 🤗 👵 👴 💐 🌷 🧡 🍽️ 🖼️')] },
  { id: 'faces', name: 'Faces', art: E('😍 🥰 😘 😂 🤣 🥹 😊 ☺️ 😁 😄 😆 😎 🤩 🥳 😜 🤪 😇 🤗 🤭 🫢 😴 😭 😱 😅 😉 🫠 🤔 😋 😌 🙃 😮 🤫 🫣 🙈 🙉 🙊 👻 🤖') },
  { id: 'hands', name: 'Hands', art: E('👋 👏 🙌 🤲 👍 👌 ✌️ 🤞 🫶 🤝 💪 🙏 🤙 👆 👇 👈 👉 🫰 🤟 ✍️') },
  { id: 'nature', name: 'Nature', art: [...E('art:sprig art:cloud art:stars'), ...E('🌸 🌷 🌹 🌻 🌺 🌼 💐 🪻 🪷 🍃 🍂 🍁 🌿 🍀 🌵 🌴 🌳 🌱 ☀️ 🌈 ☁️ 🌊 ⚡ 🔥 🌙 ⭐ 💫 🦋 🐱 🐶 🐰 🦊 🐻 🐼 🐨 🦁 🐬 🐢 🐦 🕊️ 🐝 🐞 🦩 🐠 🐎')] },
  { id: 'food', name: 'Food', art: E('☕ 🍵 🧋 🥤 🍕 🍔 🍟 🌮 🍝 🍣 🍜 🍳 🥐 🍞 🥑 🍓 🍉 🍒 🍋 🍊 🥭 🍇 🍍 🍦 🍩 🍪 🍫 🍰 🧁 🍿 🍯') },
  { id: 'travel', name: 'Travel', art: [...E('say:go say:holiday'), ...E('✈️ 🚗 🏝️ 🏖️ ⛱️ 🏔️ 🏕️ ⛺ 🗺️ 🧳 📍 🗼 🗽 🏰 🚢 🚆 🚁 🎡 🎢 ⛵ 🏜️ 🌅 🌇 🌃 📸 🕶️ 🧭 🎫 🌍 🌊')] },
  { id: 'play', name: 'Fun', art: E('⚽ 🏀 🎾 🏆 🎮 🎨 🎬 🎵 🎶 🎤 🎧 🎸 🎹 📸 🎥 📚 💻 🎲 🎯 🎭 🧩 🚴 🏊') },
  { id: 'marks', name: 'Signs', art: E('⬅️ ➡️ ⬆️ ⬇️ ↗️ ↘️ ✅ ❌ ❗ ❓ 💬 💭 🗯️ 📌 💯 🔔 🔥 💥 💢 💤 ♥️ ⭐') },
];
