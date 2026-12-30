import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, doc, deleteDoc, updateDoc,
  onSnapshot, orderBy, query, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAJYKUY7VU_IGWkUn2FWHk56quBRGhROX0",
  authDomain: "mithai-magic-8e591.firebaseapp.com",
  projectId: "mithai-magic-8e591",
  storageBucket: "mithai-magic-8e591.firebasestorage.app",
  messagingSenderId: "906997948277",
  appId: "1:906997948277:web:5fcb3f72387d88c4ccbd3c",
  measurementId: "G-6QPVTPCW1G"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const page = document.body.dataset.page;
const MIN = 550, WA = "https://wa.me/919637493711";

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const img = (u) => (String(u).startsWith("data:image/") ? esc(u) : "");
const price = (r) => parseFloat((String(r).match(/\d[\d,]*(\.\d+)?/)?.[0] || "0").replace(/,/g, ""));
const rateText = (r) => "₹" + esc(String(r).replace(/^\s*(₹|rs\.?)\s*/i, ""));
const money = (n) => "₹" + n.toLocaleString("en-IN");

/* ---------- Shop pages ---------- */
function shop() {
  const brand = `<a class="brand" href="index.html"><span class="mono">MM</span><span><b>MITHAI MAGIC</b><small>Magic In Every Bite</small></span></a>`;
  const link = (id, href, text) => `<a href="${href}"${page === id ? ' aria-current="page"' : ""}>${text}</a>`;

  document.body.insertAdjacentHTML("afterbegin", `
  <header class="nav"><div class="wrap bar">${brand}
    <nav class="links" id="links">${link("home", "index.html", "Home")}${link("menu", "menu.html", "Our Menu")}${link("contact", "contact.html", "Contact Us")}<a href="admin.html" target="_blank" rel="noopener">Staff</a></nav>
    <button class="icon" id="cartBtn" aria-label="Open your box"><i class="fa-solid fa-bag-shopping"></i><span id="count">0</span></button>
    <button class="icon menu-btn" id="menuBtn" aria-label="Menu" aria-expanded="false"><i class="fa-solid fa-bars"></i></button>
  </div></header>`);

  document.body.insertAdjacentHTML("beforeend", `
  <footer><div class="wrap">${brand}
    <p>Charholi Budruk, Pune, Maharashtra - 412105<br>Monday – Sunday, 7:00 AM – 10:00 PM</p>
    <p><a href="tel:+919637493711">+91 9637493711</a><br><a href="mailto:mithaimagicbk@gmail.com">mithaimagicbk@gmail.com</a></p>
  </div></footer>
  <div id="shade" hidden></div>
  <aside class="drawer" id="drawer" aria-label="Your box">
    <div class="head"><h2>Your Box</h2><button class="icon" id="closeCart" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
    <div id="cartLines"></div>
    <div class="total"><span>Subtotal</span><span id="subtotal"></span></div>
    <p id="minBadge" role="status"></p>
    <form id="orderForm" class="form">
      <label>Full Name<input name="name" required maxlength="60" autocomplete="name"></label>
      <label>10-digit Phone Number<input name="phone" type="tel" required pattern="[0-9]{10}" maxlength="10" inputmode="numeric"></label>
      <label>Delivery Address in Charholi (Pune-412105)<textarea name="address" rows="3" required maxlength="250"></textarea></label>
      <button class="btn maroon" id="placeOrder">Place delivery order</button>
    </form>
    <p id="orderMsg" role="status"></p>
  </aside>`);

  let cart = [], products = [], sending = false;
  try {
    const saved = JSON.parse(localStorage.getItem("mmCart"));
    if (Array.isArray(saved)) cart = saved;
  } catch {}

  const total = () => cart.reduce((s, i) => s + price(i.rate) * i.qty, 0);

  function render() {
    try { localStorage.setItem("mmCart", JSON.stringify(cart)); } catch {}
    const sum = total(), ok = sum >= MIN;
    $("#count").textContent = cart.reduce((s, i) => s + i.qty, 0);
    $("#cartLines").innerHTML = cart.map((i) => `
      <div class="line-item"><div><b>${esc(i.name)}</b><br>${rateText(i.rate)}
        <div class="qty"><button data-id="${esc(i.id)}" data-step="-1" aria-label="Remove one">−</button><span>${i.qty}</span><button data-id="${esc(i.id)}" data-step="1" aria-label="Add one">+</button></div></div>
        <b>${money(price(i.rate) * i.qty)}</b></div>`).join("") || `<p class="empty">Your box is empty. <a href="menu.html">Browse the menu</a></p>`;
    $("#subtotal").textContent = money(sum);
    $("#minBadge").className = ok ? "good" : "bad";
    $("#minBadge").textContent = ok ? "Eligible for Doorstep Delivery in Charholi!" : `Add ${money(MIN - sum)} more to qualify for Doorstep Delivery`;
    $("#placeOrder").disabled = !ok || sending;
  }

  const drawer = (open) => { $("#drawer").classList.toggle("open", open); $("#shade").hidden = !open; };
  $("#cartBtn").onclick = () => drawer(true);
  $("#closeCart").onclick = $("#shade").onclick = () => drawer(false);
  addEventListener("keydown", (e) => e.key === "Escape" && drawer(false));
  $("#menuBtn").onclick = () => $("#menuBtn").setAttribute("aria-expanded", $("#links").classList.toggle("open"));

  $("#cartLines").onclick = (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const item = cart.find((i) => i.id === b.dataset.id);
    item.qty = Math.min(99, item.qty + Number(b.dataset.step));
    cart = cart.filter((i) => i.qty > 0);
    render();
  };

  $("#orderForm").onsubmit = async (e) => {
    e.preventDefault();
    if (sending || total() < MIN) return;
    const form = e.target, f = new FormData(form), msg = $("#orderMsg");
    sending = true; render(); msg.textContent = "Sending your order…";
    try {
      await addDoc(collection(db, "orders"), {
        customerName: f.get("name").trim(),
        phone: f.get("phone"),
        address: f.get("address").trim(),
        items: cart.map(({ id, name, rate, qty }) => ({ id, name, rate, qty })),
        subtotal: total(),
        status: "Pending Approval",
        createdAt: serverTimestamp()
      });
      cart = []; form.reset();
      msg.textContent = "Order received. It is pending approval and we will call you to confirm.";
    } catch {
      msg.textContent = "Order not sent. Check your internet and try again, or WhatsApp us on +91 9637493711.";
    }
    sending = false; render();
  };

  const grid = $("#productGrid");
  const emptyState = (text) => `<div class="card empty"><h2>${text}</h2><p>Ask us what is fresh at the counter today.</p><div class="row" style="justify-content:center"><a class="btn green" href="${WA}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Chat on WhatsApp</a></div></div>`;

  onSnapshot(collection(db, "products"), (snap) => {
    products = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    if (!snap.metadata.fromCache) {
      cart = cart.flatMap((i) => {
        const p = products.find((x) => x.id === i.id);
        return p ? [{ id: p.id, name: p.name, rate: p.rate, qty: i.qty }] : [];
      });
      render();
    }
    if (!grid) return;
    grid.innerHTML = products.map((p) => `
      <article class="card product"><img src="${img(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">
        <div><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><p class="price">${rateText(p.rate)}</p>
        <div class="row"><a class="btn green" target="_blank" rel="noopener" href="${WA}?text=${encodeURIComponent(`Hello Mithai Magic, I would like to order ${p.name}.`)}"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>
        <button class="btn maroon" data-add="${esc(p.id)}">Add to Box</button></div></div></article>`).join("") || emptyState("The menu is being updated");
  }, () => { if (grid) grid.innerHTML = emptyState("The menu could not load"); });

  if (grid) grid.onclick = (e) => {
    const p = products.find((x) => x.id === e.target.closest("[data-add]")?.dataset.add);
    if (!p) return;
    const item = cart.find((i) => i.id === p.id);
    if (item) item.qty = Math.min(99, item.qty + 1);
    else cart.push({ id: p.id, name: p.name, rate: p.rate, qty: 1 });
    $("#orderMsg").textContent = "";
    render(); drawer(true);
  };

  const contact = $("#contactForm");
  if (contact) contact.onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(contact);
    const text = `Hello Mithai Magic,\nName: ${f.get("name")}\nMobile: ${f.get("phone")}\nMessage: ${f.get("message")}`;
    location.href = `${WA}?text=${encodeURIComponent(text)}`;
  };

  render();
}

/* ---------- Staff portal ---------- */
function chimeUrl() {
  const rate = 8000, n = rate, buf = new Uint8Array(44 + n), v = new DataView(buf.buffer);
  const word = (at, s) => [...s].forEach((c, i) => (buf[at + i] = c.charCodeAt(0)));
  word(0, "RIFF"); v.setUint32(4, 36 + n, true); word(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  word(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) {
    const t = i / rate, hz = t < 0.4 ? 880 : 1175;
    buf[44 + i] = 128 + 110 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-4 * (t % 0.4));
  }
  return "data:audio/wav;base64," + btoa(String.fromCharCode(...buf));
}

async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 600 / image.width);
    const c = document.createElement("canvas");
    c.width = Math.round(image.width * scale);
    c.height = Math.round(image.height * scale);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function admin() {
  const auth = getAuth(app);
  const chime = $("#chime");
  chime.src = chimeUrl();
  const ring = () => { chime.currentTime = 0; chime.play().catch(() => {}); };
  $("#soundBtn").onclick = ring;
  let stops = [];
  const fail = (box) => () => { $(box).innerHTML = `<p class="bad">Could not load. Check your Firestore rules and owner login.</p>`; };

  onAuthStateChanged(auth, (user) => {
    stops.forEach((stop) => stop());
    stops = [];
    $("#loginForm").hidden = !!user;
    $("#dashboard").hidden = $("#logout").hidden = !user;
    $("#orders").innerHTML = $("#items").innerHTML = "";
    if (!user) return;

    let first = true;
    stops.push(onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc")), (snap) => {
      if (!first && snap.docChanges().some((c) => c.type === "added")) ring();
      first = false;
      $("#orders").innerHTML = snap.docs.map((d) => {
        const o = d.data();
        const items = Array.isArray(o.items) ? o.items : [];
        const when = o.createdAt?.toDate().toLocaleString("en-IN") || "Just now";
        return `<article class="card order">
          <span class="badge ${esc(o.status)}">${esc(o.status)}</span> <small>${esc(when)}</small>
          <h3>${esc(o.customerName)}</h3>
          <p><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>${esc(o.address)}</p>
          <ul>${items.map((i) => `<li>${esc(i.name)} (${rateText(i.rate)}) × ${esc(i.qty)}</li>`).join("")}</ul>
          <b>Subtotal: ₹${esc(o.subtotal)}</b>
          <div class="row"><button class="btn green" data-id="${d.id}" data-status="Approved">Approve Order</button><button class="btn line" data-id="${d.id}" data-status="Rejected">Reject</button></div></article>`;
      }).join("") || `<p class="card">No orders yet. New orders will appear here.</p>`;
    }, fail("#orders")));

    stops.push(onSnapshot(collection(db, "products"), (snap) => {
      $("#items").innerHTML = snap.docs.map((d) => {
        const p = d.data();
        return `<div class="card admin-item"><img src="${img(p.imageUrl)}" alt=""><span><b>${esc(p.name)}</b><br>${rateText(p.rate)}</span><button class="btn line" data-del="${d.id}" data-name="${esc(p.name)}">Delete</button></div>`;
      }).join("") || `<p class="card">No items yet. Upload your first one above.</p>`;
    }, fail("#items")));
  });

  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), msg = $("#loginMsg");
    msg.hidden = true;
    try {
      await signInWithEmailAndPassword(auth, f.get("email"), f.get("password"));
      e.target.reset();
    } catch {
      msg.textContent = "Login failed. Check your email, password and internet.";
      msg.hidden = false;
    }
  };
  $("#logout").onclick = () => signOut(auth);

  $("#orders").onclick = async (e) => {
    const b = e.target.closest("[data-status]");
    if (!b) return;
    try { await updateDoc(doc(db, "orders", b.dataset.id), { status: b.dataset.status }); }
    catch { alert("Status not updated. Please try again."); }
  };

  $("#items").onclick = async (e) => {
    const b = e.target.closest("[data-del]");
    if (!b || !confirm(`Delete "${b.dataset.name}" from the menu?`)) return;
    try { await deleteDoc(doc(db, "products", b.dataset.del)); }
    catch { alert("Item not deleted. Please try again."); }
  };

  $("#itemForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, f = new FormData(form), btn = form.querySelector("button"), msg = $("#itemMsg");
    btn.disabled = true;
    msg.textContent = "Uploading…";
    try {
      const imageUrl = await compress(f.get("photo"));
      if (imageUrl.length > 900000) throw new Error("large");
      await addDoc(collection(db, "products"), {
        name: f.get("name").trim(),
        rate: f.get("rate").trim(),
        description: f.get("description").trim(),
        imageUrl,
        createdAt: serverTimestamp()
      });
      form.reset();
      msg.textContent = "Item uploaded.";
    } catch {
      msg.textContent = "Upload failed. Try a JPG or PNG photo, and check your internet.";
    }
    btn.disabled = false;
  };
}

page === "admin" ? admin() : shop();
