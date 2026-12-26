// basic lists used all over the site
const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ],
  MEALS = ["Breakfast", "Lunch", "Snacks", "Dinner"],
  TIMES = [
    [7.5, 9.5],
    [12, 14.5],
    [17, 18],
    [20, 22],
  ],
  TYPES = ["Vegetarian", "Non-Vegetarian", "Dessert"],
  STATUS = ["Pending", "Reviewed", "Resolved"];

// saving and reading from localStorage
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("hb_" + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("hb_" + k, JSON.stringify(v));
    } catch {
      alert("Could not save. Browser storage is blocked or full.");
    }
  },
};

// sample data for the first visit
function seed() {
  const list =
    "Idli Sambar,🥣,0|Aloo Paratha,🫓,0|Poha,🍛,0|Masala Dosa,🥞,0|Boiled Eggs,🥚,1|Puri Sabzi,🫓,0|Rajma Chawal,🍛,0|Egg Curry,🍳,1|Chole Bhature,🫓,0|Fish Curry,🐟,1|Samosa,🥟,0|Pasta,🍝,0|Bread Pakora,🥪,0|Maggi,🍜,0|Paneer Butter Masala,🧀,0|Chicken Curry,🍗,1|Dal Tadka,🍲,0|Veg Biryani,🍚,0|Gulab Jamun,🍮,2|Kheer,🥛,2";
  const dishes = list.split("|").map((s, i) => {
    const [n, e, t] = s.split(",");
    return {
      id: "d" + i,
      name: n,
      emoji: e,
      type: TYPES[t],
      desc: "Freshly made in the hall mess.",
      img: "",
      special: [15, 8].includes(i),
    };
  });
  const id = (n) => "d" + n,
    menu = {};
  DAYS.forEach(
    (d, i) =>
      (menu[d] = [
        [id(i % 6), id((i + 4) % 6)],
        [id(6 + (i % 4)), id(16)],
        [id(10 + (i % 4))],
        [id(14 + (i % 4)), id(18 + (i % 2))],
      ]),
  );
  return {
    dishes,
    menu,
    ratings: {
      d15: { a: 5, b: 4 },
      d14: { a: 4, b: 5 },
      d11: { a: 4 },
      d2: { a: 2 },
      d8: { a: 5 },
    },
    feedback: [
      {
        id: 1,
        cat: "Variety",
        text: "More fruit at breakfast, please.",
        status: "Pending",
      },
    ],
    polls: [
      {
        id: 1,
        q: "Sunday special dinner?",
        opts: ["Chicken Biryani", "Paneer Tikka", "Chowmein"],
        votes: {},
      },
    ],
  };
}
let db = store.get("db", null) || seed(),
  me = store.get("me", null) || "u" + Math.random().toString(36).slice(2),
  day = DAYS[(new Date().getDay() + 6) % 7],
  q = "",
  fd = "",
  fm = "",
  ft = "",
  edit = null,
  admin = false;
store.set("me", me);
const save = () => store.set("db", db),
  $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

// small helpers for dishes and ratings
const dish = (id) => db.dishes.find((d) => d.id === id);
const avg = (id) => {
  const v = Object.values(db.ratings[id] || {});
  return v.length ? v.reduce((a, b) => a + b) / v.length : 0;
};
const count = (id) => Object.keys(db.ratings[id] || {}).length;
const ranked = () =>
  db.dishes
    .filter((d) => count(d.id))
    .sort((a, b) => avg(b.id) - avg(a.id) || count(b.id) - count(a.id));
const opts = (a, v, all) =>
  (all ? `<option value="">${all}</option>` : "") +
  a
    .map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("");

// one dish card
function card(d, extra = "") {
  const a = avg(d.id),
    mine = (db.ratings[d.id] || {})[me] || 0;
  return `<div class="box ${d.special ? "special" : ""}"><div class="pic">${d.img ? `<img src="${esc(d.img)}" alt="${esc(d.name)}">` : d.emoji}</div><h3>${esc(d.name)}</h3><span class="tag">${d.type}</span>${d.special ? '<span class="tag">Special</span>' : ""}${extra}<div>${esc(d.desc)}</div><div class="${a && a < 3 ? "low" : ""}">${a ? `★ ${a.toFixed(1)} from ${count(d.id)} rating(s)${a >= 4 ? " 🔥" : a < 3 ? " 👎" : ""}` : "Not rated yet"}</div>${[1, 2, 3, 4, 5].map((n) => `<button class="star" data-rate="${d.id}" data-n="${n}" aria-label="Rate ${n} stars">${n <= mine ? "★" : "☆"}</button>`).join("")}</div>`;
}
const tray = (d) =>
  `<div class="tray">${MEALS.map(
    (m, i) =>
      `<div><h3>${m} <small>${TIMES[i].map((t) => Math.floor(t) + ":" + (t % 1 ? "30" : "00")).join("–")}</small></h3>${
        db.menu[d][i]
          .filter(dish)
          .map((x) => card(dish(x)))
          .join("<br>") || '<div class="box">Nothing listed</div>'
      }</div>`,
  ).join("")}</div>`;
const bar = (label, val, max, text) =>
  `<div>${esc(label)} <small>${text}</small><div class="bar"><i style="width:${max ? (val / max) * 100 : 0}%"></i></div></div>`;

// polls with result bars
function polls() {
  return (
    db.polls
      .map((p) => {
        const v = Object.values(p.votes),
          tot = v.length,
          c = p.opts.map((_, i) => v.filter((x) => x === i).length),
          done = me in p.votes;
        return `<div class="box"><h3>${esc(p.q)}</h3>${p.opts.map((o, i) => `${bar(o, c[i], tot, c[i] + " vote(s)" + (tot && c[i] === Math.max(...c) ? " 🏆" : ""))}${done ? "" : `<button data-vote="${p.id}" data-n="${i}">Vote for ${esc(o)}</button>`}`).join("")}<p>${tot} total${done ? ". You have voted." : ""}</p></div>`;
      })
      .join("") || "<p>No polls right now.</p>"
  );
}

// search and filters
function results() {
  const hits = [];
  DAYS.forEach((d) =>
    MEALS.forEach((m, i) =>
      db.menu[d][i].forEach((id) => {
        const x = dish(id);
        if (
          x &&
          x.name.toLowerCase().includes(q.toLowerCase()) &&
          (!fd || fd === d) &&
          (!fm || fm === m) &&
          (!ft || ft === x.type)
        )
          hits.push(card(x, `<p><b>${d}, ${m}</b></p>`));
      }),
    ),
  );
  return (
    hits.join("") ||
    "<p>No matching dish found. Try another name or clear a filter.</p>"
  );
}

// each tab of the website
const pages = {
  home() {
    const t = DAYS[(new Date().getDay() + 6) % 7],
      sp = db.menu[t]
        .flat()
        .map(dish)
        .filter((d) => d && d.special),
      shown = sp.length ? sp : db.dishes.filter((d) => d.special);
    return `<h1>Your mess, your voice, your choice</h1><p>Welcome to your mess companion.</p><p><a href="#menu"><button class="go">See the full menu</button></a></p><h2>${sp.length ? "Today's special" : "Specials to look out for"}</h2><div class="grid">${shown.map((d) => card(d)).join("") || "<p>None marked.</p>"}</div><h2>Top rated</h2><div class="grid">${ranked()
      .slice(0, 3)
      .map((d) => card(d))
      .join("")}</div><h2>Ongoing polls</h2><div class="grid">${polls()}</div>`;
  },
  menu() {
    return `<h1>Mess menu</h1><div class="row">${DAYS.map((d) => `<button class="${d === day ? "go" : ""}" data-day="${d}">${d.slice(0, 3)}</button>`).join("")}</div>${tray(day)}<h2>Search the week</h2><div class="row"><input id="q" placeholder="Try “pasta”" value="${esc(q)}"><select id="fd">${opts(DAYS, fd, "All days")}</select><select id="fm">${opts(MEALS, fm, "All meals")}</select><select id="ft">${opts(TYPES, ft, "All types")}</select></div><div class="grid" id="res">${results()}</div>`;
  },
  rate() {
    const r = ranked(),
      pop = [...r].sort((a, b) => count(b.id) - count(a.id)).slice(0, 3),
      low = [...r].reverse().slice(0, 3),
      list = (a) =>
        a
          .map((d) =>
            bar(
              d.name,
              avg(d.id),
              5,
              avg(d.id).toFixed(1) + " ★, " + count(d.id) + " rating(s)",
            ),
          )
          .join("") || "<p>No ratings yet.</p>";
    return `<h1>Food-O-Meter</h1>${r[0] ? `<h2>🏆 Highest rated: ${esc(r[0].name)}</h2>` : ""}<div class="grid"><div class="box"><h3>🔥 Popular dishes</h3>${list(pop)}</div><div class="box"><h3>👎 Least rated</h3>${list(low)}</div></div><h2>Rate any dish</h2><div class="grid">${db.dishes.map((d) => card(d)).join("")}</div>`;
  },
  community() {
    return `<h1>Community and feedback</h1><div class="grid">${polls()}</div><h2>Anonymous feedback</h2><form class="row" id="fb"><select name="cat">${opts(["Food quality", "Variety", "Hygiene", "Other"])}</select><textarea name="text" required maxlength="500" placeholder="Your suggestion"></textarea><button class="go">Post feedback</button></form><div class="grid">${db.feedback.map((f) => `<div class="box"><span class="tag">${esc(f.cat)}</span><span class="tag">${f.status}</span><p>${esc(f.text)}</p></div>`).join("")}</div>`;
  },
  admin() {
    if (!admin)
      return `<h1>Admin login</h1><form class="row" id="login"><input name="u" type="email" placeholder="Email" required><input name="p" type="password" placeholder="Password" required><button class="go">Log in</button></form><p>Demo: admin@hallbite.in / mess123</p>`;
    const r = ranked(),
      all = Object.values(db.ratings).flatMap(Object.values),
      e = dish(edit) || {},
      n = (s) => db.feedback.filter((f) => f.status === s).length;
    const stats = [
      ["Dishes", db.dishes.length],
      [
        "Average rating",
        all.length
          ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1)
          : "–",
      ],
      ["Feedback", db.feedback.length],
      ["Pending", n("Pending")],
      ["Resolved", n("Resolved")],
      [
        "Poll votes",
        db.polls.reduce((s, p) => s + Object.keys(p.votes).length, 0),
      ],
      [
        "Most popular",
        esc([...r].sort((a, b) => count(b.id) - count(a.id))[0]?.name || "–"),
      ],
    ];
    return `<h1>Mess admin</h1><button id="logout">Log out</button><div class="grid">${stats.map((s) => `<div class="box">${s[0]}<h2>${s[1]}</h2></div>`).join("")}</div>
 <h2>${e.id ? "Edit dish" : "Add a dish"}</h2><form class="row" id="df"><input name="name" placeholder="Name" required value="${esc(e.name || "")}"><select name="type">${opts(TYPES, e.type)}</select><input name="desc" placeholder="Description" value="${esc(e.desc || "")}"><input name="img" type="url" placeholder="Image URL (optional)" value="${esc(e.img || "")}"><label><input type="checkbox" name="special" ${e.special ? "checked" : ""}> Special / highlight</label><button class="go">Save dish</button></form>
 <div class="row">${db.dishes.map((d) => `<span class="tag">${esc(d.name)} <button data-edit="${d.id}">Edit</button><button data-del="${d.id}">Delete</button></span>`).join("")}</div>
 <h2>Weekly menu</h2><div class="row">${DAYS.map((d) => `<button class="${d === day ? "go" : ""}" data-day="${d}">${d.slice(0, 3)}</button>`).join("")}</div>${MEALS.map(
   (m, i) =>
     `<div class="row"><b>${m}</b>${db.menu[day][i]
       .filter(dish)
       .map(
         (x) =>
           `<button data-rm="${x}" data-n="${i}">${esc(dish(x).name)} ✕</button>`,
       )
       .join(
         "",
       )}<select data-add="${i}"><option value="">Add dish…</option>${db.dishes.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></div>`,
 ).join("")}
 <h2>Feedback</h2><div class="row">${["Food quality", "Variety", "Hygiene", "Other"].map((c) => `<span class="tag">${c}: ${db.feedback.filter((f) => f.cat === c).length}</span>`).join("")}</div>${db.feedback.map((f) => `<div class="row"><select data-status="${f.id}">${opts(STATUS, f.status)}</select><span>${esc(f.cat)}: ${esc(f.text)}</span></div>`).join("")}
 <h2>Polls</h2><form class="row" id="pf"><input type="hidden" name="id"><input name="q" placeholder="Question" required><input name="opts" placeholder="Options, comma separated" required><button class="go">Save poll</button></form>${db.polls.map((p) => `<button data-pedit="${p.id}">Edit “${esc(p.q)}”</button> `).join("")}<div class="grid">${polls()}</div>`;
  },
};

// switching between tabs
const route = () =>
  pages[location.hash.slice(1)] ? location.hash.slice(1) : "home";
function render() {
  $("#app").innerHTML = pages[route()]();
  $("#nav").innerHTML = [
    ["home", "Home"],
    ["menu", "Mess Menu"],
    ["rate", "Food-O-Meter"],
    ["community", "Community"],
    ["admin", "Admin"],
  ]
    .map(
      ([k, v]) =>
        `<a href="#${k}" class="${k === route() ? "on" : ""}">${v}</a>`,
    )
    .join("");
}

// button clicks
addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.rate) (db.ratings[d.rate] ??= {})[me] = +d.n;
  else if (d.day) day = d.day;
  else if (d.vote) {
    const p = db.polls.find((p) => p.id == d.vote);
    p.votes[me] ??= +d.n;
  } else if (b.id === "logout") admin = false;
  else if (d.edit) edit = d.edit;
  else if (d.del) {
    if (!confirm("Delete this dish?")) return;
    db.dishes = db.dishes.filter((x) => x.id !== d.del);
    DAYS.forEach(
      (k) => (db.menu[k] = db.menu[k].map((a) => a.filter((x) => x !== d.del))),
    );
    delete db.ratings[d.del];
  } else if (d.rm)
    db.menu[day][d.n] = db.menu[day][d.n].filter((x) => x !== d.rm);
  else if (d.pedit) {
    const p = db.polls.find((p) => p.id == d.pedit),
      f = $("#pf");
    f.elements.id.value = p.id;
    f.elements.q.value = p.q;
    f.elements.opts.value = p.opts.join(", ");
    return;
  } else return;
  save();
  render();
});
addEventListener("input", (e) => {
  if (e.target.id === "q") {
    q = e.target.value;
    $("#res").innerHTML = results();
  }
});
addEventListener("change", (e) => {
  const t = e.target,
    d = t.dataset;
  if (["fd", "fm", "ft"].includes(t.id)) {
    if (t.id === "fd") fd = t.value;
    else if (t.id === "fm") fm = t.value;
    else ft = t.value;
    $("#res").innerHTML = results();
    return;
  }
  if (d.add && t.value) {
    const a = db.menu[day][d.add];
    if (!a.includes(t.value)) a.push(t.value);
  } else if (d.status)
    db.feedback.find((f) => f.id == d.status).status = t.value;
  else return;
  save();
  render();
});

// all the forms
addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    v = Object.fromEntries(new FormData(f));
  if (f.id === "login") {
    admin = v.u === "admin@hallbite.in" && v.p === "mess123";
    if (!admin) return alert("Wrong email or password.");
  }
  if (f.id === "fb") {
    if (!v.text.trim()) return;
    db.feedback.unshift({
      id: Date.now(),
      cat: v.cat,
      text: v.text.trim(),
      status: "Pending",
    });
  }
  if (f.id === "df") {
    const data = {
      name: v.name,
      type: v.type,
      desc: v.desc,
      img: v.img,
      special: !!v.special,
    };
    if (dish(edit)) Object.assign(dish(edit), data);
    else db.dishes.push({ id: "d" + Date.now(), emoji: "🍽️", ...data });
    edit = null;
  }
  if (f.id === "pf") {
    const o = v.opts
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (o.length < 2) return alert("Enter at least two options.");
    const p = db.polls.find((p) => p.id == v.id);
    if (p) {
      if (p.opts.join() !== o.join()) p.votes = {};
      p.q = v.q;
      p.opts = o;
    } else db.polls.unshift({ id: Date.now(), q: v.q, opts: o, votes: {} });
  }
  save();
  render();
});
addEventListener("hashchange", () => {
  render();
  scrollTo(0, 0);
});
addEventListener("storage", () => {
  db = store.get("db", db);
  render();
});
render();
